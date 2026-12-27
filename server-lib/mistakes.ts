import { createClient } from "@supabase/supabase-js";
import { getPYQById } from "./analytics/pyq_explorer.js";
import { getPoolItem } from "./exam/pool.js";
import {
  hydrateQuestions,
  normalizeExplanation,
  normalizeOptions,
  STATIC_FALLBACK_QUESTIONS,
} from "./review-hydration.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanEnvValue(val: unknown): string {
  if (typeof val !== "string") return "";
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
    cleaned = cleaned.substring(1);
  }
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  return cleaned.trim();
}

function defaultGetSupabase(): any {
  const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!rawSupabaseUrl || !rawServiceKey) return null;
  return createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawServiceKey));
}

export interface RawAttemptRecord {
  question_id: string;
  is_correct: boolean | null;
  subject_category?: string | null;
  selected_option?: string | null;
  created_at?: string | null;
}

export interface UnresolvedMistakeRecord {
  questionId: string;
  canonicalId: string;
  mistakeCount: number;
  lastMissedAt: string;
  lastSelectedOption: string | null;
  fallbackSubject: string;
}

export interface MistakeItem {
  questionId: string;
  questionText: string | null;
  options: Record<string, string>;
  subject: string;
  mistakeCount: number;
  lastMissedAt: string;
  lastSelectedOption: string | null;
  correctOption: string | null;
  explanation: string | null;
  unavailable?: boolean;
}

export interface ResolvedTrainingQuestion {
  id: string;
  exam_origin_tag: string;
  subject_category: string;
  difficulty_level: string;
  question_text: string;
  options_matrix: Record<string, string>;
  conceptual_explanation: string | null;
  ai_insights: unknown;
  is_generated: boolean;
  created_at?: string | null;
}

/**
 * Normalizes Exam Hall `db_<uuid>` IDs to `<uuid>` when grouping attempts so answering
 * the same question correctly in either Exam Hall or Arena graduates it from the queue.
 */
export function canonicalQuestionId(rawId: string): string {
  const trimmed = String(rawId || "").trim();
  if (trimmed.startsWith("db_")) {
    const stripped = trimmed.slice(3);
    if (UUID_RE.test(stripped)) return stripped.toLowerCase();
  }
  if (UUID_RE.test(trimmed)) return trimmed.toLowerCase();
  return trimmed;
}

function toTimestampMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Computes unresolved mistakes from a user's `question_attempts` history.
 * A question is included if and only if its latest attempt has `is_correct === false`.
 * Questions whose latest attempt is `true` or `null` are excluded.
 */
export function computeUnresolvedMistakes(attempts: readonly RawAttemptRecord[]): UnresolvedMistakeRecord[] {
  interface Tracker {
    latestQuestionId: string;
    latestTs: number;
    latestOrder: number;
    latestIsCorrect: boolean | null;
    latestSelected: string | null;
    latestSubject: string;
    latestCreatedAt: string;
    mistakeCount: number;
    lastMissedAt: string;
  }

  const byCanonical = new Map<string, Tracker>();

  attempts.forEach((row, index) => {
    const rawId = String(row.question_id || "").trim();
    if (!rawId) return;
    const key = canonicalQuestionId(rawId);
    const ts = toTimestampMs(row.created_at);
    const isWrong = row.is_correct === false;
    const createdAt = typeof row.created_at === "string" && row.created_at ? row.created_at : "";
    const subject = typeof row.subject_category === "string" && row.subject_category.trim()
      ? row.subject_category.trim()
      : "General Studies";
    const selected = row.selected_option ? String(row.selected_option).trim().toUpperCase() : null;

    const existing = byCanonical.get(key);
    if (!existing) {
      byCanonical.set(key, {
        latestQuestionId: rawId,
        latestTs: ts,
        latestOrder: index,
        latestIsCorrect: row.is_correct,
        latestSelected: selected,
        latestSubject: subject,
        latestCreatedAt: createdAt,
        mistakeCount: isWrong ? 1 : 0,
        lastMissedAt: isWrong ? createdAt : "",
      });
      return;
    }

    if (isWrong) {
      existing.mistakeCount += 1;
      if (!existing.lastMissedAt || ts >= toTimestampMs(existing.lastMissedAt)) {
        existing.lastMissedAt = createdAt || existing.lastMissedAt;
      }
    }

    const isNewer = ts > existing.latestTs || (ts === existing.latestTs && index >= existing.latestOrder);
    if (isNewer) {
      existing.latestQuestionId = rawId;
      existing.latestTs = ts;
      existing.latestOrder = index;
      existing.latestIsCorrect = row.is_correct;
      existing.latestSelected = selected;
      existing.latestSubject = subject || existing.latestSubject;
      existing.latestCreatedAt = createdAt || existing.latestCreatedAt;
    }
  });

  const unresolved: UnresolvedMistakeRecord[] = [];
  for (const [canonicalId, tracker] of byCanonical.entries()) {
    if (tracker.latestIsCorrect === false) {
      unresolved.push({
        questionId: tracker.latestQuestionId,
        canonicalId,
        mistakeCount: Math.max(1, tracker.mistakeCount),
        lastMissedAt: tracker.lastMissedAt || tracker.latestCreatedAt,
        lastSelectedOption: tracker.latestSelected,
        fallbackSubject: tracker.latestSubject,
      });
    }
  }

  unresolved.sort((a, b) => toTimestampMs(b.lastMissedAt) - toTimestampMs(a.lastMissedAt));
  return unresolved;
}

/** Runs an `.in('id', piece)` query in chunks of 150 to keep PostgREST URLs short. */
async function fetchChunkedByIds(query: () => any, ids: string[]): Promise<{ data: any[]; error: any }> {
  if (ids.length === 0) return { data: [], error: null };
  const pieces: string[][] = [];
  for (let i = 0; i < ids.length; i += 150) {
    pieces.push(ids.slice(i, i + 150));
  }
  const results = await Promise.all(pieces.map((piece) => query().in("id", piece)));
  return {
    data: results.flatMap((r) => r.data || []),
    error: results.find((r) => r.error)?.error ?? null,
  };
}

export async function fetchUnresolvedMistakesForUser(
  supabase: any,
  userId: string
): Promise<{ mistakes: UnresolvedMistakeRecord[]; error: any }> {
  const { data, error } = await supabase
    .from("question_attempts")
    .select("question_id, is_correct, subject_category, selected_option, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    return { mistakes: [], error };
  }

  const rows = Array.isArray(data) ? (data as RawAttemptRecord[]) : [];
  return { mistakes: computeUnresolvedMistakes(rows), error: null };
}

/**
 * Resolves a list of question IDs across static_questions, current_affairs_mcqs (`ca_*`),
 * Exam Hall pool (`db_*`), Master PYQs (`pyq_*`), and static fallbacks (`static_*`).
 * Missing or invalid IDs are safely skipped without failing the query.
 */
export async function resolveQuestionsByIds(
  supabase: any,
  rawQuestionIds: readonly string[]
): Promise<ResolvedTrainingQuestion[]> {
  const uniqueIds = Array.from(new Set(rawQuestionIds.map((id) => String(id || "").trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const resolvedMap = new Map<string, ResolvedTrainingQuestion>();
  const staticUuidIds: string[] = [];
  const staticDbAliasToRequested = new Map<string, string>();
  const caRawIds: string[] = [];

  for (const id of uniqueIds) {
    if (STATIC_FALLBACK_QUESTIONS[id]) {
      const fb = STATIC_FALLBACK_QUESTIONS[id];
      resolvedMap.set(id, {
        id,
        exam_origin_tag: "UPSC CSE Practice",
        subject_category: fb.subject,
        difficulty_level: "medium",
        question_text: fb.questionText,
        options_matrix: fb.options,
        conceptual_explanation: fb.explanation,
        ai_insights: fb.explanation,
        is_generated: true,
      });
      continue;
    }

    if (id.startsWith("db_")) {
      const poolItem = getPoolItem(id);
      if (poolItem) {
        resolvedMap.set(id, {
          id,
          exam_origin_tag: `UPSC CSE ${poolItem.year} Prelims`,
          subject_category: poolItem.subject || "General Studies",
          difficulty_level: "medium",
          question_text: String(poolItem.stem || "").trim(),
          options_matrix: normalizeOptions(poolItem.options),
          conceptual_explanation: normalizeExplanation(poolItem.explanation),
          ai_insights: normalizeExplanation(poolItem.explanation),
          is_generated: false,
        });
        continue;
      }
      const stripped = id.slice(3);
      if (UUID_RE.test(stripped)) {
        staticUuidIds.push(stripped);
        staticDbAliasToRequested.set(stripped.toLowerCase(), id);
      }
      continue;
    }

    if (id.startsWith("pyq_")) {
      const rawPyqId = id.slice(4);
      try {
        const pyq = getPYQById(rawPyqId);
        if (pyq) {
          resolvedMap.set(id, {
            id,
            exam_origin_tag: pyq.year ? `UPSC CSE ${pyq.year} Prelims` : "UPSC Prelims PYQ",
            subject_category: pyq.subject || "General Studies",
            difficulty_level: "medium",
            question_text: String(pyq.stem || "").trim(),
            options_matrix: normalizeOptions(pyq.options),
            conceptual_explanation: normalizeExplanation(pyq.trapAnalysis),
            ai_insights: normalizeExplanation(pyq.trapAnalysis),
            is_generated: false,
          });
        }
      } catch (err) {
        console.warn("[mistakes] PYQ resolution failed:", rawPyqId, err);
      }
      continue;
    }

    if (id.startsWith("ca_")) {
      const rawCaId = id.slice(3);
      if (UUID_RE.test(rawCaId)) {
        caRawIds.push(rawCaId);
      }
      continue;
    }

    if (UUID_RE.test(id)) {
      staticUuidIds.push(id);
    }
  }

  // 1. static_questions
  if (staticUuidIds.length > 0 && supabase) {
    try {
      const { data: staticData, error: staticErr } = await fetchChunkedByIds(
        () =>
          supabase
            .from("static_questions")
            .select(
              "id, exam_origin_tag, subject_category, difficulty_level, question_text, options_matrix, ai_insights, conceptual_explanation, is_generated, created_at"
            ),
        staticUuidIds
      );
      if (staticErr) {
        console.warn("[mistakes] static_questions lookup failed:", staticErr);
      } else {
        for (const row of staticData || []) {
          const rowId = String(row.id);
          const requestedId = staticDbAliasToRequested.get(rowId.toLowerCase()) || rowId;
          resolvedMap.set(requestedId, {
            id: requestedId,
            exam_origin_tag: row.exam_origin_tag || "UPSC CSE Practice",
            subject_category: row.subject_category || "General Studies",
            difficulty_level: row.difficulty_level || "medium",
            question_text: String(row.question_text || "").trim(),
            options_matrix: normalizeOptions(row.options_matrix),
            conceptual_explanation: normalizeExplanation(row.conceptual_explanation),
            ai_insights: row.ai_insights ?? null,
            is_generated: Boolean(row.is_generated),
            created_at: row.created_at ?? null,
          });
        }
      }
    } catch (err) {
      console.warn("[mistakes] static_questions exception:", err);
    }
  }

  // 2. current_affairs_mcqs (`ca_*`) — safely skip missing IDs without failing
  if (caRawIds.length > 0 && supabase) {
    try {
      const { data: caData, error: caErr } = await fetchChunkedByIds(
        () =>
          supabase
            .from("current_affairs_mcqs")
            .select("id, headline, question, options, explanation, subject, edition_date, created_at"),
        caRawIds
      );
      if (caErr) {
        console.warn("[mistakes] current_affairs_mcqs lookup failed:", caErr);
      } else {
        for (const row of caData || []) {
          const id = `ca_${row.id}`;
          resolvedMap.set(id, {
            id,
            exam_origin_tag: row.headline
              ? `Daily Intelligence (${row.edition_date || "Today"})`
              : `Daily Current Affairs (${row.edition_date || "Today"})`,
            subject_category: row.subject || "Current Affairs",
            difficulty_level: "intermediate",
            question_text: String(row.question || "").trim(),
            options_matrix: normalizeOptions(row.options),
            conceptual_explanation: normalizeExplanation(row.explanation),
            ai_insights: normalizeExplanation(row.explanation),
            is_generated: true,
            created_at: row.created_at ?? null,
          });
        }
      }
    } catch (err) {
      console.warn("[mistakes] current_affairs_mcqs exception:", err);
    }
  }

  // Preserve original requested ordering
  const ordered: ResolvedTrainingQuestion[] = [];
  for (const id of uniqueIds) {
    const resolved = resolvedMap.get(id);
    if (resolved) ordered.push(resolved);
  }
  return ordered;
}

export interface MistakesHandlerDeps {
  getSupabase?: () => any;
}

export function createMistakesHandler(deps: MistakesHandlerDeps = {}) {
  const getSupabase = deps.getSupabase ?? defaultGetSupabase;

  return async function handler(req: any, res: any) {
    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    res.setHeader("Cache-Control", "no-store");

    const authHeader = req.headers?.["authorization"] || req.headers?.["Authorization"] || "";
    const token = String(authHeader).replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return res.status(401).json({
        error: "UNAUTHORIZED",
        message: "Sign in to view your mistake notebook.",
      });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return res.status(503).json({
        error: "SERVICE_UNAVAILABLE",
        message: "Mistake notebook database unavailable.",
      });
    }

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) {
      return res.status(401).json({
        error: "UNAUTHORIZED",
        message: "Invalid or expired token.",
      });
    }

    try {
      const { mistakes: unresolved, error: attemptsError } = await fetchUnresolvedMistakesForUser(
        supabase,
        user.id
      );

      if (attemptsError) {
        console.error("[mistakes] Failed to load question attempts:", attemptsError);
        return res.status(500).json({ error: "Failed to load your mistake notebook." });
      }

      if (unresolved.length === 0) {
        return res.status(200).json({
          totalCount: 0,
          subjects: [],
          mistakes: [],
        });
      }

      const hydratedMap = await hydrateQuestions(
        supabase,
        unresolved.map((m) => m.questionId),
        { strictDb: false }
      );

      const allItems: MistakeItem[] = unresolved.map((m) => {
        const hydrated = hydratedMap.get(m.questionId) ?? hydratedMap.get(m.canonicalId);
        if (!hydrated) {
          return {
            questionId: m.questionId,
            questionText: null,
            options: {},
            subject: m.fallbackSubject,
            mistakeCount: m.mistakeCount,
            lastMissedAt: m.lastMissedAt,
            lastSelectedOption: m.lastSelectedOption,
            correctOption: null,
            explanation: null,
            unavailable: true,
          };
        }
        return {
          questionId: m.questionId,
          questionText: hydrated.questionText,
          options: hydrated.options,
          subject: hydrated.subject || m.fallbackSubject,
          mistakeCount: m.mistakeCount,
          lastMissedAt: m.lastMissedAt,
          lastSelectedOption: m.lastSelectedOption,
          correctOption: hydrated.correctOption || null,
          explanation: hydrated.explanation,
        };
      });

      const subjectCounts = new Map<string, number>();
      for (const item of allItems) {
        subjectCounts.set(item.subject, (subjectCounts.get(item.subject) ?? 0) + 1);
      }
      const subjects = Array.from(subjectCounts.entries())
        .map(([subject, count]) => ({ subject, count }))
        .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject));

      const rawSubjectFilter = typeof req.query?.subject === "string" ? req.query.subject.trim() : "";
      const filteredItems =
        rawSubjectFilter && rawSubjectFilter.toLowerCase() !== "all"
          ? allItems.filter((item) => item.subject.toLowerCase() === rawSubjectFilter.toLowerCase())
          : allItems;

      return res.status(200).json({
        totalCount: allItems.length,
        subjects,
        mistakes: filteredItems,
      });
    } catch (err: any) {
      console.error("[mistakes] Unexpected error:", err);
      return res.status(500).json({ error: err?.message || "An unexpected error occurred." });
    }
  };
}

export default createMistakesHandler();

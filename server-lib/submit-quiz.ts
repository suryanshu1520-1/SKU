import { createClient } from "@supabase/supabase-js";
import {
  type CanonicalKeyStatus,
  type CanonicalPYQRecord,
  type UpperOptionKey,
} from "./qbank/adapter.js";
import {
  buildReviewItem,
  hydrateQuestions,
  type ReviewItem,
  type ReviewVerdict,
} from "./review-hydration.js";
import { visitorKey } from "./visitor-ip.js";

export interface GradingEntry {
  correct_option: string | null;
  accepted_keys?: UpperOptionKey[] | null;
  key_status: CanonicalKeyStatus;
  scored: boolean;
  subject_category: string;
  primary_operator?: string;
}

/**
 * Pure canonical PYQ grading key resolver.
 * Rule 1: Never substitutes 'C' or any fallback letter when an official-final
 * key is absent, empty, withdrawn, or unverified.
 */
export function resolveCanonicalPyqGradingEntry(
  record: CanonicalPYQRecord | null
): GradingEntry {
  if (!record) {
    return {
      correct_option: null,
      accepted_keys: null,
      key_status: 'key_unavailable',
      scored: false,
      subject_category: 'General Studies',
    };
  }

  if (record.key_authority === 'withdrawn' || record.key_status === 'withdrawn') {
    return {
      correct_option: null,
      accepted_keys: null,
      key_status: 'withdrawn',
      scored: false,
      subject_category: record.topic || 'General Studies',
    };
  }

  if (
    record.eligibility.scored === true &&
    record.key_authority === 'official-final' &&
    record.key_status === 'verified' &&
    record.correct_option !== null
  ) {
    return {
      correct_option: record.correct_option,
      accepted_keys: record.accepted_keys,
      key_status: 'verified',
      scored: true,
      subject_category: record.topic || 'General Studies',
    };
  }

  return {
    correct_option: null,
    accepted_keys: null,
    key_status: 'key_unavailable',
    scored: false,
    subject_category: record.topic || 'General Studies',
  };
}

/**
 * Grades a single selected option against a resolved GradingEntry.
 * Unscored / key_unavailable / withdrawn items return `isCorrect: null`
 * and `excludedFromScore: true` so they never corrupt scored accuracy.
 */
export function gradeSingleAttempt(
  entry: GradingEntry | undefined,
  selected: string | null,
  isTimeout: boolean
): {
  isCorrect: boolean | null;
  excludedFromScore: boolean;
  key_status: CanonicalKeyStatus;
  correct_option: string | null;
} {
  if (!entry || !entry.scored || !entry.correct_option) {
    return {
      isCorrect: null,
      excludedFromScore: true,
      key_status: entry?.key_status ?? 'key_unavailable',
      correct_option: null,
    };
  }

  if (!selected || (isTimeout && !selected)) {
    return {
      isCorrect: null,
      excludedFromScore: false,
      key_status: 'verified',
      correct_option: entry.correct_option,
    };
  }

  const normalizedSelected = selected.trim().toUpperCase();
  const normalizedCorrect = entry.correct_option.trim().toUpperCase();
  const accepted =
    Array.isArray(entry.accepted_keys) && entry.accepted_keys.length >= 2
      ? entry.accepted_keys.map((k) => k.toUpperCase())
      : [normalizedCorrect];

  return {
    isCorrect: accepted.includes(normalizedSelected),
    excludedFromScore: false,
    key_status: 'verified',
    correct_option: normalizedCorrect,
  };
}

function cleanEnvValue(val: any): string {
  if (typeof val !== 'string') return '';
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
  const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawSupabaseUrl || !rawServiceKey) return null;
  return createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawServiceKey));
}

interface AnswerMap {
  [questionId: string]: string;
}

interface TimeoutMap {
  [questionId: string]: boolean;
}

interface TimeSpentMap {
  [questionId: string]: number;
}

interface QuestionRef {
  id: string | number;
  subject_category?: string;
  correct_option?: string;
}

interface SubjectStats {
  [subject: string]: { correct: number; total: number };
}

interface SubmitPayload {
  userId?: string;
  /** One id per attempt. It becomes the session's own id, so sending a test twice cannot record it twice. */
  clientAttemptId?: string;
  answers: AnswerMap;
  timeouts?: TimeoutMap;
  timeSpentMap?: TimeSpentMap;
  questions: QuestionRef[];
  subjectStats?: SubjectStats;
  totalTimeSeconds?: number;
  isRanked?: boolean;
  fiftyFiftyCalls?: Record<string, boolean>;
  eliminatedOptions?: Record<string, string[]>;
}

const MAX_QUESTIONS_PER_SUBMISSION = 100;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Counts guest submissions per visitor, so nobody can use guest marking to read the answer keys out in bulk. */
export class GuestRateLimiter {
  private hits = new Map<string, number[]>();

  constructor(private readonly windowMs = 15 * 60 * 1000, private readonly maxRequests = 10) {}

  check(visitor: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(visitor) || []).filter((at) => at > cutoff);
    const allowed = recent.length < this.maxRequests;
    if (allowed) recent.push(now);
    this.hits.set(visitor, recent);

    // Forget visitors whose window has passed once the list grows long.
    if (this.hits.size > 2000) {
      for (const [key, times] of this.hits) {
        if (times[times.length - 1] <= cutoff) this.hits.delete(key);
      }
    }

    return { allowed, retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((recent[0] + this.windowMs - now) / 1000)) };
  }
}

interface AttemptRow {
  question_id: string;
  selected_option: string | null;
  is_correct: boolean | null;
  time_spent_seconds: number;
  subject_category: string | null;
}

/** Marks every answer against the stored keys. Nothing the browser says about right or wrong is used. */
async function gradeSubmission(supabase: any, payload: SubmitPayload) {
  const questionMap = await hydrateQuestions(
    supabase,
    payload.questions.map((q) => q.id),
    { strictDb: true }
  );

  const stats = {
    correct: 0,
    incorrect: 0,
    unattempted: 0,
    totalTimeSeconds: 0,
    subjectStats: {} as SubjectStats,
  };
  const attemptRows: AttemptRow[] = [];
  const reviewItems: ReviewItem[] = [];

  for (const q of payload.questions) {
    const qId = String(q.id);
    const dbQ = questionMap.get(qId);
    const rawSelected = payload.answers[qId];
    const selected = rawSelected ? String(rawSelected).trim().toUpperCase() : null;
    // A past paper runs on one clock, so a single question may take longer than a drill's minute.
    const longest = qId.startsWith('pyq_') ? 7200 : 60;
    const timeSpent = Math.min(longest, Math.max(0, Number(payload.timeSpentMap?.[qId]) || 0));
    const subject = dbQ?.subject || q.subject_category || 'CORE';
    const correctOpt = dbQ?.correctOption?.trim().toUpperCase() || '';
    const isUnscoredReference = dbQ?.scored === false;

    stats.totalTimeSeconds += timeSpent;

    let verdict: ReviewVerdict = 'blank';
    if (isUnscoredReference) {
      // Reference-only / key_unavailable / withdrawn items are excluded from scored accuracy.
      verdict = 'blank';
    } else {
      const subjectScore = (stats.subjectStats[subject] ??= { correct: 0, total: 0 });
      subjectScore.total += 1;

      const accepted =
        Array.isArray(dbQ?.acceptedKeys) && dbQ.acceptedKeys.length >= 2
          ? dbQ.acceptedKeys.map((k) => k.trim().toUpperCase())
          : correctOpt
            ? [correctOpt]
            : [];

      if (!selected) {
        stats.unattempted += 1;
      } else if (accepted.includes(selected)) {
        stats.correct += 1;
        subjectScore.correct += 1;
        verdict = 'correct';
      } else {
        stats.incorrect += 1;
        verdict = 'wrong';
      }
    }

    attemptRows.push({
      question_id: qId,
      selected_option: selected,
      is_correct: verdict === 'blank' ? null : verdict === 'correct',
      time_spent_seconds: timeSpent,
      subject_category: subject,
    });
    reviewItems.push(
      buildReviewItem({
        questionId: qId,
        hydrated: dbQ,
        selectedOption: selected,
        verdict,
        timeSpentSeconds: timeSpent,
        fallbackSubject: subject,
      })
    );
  }

  return { stats, attemptRows, reviewItems, questionMap };
}

export interface SubmitQuizHandlerDeps {
  getSupabase?: () => any;
  guestRateLimiter?: GuestRateLimiter;
}

export function createSubmitQuizHandler(deps: SubmitQuizHandlerDeps = {}) {
  const getSupabase = deps.getSupabase ?? defaultGetSupabase;
  const guestRateLimiter = deps.guestRateLimiter ?? new GuestRateLimiter();

  return async function handler(req: any, res: any) {
  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = String(req.headers['authorization'] || '').replace(/^Bearer\s+/i, '').trim();

  const supabase = getSupabase();
  if (!supabase) {
    return res.status(503).json({ error: "SERVICE_UNAVAILABLE", message: "Evaluation service database unavailable." });
  }

  const payload: SubmitPayload = req.body || {};
  const invalid = () => {
    if (!Array.isArray(payload.questions) || payload.questions.length === 0 || !payload.answers) {
      return { error: "Missing required fields: questions, answers" };
    }
    if (payload.questions.length > MAX_QUESTIONS_PER_SUBMISSION) {
      return { error: `Too many questions in one test (the most is ${MAX_QUESTIONS_PER_SUBMISSION}).` };
    }
    return null;
  };

  // A guest's test is marked but never saved. They get totals only, not the answer keys.
  if (!token) {
    const rate = guestRateLimiter.check(visitorKey(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      return res.status(429).json({
        error: "RATE_LIMITED",
        message: "That is a lot of tests in a short time. Wait a few minutes, or sign in to carry on.",
        retryAfterSeconds: rate.retryAfterSeconds,
      });
    }
    const problem = invalid();
    if (problem) return res.status(400).json(problem);

    try {
      const { stats } = await gradeSubmission(supabase, payload);
      return res.status(200).json({ sessionId: null, guest: true, percentile: 0, stats });
    } catch (err) {
      console.error("GUEST GRADING ERROR:", err);
      return res.status(500).json({ error: "Failed to verify questions against database." });
    }
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid or expired token." });
  }

  try {
    const problem = invalid();
    if (problem) return res.status(400).json(problem);

    // The signed-in user, never the one named in the request.
    const userId: string = user.id;
    const isRanked = payload.isRanked !== undefined ? payload.isRanked : true;
    const kind = isRanked ? 'drill' : 'practice';
    const table = isRanked ? 'quiz_sessions' : 'training_sessions';

    let graded: Awaited<ReturnType<typeof gradeSubmission>>;
    try {
      graded = await gradeSubmission(supabase, payload);
    } catch (hydrateErr) {
      console.error("DB Error hydrating questions:", hydrateErr);
      return res.status(500).json({ error: "Failed to verify questions against database." });
    }
    const { stats, attemptRows, reviewItems, questionMap } = graded;

    // Percentile comes before the insert, so this session is not compared with itself.
    let percentile = 0;
    if (isRanked) {
      const { data: pData, error: pError } = await supabase.rpc('get_user_percentile', {
        target_score: stats.correct,
      });
      if (!pError && pData !== null) {
        percentile = Number(pData);
      } else {
        console.warn("Percentile fetch warning (expected on first session):", pError);
      }
    }

    const attemptId = UUID_RE.test(String(payload.clientAttemptId || '')) ? String(payload.clientAttemptId).toLowerCase() : null;
    const { data: session, error: sessionError } = await supabase
      .from(table)
      .insert({
        ...(attemptId ? { id: attemptId } : {}),
        user_id: userId,
        correct_count: stats.correct,
        incorrect_count: stats.incorrect,
        unattempted_count: stats.unattempted,
        total_time_seconds: stats.totalTimeSeconds,
        subject_stats: stats.subjectStats,
        ...(isRanked ? { percentile, is_ranked: true } : {}),
      })
      .select('id')
      .single();

    const saveAttempts = (sessionId: string) =>
      supabase.from('question_attempts').insert(attemptRows.map((row) => ({ session_id: sessionId, user_id: userId, ...row })));

    if (sessionError) {
      // 23505: this attempt is already saved, so the browser is sending it again. Answer with what was saved.
      if (sessionError.code === '23505' && attemptId) {
        const { data: saved } = await supabase.from(table).select('*').eq('id', attemptId).eq('user_id', userId).maybeSingle();
        if (saved) {
          // The first try may have stopped between the session and its answers. Fill them in once.
          const { data: savedAttempts, error: lookupError } = await supabase
            .from('question_attempts')
            .select('id')
            .eq('session_id', attemptId)
            .eq('user_id', userId)
            .limit(1);
          if (!lookupError && (savedAttempts || []).length === 0) {
            const { error: attemptsError } = await saveAttempts(attemptId);
            if (attemptsError) console.error("CRITICAL SUBMISSION DB ERROR:", attemptsError);
          }
          return res.status(200).json({
            sessionId: attemptId,
            kind,
            alreadySaved: true,
            percentile: isRanked ? Number(saved.percentile || 0) : 0,
            stats: {
              correct: Number(saved.correct_count || 0),
              incorrect: Number(saved.incorrect_count || 0),
              unattempted: Number(saved.unattempted_count || 0),
              totalTimeSeconds: Number(saved.total_time_seconds || 0),
              subjectStats: saved.subject_stats || {},
            },
          });
        }
      }
      console.error("CRITICAL SUBMISSION DB ERROR:", sessionError);
      return res.status(500).json({ error: "Database error", details: sessionError.message });
    }
    const sessionId: string = session.id;

    // The answers belong to quiz_sessions or training_sessions, so there is no foreign key between them.
    const { error: attemptsError } = await saveAttempts(sessionId);
    if (attemptsError) {
      console.error("CRITICAL SUBMISSION DB ERROR:", attemptsError);
      return res.status(500).json({ error: "Database error", details: attemptsError.message });
    }

    // Count a ranked drill against the user's profile
    if (isRanked) {
      const { error: rpcError } = await supabase.rpc('increment_vanguard_count', {
        user_id_param: userId,
      });
      if (rpcError) {
        console.error("Failed to increment vanguard limit, but saving quiz anyway:", rpcError);
      }
    }

    // Record Examiner Psyche Telemetry & 50:50 calls into user_psyche_telemetry
    try {
      const psycheRows: any[] = [];
      for (const q of payload.questions) {
        const qId = String(q.id);
        const dbQ = questionMap.get(qId);
        const selected = payload.answers[q.id] || payload.answers[String(q.id)] || null;
        if (!selected || !dbQ?.primaryOperator || dbQ.scored === false || !dbQ.correctOption) continue;

        const correctOpt = dbQ.correctOption.trim();
        const isCorrect = selected.toUpperCase() === correctOpt.toUpperCase();
        const marksDelta = isCorrect ? 2.0 : -0.66;
        const eliminated = payload.eliminatedOptions?.[qId] || payload.eliminatedOptions?.[String(q.id)] || [];
        const is5050 = !!payload.fiftyFiftyCalls?.[qId] || eliminated.length === 2;
        const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap?.[q.id] || payload.timeSpentMap?.[String(q.id)] || 0));

        psycheRows.push({
          user_id: userId,
          question_id: qId,
          node_id: dbQ.nodeId || 'NODE-GS2-001',
          operator_tested: dbQ.primaryOperator,
          selected_option: selected.toLowerCase(),
          official_key: correctOpt.toLowerCase(),
          is_correct: isCorrect,
          marks_delta: marksDelta,
          is_50_50_call: is5050,
          eliminated_options: eliminated,
          response_ms: timeSpent * 1000,
        });
      }

      if (psycheRows.length > 0) {
        const { error: psycheError } = await supabase
          .from('user_psyche_telemetry')
          .insert(psycheRows);
        if (psycheError) {
          console.warn('Non-fatal: Failed to record user psyche telemetry:', psycheError);
        }
      }
    } catch (psycheCatch) {
      console.warn('Non-fatal exception recording psyche telemetry:', psycheCatch);
    }

    return res.status(200).json({ sessionId, kind, percentile, stats, reviewItems });
  } catch (err: any) {
    console.error("CRITICAL SUBMISSION DB ERROR:", err);
    return res.status(500).json({ error: err.message || "An unexpected error occurred." });
  }
  };
}

export default createSubmitQuizHandler();

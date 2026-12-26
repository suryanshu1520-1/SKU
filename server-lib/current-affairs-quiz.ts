import { createClient } from "@supabase/supabase-js";
import { queryMasterPYQs } from "./analytics/pyq_explorer.js";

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

let _supabaseAnon: any = null;
function getSupabaseAnon() {
  if (!_supabaseAnon) {
    const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const rawSupabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    if (!rawSupabaseUrl || !rawSupabaseAnonKey) {
      throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase URL or Anon Key missing.");
    }
    _supabaseAnon = createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawSupabaseAnonKey));
  }
  return _supabaseAnon;
}

export interface SanitizedArenaQuestion {
  id: string;
  exam_origin_tag: string;
  subject_category: string;
  difficulty_level: string;
  question_text: string;
  options_matrix: Record<string, string>;
  conceptual_explanation: string;
  is_generated: boolean;
  created_at?: string;
  affair_url?: string;
  headline?: string;
  edition_date?: string;
  source_kind?: "article_mcq" | "edition_mcq" | "topic_static" | "topic_pyq" | "current_affairs_mcq";
}

export interface CurrentAffairsQuizResponse {
  questions: SanitizedArenaQuestion[];
  meta: {
    mode: "article_first" | "article" | "edition" | "topic";
    hasArticleMcq: boolean;
    articleMcqId: string | null;
    editionDate: string | null;
    nodeId: string | null;
    total: number;
  };
}

export interface NodeResolution {
  isCurrentAffairs: boolean;
  staticSubjects: string[];
  pyqSubject?: string;
  pyqQuery?: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OPTION_KEYS = ["A", "B", "C", "D"] as const;

/**
 * Strips all answer-key fields from an outgoing question object so correct_index
 * or correct_option can never leak before an answer is submitted.
 */
export function sanitizeQuizQuestion<T extends Record<string, any>>(raw: T): SanitizedArenaQuestion {
  const {
    correct_index: _ci,
    correct_option: _co,
    correctKey: _ck,
    official_key: _ok,
    ai_insights: _ai,
    ...rest
  } = raw;
  return rest as unknown as SanitizedArenaQuestion;
}

/**
 * Converts a `current_affairs_mcqs` DB row into a sanitized Arena Question payload.
 * Intentionally omits `correct_index` and `ai_insights` so grading always routes
 * through `POST /api/explanation`.
 */
export function formatCurrentAffairsMcqRow(
  row: Record<string, any>,
  sourceKind: "article_mcq" | "edition_mcq" | "current_affairs_mcq" = "current_affairs_mcq",
): SanitizedArenaQuestion {
  const matrix: Record<string, string> = {};
  if (Array.isArray(row.options)) {
    row.options.forEach((opt: unknown, idx: number) => {
      const key = OPTION_KEYS[idx];
      if (key && typeof opt === "string") {
        matrix[key] = opt;
      }
    });
  } else if (row.options && typeof row.options === "object") {
    for (const key of OPTION_KEYS) {
      if (typeof row.options[key] === "string") {
        matrix[key] = row.options[key];
      }
    }
  }

  const editionDate = typeof row.edition_date === "string" && row.edition_date ? row.edition_date : undefined;
  const originTag =
    sourceKind === "article_mcq"
      ? `This Brief${editionDate ? ` (${editionDate})` : ""}`
      : sourceKind === "edition_mcq"
        ? `Daily Edition${editionDate ? ` (${editionDate})` : ""}`
        : `Daily Intelligence (${editionDate || "Today"})`;

  const rawId = String(row.id ?? "");
  const prefixedId = rawId.startsWith("ca_") ? rawId : `ca_${rawId}`;

  return sanitizeQuizQuestion({
    id: prefixedId,
    exam_origin_tag: originTag,
    subject_category: row.subject || "Current Affairs",
    difficulty_level: "intermediate",
    question_text: row.question || "",
    options_matrix: matrix,
    conceptual_explanation: "",
    is_generated: true,
    created_at: row.created_at,
    affair_url: row.affair_url || undefined,
    headline: row.headline || undefined,
    edition_date: editionDate,
    source_kind: sourceKind,
  });
}

/**
 * Resolves a syllabus `nodeId` (e.g. `GS3.ECO.BANKING`, `GS2.POL`, `CURRENT_AFFAIRS`)
 * and optional human-readable `subject` into static_questions categories + PYQ query.
 */
export function resolveSyllabusNodeTarget(nodeId?: string, subject?: string): NodeResolution {
  const normalizedNode = (nodeId || "").trim().toUpperCase();
  const normalizedSubject = (subject || "").trim().toLowerCase();

  if (
    !normalizedNode &&
    (!normalizedSubject || normalizedSubject.includes("current_affairs") || normalizedSubject.includes("current affairs"))
  ) {
    return { isCurrentAffairs: true, staticSubjects: [] };
  }

  if (normalizedNode === "CURRENT_AFFAIRS" || normalizedNode === "CA") {
    return { isCurrentAffairs: true, staticSubjects: [] };
  }

  // Exact/prefix syllabus taxonomy resolution (matches src/lib/article-classification.ts)
  if (normalizedNode.startsWith("GS1.CUL")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Art and Culture", "Ancient and Medieval Indian History"],
      pyqSubject: "Art and Culture",
    };
  }
  if (normalizedNode.startsWith("GS1.HIS")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Modern Indian History", "Ancient and Medieval Indian History", "History", "Art and Culture"],
      pyqSubject: "History",
    };
  }
  if (normalizedNode.startsWith("GS1.GEO")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Geography", "Geography & Agriculture"],
      pyqSubject: "Geography",
    };
  }
  if (normalizedNode.startsWith("GS1")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: [
        "Ancient and Medieval Indian History",
        "Modern Indian History",
        "Art and Culture",
        "Geography",
        "History",
        "Geography & Agriculture",
      ],
      pyqSubject: "History",
    };
  }
  if (normalizedNode.startsWith("GS2.IR")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["World Affairs (International Relations)", "Indian Polity & Governance"],
      pyqSubject: "International Relations",
    };
  }
  if (normalizedNode.startsWith("GS2.POL") || normalizedNode.startsWith("GS2.GOV") || normalizedNode.startsWith("GS2.SOCJ") || normalizedNode.startsWith("GS2")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Indian Polity", "Indian Polity & Governance", "Polity"],
      pyqSubject: "Polity",
    };
  }
  if (normalizedNode.startsWith("GS3.ECO.BANKING")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Indian Economy", "Economics"],
      pyqSubject: "Economy",
      pyqQuery: "RBI banking monetary",
    };
  }
  if (normalizedNode.startsWith("GS3.ECO.TRADE")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Indian Economy", "Economics"],
      pyqSubject: "Economy",
      pyqQuery: "trade export",
    };
  }
  if (normalizedNode.startsWith("GS3.ECO")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Indian Economy", "Economics"],
      pyqSubject: "Economy",
    };
  }
  if (normalizedNode.startsWith("GS3.AGRI")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Geography & Agriculture", "Indian Economy", "Environment & Ecology"],
      pyqSubject: "Geography",
      pyqQuery: "agriculture crop",
    };
  }
  if (normalizedNode.startsWith("GS3.ENV") || normalizedNode.startsWith("GS3.DIS")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Environment", "Environment & Ecology"],
      pyqSubject: "Environment",
    };
  }
  if (normalizedNode.startsWith("GS3.SCI") || normalizedNode.startsWith("GS3.SEC")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Science and Technology", "Science & Technology"],
      pyqSubject: "Science",
    };
  }
  if (normalizedNode.startsWith("GS3")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: [
        "Indian Economy",
        "Economics",
        "Environment",
        "Environment & Ecology",
        "Science and Technology",
        "Science & Technology",
      ],
      pyqSubject: "Economy",
    };
  }
  if (normalizedNode.startsWith("GS4")) {
    return {
      isCurrentAffairs: false,
      staticSubjects: ["Indian Polity & Governance", "Indian Polity"],
      pyqSubject: "Polity",
    };
  }

  // Fallback keyword mapping on free-form subject/nodeId
  const combined = `${normalizedNode.toLowerCase()} ${normalizedSubject}`;
  if (combined.includes("polity") || combined.includes("constitution") || combined.includes("governance") || combined.includes("judiciary")) {
    return { isCurrentAffairs: false, staticSubjects: ["Indian Polity", "Indian Polity & Governance", "Polity"], pyqSubject: "Polity" };
  }
  if (combined.includes("economy") || combined.includes("banking") || combined.includes("fiscal") || combined.includes("trade")) {
    return { isCurrentAffairs: false, staticSubjects: ["Indian Economy", "Economics"], pyqSubject: "Economy" };
  }
  if (combined.includes("environment") || combined.includes("ecology") || combined.includes("climate") || combined.includes("energy")) {
    return { isCurrentAffairs: false, staticSubjects: ["Environment", "Environment & Ecology"], pyqSubject: "Environment" };
  }
  if (combined.includes("science") || combined.includes("space") || combined.includes("tech") || combined.includes("defence") || combined.includes("security")) {
    return { isCurrentAffairs: false, staticSubjects: ["Science and Technology", "Science & Technology"], pyqSubject: "Science" };
  }
  if (combined.includes("history") || combined.includes("culture") || combined.includes("heritage")) {
    return { isCurrentAffairs: false, staticSubjects: ["Modern Indian History", "Ancient and Medieval Indian History", "Art and Culture", "History"], pyqSubject: "History" };
  }
  if (combined.includes("geography") || combined.includes("agriculture")) {
    return { isCurrentAffairs: false, staticSubjects: ["Geography", "Geography & Agriculture"], pyqSubject: "Geography" };
  }
  if (combined.includes("international") || combined.includes("diplomacy")) {
    return { isCurrentAffairs: false, staticSubjects: ["World Affairs (International Relations)"], pyqSubject: "International Relations" };
  }

  return { isCurrentAffairs: true, staticSubjects: [] };
}

/**
 * Composes an article-first question list:
 * - If `articleMcq` is present, it is ALWAYS placed at index 0 (Question 1).
 * - Remaining slots up to `count` are filled with deduplicated topic questions.
 */
export function composeArticleFirstQuestions(
  articleMcq: SanitizedArenaQuestion | null,
  topicQuestions: SanitizedArenaQuestion[],
  count: number,
): SanitizedArenaQuestion[] {
  const seen = new Set<string>();
  const result: SanitizedArenaQuestion[] = [];

  if (articleMcq) {
    const sanitized = sanitizeQuizQuestion(articleMcq);
    seen.add(sanitized.id);
    result.push(sanitized);
  }

  for (const q of topicQuestions) {
    if (result.length >= count) break;
    const sanitized = sanitizeQuizQuestion(q);
    if (seen.has(sanitized.id)) continue;
    seen.add(sanitized.id);
    result.push(sanitized);
  }

  return result;
}

export interface CurrentAffairsQuizDeps {
  getSupabase?: () => any;
  queryPyqs?: typeof queryMasterPYQs;
}

const CA_SAFE_COLUMNS = "id, affair_url, headline, question, options, subject, edition_date, created_at";
const STATIC_SAFE_COLUMNS =
  "id, exam_origin_tag, subject_category, difficulty_level, question_text, options_matrix, conceptual_explanation, is_generated, created_at";

async function lookupArticleMcq(
  supabase: any,
  affairUrl?: string,
  headline?: string,
): Promise<SanitizedArenaQuestion | null> {
  // Exact lookup by affair_url first, then exact headline fallback.
  // Strict rule (bot-renderer.ts:L244-L249): never attach an unrelated recent MCQ.
  if (affairUrl) {
    const { data, error } = await supabase
      .from("current_affairs_mcqs")
      .select(CA_SAFE_COLUMNS)
      .eq("affair_url", affairUrl)
      .limit(1)
      .maybeSingle();
    if (!error && data) {
      return formatCurrentAffairsMcqRow(data, "article_mcq");
    }
  }

  if (headline) {
    const { data, error } = await supabase
      .from("current_affairs_mcqs")
      .select(CA_SAFE_COLUMNS)
      .eq("headline", headline)
      .limit(1)
      .maybeSingle();
    if (!error && data) {
      return formatCurrentAffairsMcqRow(data, "article_mcq");
    }
  }

  return null;
}

async function fetchTopicSupplementQuestions(
  supabase: any,
  queryPyqs: typeof queryMasterPYQs,
  options: {
    nodeId?: string;
    subject?: string;
    examTrack: string;
    count: number;
    excludeId?: string;
  },
): Promise<SanitizedArenaQuestion[]> {
  if (options.count <= 0) return [];

  const resolution = resolveSyllabusNodeTarget(options.nodeId, options.subject);

  if (resolution.isCurrentAffairs) {
    const { data, error } = await supabase
      .from("current_affairs_mcqs")
      .select(CA_SAFE_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(Math.max(options.count + 2, 12));

    if (error || !data) return [];

    return (data as any[])
      .map((row) => formatCurrentAffairsMcqRow(row, "current_affairs_mcq"))
      .filter((q) => !options.excludeId || q.id !== options.excludeId)
      .slice(0, options.count);
  }

  let query = supabase.from("static_questions").select(STATIC_SAFE_COLUMNS);

  if (options.examTrack === "ssc") {
    query = query.ilike("exam_origin_tag", "SSC%");
  } else {
    query = query.not("exam_origin_tag", "ilike", "SSC%");
  }

  if (resolution.staticSubjects.length > 0) {
    query = query.in("subject_category", resolution.staticSubjects);
  }

  const { data } = await query.limit(Math.max(options.count * 3, 30));
  const staticList: SanitizedArenaQuestion[] = (data || []).map((row: any) =>
    sanitizeQuizQuestion({
      ...row,
      id: String(row.id),
      source_kind: "topic_static",
    }),
  );

  const combined: SanitizedArenaQuestion[] = [...staticList];

  if (combined.length < options.count && options.examTrack !== "ssc") {
    try {
      const pyqRes = queryPyqs({
        q: resolution.pyqQuery,
        subject: resolution.pyqSubject,
        limit: Math.max(options.count * 2, 20),
      });

      if (pyqRes?.data?.length) {
        const verifiedPyqs: SanitizedArenaQuestion[] = pyqRes.data
          .filter((p) => {
            if (!Array.isArray(p.options) || p.options.length < 4) return false;
            return !p.options.some((opt) => /^\([a-d]\)\s*Option\s+[A-D]$/i.test(opt.trim()));
          })
          .map((p) => {
            const matrix: Record<string, string> = {};
            p.options.forEach((opt, idx) => {
              const key = OPTION_KEYS[idx];
              if (key) matrix[key] = opt;
            });
            return sanitizeQuizQuestion({
              id: `pyq_${p.id}`,
              exam_origin_tag: `UPSC CSE ${p.year} Prelims`,
              subject_category: p.subject || "General Studies",
              difficulty_level: "intermediate",
              question_text: p.stem,
              options_matrix: matrix,
              conceptual_explanation: p.trapAnalysis || "",
              is_generated: false,
              source_kind: "topic_pyq",
            });
          });

        combined.push(...verifiedPyqs);
      }
    } catch (pyqErr) {
      console.warn("[current-affairs-quiz] PYQ supplement warning:", pyqErr);
    }
  }

  // Shuffle topic questions while keeping the article MCQ fixed at index 0 in the caller
  const shuffled = [...combined].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, options.count);
}

export function createCurrentAffairsQuizHandler(deps: CurrentAffairsQuizDeps = {}) {
  const resolveSupabase = deps.getSupabase || getSupabaseAnon;
  const resolvePyqs = deps.queryPyqs || queryMasterPYQs;

  return async function currentAffairsQuizHandler(req: any, res: any) {
    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    try {
      const affairUrl = typeof req.query?.affair_url === "string" ? req.query.affair_url.trim() : "";
      const headline = typeof req.query?.headline === "string" ? req.query.headline.trim() : "";
      const editionDate = typeof req.query?.edition_date === "string" ? req.query.edition_date.trim() : "";
      const nodeId = typeof req.query?.nodeId === "string" ? req.query.nodeId.trim() : "";
      const subject = typeof req.query?.subject === "string" ? req.query.subject.trim() : "";
      const examTrack = (typeof req.query?.examTrack === "string" ? req.query.examTrack : "upsc").toLowerCase();
      const requestedMode = typeof req.query?.mode === "string" ? req.query.mode.trim().toLowerCase() : "";
      const rawCount = parseInt((req.query?.count as string) || (req.query?.limit as string), 10);
      const count = Math.min(50, Math.max(1, Number.isFinite(rawCount) ? rawCount : 10));

      if (!affairUrl && !headline && !editionDate && !nodeId && !subject) {
        return res.status(400).json({
          error: "Provide at least one of affair_url, headline, edition_date, or nodeId.",
        });
      }

      if (editionDate && !DATE_RE.test(editionDate)) {
        return res.status(400).json({
          error: "Invalid edition_date format. Expected YYYY-MM-DD.",
        });
      }

      const supabase = resolveSupabase();

      // Mode 1: Date-scoped Daily Edition quiz (strictly filtered by edition_date)
      if (editionDate && (requestedMode === "edition" || (!affairUrl && !headline))) {
        const { data, error } = await supabase
          .from("current_affairs_mcqs")
          .select(CA_SAFE_COLUMNS)
          .eq("edition_date", editionDate)
          .order("created_at", { ascending: true })
          .limit(count);

        if (error) {
          console.error("[current-affairs-quiz] edition query failed:", error);
          return res.status(500).json({ error: error.message });
        }

        const questions = (data || []).map((row: any) => formatCurrentAffairsMcqRow(row, "edition_mcq"));
        const payload: CurrentAffairsQuizResponse = {
          questions,
          meta: {
            mode: "edition",
            hasArticleMcq: false,
            articleMcqId: null,
            editionDate,
            nodeId: nodeId || null,
            total: questions.length,
          },
        };
        return res.status(200).json(payload);
      }

      // Mode 2: Article-only or composite Article-first mode
      if (affairUrl || headline) {
        const articleMcq = await lookupArticleMcq(supabase, affairUrl || undefined, headline || undefined);

        if (requestedMode === "article") {
          const questions = articleMcq ? [articleMcq] : [];
          const payload: CurrentAffairsQuizResponse = {
            questions,
            meta: {
              mode: "article",
              hasArticleMcq: Boolean(articleMcq),
              articleMcqId: articleMcq?.id ?? null,
              editionDate: articleMcq?.edition_date ?? (editionDate || null),
              nodeId: nodeId || null,
              total: questions.length,
            },
          };
          return res.status(200).json(payload);
        }

        const remainingCount = articleMcq ? Math.max(0, count - 1) : count;
        const topicQuestions = await fetchTopicSupplementQuestions(supabase, resolvePyqs, {
          nodeId: nodeId || "CURRENT_AFFAIRS",
          subject,
          examTrack,
          count: remainingCount,
          excludeId: articleMcq?.id,
        });

        const questions = composeArticleFirstQuestions(articleMcq, topicQuestions, count);
        const payload: CurrentAffairsQuizResponse = {
          questions,
          meta: {
            mode: "article_first",
            hasArticleMcq: Boolean(articleMcq),
            articleMcqId: articleMcq?.id ?? null,
            editionDate: articleMcq?.edition_date ?? (editionDate || null),
            nodeId: nodeId || "CURRENT_AFFAIRS",
            total: questions.length,
          },
        };
        return res.status(200).json(payload);
      }

      // Mode 3: Syllabus nodeId / topic drill
      const topicQuestions = await fetchTopicSupplementQuestions(supabase, resolvePyqs, {
        nodeId: nodeId || "CURRENT_AFFAIRS",
        subject,
        examTrack,
        count,
      });

      const payload: CurrentAffairsQuizResponse = {
        questions: topicQuestions,
        meta: {
          mode: "topic",
          hasArticleMcq: false,
          articleMcqId: null,
          editionDate: null,
          nodeId: nodeId || "CURRENT_AFFAIRS",
          total: topicQuestions.length,
        },
      };
      return res.status(200).json(payload);
    } catch (err: any) {
      console.error("[current-affairs-quiz] exception:", err);
      return res.status(500).json({
        error: err?.message || "Failed to load current affairs quiz.",
      });
    }
  };
}

export default createCurrentAffairsQuizHandler();

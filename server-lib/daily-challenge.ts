import { createClient } from "@supabase/supabase-js";
import { getPYQById, loadSittingItems, type PYQItem } from "./analytics/pyq_explorer.js";

export const DAILY_CHALLENGE_COUNT = 8;
export const DAILY_CHALLENGE_SECONDS = 60;

export interface DailyChallengeQuestion {
  id: string;
  sourceType: "current_affairs" | "pyq";
  sourceLabel: string;
  headline: string;
  briefContext: string;
  agency: string | null;
  syllabus: {
    subject: string;
    paper?: string;
  };
  questionText: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  editionDate?: string;
  year?: number;
}

export interface DailyEditionPayload {
  editionDate: string;
  editionLabel: string;
  totalQuestions: number;
  secondsPerQuestion: number;
  counts: {
    currentAffairs: number;
    pyqFallback: number;
  };
  /** Set when the drill was opened from a brief: `matched` says whether question 1 is that brief's own. */
  brief?: { matched: boolean };
  questions: DailyChallengeQuestion[];
}

export interface RawCurrentAffairsMcqRow {
  id: string;
  affair_url?: string | null;
  headline?: string | null;
  question: string;
  options: string[] | Record<string, string>;
  subject?: string | null;
  edition_date?: string | null;
  created_at?: string | null;
}

export interface RawCurrentAffairsArticle {
  url: string;
  source?: string | null;
  ministry?: string | null;
  headline?: string | null;
  summary?: {
    tldr?: string;
    what?: string;
    bullets?: string[];
    revision_targets?: { nodal_body?: string };
    gs_paper?: string;
    paper?: string;
  } | null;
}

export interface DailyAnswerEvaluation {
  questionId: string;
  correctOption: "A" | "B" | "C" | "D";
  selectedOption: "A" | "B" | "C" | "D" | null;
  verdict: "correct" | "wrong" | "unattempted";
  isCorrect: boolean;
  marksDelta: number;
  explanation: string;
  primaryOperator: string | null;
}

const OPTION_KEYS = ["A", "B", "C", "D"] as const;
type OptionKey = (typeof OPTION_KEYS)[number];

const PLACEHOLDER_OPTION_RE = /^\(?[a-d]\)?\s*Option\s+[A-D]$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Everything the page may see before an answer is given. The key and the explanation stay on the server. */
export const DAILY_MCQ_COLUMNS = "id, affair_url, headline, question, options, subject, edition_date, created_at";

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

let _serviceClient: any = null;
function getSupabaseServiceClient(): any {
  if (_serviceClient) return _serviceClient;
  const rawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const rawKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawUrl || !rawKey) return null;
  _serviceClient = createClient(cleanEnvValue(rawUrl), cleanEnvValue(rawKey));
  return _serviceClient;
}

/**
 * Returns YYYY-MM-DD in India Standard Time (Asia/Kolkata, UTC+05:30).
 */
export function getISTDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function resolveEditionDate(requestedDate?: string, now: Date = new Date()): string {
  if (requestedDate && DATE_RE.test(requestedDate.trim())) {
    const parsed = new Date(`${requestedDate.trim()}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return requestedDate.trim();
    }
  }
  return getISTDateString(now);
}

export function formatEditionDateLabel(editionDate: string): string {
  const [y, m, d] = editionDate.split("-").map(Number);
  if (!y || !m || !d) return editionDate;
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utcDate);
}

/**
 * Deterministic 32-bit FNV-1a hash for stable daily rotation per calendar date.
 */
export function stableDailyHash(editionDate: string, id: string): number {
  const input = `${editionDate}::${id}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function normalizeOptions(raw: string[] | Record<string, string> | null | undefined): { A: string; B: string; C: string; D: string } | null {
  const out: Partial<Record<OptionKey, string>> = {};
  if (Array.isArray(raw)) {
    if (raw.length < 4) return null;
    OPTION_KEYS.forEach((key, idx) => {
      const val = typeof raw[idx] === "string" ? raw[idx].trim() : "";
      if (val) out[key] = val;
    });
  } else if (raw && typeof raw === "object") {
    for (const key of OPTION_KEYS) {
      const val = raw[key] ?? raw[key.toLowerCase()];
      if (typeof val === "string" && val.trim()) {
        out[key] = val.trim();
      }
    }
  } else {
    return null;
  }

  if (!out.A || !out.B || !out.C || !out.D) return null;
  if (OPTION_KEYS.some((k) => PLACEHOLDER_OPTION_RE.test(out[k]!))) return null;
  return { A: out.A, B: out.B, C: out.C, D: out.D };
}

function normalizeOptionKey(raw: unknown): OptionKey | null {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  if (upper === "A" || upper === "B" || upper === "C" || upper === "D") return upper;
  return null;
}

function extractBriefContext(article?: RawCurrentAffairsArticle | null, subject?: string | null): string {
  const summary = article?.summary;
  if (summary) {
    if (typeof summary.tldr === "string" && summary.tldr.trim()) {
      return summary.tldr.trim();
    }
    if (typeof summary.what === "string" && summary.what.trim()) {
      return summary.what.trim();
    }
    if (Array.isArray(summary.bullets) && summary.bullets.length > 0) {
      const joined = summary.bullets
        .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
        .slice(0, 2)
        .join(" ");
      if (joined) return joined;
    }
  }
  return subject
    ? `Daily current affairs question mapped to ${subject}.`
    : "Daily current affairs question drawn from today's policy brief.";
}

function isSpecificAgencyLabel(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  const cleaned = value.trim().replace(/[.!]+$/, "");
  if (/^(?:the\s+)?(?:government of india|goi|central government|union government|government|india|general policy|various ministries|multiple ministries|n\/?a|not (?:specified|available|applicable)|unknown|pib)$/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function inferExaminerOperator(text: string, extremeQualifiers?: string[]): string | null {
  const lower = (text || "").toLowerCase();
  const hasAgencyWord = /\b(ministry|department|nodal agency|statutory body|commission|board|authority|reserve bank|bureau|council)\b/i.test(lower);
  const hasAgencyRole = /\b(?:nodal (?:ministry|agency|body|department)|implementing (?:agency|body|ministry|department)|administered by|implemented by|anchored (?:under|by)|(?:comes|falls) under|under (?:the )?(?:ministry|department)|regulates?|oversees?|administers?)\b/i.test(lower);
  if (hasAgencyWord && hasAgencyRole) {
    return "PSY_01_INST_SWAP";
  }
  if ((extremeQualifiers && extremeQualifiers.length > 0) || /\b(only|all|never|none|always|solely|drastically|exclusively|mandatory|absolute)\b/i.test(lower)) {
    return "PSY_02_QUAL_POLARITY";
  }
  return null;
}

/** The question written for one brief, found by its link and then by its exact headline. Never a lookalike. */
export async function resolveBriefMcq(
  supabase: any,
  params: { articleId?: string; articleUrl?: string; headline?: string },
): Promise<RawCurrentAffairsMcqRow | null> {
  const articleId = params.articleId?.trim() || "";
  let url = params.articleUrl?.trim() || "";
  let headline = params.headline?.trim() || "";

  if (UUID_RE.test(articleId) && (!url || !headline)) {
    const { data } = await supabase.from("current_affairs").select("url, headline").eq("id", articleId).maybeSingle();
    url ||= String(data?.url || "").trim();
    headline ||= String(data?.headline || "").trim();
  }

  for (const [column, value] of [["affair_url", url], ["headline", headline]] as const) {
    if (!value) continue;
    const { data } = await supabase
      .from("current_affairs_mcqs")
      .select(DAILY_MCQ_COLUMNS)
      .eq(column, value)
      .limit(1)
      .maybeSingle();
    if (data) return data as RawCurrentAffairsMcqRow;
  }
  return null;
}

export function buildDailyEditionQuestions(params: {
  editionDate: string;
  count?: number;
  /** The brief's own question, or null when the drill was opened from a brief that has none. */
  briefRow?: RawCurrentAffairsMcqRow | null;
  caRows: RawCurrentAffairsMcqRow[];
  articleMap?: Map<string, RawCurrentAffairsArticle>;
  pyqPool?: PYQItem[];
}): DailyEditionPayload {
  const { editionDate, caRows, articleMap } = params;
  const targetCount = Math.min(20, Math.max(1, params.count ?? DAILY_CHALLENGE_COUNT));

  // 1. Validate and deterministically order Current Affairs MCQs
  const validCaRows = (caRows || []).filter((row) => {
    if (!row || !row.id || !row.question?.trim()) return false;
    return normalizeOptions(row.options) !== null;
  });

  const sortedCaRows = [...validCaRows].sort((a, b) => {
    const hashDiff = stableDailyHash(editionDate, `ca_${a.id}`) - stableDailyHash(editionDate, `ca_${b.id}`);
    if (hashDiff !== 0) return hashDiff;
    return String(a.id).localeCompare(String(b.id));
  });

  const briefRow = params.briefRow && normalizeOptions(params.briefRow.options) ? params.briefRow : null;
  const orderedCaRows = briefRow
    ? [briefRow, ...sortedCaRows.filter((row) => String(row.id) !== String(briefRow.id))]
    : sortedCaRows;

  const selectedCa: DailyChallengeQuestion[] = orderedCaRows.slice(0, targetCount).map((row) => {
    const options = normalizeOptions(row.options)!;
    const article = row.affair_url ? articleMap?.get(row.affair_url) : undefined;
    const sourceLabel = article?.source?.trim() || "Daily Intelligence";
    const subject = row.subject?.trim() || "Current Affairs";
    const agency = isSpecificAgencyLabel(article?.summary?.revision_targets?.nodal_body)
      ?? isSpecificAgencyLabel(article?.ministry);

    return {
      id: `ca_${row.id}`,
      sourceType: "current_affairs",
      sourceLabel,
      headline: row.headline?.trim() || article?.headline?.trim() || `Daily Brief · ${subject}`,
      briefContext: extractBriefContext(article, subject),
      agency,
      syllabus: {
        subject,
        paper: article?.summary?.gs_paper || article?.summary?.paper || undefined,
      },
      questionText: row.question.trim(),
      options,
      editionDate: row.edition_date || editionDate,
    };
  });

  // 2. Supplement remaining slots with verified Prelims PYQs deterministically rotated by editionDate
  const remaining = Math.max(0, targetCount - selectedCa.length);
  let selectedPyqs: DailyChallengeQuestion[] = [];

  if (remaining > 0) {
    const corpus = params.pyqPool ?? loadSittingItems();
    const verifiedPyqs = corpus.filter((p) => {
      if (!p || !p.id || !p.stem?.trim()) return false;
      if (p.stage && p.stage.toLowerCase() !== "prelims") return false;
      if (!normalizeOptionKey(p.correctKey)) return false;
      return normalizeOptions(p.options) !== null;
    });

    const sortedPyqs = [...verifiedPyqs].sort((a, b) => {
      const hashDiff = stableDailyHash(editionDate, `pyq_${a.id}`) - stableDailyHash(editionDate, `pyq_${b.id}`);
      if (hashDiff !== 0) return hashDiff;
      return String(a.id).localeCompare(String(b.id));
    });

    selectedPyqs = sortedPyqs.slice(0, remaining).map((p) => {
      const options = normalizeOptions(p.options)!;
      const subject = p.subject?.trim() || "General Studies";
      const paper = p.paper?.trim() || "GS Prelims";
      return {
        id: `pyq_${p.id}`,
        sourceType: "pyq",
        sourceLabel: `UPSC CSE ${p.year} Prelims`,
        headline: `${subject} · UPSC Prelims ${p.year}`,
        briefContext: `Verified UPSC CSE ${p.year} Prelims (${subject}) item paired into today's 8-minute daily drill.`,
        agency: null,
        syllabus: {
          subject,
          paper,
        },
        questionText: p.stem.trim(),
        options,
        year: p.year,
      };
    });
  }

  const questions = [...selectedCa, ...selectedPyqs].slice(0, targetCount);

  return {
    editionDate,
    editionLabel: formatEditionDateLabel(editionDate),
    totalQuestions: questions.length,
    secondsPerQuestion: DAILY_CHALLENGE_SECONDS,
    counts: {
      currentAffairs: selectedCa.length,
      pyqFallback: selectedPyqs.length,
    },
    ...(params.briefRow !== undefined && { brief: { matched: Boolean(briefRow) } }),
    questions,
  };
}

export async function evaluateDailyAnswer(
  input: {
    questionId: string;
    selectedOption: string | null | undefined;
    timedOut?: boolean;
  },
  deps?: {
    lookupCurrentAffairsMcq?: (rawId: string) => Promise<{
      correct_index: number;
      explanation?: string | null;
      question?: string | null;
      primary_operator?: string | null;
    } | null>;
    lookupPyq?: (rawId: string) => PYQItem | undefined;
  }
): Promise<{ status: number; body: DailyAnswerEvaluation | { error: string } }> {
  const questionId = typeof input.questionId === "string" ? input.questionId.trim() : "";
  if (!questionId) {
    return { status: 400, body: { error: "questionId is required." } };
  }

  const rawSelected = input.selectedOption;
  let selectedOption: OptionKey | null = null;
  if (rawSelected !== null && rawSelected !== undefined && rawSelected !== "") {
    selectedOption = normalizeOptionKey(rawSelected);
    if (!selectedOption) {
      return { status: 400, body: { error: "selectedOption must be A, B, C, D, or null." } };
    }
  }

  let correctOption: OptionKey | null = null;
  let explanation = "";
  let primaryOperator: string | null = null;

  if (questionId.startsWith("pyq_")) {
    const rawId = questionId.replace(/^pyq_/, "");
    const pyq = (deps?.lookupPyq ?? getPYQById)(rawId);
    if (!pyq) {
      return { status: 404, body: { error: "Question not found." } };
    }
    correctOption = normalizeOptionKey(pyq.correctKey);
    if (!correctOption) {
      return { status: 500, body: { error: "Authoritative answer key unavailable for this question." } };
    }
    explanation = pyq.trapAnalysis?.trim() || `Official UPSC CSE ${pyq.year} Prelims answer key: option ${correctOption}.`;
    primaryOperator = inferExaminerOperator(
      [pyq.stem, ...(pyq.options || [])].join(" "),
      pyq.qualifiers?.extreme
    );
  } else if (questionId.startsWith("ca_")) {
    const rawId = questionId.replace(/^ca_/, "");
    let caRow: {
      correct_index: number;
      explanation?: string | null;
      question?: string | null;
      primary_operator?: string | null;
    } | null = null;

    if (deps?.lookupCurrentAffairsMcq) {
      caRow = await deps.lookupCurrentAffairsMcq(rawId);
    } else {
      if (!UUID_RE.test(rawId)) {
        return { status: 404, body: { error: "Question not found." } };
      }
      const supabase = getSupabaseServiceClient();
      if (!supabase) {
        return { status: 503, body: { error: "Evaluation database unavailable." } };
      }
      const { data, error } = await supabase
        .from("current_affairs_mcqs")
        .select("correct_index, explanation, question, primary_operator")
        .eq("id", rawId)
        .maybeSingle();

      if (error) {
        // Fallback select without primary_operator in case older schema is active
        const fallback = await supabase
          .from("current_affairs_mcqs")
          .select("correct_index, explanation, question")
          .eq("id", rawId)
          .maybeSingle();
        if (fallback.error) {
          console.error("[daily-challenge] CA lookup failed:", fallback.error);
          return { status: 500, body: { error: "Failed to evaluate question." } };
        }
        caRow = fallback.data;
      } else {
        caRow = data;
      }
    }

    if (!caRow) {
      return { status: 404, body: { error: "Question not found." } };
    }
    correctOption = OPTION_KEYS[caRow.correct_index] ?? null;
    if (!correctOption) {
      return { status: 500, body: { error: "Authoritative answer key unavailable for this question." } };
    }
    explanation = caRow.explanation?.trim() || `Official answer: option ${correctOption}.`;
    primaryOperator = caRow.primary_operator || inferExaminerOperator(caRow.question || "");
  } else {
    return { status: 400, body: { error: "Unsupported daily challenge question ID." } };
  }

  let verdict: "correct" | "wrong" | "unattempted";
  let marksDelta: number;
  if (!selectedOption) {
    verdict = "unattempted";
    marksDelta = 0;
  } else if (selectedOption === correctOption) {
    verdict = "correct";
    marksDelta = 2;
  } else {
    verdict = "wrong";
    marksDelta = -0.66;
  }

  return {
    status: 200,
    body: {
      questionId,
      correctOption,
      selectedOption,
      verdict,
      isCorrect: verdict === "correct",
      marksDelta,
      explanation,
      primaryOperator,
    },
  };
}

export async function checkDailyChallengeAnswerHandler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { questionId, selectedOption, timedOut } = req.body || {};
    const result = await evaluateDailyAnswer({ questionId, selectedOption, timedOut });
    return res.status(result.status).json(result.body);
  } catch (err: any) {
    console.error("[daily-challenge] check error:", err);
    return res.status(500).json({ error: err?.message || "Failed to evaluate answer." });
  }
}

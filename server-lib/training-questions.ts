import { createClient } from "@supabase/supabase-js";
import { getPool } from "./exam/pool.js";
import { fetchUnresolvedMistakesForUser, resolveQuestionsByIds } from "./mistakes.js";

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

// Lazy singleton. Reading env at CALL time (not module-load time) avoids a
// crash-on-import when this module is pulled in before dotenv.config() has run
// (ESM resolves imports before the importing file's body executes). Previously
// the module threw at import, taking the whole dev server down.
let _supabaseAnon: ReturnType<typeof createClient> | null = null;
function getSupabaseAnon() {
  if (_supabaseAnon) return _supabaseAnon;
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("CRITICAL_ENVIRONMENT_FAULT: Supabase URL or Anon Key missing.");
  }
  _supabaseAnon = createClient(cleanEnvValue(url), cleanEnvValue(anonKey));
  return _supabaseAnon;
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export type TrainingSource = 'all' | 'pyq_only' | 'practice_only';
export type TrainingDifficulty = 'all' | 'easy' | 'medium' | 'hard';
export type TrainingPool = 'unseen' | 'mistakes';

export interface TrainingFilters {
  source?: TrainingSource;
  yearFrom?: number | null;
  yearTo?: number | null;
  difficulty?: string | null;
  cognitiveType?: string | null;
}

export function extractYearFromOriginTag(tag: string | null | undefined): number | null {
  if (typeof tag !== 'string' || !tag.trim()) return null;
  const matches = tag.match(/\b(199\d|20[0-3]\d)\b/g);
  if (!matches || matches.length === 0) return null;
  const year = Number.parseInt(matches[0], 10);
  return Number.isInteger(year) && year >= 1990 && year <= 2035 ? year : null;
}

export function normalizeDifficulty(val: string | null | undefined): 'easy' | 'medium' | 'hard' | null {
  if (typeof val !== 'string') return null;
  const lower = val.trim().toLowerCase();
  if (!lower || lower === 'all' || lower === 'any') return null;
  if (lower === 'easy' || lower === 'foundation' || lower === 'beginner' || lower === 'basic') return 'easy';
  if (lower === 'medium' || lower === 'intermediate' || lower === 'moderate' || lower === 'standard') return 'medium';
  if (lower === 'hard' || lower === 'difficult' || lower === 'crucible' || lower === 'advanced' || lower === 'tough') return 'hard';
  return null;
}

export function matchesCognitiveType(
  row: { question_text?: string; options_matrix?: unknown; cognitive_type?: string | null },
  cognitiveType: string | null | undefined
): boolean {
  if (!cognitiveType) return true;
  const target = cognitiveType.trim().toLowerCase();
  if (!target || target === 'all') return true;

  if (typeof row.cognitive_type === 'string' && row.cognitive_type.trim()) {
    return row.cognitive_type.toLowerCase().includes(target);
  }

  const stem = typeof row.question_text === 'string' ? row.question_text : '';
  const optText =
    row.options_matrix && typeof row.options_matrix === 'object'
      ? Object.values(row.options_matrix as Record<string, unknown>).join(' ')
      : typeof row.options_matrix === 'string'
        ? row.options_matrix
        : '';
  const combined = `${stem} ${optText}`.toLowerCase();

  const isPair =
    /\bhow many (of the above|pairs?|statements?)\b|\bonly (one|two|three) pair|\bcorrectly matched\b/i.test(combined);
  const isStatement =
    /\bconsider the following statements?\b|\bwhich of the statements? given above\b|\bstatement[\s-]*i\b|\bstatement[\s-]*ii\b|\bboth 1 and 2\b/i.test(combined);
  const isAssumption =
    /\bassumption\b|\blogical inference\b|\bcorollary\b|\bpassage\b/i.test(combined);

  if (target.includes('pair')) return isPair;
  if (target.includes('statement')) return isStatement && !isPair;
  if (target.includes('assumption')) return isAssumption;
  if (target.includes('direct')) return !isPair && !isStatement && !isAssumption;
  return combined.includes(target);
}

export function shouldSkipBackfill(filters: TrainingFilters): boolean {
  const source = filters.source ?? 'all';
  const hasYear = filters.yearFrom != null || filters.yearTo != null;
  const hasCognitive = Boolean(filters.cognitiveType && filters.cognitiveType.trim().toLowerCase() !== 'all');
  return source === 'pyq_only' || hasYear || hasCognitive;
}

export function filterTrainingQuestions<T extends Record<string, any>>(
  rows: readonly T[],
  filters: TrainingFilters
): T[] {
  const source: TrainingSource =
    filters.source === 'pyq_only' || filters.source === 'practice_only' ? filters.source : 'all';
  let yearFrom = typeof filters.yearFrom === 'number' && Number.isFinite(filters.yearFrom) ? filters.yearFrom : null;
  let yearTo = typeof filters.yearTo === 'number' && Number.isFinite(filters.yearTo) ? filters.yearTo : null;
  if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
    [yearFrom, yearTo] = [yearTo, yearFrom];
  }
  const targetDiff = normalizeDifficulty(filters.difficulty);
  const cognitiveType = filters.cognitiveType?.trim() || null;

  return rows.filter((row) => {
    if (source === 'pyq_only' && row.is_generated !== false) return false;
    if (source === 'practice_only' && row.is_generated !== true) return false;

    if (yearFrom !== null || yearTo !== null) {
      const year = extractYearFromOriginTag(row.exam_origin_tag);
      if (year === null) return false;
      if (yearFrom !== null && year < yearFrom) return false;
      if (yearTo !== null && year > yearTo) return false;
    }

    if (targetDiff !== null) {
      const rowDiff = normalizeDifficulty(row.difficulty_level);
      if (rowDiff !== targetDiff) return false;
    }

    if (cognitiveType && !matchesCognitiveType(row, cognitiveType)) {
      return false;
    }

    return true;
  });
}

function parseOptionalYear(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = typeof val === 'number' ? val : Number.parseInt(String(val), 10);
  if (!Number.isInteger(num) || num < 1990 || num > 2035) return null;
  return num;
}

/** Runs the same query over a long list of ids in short pieces, so the address never grows too long. */
export async function fetchByIds(query: () => any, ids: string[]): Promise<{ data: any[]; error: any }> {
  const pieces: string[][] = [];
  for (let i = 0; i < ids.length; i += 150) pieces.push(ids.slice(i, i + 150));
  const results = await Promise.all(pieces.map((piece) => query().in('id', piece)));
  return { data: results.flatMap((r) => r.data || []), error: results.find((r) => r.error)?.error ?? null };
}

export interface TrainingQuestionsHandlerDeps {
  getSupabase?: () => any;
}

function matchesSubjectList(subject: string | null | undefined, subjects: readonly string[]): boolean {
  if (subjects.length === 0) return true;
  const normalized = String(subject || '').trim().toLowerCase();
  if (!normalized) return false;
  return subjects.some((s) => {
    const target = s.trim().toLowerCase();
    if (!target) return false;
    if (target === 'current_affairs' || target === 'current affairs') {
      return normalized === 'current affairs' || normalized === 'current_affairs';
    }
    return normalized === target;
  });
}

function matchesExamTrack(examOriginTag: string | null | undefined, examTrack: string): boolean {
  const tag = String(examOriginTag || '').trim().toLowerCase();
  const track = examTrack.toLowerCase();
  if (track === 'ssc') return tag.startsWith('ssc');
  if (track === 'upsc') return !tag.startsWith('ssc');
  return true;
}

export function createTrainingQuestionsHandler(deps: TrainingQuestionsHandlerDeps = {}) {
  const getSupabase = deps.getSupabase ?? getSupabaseAnon;

  return async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      subjects: rawSubjects,
      count: rawCount,
      userId,
      examTrack = 'upsc',
      source: rawSource = 'all',
      yearFrom: rawYearFrom,
      yearTo: rawYearTo,
      difficulty: rawDifficulty,
      cognitiveType: rawCognitiveType,
      pool: rawPool = 'unseen',
      questionIds: rawQuestionIds,
    } = req.body || {};

    const pool: TrainingPool = rawPool === 'mistakes' ? 'mistakes' : 'unseen';
    const explicitQuestionIds: string[] = Array.isArray(rawQuestionIds)
      ? Array.from(new Set(rawQuestionIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)))
      : [];
    const isMistakeMode = pool === 'mistakes' || explicitQuestionIds.length > 0;
    const subjects: string[] = Array.isArray(rawSubjects)
      ? rawSubjects.map((s: unknown) => String(s || '').trim()).filter(Boolean)
      : [];

    if (!isMistakeMode && subjects.length === 0) {
      return res.status(400).json({ error: "Missing required field: subjects (non-empty array)" });
    }

    const count =
      typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount >= 1
        ? Math.floor(rawCount)
        : explicitQuestionIds.length > 0
          ? explicitQuestionIds.length
          : 0;

    if (!count || count < 1) {
      return res.status(400).json({ error: "Missing required field: count (positive integer)" });
    }

    if (!userId && explicitQuestionIds.length === 0) {
      return res.status(400).json({ error: "Missing required field: userId" });
    }

    const source: TrainingSource =
      rawSource === 'pyq_only' || rawSource === 'practice_only' ? rawSource : 'all';
    let yearFrom = parseOptionalYear(rawYearFrom);
    let yearTo = parseOptionalYear(rawYearTo);
    if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
      [yearFrom, yearTo] = [yearTo, yearFrom];
    }
    const difficulty = normalizeDifficulty(rawDifficulty);
    const cognitiveType =
      typeof rawCognitiveType === 'string' && rawCognitiveType.trim() && rawCognitiveType.trim().toLowerCase() !== 'all'
        ? rawCognitiveType.trim()
        : null;

    const filters: TrainingFilters = {
      source,
      yearFrom,
      yearTo,
      difficulty,
      cognitiveType,
    };

    const supabase = getSupabase();

    // Wrong-question re-practice mode: never exclude seenIds, never backfill unseen questions,
    // and never allow shared caching of personalized mistake responses.
    if (isMistakeMode) {
      res.setHeader('Cache-Control', 'no-store');

      let candidateIds: string[] = explicitQuestionIds;

      if (candidateIds.length === 0) {
        const { mistakes, error: mistakeErr } = await fetchUnresolvedMistakesForUser(supabase, userId);
        if (mistakeErr) {
          console.warn("[training-questions] Failed to fetch unresolved mistakes:", mistakeErr);
          return res.status(500).json({ error: "Failed to load unresolved mistakes." });
        }
        candidateIds = mistakes.map((m) => m.questionId);
      }

      if (candidateIds.length === 0) {
        return res.status(200).json({
          questions: [],
          isBackfilled: false,
          shortPool: true,
          requestedCount: count,
          availableCount: 0,
          shortPoolMessage: 'You have no unresolved mistakes right now.',
        });
      }

      const resolved = await resolveQuestionsByIds(supabase, candidateIds);
      const filtered =
        explicitQuestionIds.length > 0
          ? resolved.filter((q) => matchesSubjectList(q.subject_category, subjects))
          : filterTrainingQuestions(
              resolved.filter(
                (q) =>
                  matchesSubjectList(q.subject_category, subjects) &&
                  matchesExamTrack(q.exam_origin_tag, examTrack)
              ),
              filters
            );

      const finalQuestions =
        explicitQuestionIds.length > 0
          ? filtered.slice(0, count)
          : shuffleArray(filtered).slice(0, count);

      const shortPool = finalQuestions.length < count;
      const shortPoolMessage = shortPool
        ? finalQuestions.length === 0
          ? 'No unresolved mistakes match these choices.'
          : `Only ${finalQuestions.length} unresolved ${finalQuestions.length === 1 ? 'mistake matches' : 'mistakes match'} these choices.`
        : null;

      return res.status(200).json({
        questions: finalQuestions,
        isBackfilled: false,
        shortPool,
        requestedCount: count,
        availableCount: finalQuestions.length,
        shortPoolMessage,
      });
    }

    const strictPool = shouldSkipBackfill(filters);
    const hasPostFilter = yearFrom !== null || yearTo !== null || difficulty !== null || cognitiveType !== null;

    // Fetch previously attempted question IDs to exclude
    let seenIds: string[] = [];
    try {
      const { data: attemptedQuestions, error: attemptError } = await supabase
        .from('question_attempts')
        .select('question_id')
        .eq('user_id', userId);

      if (!attemptError && attemptedQuestions && attemptedQuestions.length > 0) {
        seenIds = Array.from(new Set<string>(attemptedQuestions.map((a: any) => String(a.question_id))));
      }
    } catch (err) {
      console.warn("[training-questions] Failed to fetch attempt history:", err);
    }

    // Single query for all requested subjects
    const buildQuery = () => {
      let query = supabase
        .from('static_questions')
        .select('id, exam_origin_tag, subject_category, difficulty_level, question_text, options_matrix, ai_insights, conceptual_explanation, is_generated, created_at')
        .in('subject_category', subjects);

      if (examTrack.toLowerCase() === 'ssc') {
        query = query.ilike('exam_origin_tag', 'SSC%');
      } else if (examTrack.toLowerCase() === 'upsc') {
        query = query.not('exam_origin_tag', 'ilike', 'SSC%');
      }

      if (source === 'pyq_only') {
        query = query.eq('is_generated', false);
      } else if (source === 'practice_only') {
        query = query.eq('is_generated', true);
      }

      if (seenIds.length > 0) {
        query = query.not('id', 'in', `(${seenIds.join(',')})`);
      }
      return query;
    };

    // Real past questions come only from the cleaned set the exam hall uses.
    const fromPapers =
      source !== 'practice_only' &&
      examTrack.toLowerCase() !== 'ssc' &&
      (source === 'pyq_only' || yearFrom !== null || yearTo !== null);
    const paperIds = fromPapers
      ? getPool()
          .filter((item) => (yearFrom === null || item.year >= yearFrom) && (yearTo === null || item.year <= yearTo))
          .map((item) => item.id.replace(/^db_/, ''))
      : [];

    // Fetch a larger pool when post-filtering by year, normalized difficulty, or cognitiveType
    const fetchLimit = hasPostFilter ? Math.min(1000, Math.max(count * 12, 250)) : count * 3 + 10;
    const { data, error } = fromPapers ? await fetchByIds(buildQuery, paperIds) : await buildQuery().limit(fetchLimit);

    if (error) {
      console.warn(`[training-questions] Error fetching subjects:`, error);
      return res.status(500).json({ error: "Failed to fetch questions from the database." });
    }

    let allQuestions: any[] = filterTrainingQuestions(data || [], filters);

    // Check if Current Affairs was requested (skip when pyq_only or explicit year/cognitive filter is active)
    const hasCurrentAffairs = subjects.some(
      (s: string) => s.toUpperCase() === 'CURRENT_AFFAIRS' || s.toLowerCase().includes('current affairs')
    );
    if (hasCurrentAffairs && !strictPool) {
      try {
        const { data: caData } = await supabase
          .from('current_affairs_mcqs')
          .select('id, headline, question, options, explanation, subject, edition_date, created_at')
          .order('created_at', { ascending: false })
          .limit(count);

        if (caData && caData.length > 0) {
          const caFormatted = caData.map((row: any) => {
            const matrix: Record<string, string> = {};
            if (Array.isArray(row.options)) {
              const keys = ['A', 'B', 'C', 'D'];
              row.options.forEach((opt: string, idx: number) => {
                if (keys[idx]) matrix[keys[idx]] = opt;
              });
            } else if (row.options && typeof row.options === 'object') {
              Object.assign(matrix, row.options);
            }
            return {
              id: `ca_${row.id}`,
              exam_origin_tag: row.headline ? `Daily Intelligence (${row.edition_date || 'Today'})` : `Daily Current Affairs (${row.edition_date || 'Today'})`,
              subject_category: row.subject || 'Current Affairs',
              difficulty_level: 'intermediate',
              question_text: row.question,
              options_matrix: matrix,
              conceptual_explanation: row.explanation,
              ai_insights: row.explanation,
              is_generated: true,
              created_at: row.created_at,
            };
          });
          allQuestions = [...filterTrainingQuestions(caFormatted, filters), ...allQuestions];
        }
      } catch (caErr) {
        console.warn("[training-questions] CA fetch error:", caErr);
      }
    }

    let isBackfilled = false;

    // Shuffle the final set and return
    let finalQuestions = shuffleArray(allQuestions).slice(0, count);

    // Proactive backfill only when NOT in strict PYQ / year / cognitive filter mode
    if (finalQuestions.length < count && !strictPool) {
      isBackfilled = true;
      const excludedIds = [...seenIds, ...finalQuestions.map((q: any) => q.id)];
      let backfillQuery = supabase
        .from('static_questions')
        .select('id, exam_origin_tag, subject_category, difficulty_level, question_text, options_matrix, ai_insights, conceptual_explanation, is_generated, created_at');

      if (examTrack.toLowerCase() === 'ssc') {
        backfillQuery = backfillQuery.ilike('exam_origin_tag', 'SSC%');
      } else if (examTrack.toLowerCase() === 'upsc') {
        backfillQuery = backfillQuery.not('exam_origin_tag', 'ilike', 'SSC%');
      }

      if (source === 'practice_only') {
        backfillQuery = backfillQuery.eq('is_generated', true);
      }

      if (excludedIds.length > 0) {
        backfillQuery = backfillQuery.not('id', 'in', `(${excludedIds.join(',')})`);
      }

      const backfillLimit = difficulty ? Math.min(500, (count - finalQuestions.length) * 6) : (count - finalQuestions.length) * 2;
      const { data: backfillData } = await backfillQuery.limit(backfillLimit);

      if (backfillData) {
        const filteredBackfill = filterTrainingQuestions(backfillData, filters);
        finalQuestions = [...finalQuestions, ...shuffleArray(filteredBackfill).slice(0, count - finalQuestions.length)];
      }
    }

    const shortPool = strictPool && finalQuestions.length < count;
    const shortPoolMessage = shortPool
      ? finalQuestions.length === 0
        ? 'No past questions you have not seen match this choice.'
        : `Only ${finalQuestions.length} of the ${count} questions you asked for ${finalQuestions.length === 1 ? 'is' : 'are'} new to you and match this choice.`
      : null;

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');

    return res.status(200).json({
      questions: finalQuestions,
      isBackfilled,
      shortPool,
      requestedCount: count,
      availableCount: finalQuestions.length,
      shortPoolMessage,
    });
  } catch (err: any) {
    console.error("[training-questions] Handler error:", err);
    return res.status(500).json({ error: err.message, stack: err.stack || "An unexpected error occurred." });
  }
  };
}

export default createTrainingQuestionsHandler();
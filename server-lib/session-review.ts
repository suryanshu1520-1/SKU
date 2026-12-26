import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { getPYQById } from './analytics/pyq_explorer.js';
import {
  OPTION_KEYS,
  type Confidence,
  type ExamResult,
  type ItemResult,
  type LedgerRow,
  type OptionKey,
  type PaperItem,
  type SubjectRow,
  type SubmitResponse,
  type Verdict,
} from './exam/types.js';

export type ReviewSessionKind = 'drill' | 'practice';

export interface SessionSummaryRow {
  id: string;
  user_id?: string;
  correct_count?: number | null;
  incorrect_count?: number | null;
  unattempted_count?: number | null;
  total_time_seconds?: number | null;
  subject_stats?: Record<string, { correct: number; total: number }> | null;
  created_at?: string | null;
}

export interface SessionAttemptRow {
  question_id: string;
  selected_option: string | null;
  is_correct: boolean | null;
  time_spent_seconds: number | null;
  subject_category: string | null;
  created_at?: string | null;
}

export interface HydratedArenaQuestion {
  id: string;
  stem: string;
  options: [string, string, string, string];
  key: OptionKey;
  subject: string;
  explanation: string;
  year: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATIC_FALLBACK_KEYS: Record<string, OptionKey> = {
  static_1: 'B',
  static_2: 'B',
  static_3: 'C',
  static_4: 'A',
  static_5: 'B',
  static_6: 'B',
  static_7: 'B',
  static_8: 'B',
  static_9: 'B',
};

function cleanEnvValue(val: unknown): string {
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

function getSupabase(): any {
  const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawSupabaseUrl || !rawServiceKey) return null;
  return createClient(cleanEnvValue(rawSupabaseUrl), cleanEnvValue(rawServiceKey));
}

export function normalizeOptionKey(raw: unknown): OptionKey | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D') {
    return upper;
  }
  return null;
}

export function normalizeOptionsMatrix(raw: unknown): [string, string, string, string] {
  if (Array.isArray(raw)) {
    return [
      typeof raw[0] === 'string' ? raw[0] : '',
      typeof raw[1] === 'string' ? raw[1] : '',
      typeof raw[2] === 'string' ? raw[2] : '',
      typeof raw[3] === 'string' ? raw[3] : '',
    ];
  }

  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    const getVal = (key: OptionKey): string => {
      const candidate = record[key] ?? record[key.toLowerCase()];
      return typeof candidate === 'string' ? candidate : '';
    };
    return [getVal('A'), getVal('B'), getVal('C'), getVal('D')];
  }

  return ['', '', '', ''];
}

export function extractYear(value?: string | number | null): number {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1950 && value <= 2100) {
    return value;
  }
  if (typeof value === 'string') {
    const match = value.match(/\b(19\d{2}|20\d{2})\b/);
    if (match) {
      return Number.parseInt(match[1], 10);
    }
  }
  return 0;
}

export function formatStoredExplanation(primary?: unknown, fallback?: unknown): string {
  const extract = (val: unknown): string => {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed);
          return extract(parsed);
        } catch {
          return trimmed;
        }
      }
      return trimmed;
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const parts: string[] = [];
      for (const field of ['explanation', 'conceptual_explanation', 'concept', 'analysis', 'trap_analysis', 'summary']) {
        if (typeof obj[field] === 'string' && obj[field].trim()) {
          parts.push((obj[field] as string).trim());
        }
      }
      return parts.join('\n\n');
    }
    return '';
  };

  return extract(primary) || extract(fallback) || '';
}

let cachedStaticFallbacks: Map<string, HydratedArenaQuestion> | null = null;

export function getStaticFallbackMap(): Map<string, HydratedArenaQuestion> {
  if (cachedStaticFallbacks) return cachedStaticFallbacks;

  const map = new Map<string, HydratedArenaQuestion>();
  const candidates = [
    path.join(process.cwd(), 'src', 'data', 'static-subject-questions.json'),
    path.join(process.cwd(), 'dist', 'static-subject-questions.json'),
  ];
  if (typeof __dirname !== 'undefined') {
    candidates.push(
      path.join(__dirname, '..', 'src', 'data', 'static-subject-questions.json'),
      path.join(__dirname, '..', '..', 'src', 'data', 'static-subject-questions.json')
    );
  }

  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const raw = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      const list: any[] = Array.isArray(raw?.questions) ? raw.questions : [];
      list.forEach((q, idx) => {
        const id = `static_${idx + 1}`;
        const key = STATIC_FALLBACK_KEYS[id] ?? 'A';
        map.set(id, {
          id,
          stem: typeof q?.question_text === 'string' ? q.question_text : '',
          options: normalizeOptionsMatrix(q?.options_matrix),
          key,
          subject: typeof q?.subject_category === 'string' && q.subject_category.trim() ? q.subject_category.trim() : 'General Studies',
          explanation: formatStoredExplanation(q?.conceptual_explanation, q?.ai_insights),
          year: extractYear(q?.year ?? q?.exam_origin_tag),
        });
      });
      break;
    } catch {
      // Try next candidate path
    }
  }

  cachedStaticFallbacks = map;
  return map;
}

function emptyLedgerRow(): LedgerRow {
  return { attempted: 0, correct: 0, wrong: 0, netHundredths: 0 };
}

export function buildSessionReviewResponse(
  session: SessionSummaryRow,
  attempts: SessionAttemptRow[],
  hydratedMap: Map<string, HydratedArenaQuestion>
): SubmitResponse {
  const paper: PaperItem[] = [];
  const explanations: Record<string, string> = {};
  const items: ItemResult[] = [];
  const bySubject: Record<string, SubjectRow> = {};

  let correct = 0;
  let wrong = 0;
  let blank = 0;
  let totalDwellSeconds = 0;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const qid = String(attempt.question_id);
    const hydrated = hydratedMap.get(qid);
    const n = i + 1;

    const selectedKey = normalizeOptionKey(attempt.selected_option);
    const key: OptionKey = hydrated?.key ?? (selectedKey && attempt.is_correct ? selectedKey : 'A');
    const subject = hydrated?.subject || attempt.subject_category || 'General Studies';
    const dwellSeconds = Math.max(0, Math.round(Number(attempt.time_spent_seconds) || 0));
    totalDwellSeconds += dwellSeconds;

    let verdict: Verdict;
    if (!selectedKey) {
      verdict = 'blank';
      blank += 1;
    } else if (attempt.is_correct === true || (attempt.is_correct === null && selectedKey === key)) {
      verdict = 'correct';
      correct += 1;
    } else {
      verdict = 'wrong';
      wrong += 1;
    }

    const marksHundredths = verdict === 'correct' ? 200 : verdict === 'wrong' ? -66 : 0;

    if (!bySubject[subject]) {
      bySubject[subject] = { total: 0, attempted: 0, correct: 0, wrong: 0, netHundredths: 0 };
    }
    bySubject[subject].total += 1;
    if (verdict !== 'blank') {
      bySubject[subject].attempted += 1;
      if (verdict === 'correct') bySubject[subject].correct += 1;
      else bySubject[subject].wrong += 1;
    }
    bySubject[subject].netHundredths += marksHundredths;

    paper.push({
      qid,
      n,
      format: 'single',
      stem: hydrated?.stem || 'Question text unavailable for this attempt.',
      options: hydrated?.options ?? ['', '', '', ''],
    });

    explanations[qid] = hydrated?.explanation ?? '';

    items.push({
      qid,
      n,
      subject,
      year: hydrated?.year ?? 0,
      format: 'single',
      key,
      bubbled: selectedKey ? [selectedKey] : [],
      circled: null,
      struck: [],
      confidence: null,
      flagged: false,
      verdict,
      marksHundredths,
      dwellSeconds,
    });
  }

  // Fallback to session aggregate counts when a legacy session has no question_attempts rows
  const hasAttempts = attempts.length > 0;
  const finalCorrect = hasAttempts ? correct : Math.max(0, Number(session.correct_count) || 0);
  const finalWrong = hasAttempts ? wrong : Math.max(0, Number(session.incorrect_count) || 0);
  const finalBlank = hasAttempts ? blank : Math.max(0, Number(session.unattempted_count) || 0);
  const questionCount = finalCorrect + finalWrong + finalBlank;

  if (!hasAttempts && session.subject_stats) {
    for (const [sub, st] of Object.entries(session.subject_stats)) {
      const subTotal = Math.max(0, Number(st?.total) || 0);
      const subCorrect = Math.max(0, Number(st?.correct) || 0);
      const subWrong = Math.max(0, subTotal - subCorrect);
      bySubject[sub] = {
        total: subTotal,
        attempted: subTotal,
        correct: subCorrect,
        wrong: subWrong,
        netHundredths: subCorrect * 200 - subWrong * 66,
      };
    }
  }

  const grossHundredths = finalCorrect * 200;
  const penaltyHundredths = finalWrong * 66;
  const netHundredths = grossHundredths - penaltyHundredths;
  const maxHundredths = questionCount * 200;
  const timeUsedSeconds = Math.max(0, Number(session.total_time_seconds) || totalDwellSeconds);
  const timestamp = session.created_at || new Date().toISOString();

  const untaggedLedger: LedgerRow = {
    attempted: finalCorrect + finalWrong,
    correct: finalCorrect,
    wrong: finalWrong,
    netHundredths,
  };

  const byConfidence: Record<Confidence | 'untagged', LedgerRow> = {
    sure: emptyLedgerRow(),
    fifty: emptyLedgerRow(),
    guess: emptyLedgerRow(),
    untagged: untaggedLedger,
  };

  const byStruckCount: Record<'0' | '1' | '2' | '3', LedgerRow> = {
    '0': { ...untaggedLedger },
    '1': emptyLedgerRow(),
    '2': emptyLedgerRow(),
    '3': emptyLedgerRow(),
  };

  const result: ExamResult = {
    attemptId: session.id,
    paperCode: 'GS1_SECTION',
    rules: 'practice',
    questionCount,
    durationSeconds: timeUsedSeconds,
    startedAt: timestamp,
    submittedAt: timestamp,
    submitMode: 'manual',
    correct: finalCorrect,
    wrong: finalWrong,
    invalid: 0,
    blank: finalBlank,
    grossHundredths,
    penaltyHundredths,
    netHundredths,
    maxHundredths,
    bySubject,
    byConfidence,
    byStruckCount,
    discipline: {
      circledNotBubbled: 0,
      circledNotBubbledCorrect: 0,
      changedAtTransfer: 0,
      changedRightToWrong: 0,
      changedWrongToRight: 0,
    },
    pace: [],
    timeUsedSeconds,
    awaySeconds: 0,
    awayCount: 0,
    items,
  };

  return {
    result,
    explanations,
    paper,
  };
}

export async function hydrateArenaQuestions(
  supabase: any,
  questionIds: string[]
): Promise<Map<string, HydratedArenaQuestion>> {
  const uniqueIds = [...new Set(questionIds.map(String))];
  const hydrated = new Map<string, HydratedArenaQuestion>();

  const staticDbIds = uniqueIds.filter(
    (id) => !id.startsWith('ca_') && !id.startsWith('pyq_') && !id.startsWith('static_')
  );
  const caRawIds = uniqueIds
    .filter((id) => id.startsWith('ca_'))
    .map((id) => id.replace(/^ca_/, ''));
  const pyqRawIds = uniqueIds
    .filter((id) => id.startsWith('pyq_'))
    .map((id) => id.replace(/^pyq_/, ''));
  const staticFallbackIds = uniqueIds.filter((id) => id.startsWith('static_'));

  // 1. static_questions table
  if (staticDbIds.length > 0 && supabase) {
    const { data, error } = await supabase
      .from('static_questions')
      .select(
        'id, exam_origin_tag, subject_category, question_text, options_matrix, correct_option, conceptual_explanation, ai_insights'
      )
      .in('id', staticDbIds);

    if (error) {
      console.error('[session-review] Error hydrating static_questions:', error);
    } else if (Array.isArray(data)) {
      for (const row of data) {
        const id = String(row.id);
        hydrated.set(id, {
          id,
          stem: typeof row.question_text === 'string' ? row.question_text : '',
          options: normalizeOptionsMatrix(row.options_matrix),
          key: normalizeOptionKey(row.correct_option) ?? 'A',
          subject:
            typeof row.subject_category === 'string' && row.subject_category.trim()
              ? row.subject_category.trim()
              : 'General Studies',
          explanation: formatStoredExplanation(row.conceptual_explanation, row.ai_insights),
          year: extractYear(row.exam_origin_tag),
        });
      }
    }
  }

  // 2. current_affairs_mcqs table
  if (caRawIds.length > 0 && supabase) {
    const { data, error } = await supabase
      .from('current_affairs_mcqs')
      .select('id, headline, question, options, correct_index, explanation, subject, edition_date')
      .in('id', caRawIds);

    if (error) {
      console.error('[session-review] Error hydrating current_affairs_mcqs:', error);
    } else if (Array.isArray(data)) {
      for (const row of data) {
        const key = OPTION_KEYS[Number(row.correct_index)] ?? 'A';
        const q: HydratedArenaQuestion = {
          id: `ca_${row.id}`,
          stem: typeof row.question === 'string' ? row.question : '',
          options: normalizeOptionsMatrix(row.options),
          key,
          subject:
            typeof row.subject === 'string' && row.subject.trim()
              ? row.subject.trim()
              : 'Current Affairs',
          explanation: formatStoredExplanation(row.explanation),
          year: extractYear(row.edition_date),
        };
        hydrated.set(`ca_${row.id}`, q);
        hydrated.set(String(row.id), q);
      }
    }
  }

  // 3. PYQs via getPYQById
  for (const rawId of pyqRawIds) {
    const pyq = getPYQById(rawId);
    if (!pyq) continue;
    const q: HydratedArenaQuestion = {
      id: `pyq_${rawId}`,
      stem: pyq.stem || '',
      options: normalizeOptionsMatrix(pyq.options),
      key: normalizeOptionKey(pyq.correctKey) ?? 'C',
      subject: pyq.subject || 'General Studies',
      explanation: formatStoredExplanation(pyq.trapAnalysis),
      year: extractYear(pyq.year),
    };
    hydrated.set(`pyq_${rawId}`, q);
    hydrated.set(rawId, q);
  }

  // 4. Static fallbacks (static_1 .. static_9)
  if (staticFallbackIds.length > 0) {
    const fallbackMap = getStaticFallbackMap();
    for (const id of staticFallbackIds) {
      const found = fallbackMap.get(id);
      if (found) {
        hydrated.set(id, found);
      }
    }
  }

  return hydrated;
}

export async function sessionReviewHandler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' });
  }

  const authHeader = req.headers?.['authorization'] || '';
  const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

  if (!token) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing authorization token.' });
  }

  const supabase = getSupabase();
  if (!supabase) {
    return res.status(503).json({ error: 'SERVICE_UNAVAILABLE', message: 'Review service database unavailable.' });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  const user = authData?.user;

  if (authError || !user) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or expired token.' });
  }

  const sessionId = typeof req.query?.sessionId === 'string' ? req.query.sessionId.trim() : '';
  if (!sessionId || !UUID_REGEX.test(sessionId)) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Session not found.' });
  }

  const rawKind = typeof req.query?.kind === 'string' ? req.query.kind.trim().toLowerCase() : '';
  if (rawKind && rawKind !== 'drill' && rawKind !== 'practice') {
    return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid session kind.' });
  }

  try {
    const tablesToCheck: Array<{ table: 'quiz_sessions' | 'training_sessions'; kind: ReviewSessionKind }> =
      rawKind === 'drill'
        ? [{ table: 'quiz_sessions', kind: 'drill' }]
        : rawKind === 'practice'
          ? [{ table: 'training_sessions', kind: 'practice' }]
          : [
              { table: 'quiz_sessions', kind: 'drill' },
              { table: 'training_sessions', kind: 'practice' },
            ];

    let sessionRow: SessionSummaryRow | null = null;
    for (const { table } of tablesToCheck) {
      const { data, error } = await supabase
        .from(table)
        .select('id, user_id, correct_count, incorrect_count, unattempted_count, total_time_seconds, subject_stats, created_at')
        .eq('id', sessionId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.error(`[session-review] Error querying ${table}:`, error);
        continue;
      }
      if (data) {
        sessionRow = data as SessionSummaryRow;
        break;
      }
    }

    if (!sessionRow) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Session not found.' });
    }

    const { data: attemptsData, error: attemptsError } = await supabase
      .from('question_attempts')
      .select('question_id, selected_option, is_correct, time_spent_seconds, subject_category, created_at')
      .eq('session_id', sessionId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (attemptsError) {
      console.error('[session-review] Error loading question_attempts:', attemptsError);
      return res.status(500).json({ error: 'INTERNAL', message: 'Failed to load session attempts.' });
    }

    const attempts: SessionAttemptRow[] = Array.isArray(attemptsData) ? attemptsData : [];
    const hydrated = await hydrateArenaQuestions(
      supabase,
      attempts.map((a) => String(a.question_id))
    );

    const payload = buildSessionReviewResponse(sessionRow, attempts, hydrated);
    return res.status(200).json(payload);
  } catch (err: any) {
    console.error('[session-review] Unexpected error:', err);
    return res.status(500).json({ error: 'INTERNAL', message: err?.message || 'Failed to load session review.' });
  }
}

export default sessionReviewHandler;

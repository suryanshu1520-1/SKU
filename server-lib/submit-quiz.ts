import { createClient } from "@supabase/supabase-js";
import {
  fetchCanonicalQBankByIds,
  normalizeCanonicalId,
  type CanonicalKeyStatus,
  type CanonicalPYQRecord,
  type UpperOptionKey,
} from "./qbank/adapter.js";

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

function getSupabase(): any {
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
  userId: string;
  answers: AnswerMap;
  timeouts: TimeoutMap;
  timeSpentMap: TimeSpentMap;
  questions: QuestionRef[];
  subjectStats: SubjectStats;
  totalTimeSeconds: number;
  isRanked?: boolean;
  fiftyFiftyCalls?: Record<string, boolean>;
  eliminatedOptions?: Record<string, string[]>;
}

export default async function handler(req: any, res: any) {
  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.replace(/^Bearer\s+/, '').trim();
  
  if (!token) {
    return res.status(401).json({ error: "UNAUTHORIZED", message: "Missing authorization token." });
  }

  const supabase = getSupabase();
  if (!supabase) {
    return res.status(503).json({ error: "SERVICE_UNAVAILABLE", message: "Evaluation service database unavailable." });
  }
  
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  
  if (authError || !user) {
    return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid or expired token." });
  }

  try {
    const payload: SubmitPayload = req.body;
    // Override payload.userId with the securely resolved user.id
    payload.userId = user.id;

    if (!payload.userId || !payload.questions || !payload.answers) {
      return res.status(400).json({ error: "Missing required fields: userId, questions, answers" });
    }

    const isRanked = payload.isRanked !== undefined ? payload.isRanked : true;

    // 1. Compute session-level stats from the payload
    const totalQuestions = payload.questions.length;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let computedTotalTime = 0;
    const computedSubjectStats: Record<string, { correct: number; total: number }> = {};

    const questionAttemptRows: Array<{
      session_id: string;
      user_id: string;
      question_id: string;
      selected_option: string | null;
      is_correct: boolean | null;
      time_spent_seconds: number;
      subject_category: string | null;
    }> = [];

    // 0. Fetch correct answers from DB to prevent client spoofing
    const isCanonicalPyqId = (id: string) => id.startsWith('pyq_') || id.startsWith('UPSC_CSE_');

    const staticQuestionIds = payload.questions
      .map(q => String(q.id))
      .filter(id => !id.startsWith('ca_') && !id.startsWith('static_') && !isCanonicalPyqId(id));

    const caQuestionIds = payload.questions
      .map(q => String(q.id))
      .filter(id => id.startsWith('ca_'))
      .map(id => id.replace(/^ca_/, ''));

    const pyqQuestionIds = payload.questions
      .map(q => String(q.id))
      .filter(id => isCanonicalPyqId(id));

    let dbQuestions: any[] = [];
    if (staticQuestionIds.length > 0) {
      const { data: sData, error: dbError } = await supabase
        .from('static_questions')
        .select('id, correct_option, subject_category, primary_operator')
        .in('id', staticQuestionIds);

      if (dbError) {
        console.error("DB Error fetching static questions:", dbError);
        return res.status(500).json({ error: "Failed to verify questions against database." });
      }
      dbQuestions = sData || [];
    }

    let caQuestions: any[] = [];
    if (caQuestionIds.length > 0) {
      const { data: cData, error: caError } = await supabase
        .from('current_affairs_mcqs')
        .select('id, correct_index, subject')
        .in('id', caQuestionIds);

      if (caError) {
        console.error("DB Error fetching current affairs mcqs:", caError);
        return res.status(500).json({ error: "Failed to verify current affairs questions against database." });
      }
      caQuestions = cData || [];
    }

    const questionMap = new Map<string, GradingEntry>();

    for (const q of dbQuestions) {
      const opt = q.correct_option?.trim().toUpperCase() || null;
      questionMap.set(String(q.id), {
        correct_option: opt,
        key_status: opt ? 'verified' : 'key_unavailable',
        scored: Boolean(opt),
        subject_category: q.subject_category || 'CORE',
        primary_operator: q.primary_operator || undefined,
      });
    }

    const optionKeys = ['A', 'B', 'C', 'D'];
    for (const q of caQuestions) {
      const correctOpt = optionKeys[q.correct_index] || null;
      const entry: GradingEntry = {
        correct_option: correctOpt,
        key_status: correctOpt ? 'verified' : 'key_unavailable',
        scored: Boolean(correctOpt),
        subject_category: q.subject || 'Current Affairs',
      };
      questionMap.set(`ca_${q.id}`, entry);
      questionMap.set(String(q.id), entry);
    }

    if (pyqQuestionIds.length > 0) {
      const canonicalMap = await fetchCanonicalQBankByIds(pyqQuestionIds, { client: supabase });
      for (const rawId of pyqQuestionIds) {
        const canonicalId = normalizeCanonicalId(rawId);
        const rec = canonicalMap.get(canonicalId) ?? null;
        const entry = resolveCanonicalPyqGradingEntry(rec);
        questionMap.set(rawId, entry);
        questionMap.set(canonicalId, entry);
        questionMap.set(`pyq_${canonicalId}`, entry);
      }
    }

    // Static fallback questions
    const STATIC_FALLBACK_ANSWERS: Record<string, string> = {
      static_1: 'B', static_2: 'B', static_3: 'C', static_4: 'A', static_5: 'B',
      static_6: 'B', static_7: 'B', static_8: 'B', static_9: 'B'
    };
    for (const [sId, cOpt] of Object.entries(STATIC_FALLBACK_ANSWERS)) {
      questionMap.set(sId, {
        correct_option: cOpt,
        key_status: 'verified',
        scored: true,
        subject_category: 'General Studies',
      });
    }

    let unscoredCount = 0;
    const keyStatuses: Record<string, { correct_option: string | null; key_status: CanonicalKeyStatus }> = {};

    for (const q of payload.questions) {
      const qId = String(q.id);
      const dbQ = questionMap.get(qId);

      const selected = payload.answers[q.id] || payload.answers[String(q.id)] || null;
      const isTimeout = !!payload.timeouts[q.id] || !!payload.timeouts[String(q.id)];
      const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap[q.id] || payload.timeSpentMap[String(q.id)] || 0));

      // Use DB subject_category or fallback
      const subject = dbQ?.subject_category || q.subject_category || 'CORE';
      computedTotalTime += timeSpent;

      const graded = gradeSingleAttempt(dbQ, selected, isTimeout);
      keyStatuses[qId] = {
        correct_option: graded.correct_option,
        key_status: graded.key_status,
      };

      let isCorrect: boolean | null = graded.isCorrect;

      if (graded.excludedFromScore) {
        // Reference-only / key_unavailable / withdrawn items are excluded from scored accuracy
        unscoredCount += 1;
        isCorrect = null;
      } else {
        if (!computedSubjectStats[subject]) {
          computedSubjectStats[subject] = { correct: 0, total: 0 };
        }
        computedSubjectStats[subject].total += 1;

        if (graded.isCorrect === true) {
          correctCount += 1;
          computedSubjectStats[subject].correct += 1;
        } else if (graded.isCorrect === false) {
          incorrectCount += 1;
        } else {
          unattemptedCount += 1;
        }
      }

      questionAttemptRows.push({
        session_id: '', // will be filled after session insert
        user_id: payload.userId,
        question_id: qId,
        selected_option: selected,
        is_correct: isCorrect,
        time_spent_seconds: timeSpent,
        subject_category: subject,
      });
    }

    // Ensure totals add up (excluding reference_only/unscored items)
    const scoredTotal = totalQuestions - unscoredCount;
    if (correctCount + incorrectCount + unattemptedCount !== scoredTotal) {
      const accounted = correctCount + incorrectCount + unattemptedCount;
      const diff = scoredTotal - accounted;
      if (diff > 0) {
        unattemptedCount += diff;
      }
    }

    // 2. Compute percentile BEFORE inserting the session (ONLY IF RANKED)
    let computedPercentile: number = 0;
    if (isRanked) {
      const { data: pData, error: pError } = await supabase.rpc('get_user_percentile', {
        target_score: correctCount,
      });
      if (!pError && pData !== null) {
        computedPercentile = Number(pData);
      } else {
        console.warn("Percentile fetch warning (expected on first session):", pError);
      }
    }

    // 3. Insert into the appropriate session table
    let sessionId = '';
    if (isRanked) {
      const { data: session, error: sessionError } = await supabase
        .from('quiz_sessions')
        .insert({
          user_id: payload.userId,
          correct_count: correctCount,
          incorrect_count: incorrectCount,
          unattempted_count: unattemptedCount,
          total_time_seconds: computedTotalTime,
          subject_stats: computedSubjectStats,
          percentile: computedPercentile,
          is_ranked: true,
        })
        .select('id')
        .single();

      if (sessionError) {
        console.error("CRITICAL SUBMISSION DB ERROR:", sessionError);
        return res.status(500).json({ error: "Database error", details: sessionError.message });
      }
      sessionId = session.id;
    } else {
      const { data: session, error: sessionError } = await supabase
        .from('training_sessions')
        .insert({
          user_id: payload.userId,
          correct_count: correctCount,
          incorrect_count: incorrectCount,
          unattempted_count: unattemptedCount,
          total_time_seconds: computedTotalTime,
          subject_stats: computedSubjectStats,
        })
        .select('id')
        .single();

      if (sessionError) {
        console.error("CRITICAL SUBMISSION DB ERROR:", sessionError);
        return res.status(500).json({ error: "Database error", details: sessionError.message });
      }
      sessionId = session.id;
    }

    // 4. Batch insert question_attempts with the session_id
    const attemptRowsWithSession = questionAttemptRows.map(row => ({
      ...row,
      session_id: sessionId,
    }));

    // Question attempts aren't strictly linked via foreign key to training_sessions in the schema yet,
    // but the session_id will correspond to a training_sessions UUID.
    const { error: attemptsError } = await supabase
      .from('question_attempts')
      .insert(attemptRowsWithSession);

    if (attemptsError) {
      console.error("CRITICAL SUBMISSION DB ERROR:", attemptsError);
      return res.status(500).json({ error: "Database error", details: attemptsError.message });
    }

    // 4.5 If Vanguard (ranked), count it against the user's profile
    if (isRanked) {
      const { error: rpcError } = await supabase.rpc('increment_vanguard_count', {
        user_id_param: payload.userId,
      });
      if (rpcError) {
        console.error("Failed to increment vanguard limit, but saving quiz anyway:", rpcError);
      }
    }

    // 4.6 Record Examiner Psyche Telemetry & 50:50 calls into user_psyche_telemetry
    try {
      const psycheRows: any[] = [];
      for (const q of payload.questions) {
        const qId = String(q.id);
        const dbQ = questionMap.get(qId);
        const selected = payload.answers[q.id] || payload.answers[String(q.id)] || null;
        if (!selected || !dbQ?.primary_operator || !dbQ.scored || !dbQ.correct_option) continue;

        const correctOpt = dbQ.correct_option.trim();
        const isCorrect = selected.toUpperCase() === correctOpt.toUpperCase();
        const marksDelta = isCorrect ? 2.0 : -0.66;
        const eliminated = payload.eliminatedOptions?.[qId] || payload.eliminatedOptions?.[String(q.id)] || [];
        const is5050 = !!payload.fiftyFiftyCalls?.[qId] || eliminated.length === 2;
        const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap[q.id] || payload.timeSpentMap[String(q.id)] || 0));

        psycheRows.push({
          user_id: payload.userId,
          question_id: qId,
          node_id: 'NODE-GS2-001',
          operator_tested: dbQ.primary_operator,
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

    // 5. Return success
    return res.status(200).json({
      sessionId,
      percentile: computedPercentile,
      stats: {
        correct: correctCount,
        incorrect: incorrectCount,
        unattempted: unattemptedCount,
        unscored: unscoredCount,
        totalTimeSeconds: computedTotalTime,
        subjectStats: computedSubjectStats,
      },
      keyStatuses,
    });
  } catch (err: any) {
    console.error("CRITICAL SUBMISSION DB ERROR:", err);
    return res.status(500).json({ error: err.message || "An unexpected error occurred." });
  }
}
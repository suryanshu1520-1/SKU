import { createClient } from "@supabase/supabase-js";
import {
  buildReviewItem,
  hydrateQuestions,
  type ReviewItem,
  type ReviewVerdict,
} from "./review-hydration.js";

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

export interface SubmitQuizHandlerDeps {
  getSupabase?: () => any;
}

export function createSubmitQuizHandler(deps: SubmitQuizHandlerDeps = {}) {
  const getSupabase = deps.getSupabase ?? defaultGetSupabase;

  return async function handler(req: any, res: any) {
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
    const reviewItems: ReviewItem[] = [];

    // 0. Hydrate question metadata & correct answers from all 4 sources to prevent client spoofing
    let questionMap;
    try {
      questionMap = await hydrateQuestions(
        supabase,
        payload.questions.map((q) => q.id),
        { strictDb: true }
      );
    } catch (hydrateErr: any) {
      console.error("DB Error hydrating questions:", hydrateErr);
      return res.status(500).json({ error: "Failed to verify questions against database." });
    }

    for (const q of payload.questions) {
      const qId = String(q.id);
      const dbQ = questionMap.get(qId);

      const rawSelected = payload.answers[q.id] || payload.answers[String(q.id)] || null;
      const selected = rawSelected ? String(rawSelected).trim().toUpperCase() : null;
      const isTimeout = !!payload.timeouts?.[q.id] || !!payload.timeouts?.[String(q.id)];
      const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap?.[q.id] || payload.timeSpentMap?.[String(q.id)] || 0));

      // Use DB subject_category or fallback
      const subject = dbQ?.subject || q.subject_category || 'CORE';

      if (!computedSubjectStats[subject]) {
        computedSubjectStats[subject] = { correct: 0, total: 0 };
      }
      computedSubjectStats[subject].total += 1;
      computedTotalTime += timeSpent;

      // Securely grab correct_option from DB
      const correctOpt = dbQ?.correctOption?.trim().toUpperCase() || '';

      let isCorrect: boolean | null = null;
      let verdict: ReviewVerdict = 'blank';

      if (!selected && !isTimeout) {
        unattemptedCount += 1;
        isCorrect = null;
        verdict = 'blank';
      } else if (selected === correctOpt && correctOpt !== '') {
        correctCount += 1;
        computedSubjectStats[subject].correct += 1;
        isCorrect = true;
        verdict = 'correct';
      } else if (selected && selected !== correctOpt) {
        incorrectCount += 1;
        isCorrect = false;
        verdict = 'wrong';
      } else if (isTimeout && !selected) {
        unattemptedCount += 1;
        isCorrect = null;
        verdict = 'blank';
      } else {
        unattemptedCount += 1;
        verdict = 'blank';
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

    // Ensure totals add up
    if (correctCount + incorrectCount + unattemptedCount !== totalQuestions) {
      const accounted = correctCount + incorrectCount + unattemptedCount;
      const diff = totalQuestions - accounted;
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
        if (!selected || !dbQ?.primaryOperator) continue;

        const correctOpt = dbQ.correctOption?.trim() || '';
        const isCorrect = selected.toUpperCase() === correctOpt.toUpperCase();
        const marksDelta = isCorrect ? 2.0 : -0.66;
        const eliminated = payload.eliminatedOptions?.[qId] || payload.eliminatedOptions?.[String(q.id)] || [];
        const is5050 = !!payload.fiftyFiftyCalls?.[qId] || eliminated.length === 2;
        const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap?.[q.id] || payload.timeSpentMap?.[String(q.id)] || 0));

        psycheRows.push({
          user_id: payload.userId,
          question_id: qId,
          node_id: dbQ.nodeId || 'NODE-GS2-001',
          operator_tested: dbQ.primaryOperator,
          selected_option: selected.toLowerCase(),
          official_key: correctOpt.toLowerCase() || 'a',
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
      kind: isRanked ? 'drill' : 'practice',
      percentile: computedPercentile,
      stats: {
        correct: correctCount,
        incorrect: incorrectCount,
        unattempted: unattemptedCount,
        totalTimeSeconds: computedTotalTime,
        subjectStats: computedSubjectStats,
      },
      reviewItems,
    });
  } catch (err: any) {
    console.error("CRITICAL SUBMISSION DB ERROR:", err);
    return res.status(500).json({ error: err.message || "An unexpected error occurred." });
  }
  };
}

export default createSubmitQuizHandler();
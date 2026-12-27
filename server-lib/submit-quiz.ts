import { createClient } from "@supabase/supabase-js";
import { getPYQById } from "./analytics/pyq_explorer.js";
import { inferExaminerOperator } from "./daily-challenge.js";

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
    const staticQuestionIds = payload.questions
      .map(q => String(q.id))
      .filter(id => !id.startsWith('ca_') && !id.startsWith('static_') && !id.startsWith('pyq_'));

    const caQuestionIds = payload.questions
      .map(q => String(q.id))
      .filter(id => id.startsWith('ca_'))
      .map(id => id.replace(/^ca_/, ''));

    const pyqQuestionIds = payload.questions
      .map(q => String(q.id))
      .filter(id => id.startsWith('pyq_'))
      .map(id => id.replace(/^pyq_/, ''));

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
        .select('id, correct_index, subject, question, primary_operator, node_id')
        .in('id', caQuestionIds);

      if (caError) {
        // Fallback select if extended psyche columns are not present in an older schema
        const fallbackCa = await supabase
          .from('current_affairs_mcqs')
          .select('id, correct_index, subject, question')
          .in('id', caQuestionIds);

        if (fallbackCa.error) {
          console.error("DB Error fetching current affairs mcqs:", fallbackCa.error);
          return res.status(500).json({ error: "Failed to verify current affairs questions against database." });
        }
        caQuestions = fallbackCa.data || [];
      } else {
        caQuestions = cData || [];
      }
    }

    const questionMap = new Map<string, { correct_option: string; subject_category: string; primary_operator?: string; node_id?: string }>();

    for (const q of dbQuestions) {
      questionMap.set(String(q.id), {
        correct_option: q.correct_option?.trim() || '',
        subject_category: q.subject_category || 'CORE',
        primary_operator: q.primary_operator || undefined,
      });
    }

    const optionKeys = ['A', 'B', 'C', 'D'];
    for (const q of caQuestions) {
      const correctOpt = optionKeys[q.correct_index] || 'A';
      const inferredOp = q.primary_operator || inferExaminerOperator(q.question || '') || undefined;
      questionMap.set(`ca_${q.id}`, {
        correct_option: correctOpt,
        subject_category: q.subject || 'Current Affairs',
        primary_operator: inferredOp,
        node_id: q.node_id || undefined,
      });
      questionMap.set(String(q.id), {
        correct_option: correctOpt,
        subject_category: q.subject || 'Current Affairs',
        primary_operator: inferredOp,
        node_id: q.node_id || undefined,
      });
    }

    for (const rawPyqId of pyqQuestionIds) {
      const pyq = getPYQById(rawPyqId);
      if (pyq) {
        const inferredOp = inferExaminerOperator(
          [pyq.stem, ...(pyq.options || [])].join(' '),
          pyq.qualifiers?.extreme
        ) || undefined;
        questionMap.set(`pyq_${rawPyqId}`, {
          correct_option: pyq.correctKey?.trim().toUpperCase() || 'C',
          subject_category: pyq.subject || 'General Studies',
          primary_operator: inferredOp,
        });
        questionMap.set(rawPyqId, {
          correct_option: pyq.correctKey?.trim().toUpperCase() || 'C',
          subject_category: pyq.subject || 'General Studies',
          primary_operator: inferredOp,
        });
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
        subject_category: 'General Studies'
      });
    }

    for (const q of payload.questions) {
      const qId = String(q.id);
      const dbQ = questionMap.get(qId);
      
      const selected = payload.answers[q.id] || payload.answers[String(q.id)] || null;
      const isTimeout = !!payload.timeouts[q.id] || !!payload.timeouts[String(q.id)];
      const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap[q.id] || payload.timeSpentMap[String(q.id)] || 0));
      
      // Use DB subject_category or fallback
      const subject = dbQ?.subject_category || q.subject_category || 'CORE';

      if (!computedSubjectStats[subject]) {
        computedSubjectStats[subject] = { correct: 0, total: 0 };
      }
      computedSubjectStats[subject].total += 1;
      computedTotalTime += timeSpent;
      
      // Securely grab correct_option from DB
      const correctOpt = dbQ?.correct_option?.trim() || '';

      let isCorrect: boolean | null = null;

      if (!selected && !isTimeout) {
        unattemptedCount += 1;
        isCorrect = null;
      } else if (selected === correctOpt) {
        correctCount += 1;
        computedSubjectStats[subject].correct += 1;
        isCorrect = true;
      } else if (selected && selected !== correctOpt) {
        incorrectCount += 1;
        isCorrect = false;
      } else if (isTimeout && !selected) {
        unattemptedCount += 1;
        isCorrect = null;
      } else {
        unattemptedCount += 1;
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
        if (!selected || !dbQ?.primary_operator) continue;

        const correctOpt = dbQ.correct_option?.trim() || '';
        const isCorrect = selected.toUpperCase() === correctOpt.toUpperCase();
        const marksDelta = isCorrect ? 2.0 : -0.66;
        const eliminated = payload.eliminatedOptions?.[qId] || payload.eliminatedOptions?.[String(q.id)] || [];
        const is5050 = !!payload.fiftyFiftyCalls?.[qId] || eliminated.length === 2;
        const timeSpent = Math.min(60, Math.max(0, payload.timeSpentMap[q.id] || payload.timeSpentMap[String(q.id)] || 0));

        psycheRows.push({
          user_id: payload.userId,
          question_id: qId,
          node_id: dbQ.node_id || 'NODE-GS2-001',
          operator_tested: dbQ.primary_operator,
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
      percentile: computedPercentile,
      stats: {
        correct: correctCount,
        incorrect: incorrectCount,
        unattempted: unattemptedCount,
        totalTimeSeconds: computedTotalTime,
        subjectStats: computedSubjectStats,
      },
    });
  } catch (err: any) {
    console.error("CRITICAL SUBMISSION DB ERROR:", err);
    return res.status(500).json({ error: err.message || "An unexpected error occurred." });
  }
}
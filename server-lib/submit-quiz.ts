import { createClient } from "@supabase/supabase-js";
import { getPYQById } from "./analytics/pyq_explorer.js";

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

const GUEST_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const GUEST_RATE_LIMIT_MAX_REQUESTS = 10;
const MAX_QUESTIONS_PER_SUBMISSION = 100;

export class GuestRateLimiter {
  private hits = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(windowMs = GUEST_RATE_LIMIT_WINDOW_MS, maxRequests = GUEST_RATE_LIMIT_MAX_REQUESTS) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  check(ip: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(ip) || []).filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(ip, recent);
      return { allowed: false, retryAfterSeconds };
    }

    recent.push(now);
    this.hits.set(ip, recent);

    // Opportunistic cleanup so long-lived servers don't retain stale IP buckets
    if (this.hits.size > 2000) {
      for (const [key, timestamps] of this.hits.entries()) {
        const active = timestamps.filter((ts) => ts > cutoff);
        if (active.length === 0) this.hits.delete(key);
        else this.hits.set(key, active);
      }
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }
}

function getClientIp(req: any): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function formatExistingSessionResponse(existing: any, isRanked: boolean) {
  return {
    sessionId: existing.id,
    idempotentReplay: true,
    percentile: isRanked ? Number(existing.percentile ?? 0) : 0,
    stats: {
      correct: Number(existing.correct_count ?? 0),
      incorrect: Number(existing.incorrect_count ?? 0),
      unattempted: Number(existing.unattempted_count ?? 0),
      totalTimeSeconds: Number(existing.total_time_seconds ?? 0),
      subjectStats: existing.subject_stats || {},
    },
  };
}

async function findExistingSessionByAttemptId(
  supabase: any,
  userId: string,
  clientAttemptId: string,
  isRanked: boolean
) {
  const table = isRanked ? 'quiz_sessions' : 'training_sessions';
  const columns = isRanked
    ? 'id, correct_count, incorrect_count, unattempted_count, total_time_seconds, subject_stats, percentile'
    : 'id, correct_count, incorrect_count, unattempted_count, total_time_seconds, subject_stats';

  const { data, error } = await supabase
    .from(table)
    .select(columns)
    .eq('user_id', userId)
    .eq('client_attempt_id', clientAttemptId)
    .maybeSingle();

  if (error) {
    // Gracefully degrade if the migration hasn't been applied in an environment yet
    if (error.code === '42703') {
      return null;
    }
    throw error;
  }

  return data || null;
}

async function gradeSubmissionQuestions(supabase: any, payload: SubmitPayload, userId: string | null) {
  const answers = payload.answers || {};
  const timeouts = payload.timeouts || {};
  const timeSpentMap = payload.timeSpentMap || {};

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

  // Fetch correct answers from DB to prevent client spoofing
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
      throw new Error(`STATIC_DB_ERROR: ${dbError.message || 'Failed to verify questions against database.'}`);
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
      throw new Error(`CA_DB_ERROR: ${caError.message || 'Failed to verify current affairs questions against database.'}`);
    }
    caQuestions = cData || [];
  }

  const questionMap = new Map<string, { correct_option: string; subject_category: string; primary_operator?: string }>();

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
    questionMap.set(`ca_${q.id}`, {
      correct_option: correctOpt,
      subject_category: q.subject || 'Current Affairs'
    });
    questionMap.set(String(q.id), {
      correct_option: correctOpt,
      subject_category: q.subject || 'Current Affairs'
    });
  }

  for (const rawPyqId of pyqQuestionIds) {
    const pyq = getPYQById(rawPyqId);
    if (pyq) {
      questionMap.set(`pyq_${rawPyqId}`, {
        correct_option: pyq.correctKey?.trim().toUpperCase() || 'C',
        subject_category: pyq.subject || 'General Studies'
      });
      questionMap.set(rawPyqId, {
        correct_option: pyq.correctKey?.trim().toUpperCase() || 'C',
        subject_category: pyq.subject || 'General Studies'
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

    const selected = answers[q.id] || answers[qId] || null;
    const isTimeout = !!timeouts[q.id] || !!timeouts[qId];
    const timeSpent = Math.min(60, Math.max(0, timeSpentMap[q.id] || timeSpentMap[qId] || 0));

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

    if (userId) {
      questionAttemptRows.push({
        session_id: '', // will be filled after session insert
        user_id: userId,
        question_id: qId,
        selected_option: selected,
        is_correct: isCorrect,
        time_spent_seconds: timeSpent,
        subject_category: subject,
      });
    }
  }

  // Ensure totals add up
  if (correctCount + incorrectCount + unattemptedCount !== totalQuestions) {
    const accounted = correctCount + incorrectCount + unattemptedCount;
    const diff = totalQuestions - accounted;
    if (diff > 0) {
      unattemptedCount += diff;
    }
  }

  return {
    correctCount,
    incorrectCount,
    unattemptedCount,
    computedTotalTime,
    computedSubjectStats,
    questionAttemptRows,
    questionMap,
  };
}

export interface SubmitQuizDeps {
  getSupabase?: () => any;
  guestRateLimiter?: GuestRateLimiter;
}

const defaultGuestRateLimiter = new GuestRateLimiter();

export function createSubmitQuizHandler(deps: SubmitQuizDeps = {}) {
  const getSupabase = deps.getSupabase || defaultGetSupabase;
  const guestRateLimiter = deps.guestRateLimiter || defaultGuestRateLimiter;

  return async function handler(req: any, res: any) {
    // Handle preflight
    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const authHeader = req.headers['authorization'] || '';
    const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

    const supabase = getSupabase();
    if (!supabase) {
      return res.status(503).json({ error: "SERVICE_UNAVAILABLE", message: "Evaluation service database unavailable." });
    }

    const payload: SubmitPayload = req.body || {};

    // Read-only, rate-limited guest grading branch when no Authorization token is present
    if (!token) {
      const clientIp = getClientIp(req);
      const rateCheck = guestRateLimiter.check(clientIp);
      if (!rateCheck.allowed) {
        if (typeof res.setHeader === 'function') {
          res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        }
        return res.status(429).json({
          error: "RATE_LIMITED",
          message: "Too many guest quiz grading requests. Please wait a few minutes or sign in.",
          retryAfterSeconds: rateCheck.retryAfterSeconds,
        });
      }

      if (!Array.isArray(payload.questions) || payload.questions.length === 0 || !payload.answers) {
        return res.status(400).json({ error: "Missing required fields: questions, answers" });
      }

      if (payload.questions.length > MAX_QUESTIONS_PER_SUBMISSION) {
        return res.status(400).json({ error: `Too many questions in a single submission (max ${MAX_QUESTIONS_PER_SUBMISSION}).` });
      }

      try {
        const graded = await gradeSubmissionQuestions(supabase, payload, null);

        // Return aggregate counts and subject stats only — never return correct_option answer keys in bulk
        return res.status(200).json({
          sessionId: null,
          guest: true,
          percentile: 0,
          stats: {
            correct: graded.correctCount,
            incorrect: graded.incorrectCount,
            unattempted: graded.unattemptedCount,
            totalTimeSeconds: graded.computedTotalTime,
            subjectStats: graded.computedSubjectStats,
          },
        });
      } catch (err: any) {
        console.error("GUEST GRADING ERROR:", err);
        return res.status(500).json({ error: "Failed to grade guest quiz against database." });
      }
    }

    // Authenticated path: validate Supabase Bearer token (returns 401 on expired/invalid tokens so fetchWithAuth can refresh)
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid or expired token." });
    }

    try {
      // Override payload.userId with the securely resolved user.id
      payload.userId = user.id;

      if (!payload.userId || !Array.isArray(payload.questions) || payload.questions.length === 0 || !payload.answers) {
        return res.status(400).json({ error: "Missing required fields: userId, questions, answers" });
      }

      if (payload.questions.length > MAX_QUESTIONS_PER_SUBMISSION) {
        return res.status(400).json({ error: `Too many questions in a single submission (max ${MAX_QUESTIONS_PER_SUBMISSION}).` });
      }

      const isRanked = payload.isRanked !== undefined ? payload.isRanked : true;
      const clientAttemptId =
        typeof payload.clientAttemptId === 'string' && payload.clientAttemptId.trim().length > 0
          ? payload.clientAttemptId.trim().slice(0, 128)
          : null;

      // 0. Idempotency check: if this clientAttemptId was already committed, return the existing scorecard
      if (clientAttemptId) {
        const existingSession = await findExistingSessionByAttemptId(supabase, payload.userId, clientAttemptId, isRanked);
        if (existingSession) {
          return res.status(200).json(formatExistingSessionResponse(existingSession, isRanked));
        }
      }

      // 1. Grade questions server-side
      const {
        correctCount,
        incorrectCount,
        unattemptedCount,
        computedTotalTime,
        computedSubjectStats,
        questionAttemptRows,
        questionMap,
      } = await gradeSubmissionQuestions(supabase, payload, payload.userId);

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

      // 3. Insert into the appropriate session table (with client_attempt_id for idempotency)
      let sessionId = '';
      if (isRanked) {
        const insertRow: Record<string, any> = {
          user_id: payload.userId,
          correct_count: correctCount,
          incorrect_count: incorrectCount,
          unattempted_count: unattemptedCount,
          total_time_seconds: computedTotalTime,
          subject_stats: computedSubjectStats,
          percentile: computedPercentile,
          is_ranked: true,
        };
        if (clientAttemptId) insertRow.client_attempt_id = clientAttemptId;

        const { data: session, error: sessionError } = await supabase
          .from('quiz_sessions')
          .insert(insertRow)
          .select('id')
          .single();

        if (sessionError) {
          // Concurrent retry race condition: unique index caught duplicate client_attempt_id
          if (sessionError.code === '23505' && clientAttemptId) {
            const existing = await findExistingSessionByAttemptId(supabase, payload.userId, clientAttemptId, true);
            if (existing) {
              return res.status(200).json(formatExistingSessionResponse(existing, true));
            }
          }
          console.error("CRITICAL SUBMISSION DB ERROR:", sessionError);
          return res.status(500).json({ error: "Database error", details: sessionError.message });
        }
        sessionId = session.id;
      } else {
        const insertRow: Record<string, any> = {
          user_id: payload.userId,
          correct_count: correctCount,
          incorrect_count: incorrectCount,
          unattempted_count: unattemptedCount,
          total_time_seconds: computedTotalTime,
          subject_stats: computedSubjectStats,
        };
        if (clientAttemptId) insertRow.client_attempt_id = clientAttemptId;

        const { data: session, error: sessionError } = await supabase
          .from('training_sessions')
          .insert(insertRow)
          .select('id')
          .single();

        if (sessionError) {
          if (sessionError.code === '23505' && clientAttemptId) {
            const existing = await findExistingSessionByAttemptId(supabase, payload.userId, clientAttemptId, false);
            if (existing) {
              return res.status(200).json(formatExistingSessionResponse(existing, false));
            }
          }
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

      // 4.5 If Vanguard (ranked), count it against the user's profile (runs at most once per client_attempt_id)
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
          const selected = payload.answers[q.id] || payload.answers[qId] || null;
          if (!selected || !dbQ?.primary_operator) continue;

          const correctOpt = dbQ.correct_option?.trim() || '';
          const isCorrect = selected.toUpperCase() === correctOpt.toUpperCase();
          const marksDelta = isCorrect ? 2.0 : -0.66;
          const eliminated = payload.eliminatedOptions?.[qId] || payload.eliminatedOptions?.[String(q.id)] || [];
          const is5050 = !!payload.fiftyFiftyCalls?.[qId] || eliminated.length === 2;
          const timeSpent = Math.min(60, Math.max(0, (payload.timeSpentMap?.[q.id] || payload.timeSpentMap?.[qId] || 0)));

          psycheRows.push({
            user_id: payload.userId,
            question_id: qId,
            node_id: 'NODE-GS2-001',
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

      // 4.7 Best-effort cleanup of active quiz checkpoint once submitted
      try {
        await supabase
          .from('quiz_checkpoints')
          .delete()
          .eq('user_id', payload.userId);
      } catch (checkpointCleanupErr) {
        console.warn('Non-fatal: Failed to clear quiz checkpoint after submission:', checkpointCleanupErr);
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
  };
}

const defaultHandler = createSubmitQuizHandler();
export default defaultHandler;
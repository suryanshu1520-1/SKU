import { createClient } from "@supabase/supabase-js";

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

export interface QuizCheckpointPayload {
  clientAttemptId: string;
  isRanked?: boolean;
  pacingMode?: string;
  currentQuestionIndex?: number;
  questions: any[];
  userAnswers?: Record<string, string>;
  pendingAnswersMap?: Record<string, string>;
  lockedMap?: Record<string, boolean>;
  timeouts?: Record<string, boolean>;
  timeLeftMap?: Record<string, number>;
  timeSpentMap?: Record<string, number>;
  markedForReviewMap?: Record<string, boolean>;
  eliminatedOptionsMap?: Record<string, string[]>;
  revealedAnswers?: Record<string, string>;
}

export interface QuizCheckpointDeps {
  getSupabase?: () => any;
}

const MAX_CHECKPOINT_QUESTIONS = 100;

export function createQuizCheckpointHandler(deps: QuizCheckpointDeps = {}) {
  const getSupabase = deps.getSupabase || defaultGetSupabase;

  return async function handler(req: any, res: any) {
    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const authHeader = req.headers['authorization'] || '';
    const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

    if (!token) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Authentication required for quiz checkpoints." });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return res.status(503).json({ error: "SERVICE_UNAVAILABLE", message: "Checkpoint storage unavailable." });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid or expired token." });
    }

    try {
      if (req.method === 'GET') {
        const { data, error } = await supabase
          .from('quiz_checkpoints')
          .select(
            'user_id, client_attempt_id, is_ranked, pacing_mode, current_question_index, questions, user_answers, pending_answers_map, locked_map, timeouts, time_left_map, time_spent_map, marked_for_review_map, eliminated_options_map, revealed_answers, updated_at'
          )
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) {
          console.error('[quiz-checkpoint] GET error:', error);
          return res.status(500).json({ error: "Failed to load quiz checkpoint." });
        }

        if (!data) {
          return res.status(200).json({ checkpoint: null });
        }

        return res.status(200).json({
          checkpoint: {
            userId: data.user_id,
            clientAttemptId: data.client_attempt_id,
            isRanked: Boolean(data.is_ranked),
            pacingMode: data.pacing_mode || 'standard',
            currentQuestionIndex: Number(data.current_question_index) || 0,
            questions: Array.isArray(data.questions) ? data.questions : [],
            userAnswers: data.user_answers || {},
            pendingAnswersMap: data.pending_answers_map || {},
            lockedMap: data.locked_map || {},
            timeouts: data.timeouts || {},
            timeLeftMap: data.time_left_map || {},
            timeSpentMap: data.time_spent_map || {},
            markedForReviewMap: data.marked_for_review_map || {},
            eliminatedOptionsMap: data.eliminated_options_map || {},
            revealedAnswers: data.revealed_answers || {},
            updatedAt: data.updated_at,
          },
        });
      }

      if (req.method === 'DELETE') {
        const { error } = await supabase
          .from('quiz_checkpoints')
          .delete()
          .eq('user_id', user.id);

        if (error) {
          console.error('[quiz-checkpoint] DELETE error:', error);
          return res.status(500).json({ error: "Failed to clear quiz checkpoint." });
        }

        return res.status(200).json({ cleared: true });
      }

      // POST or PUT: upsert active checkpoint
      const body: QuizCheckpointPayload = req.body || {};
      const clientAttemptId = typeof body.clientAttemptId === 'string' ? body.clientAttemptId.trim() : '';

      if (!clientAttemptId || clientAttemptId.length > 128) {
        return res.status(400).json({ error: "Invalid or missing clientAttemptId." });
      }

      if (!Array.isArray(body.questions) || body.questions.length === 0 || body.questions.length > MAX_CHECKPOINT_QUESTIONS) {
        return res.status(400).json({ error: "Invalid questions payload for checkpoint." });
      }

      const nowIso = new Date().toISOString();
      const row = {
        user_id: user.id,
        client_attempt_id: clientAttemptId,
        is_ranked: Boolean(body.isRanked),
        pacing_mode: typeof body.pacingMode === 'string' ? body.pacingMode : 'standard',
        current_question_index: Math.max(0, Math.min(body.questions.length - 1, Number(body.currentQuestionIndex) || 0)),
        questions: body.questions,
        user_answers: body.userAnswers && typeof body.userAnswers === 'object' ? body.userAnswers : {},
        pending_answers_map: body.pendingAnswersMap && typeof body.pendingAnswersMap === 'object' ? body.pendingAnswersMap : {},
        locked_map: body.lockedMap && typeof body.lockedMap === 'object' ? body.lockedMap : {},
        timeouts: body.timeouts && typeof body.timeouts === 'object' ? body.timeouts : {},
        time_left_map: body.timeLeftMap && typeof body.timeLeftMap === 'object' ? body.timeLeftMap : {},
        time_spent_map: body.timeSpentMap && typeof body.timeSpentMap === 'object' ? body.timeSpentMap : {},
        marked_for_review_map: body.markedForReviewMap && typeof body.markedForReviewMap === 'object' ? body.markedForReviewMap : {},
        eliminated_options_map: body.eliminatedOptionsMap && typeof body.eliminatedOptionsMap === 'object' ? body.eliminatedOptionsMap : {},
        revealed_answers: body.revealedAnswers && typeof body.revealedAnswers === 'object' ? body.revealedAnswers : {},
        updated_at: nowIso,
      };

      const { error } = await supabase
        .from('quiz_checkpoints')
        .upsert(row, { onConflict: 'user_id' });

      if (error) {
        console.error('[quiz-checkpoint] UPSERT error:', error);
        return res.status(500).json({ error: "Failed to save quiz checkpoint." });
      }

      return res.status(200).json({ saved: true, updatedAt: nowIso });
    } catch (err: any) {
      console.error('[quiz-checkpoint] Unexpected error:', err);
      return res.status(500).json({ error: err?.message || "Unexpected checkpoint error." });
    }
  };
}

const defaultHandler = createQuizCheckpointHandler();
export default defaultHandler;

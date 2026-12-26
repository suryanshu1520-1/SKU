-- ============================================================================
-- Migration: 20261226153000_quiz_idempotency_and_checkpoints.sql
-- Description:
--   1. Adds unique client_attempt_id column to quiz_sessions and training_sessions
--      for idempotent quiz submission retries.
--   2. Creates quiz_checkpoints table for cross-device authenticated drill recovery.
-- ============================================================================

-- 1. Idempotency columns on quiz_sessions and training_sessions
ALTER TABLE public.quiz_sessions
  ADD COLUMN IF NOT EXISTS client_attempt_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quiz_sessions_client_attempt_id
  ON public.quiz_sessions (client_attempt_id)
  WHERE client_attempt_id IS NOT NULL;

ALTER TABLE public.training_sessions
  ADD COLUMN IF NOT EXISTS client_attempt_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_training_sessions_client_attempt_id
  ON public.training_sessions (client_attempt_id)
  WHERE client_attempt_id IS NOT NULL;

-- 2. Authenticated server-side quiz checkpoints (one active drill per user)
CREATE TABLE IF NOT EXISTS public.quiz_checkpoints (
  user_id                UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  client_attempt_id      TEXT NOT NULL,
  is_ranked              BOOLEAN NOT NULL DEFAULT false,
  pacing_mode            TEXT NOT NULL DEFAULT 'standard',
  current_question_index INTEGER NOT NULL DEFAULT 0,
  questions              JSONB NOT NULL DEFAULT '[]'::jsonb,
  user_answers           JSONB NOT NULL DEFAULT '{}'::jsonb,
  pending_answers_map    JSONB NOT NULL DEFAULT '{}'::jsonb,
  locked_map             JSONB NOT NULL DEFAULT '{}'::jsonb,
  timeouts               JSONB NOT NULL DEFAULT '{}'::jsonb,
  time_left_map          JSONB NOT NULL DEFAULT '{}'::jsonb,
  time_spent_map         JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review_map  JSONB NOT NULL DEFAULT '{}'::jsonb,
  eliminated_options_map JSONB NOT NULL DEFAULT '{}'::jsonb,
  revealed_answers       JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_quiz_checkpoints_updated_at
  ON public.quiz_checkpoints (updated_at DESC);

ALTER TABLE public.quiz_checkpoints ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own quiz checkpoints" ON public.quiz_checkpoints;
CREATE POLICY "Users can manage own quiz checkpoints"
  ON public.quiz_checkpoints
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_checkpoints TO authenticated;
GRANT ALL ON public.quiz_checkpoints TO service_role;

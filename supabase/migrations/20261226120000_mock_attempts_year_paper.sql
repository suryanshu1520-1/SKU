-- ============================================================
-- Migration: Allow GS1_YEAR_PAPER in mock_attempts.paper_code
-- Date: 2026-12-26
-- ============================================================

ALTER TABLE public.mock_attempts
  DROP CONSTRAINT IF EXISTS mock_attempts_paper_code_check;

ALTER TABLE public.mock_attempts
  ADD CONSTRAINT mock_attempts_paper_code_check
  CHECK (paper_code IN ('GS1_FULL', 'GS1_HALF', 'GS1_SECTION', 'GS1_YEAR_PAPER'));

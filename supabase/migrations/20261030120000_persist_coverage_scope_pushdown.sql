-- supabase/migrations/20261030120000_persist_coverage_scope_pushdown.sql
-- Persist versioned coverage_scope classification metadata and index scoped feed queries.
--
-- Changes:
--   1. Add classification_version column to public.current_affairs
--   2. Add partial composite B-tree index idx_ca_scope_created_id on
--      (coverage_scope, created_at DESC, id DESC) WHERE source <> 'PIB_Digest'
--   3. Update publish_news_dispatch_atomic to accept and persist p_classification_version
--      while preserving search_path pinning and service_role-only execution grants.

BEGIN;

-- 1. Track which CLASSIFICATION_VERSION produced each stored coverage_scope
ALTER TABLE public.current_affairs
  ADD COLUMN IF NOT EXISTS classification_version TEXT;

-- 2. Partial composite B-tree index matching scoped feed filters and tie-break ordering
CREATE INDEX IF NOT EXISTS idx_ca_scope_created_id
  ON public.current_affairs (coverage_scope, created_at DESC, id DESC)
  WHERE source <> 'PIB_Digest';

-- 3. Replace publish_news_dispatch_atomic to persist classification_version alongside coverage_scope
DROP FUNCTION IF EXISTS public.publish_news_dispatch_atomic(
  text, text, text[], text, text, text, text, text, text, text,
  jsonb, jsonb, text, text, text, text, text, timestamptz
);

CREATE OR REPLACE FUNCTION public.publish_news_dispatch_atomic(
  p_candidate_bucket_key TEXT,
  p_accepted_match_key TEXT,
  p_actors TEXT[],
  p_institution TEXT,
  p_action_domain TEXT,
  p_event_window TEXT,
  p_coverage_scope TEXT,
  p_development_id TEXT,
  p_change_kind TEXT,
  p_headline TEXT,
  p_summary_snapshot JSONB,
  p_evidence_bundle JSONB,
  p_india_posture TEXT,
  p_idempotency_key TEXT,
  p_public_url TEXT,
  p_source TEXT,
  p_ministry TEXT,
  p_source_published_at TIMESTAMPTZ,
  p_classification_version TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_story_id UUID;
  v_revision_no INT;
  v_revision_id UUID;
  v_article_id UUID;
  v_existing_rev UUID;
  v_now TIMESTAMPTZ := timezone('utc', now());
BEGIN
  -- 1. Strictly serialize concurrent workers examining the same episode bucket
  PERFORM pg_advisory_xact_lock(hashtext(p_candidate_bucket_key));

  -- 2. Idempotency check: if this exact revision was already published, return committed state
  SELECT id, story_id, revision_no INTO v_existing_rev, v_story_id, v_revision_no
  FROM public.news_dispatch_revisions
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_rev IS NOT NULL THEN
    SELECT public_article_id INTO v_article_id FROM public.news_stories WHERE id = v_story_id;
    RETURN jsonb_build_object(
      'status', 'idempotent_duplicate',
      'story_id', v_story_id,
      'revision_no', v_revision_no,
      'revision_id', v_existing_rev,
      'article_id', v_article_id
    );
  END IF;

  -- 3. Resolve or insert canonical story
  SELECT id, current_revision_no, public_article_id
  INTO v_story_id, v_revision_no, v_article_id
  FROM public.news_stories
  WHERE accepted_match_key = p_accepted_match_key
  FOR UPDATE;

  IF v_story_id IS NULL THEN
    INSERT INTO public.news_stories (
      candidate_bucket_key,
      accepted_match_key,
      title,
      actors,
      institution,
      action_domain,
      event_window,
      coverage_scope,
      review_state,
      current_revision_no
    ) VALUES (
      p_candidate_bucket_key,
      p_accepted_match_key,
      p_headline,
      p_actors,
      p_institution,
      p_action_domain,
      p_event_window,
      p_coverage_scope,
      'published',
      1
    ) RETURNING id INTO v_story_id;

    v_revision_no := 1;
  ELSE
    v_revision_no := v_revision_no + 1;
    UPDATE public.news_stories
    SET current_revision_no = v_revision_no,
        review_state = 'published',
        updated_at = v_now
    WHERE id = v_story_id;
  END IF;

  -- 4. Insert immutable dispatch revision
  INSERT INTO public.news_dispatch_revisions (
    story_id,
    revision_no,
    development_id,
    change_kind,
    headline,
    summary_snapshot,
    evidence_bundle,
    india_posture,
    content_version,
    policy_version,
    prompt_version,
    idempotency_key,
    published_at
  ) VALUES (
    v_story_id,
    v_revision_no,
    p_development_id,
    p_change_kind,
    p_headline,
    p_summary_snapshot,
    p_evidence_bundle,
    p_india_posture,
    v_revision_no,
    'support_v2',
    'v1',
    p_idempotency_key,
    v_now
  ) RETURNING id INTO v_revision_id;

  -- 5. Upsert public current_affairs projection with graph_status='skipped'
  -- Checks existing row to guarantee created_at immutability
  SELECT id INTO v_article_id FROM public.current_affairs WHERE url = p_public_url;

  IF v_article_id IS NULL THEN
    INSERT INTO public.current_affairs (
      source,
      ministry,
      headline,
      summary,
      url,
      published_at,
      source_published_at,
      coverage_scope,
      classification_version,
      content_version,
      story_id,
      graph_status,
      created_at
    ) VALUES (
      p_source,
      p_ministry,
      p_headline,
      p_summary_snapshot,
      p_public_url,
      v_now,
      p_source_published_at,
      p_coverage_scope,
      p_classification_version,
      v_revision_no,
      v_story_id,
      'skipped', -- International firewall: exempt from domestic Indian policy graph
      v_now
    ) RETURNING id INTO v_article_id;
  ELSE
    UPDATE public.current_affairs
    SET headline = p_headline,
        summary = p_summary_snapshot,
        coverage_scope = p_coverage_scope,
        classification_version = p_classification_version,
        content_version = v_revision_no,
        story_id = v_story_id,
        graph_status = 'skipped'
    WHERE id = v_article_id;
  END IF;

  -- Link public article back to story
  UPDATE public.news_stories
  SET public_article_id = v_article_id
  WHERE id = v_story_id;

  RETURN jsonb_build_object(
    'status', 'published',
    'story_id', v_story_id,
    'revision_no', v_revision_no,
    'revision_id', v_revision_id,
    'article_id', v_article_id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.publish_news_dispatch_atomic(
  text, text, text[], text, text, text, text, text, text, text,
  jsonb, jsonb, text, text, text, text, text, timestamptz, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.publish_news_dispatch_atomic(
  text, text, text[], text, text, text, text, text, text, text,
  jsonb, jsonb, text, text, text, text, text, timestamptz, text
) TO service_role;

COMMIT;

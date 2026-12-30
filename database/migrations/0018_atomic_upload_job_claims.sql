-- Stage 40: atomic claims and expiring leases for upload jobs.
-- Apply after migration 0017. All functions are service-role only.
ALTER TABLE public.upload_job_retries
  ADD COLUMN IF NOT EXISTS lease_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lease_token UUID;

CREATE OR REPLACE FUNCTION public.claim_upload_jobs(
  p_batch_size INTEGER DEFAULT 10,
  p_lease_seconds INTEGER DEFAULT 300
)
RETURNS TABLE (
  claimed_game_id UUID,
  claimed_job_type TEXT,
  claimed_attempt INTEGER,
  claimed_max_attempts INTEGER,
  claimed_lease_token UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  candidate RECORD;
BEGIN
  IF p_batch_size < 1 OR p_batch_size > 50 THEN
    RAISE EXCEPTION 'Batch size must be between 1 and 50.';
  END IF;
  IF p_lease_seconds < 30 OR p_lease_seconds > 3600 THEN
    RAISE EXCEPTION 'Lease must be between 30 and 3600 seconds.';
  END IF;

  FOR candidate IN
    SELECT g.id AS game_id, 'validate'::TEXT AS job_type, g.created_at
    FROM public.games g
    LEFT JOIN public.upload_job_retries r
      ON r.game_id = g.id AND r.job_type = 'validate'
    WHERE g.status IN ('UPLOADED', 'PROCESSING')
      AND (r.game_id IS NULL OR
        (r.state IN ('pending', 'retry_wait') AND
          (r.next_retry_at IS NULL OR r.next_retry_at <= NOW())) OR
        (r.state = 'running' AND (r.lease_until IS NULL OR r.lease_until <= NOW())))
      AND COALESCE(r.attempt_count, 0) < COALESCE(r.max_attempts, 3)

    UNION ALL

    SELECT g.id AS game_id, 'publish'::TEXT AS job_type, g.created_at
    FROM public.games g
    LEFT JOIN public.upload_job_retries r
      ON r.game_id = g.id AND r.job_type = 'publish'
    WHERE g.status IN ('VALIDATED', 'PUBLISHED')
      AND g.runtime_ready_at IS NULL
      AND (r.game_id IS NULL OR
        (r.state IN ('pending', 'retry_wait') AND
          (r.next_retry_at IS NULL OR r.next_retry_at <= NOW())) OR
        (r.state = 'running' AND (r.lease_until IS NULL OR r.lease_until <= NOW())))
      AND COALESCE(r.attempt_count, 0) < COALESCE(r.max_attempts, 3)
    ORDER BY created_at
    LIMIT p_batch_size
  LOOP
    PERFORM 1 FROM public.games g
      WHERE g.id = candidate.game_id
      FOR UPDATE SKIP LOCKED;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    INSERT INTO public.upload_job_retries AS existing (
      game_id, job_type, attempt_count, max_attempts, state,
      next_retry_at, started_at, finished_at, lease_until, lease_token
    ) VALUES (
      candidate.game_id, candidate.job_type, 1, 3, 'running',
      NULL, NOW(), NULL, NOW() + make_interval(secs => p_lease_seconds), gen_random_uuid()
    )
    ON CONFLICT (game_id, job_type) DO UPDATE SET
      attempt_count = existing.attempt_count + 1,
      state = 'running',
      next_retry_at = NULL,
      started_at = NOW(),
      finished_at = NULL,
      lease_until = NOW() + make_interval(secs => p_lease_seconds),
      lease_token = gen_random_uuid()
    WHERE existing.state <> 'dead_letter'
      AND existing.attempt_count < existing.max_attempts
      AND (
        existing.state IN ('pending', 'retry_wait')
        AND (existing.next_retry_at IS NULL OR existing.next_retry_at <= NOW())
        OR existing.state = 'running' AND (existing.lease_until IS NULL OR existing.lease_until <= NOW())
      )
    RETURNING existing.attempt_count, existing.max_attempts, existing.lease_token
      INTO claimed_attempt, claimed_max_attempts, claimed_lease_token;

    IF FOUND THEN
      claimed_game_id := candidate.game_id;
      claimed_job_type := candidate.job_type;
      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_upload_job(
  p_game_id UUID,
  p_job_type TEXT,
  p_state TEXT,
  p_error TEXT DEFAULT NULL,
  p_retry_delay_seconds INTEGER DEFAULT 0,
  p_lease_token UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_job_type NOT IN ('validate', 'publish') THEN
    RAISE EXCEPTION 'Invalid upload job type.';
  END IF;
  IF p_state NOT IN ('completed', 'retry_wait', 'dead_letter') THEN
    RAISE EXCEPTION 'Invalid upload job result state.';
  END IF;
  IF p_retry_delay_seconds < 0 OR p_retry_delay_seconds > 3600 THEN
    RAISE EXCEPTION 'Retry delay is outside the allowed range.';
  END IF;

  UPDATE public.upload_job_retries
  SET state = p_state,
      last_error = CASE WHEN p_error IS NULL THEN NULL ELSE left(p_error, 500) END,
      next_retry_at = CASE WHEN p_state = 'retry_wait'
        THEN NOW() + make_interval(secs => p_retry_delay_seconds) ELSE NULL END,
      finished_at = CASE WHEN p_state = 'completed' THEN NOW() ELSE NULL END,
      lease_until = NULL,
      lease_token = NULL
  WHERE game_id = p_game_id
    AND job_type = p_job_type
    AND state = 'running'
    AND lease_token = p_lease_token;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_upload_jobs(INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_upload_job(UUID, TEXT, TEXT, TEXT, INTEGER, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_upload_jobs(INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_upload_job(UUID, TEXT, TEXT, TEXT, INTEGER, UUID) TO service_role;

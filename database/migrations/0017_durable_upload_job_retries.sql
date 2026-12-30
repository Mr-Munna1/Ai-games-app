-- Stage 39: durable upload-worker retry state.
-- Apply after database migrations 0001–0016 in the dedicated Supabase project.
CREATE TABLE IF NOT EXISTS public.upload_job_retries (
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL CHECK (job_type IN ('validate', 'publish')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending', 'running', 'retry_wait', 'completed', 'dead_letter')),
  last_error VARCHAR(500),
  next_retry_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (game_id, job_type),
  CONSTRAINT upload_job_retry_error_length CHECK (last_error IS NULL OR length(last_error) <= 500)
);

CREATE INDEX IF NOT EXISTS upload_job_retries_due_idx
  ON public.upload_job_retries (state, next_retry_at)
  WHERE state IN ('pending', 'retry_wait');

DROP TRIGGER IF EXISTS upload_job_retries_set_updated_at ON public.upload_job_retries;
CREATE TRIGGER upload_job_retries_set_updated_at
  BEFORE UPDATE ON public.upload_job_retries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.upload_job_retries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.upload_job_retries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.upload_job_retries TO service_role;

COMMENT ON TABLE public.upload_job_retries IS
  'Trusted upload processor retry ledger. Never expose this table to creator or public clients.';

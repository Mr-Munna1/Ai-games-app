-- Stage 11: private runtime deployment state. Runtime files live in a separate R2 bucket.
ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS runtime_ready_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS runtime_error VARCHAR(240);

ALTER TABLE public.games DROP CONSTRAINT IF EXISTS games_runtime_error_length;
ALTER TABLE public.games ADD CONSTRAINT games_runtime_error_length
  CHECK (runtime_error IS NULL OR length(runtime_error) <= 240);

CREATE INDEX IF NOT EXISTS games_runtime_ready_idx
  ON public.games (id)
  WHERE runtime_ready_at IS NOT NULL;

-- Runtime readiness and errors remain owner-only on the underlying games table.
-- The public.published_games view intentionally does not expose these fields.

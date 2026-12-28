-- Stage 8: archive validation results.
ALTER TYPE public.game_upload_status ADD VALUE IF NOT EXISTS 'VALIDATED';
ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS processing_error VARCHAR(240),
  ADD COLUMN IF NOT EXISTS validated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS build_sha256 CHAR(64);
ALTER TABLE public.games DROP CONSTRAINT IF EXISTS games_processing_error_length;
ALTER TABLE public.games ADD CONSTRAINT games_processing_error_length
  CHECK (processing_error IS NULL OR length(processing_error) <= 240);
-- Workflow metadata is written only by trusted server-side processing code.

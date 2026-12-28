-- Stage 12: public player authorization and aggregate play counter.
ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS play_count BIGINT NOT NULL DEFAULT 0;

ALTER TABLE public.games DROP CONSTRAINT IF EXISTS games_play_count_nonnegative;
ALTER TABLE public.games ADD CONSTRAINT games_play_count_nonnegative CHECK (play_count >= 0);

-- Public callers receive only the game ID and current immutable build checksum.
-- No storage key, owner ID, or private processing data is returned.
CREATE OR REPLACE FUNCTION public.get_public_game_runtime(p_slug VARCHAR)
RETURNS TABLE (game_id UUID, build_sha256 TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT g.id, g.build_sha256::TEXT
  FROM public.games AS g
  WHERE g.slug = p_slug
    AND g.status = 'PUBLISHED'::public.game_upload_status
    AND g.published_at IS NOT NULL
    AND g.runtime_ready_at IS NOT NULL
    AND g.build_sha256 IS NOT NULL
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_public_game_play(p_game_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.games
  SET play_count = play_count + 1
  WHERE id = p_game_id
    AND status = 'PUBLISHED'::public.game_upload_status
    AND runtime_ready_at IS NOT NULL;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_game_runtime(VARCHAR) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_public_game_play(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_game_runtime(VARCHAR) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_public_game_play(UUID) TO anon, authenticated;

-- Public listing remains intentionally limited to safe display fields.
CREATE OR REPLACE VIEW public.published_games
WITH (security_barrier = TRUE)
AS
SELECT id, slug, title, description, genre, published_at, play_count
FROM public.games
WHERE status = 'PUBLISHED'::public.game_upload_status
  AND slug IS NOT NULL
  AND published_at IS NOT NULL;

REVOKE ALL ON public.published_games FROM PUBLIC;
GRANT SELECT ON public.published_games TO anon, authenticated;

-- Stage 10: creator-controlled publishing and a safe public catalog.
-- Apply after migrations 0001–0005 in the dedicated platform Supabase project.

ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS slug VARCHAR(90),
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS games_slug_unique
  ON public.games (slug)
  WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS games_published_at_idx
  ON public.games (published_at DESC)
  WHERE status = 'PUBLISHED'::public.game_upload_status;

-- Public catalog intentionally exposes only presentation fields. It never exposes
-- storage keys, owner IDs, validation errors, checksums, or private processing data.
CREATE OR REPLACE VIEW public.published_games
WITH (security_barrier = TRUE)
AS
SELECT id, slug, title, description, genre, published_at
FROM public.games
WHERE status = 'PUBLISHED'::public.game_upload_status
  AND slug IS NOT NULL
  AND published_at IS NOT NULL;

REVOKE ALL ON public.published_games FROM PUBLIC;
GRANT SELECT ON public.published_games TO anon, authenticated;

-- Status transitions are performed through this owner-checked function only.
CREATE OR REPLACE FUNCTION public.publish_game(p_game_id UUID)
RETURNS TABLE (game_id UUID, game_slug VARCHAR, game_status public.game_upload_status)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_game public.games%ROWTYPE;
  base_slug TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO current_game
  FROM public.games
  WHERE id = p_game_id AND owner_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Game not found for this account.';
  END IF;

  IF current_game.status NOT IN (
    'VALIDATED'::public.game_upload_status,
    'PUBLISHED'::public.game_upload_status
  ) THEN
    RAISE EXCEPTION 'Only validated games can be published.';
  END IF;

  IF current_game.slug IS NULL THEN
    base_slug := trim(both '-' FROM regexp_replace(lower(current_game.title), '[^a-z0-9]+', '-', 'g'));
    IF base_slug = '' THEN base_slug := 'game'; END IF;
    UPDATE public.games
    SET slug = left(base_slug, 78) || '-' || left(replace(p_game_id::TEXT, '-', ''), 8),
        status = 'PUBLISHED',
        published_at = COALESCE(published_at, NOW())
    WHERE id = p_game_id;
  ELSE
    UPDATE public.games
    SET status = 'PUBLISHED',
        published_at = COALESCE(published_at, NOW())
    WHERE id = p_game_id;
  END IF;

  RETURN QUERY
  SELECT g.id, g.slug, g.status
  FROM public.games AS g
  WHERE g.id = p_game_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.unpublish_game(p_game_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  UPDATE public.games
  SET status = 'VALIDATED',
      published_at = NULL
  WHERE id = p_game_id
    AND owner_id = auth.uid()
    AND status = 'PUBLISHED';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Published game not found for this account.';
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_game(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unpublish_game(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_game(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unpublish_game(UUID) TO authenticated;

-- The existing authenticated table grants still permit creators to edit only
-- title, description and genre. They cannot write status, slug or published_at.
-- Public visitors read the safe view, never the underlying games table.

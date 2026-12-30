-- Stage 14: public creator profile directory and safe creator game listings.
-- Apply after migrations 0001–0008 in the dedicated platform Supabase project.

CREATE OR REPLACE VIEW public.public_creator_profiles
WITH (security_barrier = TRUE)
AS
SELECT
  p.username,
  u.display_name,
  p.bio,
  (SELECT COUNT(*)::BIGINT FROM public.games g
    WHERE g.owner_id = u.id
      AND g.status = 'PUBLISHED'::public.game_upload_status
      AND g.published_at IS NOT NULL) AS published_game_count,
  (SELECT COALESCE(SUM(g.play_count), 0)::BIGINT FROM public.games g
    WHERE g.owner_id = u.id
      AND g.status = 'PUBLISHED'::public.game_upload_status
      AND g.published_at IS NOT NULL) AS total_launches
FROM public.user_profiles p
JOIN public.app_users u ON u.id = p.user_id
WHERE p.is_public = TRUE
  AND p.username IS NOT NULL
  AND u.status = 'ACTIVE'::public.account_status;

CREATE OR REPLACE VIEW public.public_creator_games
WITH (security_barrier = TRUE)
AS
SELECT
  g.id, g.slug, g.title, g.description, g.genre, g.published_at, g.play_count,
  p.username AS creator_username,
  u.display_name AS creator_display_name
FROM public.games g
JOIN public.user_profiles p ON p.user_id = g.owner_id
JOIN public.app_users u ON u.id = g.owner_id
WHERE g.status = 'PUBLISHED'::public.game_upload_status
  AND g.slug IS NOT NULL
  AND g.published_at IS NOT NULL
  AND p.is_public = TRUE
  AND p.username IS NOT NULL
  AND u.status = 'ACTIVE'::public.account_status;

REVOKE ALL ON public.public_creator_profiles FROM PUBLIC;
REVOKE ALL ON public.public_creator_games FROM PUBLIC;
GRANT SELECT ON public.public_creator_profiles TO anon, authenticated;
GRANT SELECT ON public.public_creator_games TO anon, authenticated;

COMMENT ON VIEW public.public_creator_profiles IS
  'Limited public creator identity and aggregate counts; never exposes email or account identifiers.';
COMMENT ON VIEW public.public_creator_games IS
  'Published game presentation fields joined to a creator username; excludes storage and account internals.';

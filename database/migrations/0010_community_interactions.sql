-- Stage 15: moderated community interaction.
-- Apply after migrations 0001–0009 in the dedicated platform Supabase project.

CREATE TABLE IF NOT EXISTS public.creator_follows (
  follower_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, creator_id),
  CONSTRAINT creator_follow_not_self CHECK (follower_id <> creator_id)
);
CREATE INDEX IF NOT EXISTS creator_follows_creator_idx ON public.creator_follows(creator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.game_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body VARCHAR(1000) NOT NULL DEFAULT '',
  moderation_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (moderation_status IN ('PENDING','APPROVED','REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (game_id, author_id),
  CHECK (length(body) <= 1000)
);
CREATE INDEX IF NOT EXISTS game_reviews_public_idx ON public.game_reviews(game_id, created_at DESC)
  WHERE moderation_status = 'APPROVED';
DROP TRIGGER IF EXISTS game_reviews_set_updated_at ON public.game_reviews;
CREATE TRIGGER game_reviews_set_updated_at BEFORE UPDATE ON public.game_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.review_helpful_votes (
  review_id UUID NOT NULL REFERENCES public.game_reviews(id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (review_id, voter_id)
);

CREATE TABLE IF NOT EXISTS public.community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('GAME','REVIEW','CREATOR')),
  target_game_id UUID REFERENCES public.games(id) ON DELETE CASCADE,
  target_review_id UUID REFERENCES public.game_reviews(id) ON DELETE CASCADE,
  target_creator_id UUID REFERENCES public.app_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('SPAM','HARASSMENT','INAPPROPRIATE','COPYRIGHT','MISLEADING','OTHER')),
  details VARCHAR(500) NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','UNDER_REVIEW','RESOLVED','DISMISSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (target_type='GAME' AND target_game_id IS NOT NULL AND target_review_id IS NULL AND target_creator_id IS NULL) OR
    (target_type='REVIEW' AND target_review_id IS NOT NULL AND target_game_id IS NULL AND target_creator_id IS NULL) OR
    (target_type='CREATOR' AND target_creator_id IS NOT NULL AND target_game_id IS NULL AND target_review_id IS NULL)
  ),
  CHECK (length(details) <= 500)
);
CREATE INDEX IF NOT EXISTS community_reports_status_created_idx ON public.community_reports(status, created_at);

ALTER TABLE public.creator_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_helpful_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS creator_follows_read_own ON public.creator_follows;
CREATE POLICY creator_follows_read_own ON public.creator_follows FOR SELECT TO authenticated USING (follower_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS creator_follows_insert_own ON public.creator_follows;
CREATE POLICY creator_follows_insert_own ON public.creator_follows FOR INSERT TO authenticated WITH CHECK (follower_id = (SELECT auth.uid()) AND creator_id <> (SELECT auth.uid()));
DROP POLICY IF EXISTS creator_follows_delete_own ON public.creator_follows;
CREATE POLICY creator_follows_delete_own ON public.creator_follows FOR DELETE TO authenticated USING (follower_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS game_reviews_select_approved_or_own ON public.game_reviews;
CREATE POLICY game_reviews_select_approved_or_own ON public.game_reviews FOR SELECT TO authenticated
USING (moderation_status = 'APPROVED' OR author_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS game_reviews_insert_own ON public.game_reviews;
CREATE POLICY game_reviews_insert_own ON public.game_reviews FOR INSERT TO authenticated
WITH CHECK (
  author_id = (SELECT auth.uid())
  AND moderation_status = 'PENDING'
  AND EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_id AND g.status = 'PUBLISHED' AND g.published_at IS NOT NULL)
);
DROP POLICY IF EXISTS game_reviews_update_pending_own ON public.game_reviews;
CREATE POLICY game_reviews_update_pending_own ON public.game_reviews FOR UPDATE TO authenticated
USING (author_id = (SELECT auth.uid()) AND moderation_status = 'PENDING')
WITH CHECK (author_id = (SELECT auth.uid()) AND moderation_status = 'PENDING');
-- Reviews are read through the approved-only view, never directly from the base table.

DROP POLICY IF EXISTS review_votes_read_own ON public.review_helpful_votes;
CREATE POLICY review_votes_read_own ON public.review_helpful_votes FOR SELECT TO authenticated USING (voter_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS review_votes_insert_own ON public.review_helpful_votes;
CREATE POLICY review_votes_insert_own ON public.review_helpful_votes FOR INSERT TO authenticated
WITH CHECK (voter_id = (SELECT auth.uid()) AND EXISTS (
  SELECT 1 FROM public.game_reviews r WHERE r.id = review_id AND r.moderation_status = 'APPROVED' AND r.author_id <> (SELECT auth.uid())
));
DROP POLICY IF EXISTS review_votes_delete_own ON public.review_helpful_votes;
CREATE POLICY review_votes_delete_own ON public.review_helpful_votes FOR DELETE TO authenticated USING (voter_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS community_reports_insert_own ON public.community_reports;
CREATE POLICY community_reports_insert_own ON public.community_reports FOR INSERT TO authenticated
WITH CHECK (reporter_id = (SELECT auth.uid()) AND status = 'OPEN');
DROP POLICY IF EXISTS community_reports_read_own ON public.community_reports;
CREATE POLICY community_reports_read_own ON public.community_reports FOR SELECT TO authenticated USING (reporter_id = (SELECT auth.uid()));

REVOKE ALL ON public.creator_follows, public.game_reviews, public.review_helpful_votes, public.community_reports FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.creator_follows TO authenticated;
GRANT SELECT, INSERT ON public.game_reviews TO authenticated;
GRANT UPDATE (rating, body) ON public.game_reviews TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.review_helpful_votes TO authenticated;
GRANT SELECT, INSERT ON public.community_reports TO authenticated;

CREATE OR REPLACE VIEW public.approved_game_reviews
WITH (security_barrier = TRUE)
AS
SELECT r.id, r.game_id, r.rating, r.body, r.created_at,
       p.username AS author_username, u.display_name AS author_display_name,
       (SELECT COUNT(*)::BIGINT FROM public.review_helpful_votes v WHERE v.review_id = r.id) AS helpful_count
FROM public.game_reviews r
JOIN public.user_profiles p ON p.user_id = r.author_id AND p.is_public = TRUE AND p.username IS NOT NULL
JOIN public.app_users u ON u.id = r.author_id AND u.status = 'ACTIVE'::public.account_status
WHERE r.moderation_status = 'APPROVED';
REVOKE ALL ON public.approved_game_reviews FROM PUBLIC;
GRANT SELECT ON public.approved_game_reviews TO anon, authenticated;

CREATE OR REPLACE VIEW public.creator_follow_counts
WITH (security_barrier = TRUE)
AS
SELECT p.username,
       (SELECT COUNT(*)::BIGINT FROM public.creator_follows f WHERE f.creator_id = p.user_id) AS followers_count
FROM public.user_profiles p
JOIN public.app_users u ON u.id = p.user_id
WHERE p.is_public = TRUE AND p.username IS NOT NULL AND u.status = 'ACTIVE'::public.account_status;
REVOKE ALL ON public.creator_follow_counts FROM PUBLIC;
GRANT SELECT ON public.creator_follow_counts TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.follow_creator(p_username VARCHAR)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE target_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT p.user_id INTO target_id
  FROM public.user_profiles p JOIN public.app_users u ON u.id=p.user_id
  WHERE p.username=lower(p_username) AND p.is_public=TRUE AND u.status='ACTIVE'::public.account_status;
  IF target_id IS NULL THEN RAISE EXCEPTION 'Creator not found.'; END IF;
  IF target_id=auth.uid() THEN RAISE EXCEPTION 'You cannot follow your own profile.'; END IF;
  INSERT INTO public.creator_follows(follower_id,creator_id) VALUES(auth.uid(),target_id) ON CONFLICT DO NOTHING;
  RETURN TRUE;
END; $$;

CREATE OR REPLACE FUNCTION public.unfollow_creator(p_username VARCHAR)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE target_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT user_id INTO target_id FROM public.user_profiles WHERE username=lower(p_username) AND is_public=TRUE;
  IF target_id IS NULL THEN RETURN FALSE; END IF;
  DELETE FROM public.creator_follows WHERE follower_id=auth.uid() AND creator_id=target_id;
  RETURN TRUE;
END; $$;

REVOKE ALL ON FUNCTION public.follow_creator(VARCHAR) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unfollow_creator(VARCHAR) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.follow_creator(VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unfollow_creator(VARCHAR) TO authenticated;

CREATE OR REPLACE VIEW public.game_review_summaries
WITH (security_barrier = TRUE)
AS
SELECT r.game_id, COUNT(*)::BIGINT AS review_count, ROUND(AVG(r.rating)::NUMERIC, 2) AS average_rating
FROM public.game_reviews r
JOIN public.user_profiles p ON p.user_id = r.author_id AND p.is_public = TRUE AND p.username IS NOT NULL
JOIN public.app_users u ON u.id = r.author_id AND u.status = 'ACTIVE'::public.account_status
WHERE r.moderation_status = 'APPROVED'
GROUP BY r.game_id;
REVOKE ALL ON public.game_review_summaries FROM PUBLIC;
GRANT SELECT ON public.game_review_summaries TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_following_creator(p_username VARCHAR)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE target_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RETURN FALSE; END IF;
  SELECT user_id INTO target_id FROM public.user_profiles
  WHERE username=lower(p_username) AND is_public=TRUE;
  IF target_id IS NULL THEN RETURN FALSE; END IF;
  RETURN EXISTS (SELECT 1 FROM public.creator_follows WHERE follower_id=auth.uid() AND creator_id=target_id);
END; $$;
REVOKE ALL ON FUNCTION public.is_following_creator(VARCHAR) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_following_creator(VARCHAR) TO authenticated;

-- Stage 16: in-app notifications, player activity, and notification preferences.
-- Apply after migrations 0001–0010 in the dedicated platform Supabase project.

CREATE TABLE IF NOT EXISTS public.player_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.app_users(id) ON DELETE SET NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('NEW_FOLLOWER','NEW_GAME','REVIEW_APPROVED','REVIEW_REJECTED')),
  title VARCHAR(100) NOT NULL,
  message VARCHAR(240) NOT NULL DEFAULT '',
  href VARCHAR(240) NOT NULL DEFAULT '/profile',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (href LIKE '/%' AND href NOT LIKE '//%')
);
CREATE INDEX IF NOT EXISTS player_notifications_inbox_idx
  ON public.player_notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS player_notifications_unread_idx
  ON public.player_notifications(user_id, created_at DESC) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.player_notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.app_users(id) ON DELETE CASCADE,
  new_followers BOOLEAN NOT NULL DEFAULT TRUE,
  new_games BOOLEAN NOT NULL DEFAULT TRUE,
  review_updates BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
DROP TRIGGER IF EXISTS player_notification_preferences_set_updated_at ON public.player_notification_preferences;
CREATE TRIGGER player_notification_preferences_set_updated_at
  BEFORE UPDATE ON public.player_notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.player_game_activity (
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  play_count BIGINT NOT NULL DEFAULT 1 CHECK (play_count > 0),
  first_played_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_played_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, game_id)
);
CREATE INDEX IF NOT EXISTS player_game_activity_recent_idx
  ON public.player_game_activity(user_id, last_played_at DESC);

ALTER TABLE public.player_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_game_activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS player_notifications_read_own ON public.player_notifications;
CREATE POLICY player_notifications_read_own ON public.player_notifications
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS player_notifications_update_own ON public.player_notifications;
CREATE POLICY player_notifications_update_own ON public.player_notifications
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS player_notification_preferences_read_own ON public.player_notification_preferences;
CREATE POLICY player_notification_preferences_read_own ON public.player_notification_preferences
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS player_notification_preferences_insert_own ON public.player_notification_preferences;
CREATE POLICY player_notification_preferences_insert_own ON public.player_notification_preferences
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS player_notification_preferences_update_own ON public.player_notification_preferences;
CREATE POLICY player_notification_preferences_update_own ON public.player_notification_preferences
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS player_game_activity_read_own ON public.player_game_activity;
CREATE POLICY player_game_activity_read_own ON public.player_game_activity
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.player_notifications, public.player_notification_preferences, public.player_game_activity FROM PUBLIC, anon;
GRANT SELECT ON public.player_notifications TO authenticated;
GRANT SELECT ON public.player_notification_preferences TO authenticated;
GRANT INSERT (user_id, new_followers, new_games, review_updates) ON public.player_notification_preferences TO authenticated;
GRANT UPDATE (new_followers, new_games, review_updates) ON public.player_notification_preferences TO authenticated;
GRANT SELECT ON public.player_game_activity TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  UPDATE public.player_notifications SET read_at = COALESCE(read_at, NOW())
  WHERE id = p_notification_id AND user_id = auth.uid();
  RETURN FOUND;
END; $$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE changed_count INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  UPDATE public.player_notifications SET read_at = NOW()
  WHERE user_id = auth.uid() AND read_at IS NULL;
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  RETURN changed_count;
END; $$;

REVOKE ALL ON FUNCTION public.mark_notification_read(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_all_notifications_read() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_creator_followed()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE follower_name TEXT;
DECLARE enabled BOOLEAN;
BEGIN
  SELECT COALESCE(NULLIF(display_name, ''), 'A player') INTO follower_name
  FROM public.app_users WHERE id = NEW.follower_id;
  SELECT COALESCE((SELECT new_followers FROM public.player_notification_preferences WHERE user_id = NEW.creator_id), TRUE)
  INTO enabled;
  IF enabled THEN
    INSERT INTO public.player_notifications(user_id, actor_id, notification_type, title, message, href)
    VALUES (NEW.creator_id, NEW.follower_id, 'NEW_FOLLOWER', 'New follower', follower_name || ' started following you.', '/profile');
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS creator_follow_notification ON public.creator_follows;
CREATE TRIGGER creator_follow_notification AFTER INSERT ON public.creator_follows
FOR EACH ROW EXECUTE FUNCTION public.notify_creator_followed();

CREATE OR REPLACE FUNCTION public.notify_followers_new_game()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE follower RECORD;
BEGIN
  IF NEW.status = 'PUBLISHED'::public.game_upload_status THEN
    IF TG_OP = 'UPDATE' AND OLD.status = NEW.status THEN RETURN NEW; END IF;
    FOR follower IN
      SELECT f.follower_id
      FROM public.creator_follows f
      LEFT JOIN public.player_notification_preferences pref ON pref.user_id = f.follower_id
      WHERE f.creator_id = NEW.owner_id AND COALESCE(pref.new_games, TRUE)
    LOOP
      INSERT INTO public.player_notifications(user_id, actor_id, notification_type, title, message, href)
      VALUES (follower.follower_id, NEW.owner_id, 'NEW_GAME', 'A creator you follow published a game',
        LEFT(NEW.title, 180), '/games/' || NEW.slug);
    END LOOP;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS game_publish_notifications ON public.games;
CREATE TRIGGER game_publish_notifications AFTER INSERT OR UPDATE OF status ON public.games
FOR EACH ROW EXECUTE FUNCTION public.notify_followers_new_game();

CREATE OR REPLACE FUNCTION public.notify_review_moderation_result()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE enabled BOOLEAN;
BEGIN
  IF OLD.moderation_status IS DISTINCT FROM NEW.moderation_status
     AND NEW.moderation_status IN ('APPROVED','REJECTED') THEN
    SELECT COALESCE((SELECT review_updates FROM public.player_notification_preferences WHERE user_id = NEW.author_id), TRUE)
      INTO enabled;
    IF enabled THEN
      INSERT INTO public.player_notifications(user_id, notification_type, title, message, href)
      VALUES (
        NEW.author_id,
        CASE WHEN NEW.moderation_status = 'APPROVED' THEN 'REVIEW_APPROVED' ELSE 'REVIEW_REJECTED' END,
        CASE WHEN NEW.moderation_status = 'APPROVED' THEN 'Your review is approved' ELSE 'Review update' END,
        CASE WHEN NEW.moderation_status = 'APPROVED' THEN 'Your game review is now visible to the community.' ELSE 'Your game review was not approved for public display.' END,
        '/activity'
      );
    END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS game_review_moderation_notification ON public.game_reviews;
CREATE TRIGGER game_review_moderation_notification AFTER UPDATE OF moderation_status ON public.game_reviews
FOR EACH ROW EXECUTE FUNCTION public.notify_review_moderation_result();

-- Keep the existing public aggregate launch count and additionally record signed-in players' history.
CREATE OR REPLACE FUNCTION public.record_public_game_play(p_game_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE public.games
  SET play_count = play_count + 1
  WHERE id = p_game_id
    AND status = 'PUBLISHED'::public.game_upload_status
    AND runtime_ready_at IS NOT NULL;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  IF auth.uid() IS NOT NULL THEN
    INSERT INTO public.player_game_activity(user_id, game_id, play_count, first_played_at, last_played_at)
    VALUES (auth.uid(), p_game_id, 1, NOW(), NOW())
    ON CONFLICT (user_id, game_id) DO UPDATE
      SET play_count = public.player_game_activity.play_count + 1,
          last_played_at = NOW();
  END IF;
  RETURN TRUE;
END; $$;
REVOKE ALL ON FUNCTION public.record_public_game_play(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_public_game_play(UUID) TO anon, authenticated;

CREATE OR REPLACE VIEW public.player_recent_games
WITH (security_barrier = TRUE)
AS
SELECT a.game_id, g.slug, g.title, g.genre, g.published_at,
       a.play_count, a.first_played_at, a.last_played_at
FROM public.player_game_activity a
JOIN public.games g ON g.id = a.game_id
WHERE a.user_id = (SELECT auth.uid())
  AND g.status = 'PUBLISHED'::public.game_upload_status
  AND g.slug IS NOT NULL AND g.published_at IS NOT NULL;
REVOKE ALL ON public.player_recent_games FROM PUBLIC;
GRANT SELECT ON public.player_recent_games TO authenticated;

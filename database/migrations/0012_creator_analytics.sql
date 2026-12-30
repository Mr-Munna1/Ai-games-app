-- Stage 17: creator analytics. Apply after migrations 0001–0011.
-- Stores daily aggregate launch counts only; no IP address, device fingerprint, or visitor identity.

CREATE TABLE IF NOT EXISTS public.game_launch_daily (
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  launch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  launch_count BIGINT NOT NULL DEFAULT 0 CHECK (launch_count >= 0),
  PRIMARY KEY (game_id, launch_date)
);
CREATE INDEX IF NOT EXISTS game_launch_daily_date_idx
  ON public.game_launch_daily(launch_date DESC, game_id);

ALTER TABLE public.game_launch_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_launch_daily FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE VIEW public.creator_game_analytics
WITH (security_barrier = TRUE)
AS
SELECT g.id AS game_id, g.slug, g.title, g.genre, g.status,
       g.play_count AS total_launches, g.published_at,
       COALESCE(SUM(d.launch_count) FILTER (WHERE d.launch_date >= CURRENT_DATE - 6), 0)::BIGINT AS launches_7d,
       COALESCE(SUM(d.launch_count) FILTER (WHERE d.launch_date >= CURRENT_DATE - 29), 0)::BIGINT AS launches_30d,
       COALESCE(MAX(d.launch_date), NULL) AS last_launch_date
FROM public.games g
LEFT JOIN public.game_launch_daily d ON d.game_id = g.id
WHERE g.owner_id = (SELECT auth.uid())
GROUP BY g.id, g.slug, g.title, g.genre, g.status, g.play_count, g.published_at;
REVOKE ALL ON public.creator_game_analytics FROM PUBLIC, anon;
GRANT SELECT ON public.creator_game_analytics TO authenticated;

CREATE OR REPLACE VIEW public.creator_daily_analytics
WITH (security_barrier = TRUE)
AS
SELECT g.id AS game_id, g.title, d.launch_date, d.launch_count
FROM public.game_launch_daily d
JOIN public.games g ON g.id = d.game_id
WHERE g.owner_id = (SELECT auth.uid())
  AND d.launch_date >= CURRENT_DATE - 29;
REVOKE ALL ON public.creator_daily_analytics FROM PUBLIC, anon;
GRANT SELECT ON public.creator_daily_analytics TO authenticated;

-- Extend the existing trusted launch RPC to preserve Stage 16 player history and
-- also update a daily aggregate. Anonymous launches remain aggregate-only.
CREATE OR REPLACE FUNCTION public.record_public_game_play(p_game_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE public.games
  SET play_count = play_count + 1
  WHERE id = p_game_id
    AND status = 'PUBLISHED'::public.game_upload_status
    AND runtime_ready_at IS NOT NULL;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  INSERT INTO public.game_launch_daily(game_id, launch_date, launch_count)
  VALUES (p_game_id, CURRENT_DATE, 1)
  ON CONFLICT (game_id, launch_date) DO UPDATE
    SET launch_count = public.game_launch_daily.launch_count + 1;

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

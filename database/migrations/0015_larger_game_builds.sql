-- Raise the game archive limit from 50 MB to 200 MB for engine (Unity/Godot web) builds.
-- Supabase Free projects cap uploads at 50 MB; 200 MB needs a paid plan and a matching
-- "Global file size limit" in Storage settings.
ALTER TABLE public.games DROP CONSTRAINT IF EXISTS games_file_size_allowed;
ALTER TABLE public.games ADD CONSTRAINT games_file_size_allowed
  CHECK (file_size_bytes BETWEEN 1 AND 209715200);

DROP POLICY IF EXISTS games_insert_own_upload ON public.games;
CREATE POLICY games_insert_own_upload ON public.games
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND status = 'UPLOADED'::public.game_upload_status
    AND split_part(build_storage_key, '/', 1) = (SELECT auth.uid())::TEXT
    AND file_size_bytes <= 209715200
  );

UPDATE storage.buckets SET file_size_limit = 209715200 WHERE id = 'game-builds';

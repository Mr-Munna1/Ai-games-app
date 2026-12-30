-- Stage 7: private browser-game build intake.
-- Apply after migrations 0001–0003 in the dedicated platform Supabase project.
DO $$ BEGIN
  CREATE TYPE public.game_upload_status AS ENUM ('UPLOADED', 'PROCESSING', 'REJECTED', 'PUBLISHED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  title VARCHAR(60) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  genre VARCHAR(30) NOT NULL,
  status public.game_upload_status NOT NULL DEFAULT 'UPLOADED',
  build_storage_key TEXT NOT NULL,
  entry_file VARCHAR(120) NOT NULL DEFAULT 'index.html',
  file_size_bytes BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT games_title_length CHECK (length(trim(title)) BETWEEN 2 AND 60),
  CONSTRAINT games_description_length CHECK (length(description) <= 500),
  CONSTRAINT games_genre_allowed CHECK (genre IN ('Adventure','Arcade','Puzzle','Racing','Strategy','Action','Other')),
  CONSTRAINT games_file_size_allowed CHECK (file_size_bytes BETWEEN 1 AND 52428800),
  CONSTRAINT games_storage_key_owner_prefix CHECK (split_part(build_storage_key, '/', 1) = owner_id::TEXT),
  CONSTRAINT games_entry_file_root_only CHECK (entry_file = 'index.html')
);

CREATE INDEX IF NOT EXISTS games_owner_created_idx
  ON public.games (owner_id, created_at DESC);

DROP TRIGGER IF EXISTS games_set_updated_at ON public.games;
CREATE TRIGGER games_set_updated_at
  BEFORE UPDATE ON public.games
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS games_select_own ON public.games;
CREATE POLICY games_select_own ON public.games
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS games_insert_own_upload ON public.games;
CREATE POLICY games_insert_own_upload ON public.games
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND status = 'UPLOADED'::public.game_upload_status
    AND split_part(build_storage_key, '/', 1) = (SELECT auth.uid())::TEXT
    AND file_size_bytes <= 52428800
  );

DROP POLICY IF EXISTS games_update_own_metadata ON public.games;
CREATE POLICY games_update_own_metadata ON public.games
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

-- Column-level grants prevent a normal creator session from changing workflow status,
-- ownership, storage keys, file size, or publication fields.
REVOKE ALL ON public.games FROM anon, authenticated;
GRANT SELECT ON public.games TO authenticated;
GRANT INSERT (owner_id, title, description, genre, build_storage_key, file_size_bytes)
  ON public.games TO authenticated;
GRANT UPDATE (title, description, genre)
  ON public.games TO authenticated;

-- A private bucket: uploaded archives are never served as public game URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'game-builds',
  'game-builds',
  FALSE,
  52428800,
  ARRAY['application/zip', 'application/x-zip-compressed', 'application/octet-stream']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 52428800,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS game_builds_insert_own_folder ON storage.objects;
CREATE POLICY game_builds_insert_own_folder
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'game-builds'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

DROP POLICY IF EXISTS game_builds_select_own_folder ON storage.objects;
CREATE POLICY game_builds_select_own_folder
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'game-builds'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

DROP POLICY IF EXISTS game_builds_delete_own_folder ON storage.objects;
CREATE POLICY game_builds_delete_own_folder
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'game-builds'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  );

-- No public read policy, no public bucket, and no client policy to change upload status.

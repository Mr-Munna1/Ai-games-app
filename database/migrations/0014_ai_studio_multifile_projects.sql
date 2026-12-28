-- Stage 20: multi-file AI Studio project workspace.
-- Apply after migrations 0001–0013.

ALTER TABLE public.ai_studio_projects
  ADD COLUMN IF NOT EXISTS current_files JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.ai_studio_project_versions
  ADD COLUMN IF NOT EXISTS files JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.ai_studio_projects
  DROP CONSTRAINT IF EXISTS ai_studio_project_files_size;
ALTER TABLE public.ai_studio_projects
  ADD CONSTRAINT ai_studio_project_files_size
  CHECK (octet_length(current_files::text) <= 2097152);

ALTER TABLE public.ai_studio_project_versions
  DROP CONSTRAINT IF EXISTS ai_studio_version_files_size;
ALTER TABLE public.ai_studio_project_versions
  ADD CONSTRAINT ai_studio_version_files_size
  CHECK (octet_length(files::text) <= 2097152);

CREATE OR REPLACE FUNCTION public.save_ai_studio_project_files(
  p_project_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_genre TEXT,
  p_files JSONB,
  p_change_note TEXT DEFAULT 'Saved project'
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user UUID := auth.uid();
  v_project_id UUID;
  v_version INTEGER;
  v_title TEXT := left(trim(p_title), 70);
  v_description TEXT := left(coalesce(p_description, ''), 240);
  v_genre TEXT := left(coalesce(p_genre, 'Other'), 30);
  v_html TEXT;
  v_key TEXT;
  v_value JSONB;
  v_count INTEGER := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF v_title = '' OR p_files IS NULL OR jsonb_typeof(p_files) <> 'object'
     OR octet_length(p_files::text) > 2097152 THEN
    RAISE EXCEPTION 'Invalid project files';
  END IF;
  FOR v_key, v_value IN SELECT key, value FROM jsonb_each(p_files) LOOP
    v_count := v_count + 1;
    IF v_count > 40 OR v_key !~ '^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,119}$'
       OR v_key LIKE '%..%' OR v_key LIKE '%//%'
       OR jsonb_typeof(v_value) <> 'string'
       OR length(v_value #>> '{}') > 700000 THEN
      RAISE EXCEPTION 'Invalid project file entry';
    END IF;
  END LOOP;
  IF NOT (p_files ? 'index.html') THEN RAISE EXCEPTION 'index.html is required'; END IF;
  v_html := p_files->>'index.html';
  IF v_html IS NULL OR octet_length(v_html) > 180000 THEN
    RAISE EXCEPTION 'index.html is too large';
  END IF;

  IF p_project_id IS NULL THEN
    INSERT INTO public.ai_studio_projects(owner_id, title, description, genre, current_html, current_files, current_version)
    VALUES(v_user, v_title, v_description, v_genre, v_html, p_files, 1)
    RETURNING id, current_version INTO v_project_id, v_version;
  ELSE
    UPDATE public.ai_studio_projects
    SET title = v_title, description = v_description, genre = v_genre,
        current_html = v_html, current_files = p_files,
        current_version = current_version + 1, updated_at = NOW()
    WHERE id = p_project_id AND owner_id = v_user
    RETURNING id, current_version INTO v_project_id, v_version;
    IF NOT FOUND THEN RAISE EXCEPTION 'Project not found'; END IF;
  END IF;

  INSERT INTO public.ai_studio_project_versions(project_id, owner_id, version_number, title, description, html, files, change_note)
  VALUES(v_project_id, v_user, v_version, v_title, v_description, v_html, p_files, left(coalesce(p_change_note, 'Saved project'), 300));
  RETURN v_project_id;
END; $$;
REVOKE ALL ON FUNCTION public.save_ai_studio_project_files(UUID, TEXT, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_ai_studio_project_files(UUID, TEXT, TEXT, TEXT, JSONB, TEXT) TO authenticated;

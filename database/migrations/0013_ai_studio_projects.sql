-- Stage 19: persistent AI Studio projects and immutable version history.
-- Apply after migrations 0001–0012.

CREATE TABLE IF NOT EXISTS public.ai_studio_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  title VARCHAR(70) NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  genre VARCHAR(30) NOT NULL DEFAULT 'Other',
  current_html TEXT NOT NULL,
  current_version INTEGER NOT NULL DEFAULT 1 CHECK (current_version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ai_studio_title_length CHECK (length(trim(title)) BETWEEN 1 AND 70),
  CONSTRAINT ai_studio_html_size CHECK (octet_length(current_html) <= 180000)
);
CREATE INDEX IF NOT EXISTS ai_studio_projects_owner_updated_idx
  ON public.ai_studio_projects(owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_studio_project_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.ai_studio_projects(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  title VARCHAR(70) NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  html TEXT NOT NULL,
  change_note VARCHAR(300) NOT NULL DEFAULT 'Saved project',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ai_studio_version_html_size CHECK (octet_length(html) <= 180000),
  CONSTRAINT ai_studio_version_unique UNIQUE(project_id, version_number)
);
CREATE INDEX IF NOT EXISTS ai_studio_versions_project_idx
  ON public.ai_studio_project_versions(project_id, version_number DESC);

ALTER TABLE public.ai_studio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_studio_project_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_studio_projects_select_own ON public.ai_studio_projects;
CREATE POLICY ai_studio_projects_select_own ON public.ai_studio_projects
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS ai_studio_versions_select_own ON public.ai_studio_project_versions;
CREATE POLICY ai_studio_versions_select_own ON public.ai_studio_project_versions
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
REVOKE ALL ON public.ai_studio_projects FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.ai_studio_project_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_studio_projects, public.ai_studio_project_versions TO authenticated;

CREATE OR REPLACE FUNCTION public.save_ai_studio_project(
  p_project_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_genre TEXT,
  p_html TEXT,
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
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF v_title = '' OR p_html IS NULL OR octet_length(p_html) > 180000 THEN
    RAISE EXCEPTION 'Invalid project data';
  END IF;
  IF p_project_id IS NULL THEN
    INSERT INTO public.ai_studio_projects(owner_id, title, description, genre, current_html, current_version)
    VALUES(v_user, v_title, v_description, v_genre, p_html, 1)
    RETURNING id, current_version INTO v_project_id, v_version;
  ELSE
    UPDATE public.ai_studio_projects
    SET title = v_title, description = v_description, genre = v_genre,
        current_html = p_html, current_version = current_version + 1, updated_at = NOW()
    WHERE id = p_project_id AND owner_id = v_user
    RETURNING id, current_version INTO v_project_id, v_version;
    IF NOT FOUND THEN RAISE EXCEPTION 'Project not found'; END IF;
  END IF;

  INSERT INTO public.ai_studio_project_versions(project_id, owner_id, version_number, title, description, html, change_note)
  VALUES(v_project_id, v_user, v_version, v_title, v_description, p_html, left(coalesce(p_change_note, 'Saved project'), 300));
  RETURN v_project_id;
END; $$;
REVOKE ALL ON FUNCTION public.save_ai_studio_project(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_ai_studio_project(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

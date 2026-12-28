-- Stage 5: Supabase Auth -> platform account synchronization and row-level security.
-- Apply only after 0001_account_foundation.sql has been applied to this Supabase project.

CREATE OR REPLACE FUNCTION public.sync_supabase_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  resolved_name VARCHAR(40);
BEGIN
  resolved_name := COALESCE(
    NULLIF(LEFT(TRIM(NEW.raw_user_meta_data ->> 'display_name'), 40), ''),
    NULLIF(LEFT(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), 40), ''),
    'Player'
  );
  IF LENGTH(resolved_name) < 2 THEN
    resolved_name := 'Player';
  END IF;

  INSERT INTO public.app_users (
    id, email, email_verified_at, display_name, status
  ) VALUES (
    NEW.id,
    LOWER(COALESCE(NEW.email, '')),
    NEW.email_confirmed_at,
    resolved_name,
    CASE WHEN NEW.email_confirmed_at IS NULL THEN 'PENDING_VERIFICATION'::public.account_status
         ELSE 'ACTIVE'::public.account_status END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    email_verified_at = EXCLUDED.email_verified_at,
    display_name = EXCLUDED.display_name,
    status = CASE
      WHEN public.app_users.status IN ('SUSPENDED', 'CLOSED') THEN public.app_users.status
      ELSE EXCLUDED.status
    END,
    updated_at = NOW();

  INSERT INTO public.user_profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'PLAYER'::public.platform_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.auth_identities (user_id, provider, provider_subject)
  VALUES (NEW.id, 'supabase', NEW.id::TEXT)
  ON CONFLICT (provider, provider_subject) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_supabase_auth_user_sync ON auth.users;
CREATE TRIGGER on_supabase_auth_user_sync
AFTER INSERT OR UPDATE OF email, email_confirmed_at, raw_user_meta_data
ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.sync_supabase_auth_user();

-- Clients can only read their own account and role rows.
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_identities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_users_select_own" ON public.app_users;
CREATE POLICY "app_users_select_own"
ON public.app_users FOR SELECT TO authenticated
USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "profiles_read_public_or_own" ON public.user_profiles;
CREATE POLICY "profiles_read_public_or_own"
ON public.user_profiles FOR SELECT TO authenticated
USING (is_public = TRUE OR user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own" ON public.user_profiles;
CREATE POLICY "profiles_update_own"
ON public.user_profiles FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "roles_select_own" ON public.user_roles;
CREATE POLICY "roles_select_own"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

-- No client policies for auth_identities. Provider mappings are server-managed.
-- No client INSERT/DELETE policies for account or role tables.
-- Do not create an ADMIN role here; the admin application is a separate boundary.

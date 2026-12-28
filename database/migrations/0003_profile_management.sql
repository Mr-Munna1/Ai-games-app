-- Stage 6: editable profile identity.
-- Apply after migrations 0001 and 0002 in the dedicated platform Supabase project.
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS username VARCHAR(24);

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS user_profiles_username_format;

ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_username_format
  CHECK (
    username IS NULL OR (
      username = LOWER(username)
      AND username ~ '^[a-z0-9_]{3,24}$'
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS user_profiles_username_lower_unique
  ON public.user_profiles (LOWER(username))
  WHERE username IS NOT NULL;

-- Existing RLS policy profiles_update_own from migration 0002
-- continues to limit updates to the authenticated user's own row.
-- Username uniqueness is enforced by the database, not by client checks alone.

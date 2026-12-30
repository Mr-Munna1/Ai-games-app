-- Stage 3: provider-agnostic account data foundation
-- Apply with a PostgreSQL migration runner. Back up production first.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE account_status AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'CLOSED');
CREATE TYPE platform_role AS ENUM ('PLAYER', 'CREATOR');
CREATE TABLE app_users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 email TEXT NOT NULL,
 email_verified_at TIMESTAMPTZ,
 display_name VARCHAR(40) NOT NULL,
 status account_status NOT NULL DEFAULT 'PENDING_VERIFICATION',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CONSTRAINT app_users_email_not_blank CHECK (length(trim(email)) > 3),
 CONSTRAINT app_users_display_name_not_blank CHECK (length(trim(display_name)) BETWEEN 2 AND 40)
);
CREATE UNIQUE INDEX app_users_email_lower_unique ON app_users (lower(email));
CREATE TABLE user_profiles (
 user_id UUID PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
 bio VARCHAR(280) NOT NULL DEFAULT '',
 avatar_storage_key TEXT,
 is_public BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Admin roles are intentionally excluded; the admin app has a separate security boundary.
CREATE TABLE user_roles (
 user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
 role platform_role NOT NULL,
 granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY (user_id, role)
);
-- Passwords, provider tokens and sessions remain owned by the selected auth provider.
CREATE TABLE auth_identities (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
 provider VARCHAR(80) NOT NULL,
 provider_subject TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CONSTRAINT auth_identities_provider_not_blank CHECK (length(trim(provider)) > 0),
 CONSTRAINT auth_identities_subject_not_blank CHECK (length(trim(provider_subject)) > 0),
 CONSTRAINT auth_identities_provider_subject_unique UNIQUE (provider, provider_subject),
 CONSTRAINT auth_identities_user_provider_unique UNIQUE (user_id, provider)
);
CREATE INDEX user_profiles_public_idx ON user_profiles (is_public) WHERE is_public = TRUE;
CREATE INDEX user_roles_role_idx ON user_roles (role);
CREATE INDEX auth_identities_user_idx ON auth_identities (user_id);
CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER app_users_set_updated_at BEFORE UPDATE ON app_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER user_profiles_set_updated_at BEFORE UPDATE ON user_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
-- Trusted server registration transaction: create user, profile, PLAYER role, and provider mapping atomically.
-- Never accept role grants or provider subjects from untrusted client requests.
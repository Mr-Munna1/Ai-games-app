# Stage 5 — Account synchronization and database access control

## Goal
Keep Supabase Auth as the identity provider and synchronize verified auth identities into the platform account tables. Apply database-level row-level security (RLS) so a signed-in user cannot read or change another user's private account data.

## Migration
Apply migrations in order:
1. `database/migrations/0001_account_foundation.sql`
2. `database/migrations/0002_supabase_auth_sync_and_rls.sql`

The second migration:
- Creates/updates the matching `app_users` record when Supabase Auth creates or updates an identity.
- Creates a default `user_profiles` row.
- Grants only the default `PLAYER` role.
- Records the Supabase provider identity mapping.
- Marks accounts pending until email verification is complete.
- Preserves SUSPENDED/CLOSED account status when auth metadata changes.
- Enables RLS and permits authenticated users to read their own account and roles.
- Allows profile reads only when public or owned by the current user, and profile updates only by the owner.
- Does not expose provider mappings or allow client role grants.

## Supabase setup
1. Open the correct Supabase project (keep it separate from CastDoo's project).
2. Open SQL Editor.
3. Run migration 0001, then migration 0002, in that order.
4. In Authentication settings, configure the site URL and allowed redirect URLs for the web app.
5. Configure email confirmation and recovery email delivery.
6. Add the project URL and publishable key to the hosting environment and local `.env.local`.
7. Register a test account and verify that matching rows appear in `app_users`, `user_profiles`, `user_roles`, and `auth_identities`.

## Security notes
- The trigger is a trusted database function; it derives the internal user ID from Supabase's auth.users row, not a client-supplied ID.
- Do not add client INSERT/DELETE policies to account/role tables.
- Do not grant CREATOR based on user-editable metadata. A future server-authorized creator onboarding flow must grant it.
- Admin roles and admin APIs remain outside this app.
- RLS is defense in depth, not a substitute for server-side authorization.
- Before production, add tests for account suspension, email changes, public/private profiles and ownership.

## Current status
Migration files and policies are in the repository. They are not active until applied to the intended Supabase project. No project credentials are stored in Git.

# Stage 6 — Profile and account management

## Included
- Authenticated profile editor for display name, username, bio and public/private visibility.
- Username format validation in the UI and database, plus a case-insensitive unique database index.
- Display name updates through Supabase Auth metadata; the Stage 5 sync trigger mirrors it into app_users.
- Own-profile reads and updates remain protected by the Stage 5 row-level security policies.
- Account email is read-only in this screen; password recovery links to the existing reset flow.
- Sign-out remains available from the profile screen.

## Apply migration
In the dedicated platform Supabase project, apply migrations in order:
1. database/migrations/0001_account_foundation.sql
2. database/migrations/0002_supabase_auth_sync_and_rls.sql
3. database/migrations/0003_profile_management.sql

Do not apply these migrations to the CastDoo database. Do not put service-role keys in browser code or repository files.

## Not yet included
Avatar uploads, public profile routes, account deletion, email change, and connected social sign-in are not part of this stage. Avatar upload requires a separately reviewed Storage bucket and object policies; no untrusted file is made public by this stage.

## Verification checklist
- Sign in with a test account after the migrations are applied.
- Confirm the profile row loads.
- Save a valid username and confirm a duplicate username is rejected by the database.
- Change display name and confirm app_users.display_name synchronizes.
- Toggle profile visibility and verify the RLS policy from a separate authenticated account.
- Confirm a user cannot update another user's profile.
- Run npm run lint, npm run typecheck and npm run build.

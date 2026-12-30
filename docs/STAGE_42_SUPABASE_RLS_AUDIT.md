# Stage 42 — Supabase Database & RLS Audit

## Status

**Partial static repository audit — not a live Supabase security certification.**

This review inspected the following files on `foundation/bootstrap`:
- `database/migrations/0017_durable_upload_job_retries.sql`
- `database/migrations/0018_atomic_upload_job_claims.sql`
- `src/lib/supabase/client.ts`
- `src/lib/supabase/server.ts`
- `middleware.ts`

The earlier migrations (0001–0016) were not available at the paths that could be resolved during this review. Their table definitions, policies, grants, triggers, and functions therefore remain **unverified**. No live Supabase project was queried and no migration was applied.

## Findings

### 1. Upload retry ledger — positive controls observed

Migration 0017:
- Enables RLS on `public.upload_job_retries`.
- Revokes all table privileges from `PUBLIC`, `anon`, and `authenticated`.
- Grants table CRUD privileges only to `service_role`.
- Documents the table as trusted-processor-only.
- Constrains job types, retry states, attempt counts, and error length.

No creator-facing RLS policy is defined for this table. Given the service-role-only grant model, this is appropriate: the browser and ordinary authenticated users should not access the retry ledger directly.

### 2. Privileged RPCs — positive controls observed

Migration 0018:
- Declares `claim_upload_jobs` and `finish_upload_job` as `SECURITY DEFINER`.
- Sets an explicit function search path (`public, pg_temp`).
- Revokes function execution from `PUBLIC`, `anon`, and `authenticated`.
- Grants execution only to `service_role`.
- Bounds batch size, lease duration, and retry delay.
- Uses row locking with `SKIP LOCKED` and lease tokens to fence stale completion attempts.

The function body uses schema-qualified application tables. The explicit `public` search path is still broader than necessary; a follow-up hardening change should use a minimal trusted path such as `pg_catalog, public, pg_temp` after verifying extension/function resolution in the target database.

### 3. Supabase client exposure — expected publishable-key pattern observed

The browser and server clients read `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. A publishable key is intended for client exposure; it is not a substitute for RLS. No service-role key was observed in these two client modules.

The server client uses the Next.js cookie store and the middleware refreshes the authenticated user session with `auth.getUser()`. These mechanisms do not independently authorize row access; database RLS and server-side authorization remain essential.

### 4. Earlier schema and policies — not verified

Because migrations 0001–0016 could not be resolved during this review, the following are **open audit items**, not confirmed defects:
- RLS enabled on every table exposed through the Data API.
- Ownership policies for profiles, games, projects, versions, and related user data.
- INSERT/UPDATE/DELETE checks that bind rows to `auth.uid()` or a verified ownership relationship.
- Public read rules for published games without exposing drafts or private metadata.
- Storage bucket policies and object path ownership.
- Grants to `anon`, `authenticated`, `service_role`, and `PUBLIC`.
- All other `SECURITY DEFINER` functions, their search paths, and execute grants.
- Trigger functions and cross-table ownership invariants.

## Stage 42 outcome

No SQL policy migration was added. Changing policies without the complete base schema and policy definitions could break legitimate access or leave a false sense of security.

## Required verification before production

1. Make migrations 0001–0016 available in the repository and review them together with 0017–0018.
2. Apply migrations to a dedicated Supabase staging project, not an assumed or unknown production database.
3. Query `pg_class.relrowsecurity`, `pg_policies`, `information_schema.role_table_grants`, and `pg_proc` to inventory RLS, policies, grants, and privileged functions.
4. Test as anonymous, user A, user B, and service role. Verify cross-user reads and writes are denied, while published-game public reads behave as intended.
5. Inspect Supabase Storage policies separately and test private/draft object access.
6. Confirm the upload processor uses a server-only service-role secret, never a `NEXT_PUBLIC_*` variable, and rotate any credential that was exposed.

## Scope note

This report records only controls directly visible in the files listed above. It does not claim that the full database passed an RLS audit, that the live project is secure, or that any migrations have been applied.

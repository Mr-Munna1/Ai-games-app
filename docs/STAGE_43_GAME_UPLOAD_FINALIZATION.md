# Stage 43 — Game Upload System Finalization

## Implemented

- Added `workers/lib/publish-state.mjs` to centralize runtime publication state changes.
- Runtime publication state writes now require the expected game ID, exact validated build SHA-256, and an allowed `VALIDATED` or `PUBLISHED` status.
- The update requests the affected row and fails closed when no matching row is updated.
- The publishing worker now checks the initial state reset instead of silently ignoring its database error.
- The final `runtime_ready_at` write is fenced by the same build hash and status. If a creator or another process changes the build/status during publication, the worker fails rather than marking a different build ready.
- Added tests for the conditional update filters, concurrent build/status changes, and invalid build hashes.

## Upload pipeline review

The existing pipeline now consists of:
1. Atomic Supabase job claim and lease.
2. Private archive retrieval and validation.
3. Bounded retry / dead-letter tracking.
4. SHA-256 verification before runtime publication.
5. Runtime asset upload to R2 with rollback tracking.
6. Conditional runtime-ready state update.

## Verification scope

The new state helper is covered by deterministic mocked-Supabase tests. This is not a live Supabase/R2 end-to-end test. Migration 0018 still needs to be applied to the target Supabase project, and the worker must be configured with its server-only service-role key and R2 credentials.

## Remaining production checks

- Exercise upload, validation, retry, rejection, publishing, and rollback against staging Supabase and R2.
- Confirm the runtime Worker reads from the same R2 bucket and uses the matching signing configuration.
- Confirm real upload size limits, storage policies, and creator ownership rules against the deployed schema.
- Run browser and Android device tests with the hosted app URL configured.

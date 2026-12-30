# Stage 41 — Upload pipeline integration tests

## Implemented
- Extracted the processor's database-claim, worker-execution, and durable-finish sequence into `workers/lib/upload-pipeline.mjs`.
- The production processor now calls the same pipeline module covered by tests.
- Added integration-style tests using a deterministic Supabase RPC fake:
  - successful validation claim → worker execution → completed state with lease token;
  - publishing worker transient failure → retry_wait with exponential delay and matching lease token;
  - claim RPC failure → worker is never started;
  - stale lease completion → pipeline rejects the completion.
- Existing worker tests continue to cover runtime serving, archive path validation, cleanup tracking, and bounded retries.

## Test command
Run `npm test` (the repository CI also runs lint, typecheck, tests, and the Next.js build).

## Scope and limitations
These tests exercise the real pipeline orchestration module with a mocked Supabase RPC boundary. They do not replace tests against a live Supabase database, real storage, or Cloudflare R2. Migration 0018 must be applied to the target Supabase project before the processor can use the new RPC functions.

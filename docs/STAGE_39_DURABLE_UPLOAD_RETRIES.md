# Stage 39 — Durable upload retry ledger

## Implemented
- Added `database/migrations/0017_durable_upload_job_retries.sql`.
- Added a service-role-only `upload_job_retries` table keyed by game and job type.
- Persisted attempt count, maximum attempts, lifecycle state, last error, retry due time, and timestamps.
- Added a retry-ledger adapter used by the trusted upload processor.
- The processor reloads retry counts and dead-letter states from Supabase on every queue pass, so those values survive a processor restart.
- Retry delays use bounded exponential backoff (15 seconds, 30 seconds, then up to 5 minutes).
- Added queue tests for persistence callback ordering and retry/dead-letter lifecycle.

## Required setup
Apply migration 0017 after migrations 0001–0016 in the dedicated Supabase project. The processor must use the server-only `SUPABASE_SERVICE_ROLE_KEY`. Do not expose this key to browser or mobile clients.

## Important limitation
This stage adds durable retry bookkeeping, but it does not yet make every failed game worker safely re-runnable. Existing validation and publishing workers can change game status or set `runtime_error` before a transient infrastructure failure; those records may no longer match the current queue candidate queries. A follow-up stage must add atomic job claiming and explicit transient-versus-permanent failure recovery before describing the entire upload pipeline as crash-safe.

## Verification
GitHub Actions is the source of truth for automated test/build results. This document does not claim the migration has been applied to a live Supabase project or that the external worker has been deployed.

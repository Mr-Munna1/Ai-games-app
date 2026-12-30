# Stage 40 — Atomic upload job claims and failure recovery

## Implemented
- Added migration 0018 with database functions `claim_upload_jobs` and `finish_upload_job`.
- Added expiring job leases to the durable retry ledger.
- Claims are made inside a Supabase transaction and lock the game row with `FOR UPDATE SKIP LOCKED`, preventing two processors from claiming the same game simultaneously.
- Attempt counts are incremented in the database at claim time, not independently in each worker process.
- A worker that disappears leaves a lease; after expiry another processor can reclaim the job, subject to the durable attempt limit. Every claim receives a fresh lease token, and completion is accepted only for the current token, so an older worker cannot overwrite a newer claim.
- Publishing jobs with a recorded runtime error remain eligible for retry after their retry delay.
- Validation failures caused by invalid archives are marked rejected; infrastructure/download failures restore the upload to UPLOADED so the retry scheduler can try again.
- Added tests for claimed-job completion, retry scheduling, and dead-letter behavior.

## Required setup
Apply migration 0018 after migrations 0001–0017. The processor uses the Supabase service-role key and calls the two RPC functions. Keep the service-role key server-side only.

## Recovery boundaries
- Lease duration is five minutes in the processor. A job that legitimately runs longer may be reclaimed by another processor after lease expiry; increase the lease if real build processing routinely exceeds this duration.
- Worker execution is sequential within one processor. Database claims protect against duplicate claims across multiple processor instances.
- Permanent invalid archive errors are not retried. Transient validation/download failures are reset to UPLOADED for retry.
- The queue still relies on worker status transitions and the retry ledger being updated successfully. Live Supabase concurrency behavior has not been exercised in this repository-only change.

## Verification
Automated test/build status must be checked in GitHub Actions. No claim is made that migration 0018 has been applied to a live Supabase project or that production workers have been deployed.

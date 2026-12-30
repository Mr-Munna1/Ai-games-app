# Stage 38 – Bounded Upload Retries & Dead-Letter Suppression

## Changes
- Added a configurable per-job retry budget (default: 3 attempts) to the upload queue.
- Failed jobs are retried on later polling passes until the budget is exhausted.
- Exhausted jobs are marked in an in-memory dead-letter set and skipped for the rest of the processor lifetime.
- Successful retries clear their retry counter; structured job events now include attempt, maxAttempts, and deadLetter fields.
- Added tests for retry exhaustion, recovery on success, and repeated worker-launch exceptions.

## Important limitation
- Retry counters and the dead-letter set are currently in memory only. A processor restart resets them, so an exhausted job can be attempted again after restart.
- This is not yet a durable dead-letter queue and does not change Supabase game status or write failure details to the database.
- A later database migration should add durable attempt tracking and an explicit retry/requeue workflow after the existing games schema and operational policy are reviewed.

## Verification
- Regression tests added; CI must execute them before this stage is considered verified.
- No live Supabase/R2 integration or production retry test was performed.

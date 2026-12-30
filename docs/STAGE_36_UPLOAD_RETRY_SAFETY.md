# Stage 36 – Upload Worker Retry Safety

## Changes
- Failed worker exit codes no longer remain permanently marked as attempted in the long-running queue process.
- A thrown worker-launch/runtime error also releases the job key before propagating the error.
- Successful jobs remain suppressed for the current process; their database state should move them out of the pending query.
- Added tests for retry after a non-zero exit and release after a thrown worker error.

## Retry behavior
- The processor's existing 15-second poll interval provides a delay between retries.
- There is no unbounded immediate retry loop within one queue pass.
- Persistent failures still require operational monitoring and a future bounded retry/dead-letter policy.

## Verification
- Regression tests added; GitHub Actions must confirm execution on this commit.
- No live Supabase queue integration was performed.

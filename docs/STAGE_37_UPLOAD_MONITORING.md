# Stage 37 – Upload Processing Monitoring & Failure Visibility

## Changes
- Queue workers now emit one structured JSON event per completed job with job ID, script, success/failure status, exit code (when available), and elapsed milliseconds.
- Worker launch/runtime exceptions emit a failure event before the error is propagated.
- The processor emits structured queue-pass start, completion, and failure events with timestamps and per-pass job/failure totals.
- One-shot processing now exits unsuccessfully when any job returns a non-zero exit code, making automation failures visible to callers.
- Added regression coverage for structured success/failure events and duration values.

## Operations
- Events are written to stdout; pass-level and fatal errors are written to stderr.
- A log collector can ingest these JSON lines without requiring a new database table or schema migration.
- Failed jobs are still retried on later polling passes. This stage does not add a retry limit, dead-letter queue, or automatic recovery of stale database states.
- No secrets or environment variable values are written to logs.

## Verification
- Tests are added but must be run by CI before treating this stage as verified.
- No live Supabase, R2, or production worker integration was performed.

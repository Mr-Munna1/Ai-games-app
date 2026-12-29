# Stage 35 – Runtime Upload Failure Cleanup

## Changes
- Added a shared streaming-upload helper that registers each R2 object key before streaming or the remote upload can fail.
- Waits for both the local stream pipeline and remote R2 upload to settle, so either failure enters the existing rollback path.
- The publisher's existing rollback then attempts to delete every registered key; deleting a key that was never fully created is harmless.
- Added a regression test proving a failed remote upload still leaves its key registered for rollback.

## Verification
- Automated regression test added to `workers/test/workers.test.mjs`.
- GitHub Actions status must be checked against the resulting commit; this document does not claim CI success.
- Live R2 failure/rollback behavior still requires configured Cloudflare credentials and an integration test environment.

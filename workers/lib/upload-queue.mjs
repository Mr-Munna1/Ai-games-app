// Picks pending jobs, enforces a bounded retry budget, and persists retry state when configured.
export async function runQueueOnce({
  findUploaded, findUndeployed, runWorker, attempted, retryAttempts = new Map(),
  deadLetter = new Set(), maxAttempts = 3, log = () => {},
  onAttemptStarted = async () => {}, onAttemptFinished = async () => {},
}) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new TypeError("maxAttempts must be a positive integer");
  let ran = 0;
  for (const [script, find] of [["validate-game-build.mjs", findUploaded], ["publish-runtime-build.mjs", findUndeployed]]) {
    for (const id of await find()) {
      const key = `${script}:${id}`;
      if (attempted.has(key) || deadLetter.has(key)) continue;
      attempted.add(key);
      const startedAt = Date.now();
      const attempt = (retryAttempts.get(key) || 0) + 1;
      retryAttempts.set(key, attempt);
      try {
        await onAttemptStarted({ script, gameId: id, attempt, maxAttempts });
        const code = await runWorker(script, id);
        ran += 1;
        const succeeded = code === 0;
        const exhausted = !succeeded && attempt >= maxAttempts;
        if (succeeded) {
          retryAttempts.delete(key);
          attempted.delete(key);
        }
        else if (exhausted) deadLetter.add(key);
        else attempted.delete(key);
        const event = {
          type: "upload_job_finished", script, gameId: id,
          status: succeeded ? "succeeded" : "failed",
          exitCode: code, attempt, maxAttempts, deadLetter: exhausted,
          durationMs: Math.max(0, Date.now() - startedAt),
        };
        await onAttemptFinished({ ...event, state: succeeded ? "completed" : exhausted ? "dead_letter" : "retry_wait" });
        log(event);
      } catch (error) {
        const exhausted = attempt >= maxAttempts;
        if (exhausted) deadLetter.add(key);
        else attempted.delete(key);
        const message = error instanceof Error ? error.message : "Worker launch failed";
        const event = {
          type: "upload_job_finished", script, gameId: id, status: "failed",
          error: message, attempt, maxAttempts, deadLetter: exhausted,
          durationMs: Math.max(0, Date.now() - startedAt),
        };
        await onAttemptFinished({ ...event, state: exhausted ? "dead_letter" : "retry_wait" });
        log(event);
        throw error;
      }
    }
  }
  return ran;
}


// Executes jobs already atomically claimed by Supabase. Claiming increments the
// durable attempt counter before any child process is launched.
export async function runClaimedJobs({
  claimedJobs, runWorker, finishJob, log = () => {},
}) {
  let ran = 0;
  for (const job of claimedJobs) {
    const script = job.claimed_job_type === "validate"
      ? "validate-game-build.mjs"
      : "publish-runtime-build.mjs";
    const startedAt = Date.now();
    let exitCode = 1;
    let error = null;
    try {
      exitCode = await runWorker(script, job.claimed_game_id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Worker launch failed";
    }
    ran += 1;
    const succeeded = !error && exitCode === 0;
    const permanentFailure = !error && exitCode === 2;
    const exhausted = !succeeded && (permanentFailure || job.claimed_attempt >= job.claimed_max_attempts);
    const state = succeeded ? "completed" : exhausted ? "dead_letter" : "retry_wait";
    const delaySeconds = state === "retry_wait"
      ? Math.min(300, 15 * (2 ** Math.max(0, job.claimed_attempt - 1)))
      : 0;
    await finishJob({
      gameId: job.claimed_game_id,
      jobType: job.claimed_job_type,
      state,
      error: error ?? (succeeded ? null : `Worker exited with code ${exitCode}`),
      retryDelaySeconds: delaySeconds,
      leaseToken: job.claimed_lease_token,
    });
    log({
      type: "upload_job_finished",
      gameId: job.claimed_game_id,
      jobType: job.claimed_job_type,
      status: succeeded ? "succeeded" : "failed",
      exitCode,
      attempt: job.claimed_attempt,
      maxAttempts: job.claimed_max_attempts,
      deadLetter: exhausted,
      permanentFailure,
      durationMs: Math.max(0, Date.now() - startedAt),
    });
  }
  return ran;
}

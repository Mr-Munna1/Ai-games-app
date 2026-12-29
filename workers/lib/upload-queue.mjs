// Picks pending jobs, enforces a bounded retry budget, and emits structured events.
export async function runQueueOnce({
  findUploaded, findUndeployed, runWorker, attempted, retryAttempts = new Map(),
  deadLetter = new Set(), maxAttempts = 3, log = () => {},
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
        const code = await runWorker(script, id);
        ran += 1;
        const succeeded = code === 0;
        const exhausted = !succeeded && attempt >= maxAttempts;
        if (succeeded) retryAttempts.delete(key);
        else if (exhausted) deadLetter.add(key);
        else attempted.delete(key);
        log({
          type: "upload_job_finished", script, gameId: id,
          status: succeeded ? "succeeded" : "failed",
          exitCode: code, attempt, maxAttempts, deadLetter: exhausted,
          durationMs: Math.max(0, Date.now() - startedAt),
        });
      } catch (error) {
        const exhausted = attempt >= maxAttempts;
        if (exhausted) deadLetter.add(key);
        else attempted.delete(key);
        log({
          type: "upload_job_finished", script, gameId: id, status: "failed",
          error: error instanceof Error ? error.message : "Worker launch failed",
          attempt, maxAttempts, deadLetter: exhausted,
          durationMs: Math.max(0, Date.now() - startedAt),
        });
        throw error;
      }
    }
  }
  return ran;
}

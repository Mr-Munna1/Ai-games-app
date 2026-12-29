// Picks pending jobs and emits structured events for operational monitoring.
export async function runQueueOnce({ findUploaded, findUndeployed, runWorker, attempted, log = () => {} }) {
  let ran = 0;
  for (const [script, find] of [["validate-game-build.mjs", findUploaded], ["publish-runtime-build.mjs", findUndeployed]]) {
    for (const id of await find()) {
      const key = `${script}:${id}`;
      if (attempted.has(key)) continue;
      attempted.add(key);
      const startedAt = Date.now();
      try {
        const code = await runWorker(script, id);
        ran += 1;
        const succeeded = code === 0;
        log({
          type: "upload_job_finished",
          script,
          gameId: id,
          status: succeeded ? "succeeded" : "failed",
          exitCode: code,
          durationMs: Math.max(0, Date.now() - startedAt),
        });
        // A failed worker may have hit a transient infrastructure error.
        // Retry it on a later polling pass, not repeatedly in this pass.
        if (!succeeded) attempted.delete(key);
      } catch (error) {
        attempted.delete(key);
        log({
          type: "upload_job_finished",
          script,
          gameId: id,
          status: "failed",
          error: error instanceof Error ? error.message : "Worker launch failed",
          durationMs: Math.max(0, Date.now() - startedAt),
        });
        throw error;
      }
    }
  }
  return ran;
}

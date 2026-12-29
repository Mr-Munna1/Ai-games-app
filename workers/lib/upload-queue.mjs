// Picks the next pending jobs and runs each one. No dependencies, so it is easy to test.
export async function runQueueOnce({ findUploaded, findUndeployed, runWorker, attempted, log = () => {} }) {
  let ran = 0;
  for (const [script, find] of [["validate-game-build.mjs", findUploaded], ["publish-runtime-build.mjs", findUndeployed]]) {
    for (const id of await find()) {
      // Try each job once per process so a broken one cannot loop forever.
      const key = `${script}:${id}`;
      if (attempted.has(key)) continue;
      attempted.add(key);
      try {
        const code = await runWorker(script, id);
        ran += 1;
        log({ script, gameId: id, code });
        // A failed worker may have hit a transient infrastructure error.
        // Let the next polling pass retry it; successful jobs leave the queue
        // because their database state changes.
        if (code !== 0) attempted.delete(key);
      } catch (error) {
        attempted.delete(key);
        throw error;
      }
    }
  }
  return ran;
}

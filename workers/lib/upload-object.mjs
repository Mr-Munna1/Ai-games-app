import { pipeline } from "node:stream/promises";

/**
 * Register an object key before either side of the streaming upload can fail.
 * The caller can then delete the key during rollback, including when the
 * remote object was only partially created.
 */
export async function uploadObjectWithCleanupTracking({ key, uploaded, source, transform, destination, upload }) {
  uploaded.push(key);
  const results = await Promise.allSettled([
    pipeline(source, transform, destination),
    upload,
  ]);
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
}

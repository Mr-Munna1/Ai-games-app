import { runClaimedJobs } from "./upload-queue.mjs";

export async function runUploadPipelinePass({
  supabase, runWorker, log = () => {}, batchSize = 10, leaseSeconds = 300,
}) {
  const { data: claimedJobs, error: claimError } = await supabase.rpc("claim_upload_jobs", {
    p_batch_size: batchSize,
    p_lease_seconds: leaseSeconds,
  });
  if (claimError) throw claimError;
  const jobs = claimedJobs ?? [];
  const jobsRun = await runClaimedJobs({
    claimedJobs: jobs,
    runWorker,
    log,
    finishJob: async ({ gameId, jobType, state, error, retryDelaySeconds, leaseToken }) => {
      const { data, error: finishError } = await supabase.rpc("finish_upload_job", {
        p_game_id: gameId,
        p_job_type: jobType,
        p_state: state,
        p_error: error,
        p_retry_delay_seconds: retryDelaySeconds,
        p_lease_token: leaseToken,
      });
      if (finishError) throw finishError;
      if (data !== true) throw new Error("Upload job lease was no longer owned by this worker.");
    },
  });
  return { claimedJobs: jobs.length, jobsRun };
}

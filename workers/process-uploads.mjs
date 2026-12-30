#!/usr/bin/env node
// Long-running processor: Supabase atomically claims and leases each upload job.
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runClaimedJobs } from "./lib/upload-queue.mjs";

const POLL_MS = 15_000;
const BATCH = 10;
const LEASE_SECONDS = 300;
const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "R2_ACCOUNT_ID", "R2_BUCKET_NAME", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY",
];

function writeEvent(event, stream = process.stdout) {
  stream.write(JSON.stringify({ timestamp: new Date().toISOString(), ...event }) + "\n");
}

function runWorker(script, gameId) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), gameId], { stdio: "inherit" });
    child.on("error", () => resolve(1));
    child.on("close", (code) => resolve(code ?? 1));
  });
}

async function main() {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const once = process.argv.includes("--once");
  for (;;) {
    const passStartedAt = Date.now();
    writeEvent({ type: "upload_queue_pass_started" });
    try {
      const { data: claimedJobs, error: claimError } = await supabase.rpc("claim_upload_jobs", {
        p_batch_size: BATCH,
        p_lease_seconds: LEASE_SECONDS,
      });
      if (claimError) throw claimError;
      const jobsRun = await runClaimedJobs({
        claimedJobs: claimedJobs ?? [],
        runWorker,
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
        log: writeEvent,
      });
      writeEvent({
        type: "upload_queue_pass_completed",
        jobsRun,
        claimedJobs: (claimedJobs ?? []).length,
        durationMs: Math.max(0, Date.now() - passStartedAt),
      });
    } catch (error) {
      writeEvent({
        type: "upload_queue_pass_failed",
        error: error instanceof Error ? error.message : "Queue pass failed",
      }, process.stderr);
      if (once) throw error;
    }
    if (once) return;
    await sleep(POLL_MS);
  }
}

main().catch((error) => {
  writeEvent({
    type: "upload_processor_stopped",
    error: error instanceof Error ? error.message : "Queue worker failed.",
  }, process.stderr);
  process.exitCode = 1;
});

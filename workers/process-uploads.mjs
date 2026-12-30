#!/usr/bin/env node
// Long-running processor: Supabase atomically claims and leases each upload job.
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runUploadPipelinePass } from "./lib/upload-pipeline.mjs";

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
      const { claimedJobs, jobsRun } = await runUploadPipelinePass({
        supabase,
        runWorker,
        log: writeEvent,
        batchSize: BATCH,
        leaseSeconds: LEASE_SECONDS,
      });
      writeEvent({
        type: "upload_queue_pass_completed",
        jobsRun,
        claimedJobs,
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

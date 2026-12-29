#!/usr/bin/env node
// Long-running processor: validates new uploads, then deploys validated builds.
// Run `npm run worker:process` on a trusted server, or add `-- --once` for a single pass.
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runQueueOnce } from "./lib/upload-queue.mjs";

const POLL_MS = 15_000;
const BATCH = 10;
const MAX_JOB_ATTEMPTS = 3;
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
  const ids = async (query) => {
    const { data, error } = await query.order("created_at", { ascending: true }).limit(BATCH);
    if (error) throw error;
    return data.map((row) => row.id);
  };
  let failedJobs = 0;
  const jobs = {
    findUploaded: () => ids(supabase.from("games").select("id").eq("status", "UPLOADED")),
    findUndeployed: () => ids(supabase.from("games").select("id")
      .in("status", ["VALIDATED", "PUBLISHED"]).is("runtime_ready_at", null).is("runtime_error", null)),
    runWorker,
    attempted: new Set(),
    retryAttempts: new Map(),
    deadLetter: new Set(),
    maxAttempts: MAX_JOB_ATTEMPTS,
    log: (event) => {
      if (event.status === "failed") failedJobs += 1;
      writeEvent(event);
    },
  };
  const once = process.argv.includes("--once");
  for (;;) {
    const passStartedAt = Date.now();
    const failuresBeforePass = failedJobs;
    writeEvent({ type: "upload_queue_pass_started" });
    try {
      const jobsRun = await runQueueOnce(jobs);
      writeEvent({
        type: "upload_queue_pass_completed",
        jobsRun,
        failedJobs: failedJobs - failuresBeforePass,
        deadLetterJobs: jobs.deadLetter.size,
        durationMs: Math.max(0, Date.now() - passStartedAt),
      });
      if (once && failedJobs > failuresBeforePass) {
        throw new Error("One or more upload jobs failed; inspect structured worker events.");
      }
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

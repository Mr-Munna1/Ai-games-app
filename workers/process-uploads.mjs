#!/usr/bin/env node
// Long-running processor: validates new uploads, then deploys validated builds.
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { runQueueOnce } from "./lib/upload-queue.mjs";
import { loadRetryLedger, saveRetryLedger } from "./lib/retry-ledger.mjs";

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
  const attempted = new Set();
  const retryAttempts = new Map();
  const deadLetter = new Set();
  const jobs = {
    findUploaded: async () => ids(supabase.from("games").select("id").eq("status", "UPLOADED")),
    findUndeployed: async () => ids(supabase.from("games").select("id")
      .in("status", ["VALIDATED", "PUBLISHED"]).is("runtime_ready_at", null).is("runtime_error", null)),
    runWorker, attempted, retryAttempts, deadLetter, maxAttempts: MAX_JOB_ATTEMPTS,
    onAttemptStarted: ({ script, gameId, attempt, maxAttempts }) => saveRetryLedger(supabase, {
      gameId, jobType: script === "validate-game-build.mjs" ? "validate" : "publish",
      attempt, maxAttempts, state: "running",
    }),
    onAttemptFinished: ({ script, gameId, attempt, maxAttempts, state, error, exitCode }) => {
      const delayMs = Math.min(5 * 60_000, 15_000 * (2 ** Math.max(0, attempt - 1)));
      return saveRetryLedger(supabase, {
        gameId,
        jobType: script === "validate-game-build.mjs" ? "validate" : "publish",
        attempt, maxAttempts, state,
        error: error ?? (exitCode && exitCode !== 0 ? `Worker exited with code ${exitCode}` : null),
        nextRetryAt: state === "retry_wait" ? new Date(Date.now() + delayMs).toISOString() : null,
      });
    },
    log: (event) => {
      if (event.status === "failed") failedJobs += 1;
      writeEvent(event);
    },
  };

  const once = process.argv.includes("--once");
  for (;;) {
    // Rehydrate the retry budget from Supabase on every pass and after process restarts.
    const ledger = await loadRetryLedger(supabase);
    retryAttempts.clear();
    deadLetter.clear();
    const now = Date.now();
    const eligible = new Set();
    for (const row of ledger) {
      retryAttempts.set(row.key, row.attempt);
      if (row.state === "dead_letter") deadLetter.add(`${row.key.startsWith("validate:") ? "validate-game-build.mjs" : "publish-runtime-build.mjs"}:${row.key.split(":")[1]}`);
      if (row.state === "retry_wait" && row.nextRetryAt <= now) eligible.add(row.key);
      if (row.state === "running") eligible.add(row.key);
    }
    const rawUploaded = jobs.findUploaded;
    const rawUndeployed = jobs.findUndeployed;
    jobs.findUploaded = async () => (await rawUploaded()).filter((id) => {
      const key = `validate:${id}`;
      return !retryAttempts.has(key) || eligible.has(key);
    });
    jobs.findUndeployed = async () => (await rawUndeployed()).filter((id) => {
      const key = `publish:${id}`;
      return !retryAttempts.has(key) || eligible.has(key);
    });

    const passStartedAt = Date.now();
    const failuresBeforePass = failedJobs;
    writeEvent({ type: "upload_queue_pass_started" });
    try {
      const jobsRun = await runQueueOnce(jobs);
      writeEvent({
        type: "upload_queue_pass_completed",
        jobsRun,
        failedJobs: failedJobs - failuresBeforePass,
        deadLetterJobs: deadLetter.size,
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
    } finally {
      jobs.findUploaded = rawUploaded;
      jobs.findUndeployed = rawUndeployed;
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

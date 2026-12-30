import test from "node:test";
import assert from "node:assert/strict";
import runtime, { describeFile } from "../game-runtime/index.mjs";
import { runQueueOnce, runClaimedJobs } from "../lib/upload-queue.mjs";
import { runUploadPipelinePass } from "../lib/upload-pipeline.mjs";
import { validateArchiveEntryName } from "../lib/archive-entry.mjs";
import { uploadObjectWithCleanupTracking } from "../lib/upload-object.mjs";
import { updateRuntimePublicationState } from "../lib/publish-state.mjs";
import { Readable, PassThrough, Transform } from "node:stream";

const gameId = "11111111-1111-4111-8111-111111111111";
const secret = "test-secret";

async function token() {
  const payload = Buffer.from(JSON.stringify({
    aud: "game-preview", gameId, buildSha256: "a".repeat(64), exp: Math.floor(Date.now() / 1000) + 60,
  })).toString("base64url");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${Buffer.from(signature).toString("base64url")}`;
}

async function get(file) {
  const env = {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => ({ body: "x", writeHttpMetadata() {} }) },
  };
  return runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/${file}`), env);
}

test("sandboxed games can fetch their own files", async () => {
  const response = await get("Build/game.wasm");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.equal(response.headers.get("content-type"), "application/wasm");
  assert.equal(response.headers.get("content-encoding"), null);
});

test("signed build manifest lists only files from the authorized immutable build", async () => {
  let requestedPrefix = "";
  const response = await runtime.fetch(new Request(`https://games.example/manifest/${await token()}/${gameId}`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: {
      list: async ({ prefix, limit }) => {
        requestedPrefix = prefix;
        assert.equal(limit, 1000);
        return {
          truncated: false,
          objects: [
            { key: `${prefix}index.html`, size: 120, etag: "html-etag" },
            { key: `${prefix}assets/main.js`, size: 450, etag: "js-etag" },
            { key: `${gameId}/${"b".repeat(64)}/wrong.js`, size: 1, etag: "wrong" },
          ],
        };
      },
    },
  });
  assert.equal(response.status, 200);
  assert.equal(requestedPrefix, `${gameId}/${"a".repeat(64)}/`);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), {
    gameId,
    buildSha256: "a".repeat(64),
    files: [
      { path: "assets/main.js", size: 450, etag: "js-etag" },
      { path: "index.html", size: 120, etag: "html-etag" },
    ],
    truncated: false,
  });
});

test("pre-compressed Unity files get the right headers", async () => {
  const response = await get("Build/game.wasm.br");
  assert.equal(response.headers.get("content-type"), "application/wasm");
  assert.equal(response.headers.get("content-encoding"), "br");
  assert.equal(describeFile("Build/game.data.gz").encoding, "gzip");
  assert.equal(describeFile("levels/map1.gz").encoding, null);
});

test("queue runs each job once", async () => {
  const calls = [];
  const jobs = {
    findUploaded: async () => ["a"],
    findUndeployed: async () => ["b"],
    runWorker: async (script, id) => { calls.push(`${script}:${id}`); return 0; },
    attempted: new Set(),
  };
  assert.equal(await runQueueOnce(jobs), 2);
  assert.equal(await runQueueOnce(jobs), 0);
  assert.deepEqual(calls, ["validate-game-build.mjs:a", "publish-runtime-build.mjs:b"]);
});


test("runtime rejects unsupported methods before reading storage", async () => {
  const response = await runtime.fetch(new Request("https://games.example/preview/token/" + gameId + "/index.html", { method: "POST" }), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, HEAD");
});

test("runtime rejects missing configuration", async () => {
  const response = await runtime.fetch(new Request("https://games.example/preview/token/" + gameId + "/index.html"), {});
  assert.equal(response.status, 503);
});

test("runtime rejects invalid platform origins", async () => {
  const response = await runtime.fetch(new Request("https://games.example/preview/token/" + gameId + "/index.html"), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "http://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  });
  assert.equal(response.status, 503);
});

test("runtime rejects malformed and tampered preview tokens", async () => {
  const env = {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  };
  const malformed = await runtime.fetch(new Request(`https://games.example/preview/not-a-token/${gameId}/index.html`), env);
  assert.equal(malformed.status, 403);

  const valid = await token();
  const [payload, signature] = valid.split(".");
  const tampered = await runtime.fetch(new Request(`https://games.example/preview/${payload}.${signature.slice(0, -2)}aa/${gameId}/index.html`), env);
  assert.equal(tampered.status, 403);
});

test("runtime rejects a token scoped to another game", async () => {
  const otherGameId = "22222222-2222-4222-8222-222222222222";
  const payload = Buffer.from(JSON.stringify({
    aud: "game-preview", gameId: otherGameId, buildSha256: "a".repeat(64), exp: Math.floor(Date.now() / 1000) + 60,
  })).toString("base64url");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const tokenValue = `${payload}.${Buffer.from(signature).toString("base64url")}`;
  const response = await runtime.fetch(new Request(`https://games.example/preview/${tokenValue}/${gameId}/index.html`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  });
  assert.equal(response.status, 403);
});

test("runtime rejects encoded traversal paths before storage lookup", async () => {
  let storageRead = false;
  const response = await runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/folder%2F..%2Fsecret.txt`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { storageRead = true; return null; } },
  });
  assert.equal(response.status, 400);
  assert.equal(storageRead, false);
});

test("runtime serves HEAD without returning an object body", async () => {
  const response = await runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/index.html`, { method: "HEAD" }), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => ({ body: "should-not-be-returned", writeHttpMetadata() {} }) },
  });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "");
});


test("runtime responses include isolation and cache safety headers", async () => {
  const response = await get("index.html");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
  const csp = response.headers.get("content-security-policy") || "";
  assert.match(csp, /default-src 'self' data: blob:/);
  assert.match(csp, /object-src 'none/);
  assert.match(csp, /frame-ancestors https:\/\/platform\.example/);
  assert.doesNotMatch(csp, /frame-ancestors \*/);
});

test("runtime rejects unknown routes and malformed game identifiers", async () => {
  const env = {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  };
  const unknown = await runtime.fetch(new Request("https://games.example/not-preview/anything"), env);
  assert.equal(unknown.status, 404);
  const badId = await runtime.fetch(new Request("https://games.example/preview/token/not-a-uuid/index.html"), env);
  assert.equal(badId.status, 404);
});

test("runtime returns 404 for missing build assets", async () => {
  const response = await runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/missing.js`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => null },
  });
  assert.equal(response.status, 404);
});

test("runtime rejects invalid percent-encoding in asset paths", async () => {
  const response = await runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/bad%ZZname.js`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => null },
  });
  assert.equal(response.status, 400);
});


async function tokenWithClaims(claims) {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${Buffer.from(signature).toString("base64url")}`;
}

test("runtime rejects correctly signed but expired preview tokens", async () => {
  const expired = await tokenWithClaims({
    aud: "game-preview", gameId, buildSha256: "a".repeat(64), exp: Math.floor(Date.now() / 1000) - 1,
  });
  const response = await runtime.fetch(new Request(`https://games.example/preview/${expired}/${gameId}/index.html`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  });
  assert.equal(response.status, 403);
});

test("runtime rejects preview tokens that expire beyond the allowed window", async () => {
  const tooFarAhead = await tokenWithClaims({
    aud: "game-preview", gameId, buildSha256: "a".repeat(64), exp: Math.floor(Date.now() / 1000) + 601,
  });
  const response = await runtime.fetch(new Request(`https://games.example/preview/${tooFarAhead}/${gameId}/index.html`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
  });
  assert.equal(response.status, 403);
});

test("runtime rejects signed tokens with invalid audience or build hash claims", async () => {
  const base = { gameId, exp: Math.floor(Date.now() / 1000) + 60 };
  for (const claims of [
    { ...base, aud: "other-service", buildSha256: "a".repeat(64) },
    { ...base, aud: "game-preview", buildSha256: "../outside" },
    { ...base, aud: "game-preview", buildSha256: "g".repeat(64) },
  ]) {
    const signed = await tokenWithClaims(claims);
    const response = await runtime.fetch(new Request(`https://games.example/preview/${signed}/${gameId}/index.html`), {
      GAME_RUNTIME_SIGNING_SECRET: secret,
      PLATFORM_ORIGIN: "https://platform.example",
      RUNTIME_BUILDS: { get: async () => { throw new Error("storage must not be read"); } },
    });
    assert.equal(response.status, 403);
  }
});

test("runtime rejects empty and null-byte path segments before storage lookup", async () => {
  for (const path of ["folder//asset.js", "folder/%00asset.js"]) {
    let storageRead = false;
    const response = await runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/${path}`), {
      GAME_RUNTIME_SIGNING_SECRET: secret,
      PLATFORM_ORIGIN: "https://platform.example",
      RUNTIME_BUILDS: { get: async () => { storageRead = true; return null; } },
    });
    assert.equal(response.status, 400);
    assert.equal(storageRead, false);
  }
});


test("archive validation and publication share the same safe path policy", () => {
  for (const valid of ["index.html", "assets/game.js", "Build/", "folder-name/file_1.bin"]) {
    assert.equal(validateArchiveEntryName(valid), valid);
  }
  for (const invalid of [
    "", "../secret", "assets/../secret", "./index.html", "/rooted/file",
    "C:/game/index.html", "folder\\\\file.js", "folder//file.js",
    "folder//", "folder\\u0000file.js", "folder/name:stream",
  ]) {
    assert.throws(() => validateArchiveEntryName(invalid), /invalid path|absolute path|traversal/i, invalid);
  }
});

test("failed runtime object uploads remain registered for cleanup", async () => {
  const uploaded = [];
  const source = Readable.from(["partial-object"]);
  const transform = new Transform({ transform(chunk, _encoding, callback) { callback(null, chunk); } });
  const destination = new PassThrough();
  destination.resume();
  await assert.rejects(uploadObjectWithCleanupTracking({
    key: "game/build/assets.js",
    uploaded,
    source,
    transform,
    destination,
    upload: Promise.reject(new Error("R2 upload failed")),
  }), /R2 upload failed/);
  assert.deepEqual(uploaded, ["game/build/assets.js"]);
});

test("queue retries a failed worker on a later polling pass", async () => {
  const calls = [];
  let attempt = 0;
  const attempted = new Set();
  const jobs = {
    findUploaded: async () => ["retry-me"],
    findUndeployed: async () => [],
    runWorker: async (script, id) => {
      calls.push(`${script}:${id}`);
      attempt += 1;
      return attempt === 1 ? 1 : 0;
    },
    attempted,
  };
  assert.equal(await runQueueOnce(jobs), 1);
  assert.equal(attempted.has("validate-game-build.mjs:retry-me"), false);
  assert.equal(await runQueueOnce(jobs), 1);
  assert.equal(attempted.has("validate-game-build.mjs:retry-me"), true);
  assert.deepEqual(calls, [
    "validate-game-build.mjs:retry-me",
    "validate-game-build.mjs:retry-me",
  ]);
});

test("queue releases a job after a thrown worker error", async () => {
  const attempted = new Set();
  const jobs = {
    findUploaded: async () => ["throws"],
    findUndeployed: async () => [],
    runWorker: async () => { throw new Error("spawn failed"); },
    attempted,
  };
  await assert.rejects(runQueueOnce(jobs), /spawn failed/);
  assert.equal(attempted.has("validate-game-build.mjs:throws"), false);
});


test("queue emits structured success and failure events with duration", async () => {
  const events = [];
  let attempt = 0;
  const jobs = {
    findUploaded: async () => attempt === 0 ? ["observable-success"] : ["observable-failure"],
    findUndeployed: async () => [],
    runWorker: async () => (++attempt === 1 ? 0 : 7),
    attempted: new Set(),
    log: (event) => events.push(event),
  };
  await runQueueOnce(jobs);
  await runQueueOnce(jobs);
  assert.equal(events.length, 2);
  assert.deepEqual(events.map(({ type, status, exitCode }) => ({ type, status, exitCode })), [
    { type: "upload_job_finished", status: "succeeded", exitCode: 0 },
    { type: "upload_job_finished", status: "failed", exitCode: 7 },
  ]);
  assert.ok(events.every((event) => Number.isFinite(event.durationMs) && event.durationMs >= 0));
});


test("queue retries failed jobs only up to the configured attempt limit", async () => {
  const events = [];
  const attempted = new Set();
  const retryAttempts = new Map();
  const deadLetter = new Set();
  let calls = 0;
  const jobs = {
    findUploaded: async () => ["persistent-failure"],
    findUndeployed: async () => [],
    runWorker: async () => { calls += 1; return 9; },
    attempted, retryAttempts, deadLetter, maxAttempts: 3,
    log: (event) => events.push(event),
  };
  assert.equal(await runQueueOnce(jobs), 1);
  assert.equal(await runQueueOnce(jobs), 1);
  assert.equal(await runQueueOnce(jobs), 1);
  assert.equal(await runQueueOnce(jobs), 0);
  assert.equal(calls, 3);
  assert.equal(deadLetter.has("validate-game-build.mjs:persistent-failure"), true);
  assert.equal(events.at(-1).deadLetter, true);
  assert.equal(events.at(-1).attempt, 3);
});

test("queue clears retry history after a successful retry", async () => {
  const attempted = new Set();
  const retryAttempts = new Map();
  const deadLetter = new Set();
  let calls = 0;
  const jobs = {
    findUploaded: async () => ["eventual-success"], findUndeployed: async () => [],
    runWorker: async () => (++calls === 1 ? 1 : 0),
    attempted, retryAttempts, deadLetter, maxAttempts: 3,
  };
  await runQueueOnce(jobs);
  await runQueueOnce(jobs);
  assert.equal(retryAttempts.has("validate-game-build.mjs:eventual-success"), false);
  assert.equal(deadLetter.size, 0);
  assert.equal(attempted.has("validate-game-build.mjs:eventual-success"), true);
});

test("queue dead-letters a worker that repeatedly throws", async () => {
  const attempted = new Set();
  const retryAttempts = new Map();
  const deadLetter = new Set();
  const jobs = {
    findUploaded: async () => ["launch-error"], findUndeployed: async () => [],
    runWorker: async () => { throw new Error("spawn failed"); },
    attempted, retryAttempts, deadLetter, maxAttempts: 2,
  };
  await assert.rejects(runQueueOnce(jobs), /spawn failed/);
  await assert.rejects(runQueueOnce(jobs), /spawn failed/);
  assert.equal(deadLetter.has("validate-game-build.mjs:launch-error"), true);
  assert.equal(await runQueueOnce(jobs), 0);
});

test("queue persists attempt start before launching the worker and records completion", async () => {
  const calls = [];
  const jobs = {
    findUploaded: async () => ["durable-job"],
    findUndeployed: async () => [],
    runWorker: async () => { calls.push("worker"); return 0; },
    attempted: new Set(),
    onAttemptStarted: async (event) => calls.push(`started:${event.attempt}`),
    onAttemptFinished: async (event) => calls.push(`finished:${event.state}`),
  };
  await runQueueOnce(jobs);
  assert.deepEqual(calls, ["started:1", "worker", "finished:completed"]);
});

test("queue records retry-wait and dead-letter states through persistence callback", async () => {
  const states = [];
  const attempted = new Set();
  const retryAttempts = new Map();
  const deadLetter = new Set();
  const jobs = {
    findUploaded: async () => ["retryable"],
    findUndeployed: async () => [],
    runWorker: async () => 1,
    attempted, retryAttempts, deadLetter, maxAttempts: 2,
    onAttemptFinished: async (event) => states.push(event.state),
  };
  await runQueueOnce(jobs);
  await runQueueOnce(jobs);
  assert.deepEqual(states, ["retry_wait", "dead_letter"]);
  assert.equal(deadLetter.has("validate-game-build.mjs:retryable"), true);
});


test("atomic claimed jobs are completed through the durable finish callback", async () => {
  const events = [];
  const finished = [];
  const jobs = [{
    claimed_game_id: "claimed-game",
    claimed_job_type: "validate",
    claimed_attempt: 1,
    claimed_max_attempts: 3,
  }];
  const count = await runClaimedJobs({
    claimedJobs: jobs,
    runWorker: async (script, id) => {
      assert.equal(script, "validate-game-build.mjs");
      assert.equal(id, "claimed-game");
      return 0;
    },
    finishJob: async (result) => finished.push(result),
    log: (event) => events.push(event),
  });
  assert.equal(count, 1);
  assert.equal(finished[0].state, "completed");
  assert.equal(events[0].status, "succeeded");
});

test("atomic claimed jobs schedule retry or dead-letter based on claimed attempt", async () => {
  const finished = [];
  const jobs = [
    { claimed_game_id: "retry-game", claimed_job_type: "publish", claimed_attempt: 1, claimed_max_attempts: 3 },
    { claimed_game_id: "dead-game", claimed_job_type: "validate", claimed_attempt: 3, claimed_max_attempts: 3 },
  ];
  await runClaimedJobs({
    claimedJobs: jobs,
    runWorker: async () => 7,
    finishJob: async (result) => finished.push(result),
  });
  assert.equal(finished[0].state, "retry_wait");
  assert.equal(finished[0].retryDelaySeconds, 15);
  assert.equal(finished[1].state, "dead_letter");
});


test("atomic claimed jobs dead-letter permanent validation failures immediately", async () => {
  const finished = [];
  await runClaimedJobs({
    claimedJobs: [{
      claimed_game_id: "invalid-archive",
      claimed_job_type: "validate",
      claimed_attempt: 1,
      claimed_max_attempts: 3,
    }],
    runWorker: async () => 2,
    finishJob: async (result) => finished.push(result),
  });
  assert.equal(finished[0].state, "dead_letter");
});

test("atomic claimed jobs preserve retry state when a worker exits transiently", async () => {
  const finished = [];
  await runClaimedJobs({
    claimedJobs: [{
      claimed_game_id: "temporary-download-error",
      claimed_job_type: "validate",
      claimed_attempt: 1,
      claimed_max_attempts: 3,
    }],
    runWorker: async () => 1,
    finishJob: async (result) => finished.push(result),
  });
  assert.equal(finished[0].state, "retry_wait");
  assert.equal(finished[0].retryDelaySeconds, 15);
});


test("atomic job completion carries the claim lease token", async () => {
  const finished = [];
  await runClaimedJobs({
    claimedJobs: [{
      claimed_game_id: "fenced-job",
      claimed_job_type: "publish",
      claimed_attempt: 2,
      claimed_max_attempts: 3,
      claimed_lease_token: "lease-token-123",
    }],
    runWorker: async () => 0,
    finishJob: async (result) => finished.push(result),
  });
  assert.equal(finished[0].leaseToken, "lease-token-123");
});


test("upload pipeline integration claims, runs, and durably completes a validation job", async () => {
  const rpcCalls = [];
  const workerCalls = [];
  const events = [];
  const supabase = {
    rpc: async (name, args) => {
      rpcCalls.push({ name, args });
      if (name === "claim_upload_jobs") {
        return { data: [{
          claimed_game_id: gameId,
          claimed_job_type: "validate",
          claimed_attempt: 1,
          claimed_max_attempts: 3,
          claimed_lease_token: "lease-success",
        }], error: null };
      }
      return { data: true, error: null };
    },
  };
  const result = await runUploadPipelinePass({
    supabase,
    runWorker: async (script, id) => {
      workerCalls.push({ script, id });
      return 0;
    },
    log: (event) => events.push(event),
    batchSize: 4,
    leaseSeconds: 180,
  });
  assert.deepEqual(result, { claimedJobs: 1, jobsRun: 1 });
  assert.deepEqual(workerCalls, [{ script: "validate-game-build.mjs", id: gameId }]);
  assert.equal(rpcCalls[0].name, "claim_upload_jobs");
  assert.deepEqual(rpcCalls[0].args, { p_batch_size: 4, p_lease_seconds: 180 });
  assert.equal(rpcCalls[1].name, "finish_upload_job");
  assert.equal(rpcCalls[1].args.p_state, "completed");
  assert.equal(rpcCalls[1].args.p_lease_token, "lease-success");
  assert.equal(events[0].status, "succeeded");
});

test("upload pipeline persists retry_wait after a transient publish worker failure", async () => {
  let finishArgs;
  const supabase = {
    rpc: async (name, args) => {
      if (name === "claim_upload_jobs") {
        return { data: [{
          claimed_game_id: gameId,
          claimed_job_type: "publish",
          claimed_attempt: 2,
          claimed_max_attempts: 3,
          claimed_lease_token: "lease-retry",
        }], error: null };
      }
      finishArgs = args;
      return { data: true, error: null };
    },
  };
  const result = await runUploadPipelinePass({
    supabase,
    runWorker: async () => 1,
  });
  assert.equal(result.jobsRun, 1);
  assert.equal(finishArgs.p_state, "retry_wait");
  assert.equal(finishArgs.p_retry_delay_seconds, 30);
  assert.equal(finishArgs.p_lease_token, "lease-retry");
});

test("upload pipeline refuses to run when atomic claim RPC fails", async () => {
  let workerStarted = false;
  const supabase = {
    rpc: async () => ({ data: null, error: new Error("claim RPC unavailable") }),
  };
  await assert.rejects(runUploadPipelinePass({
    supabase,
    runWorker: async () => { workerStarted = true; return 0; },
  }), /claim RPC unavailable/);
  assert.equal(workerStarted, false);
});

test("upload pipeline rejects a stale lease when persisting completion", async () => {
  const supabase = {
    rpc: async (name) => name === "claim_upload_jobs"
      ? { data: [{
          claimed_game_id: gameId,
          claimed_job_type: "validate",
          claimed_attempt: 1,
          claimed_max_attempts: 3,
          claimed_lease_token: "stale-lease",
        }], error: null }
      : { data: false, error: null },
  };
  await assert.rejects(runUploadPipelinePass({
    supabase,
    runWorker: async () => 0,
  }), /lease was no longer owned/);
});


test("runtime publication state update is fenced by build hash and publishable status", async () => {
  const calls = [];
  const supabase = {
    from(table) {
      assert.equal(table, "games");
      const query = {
        update(patch) { calls.push({ update: patch }); return query; },
        eq(column, value) { calls.push({ eq: [column, value] }); return query; },
        in(column, values) { calls.push({ in: [column, values] }); return query; },
        select(columns) { calls.push({ select: columns }); return query; },
        maybeSingle: async () => ({ data: { id: gameId }, error: null }),
      };
      return query;
    },
  };
  const result = await updateRuntimePublicationState({
    supabase, gameId, buildHash: "a".repeat(64), readyAt: "2026-12-30T00:00:00.000Z",
  });
  assert.equal(result.id, gameId);
  assert.deepEqual(calls, [
    { update: { runtime_ready_at: "2026-12-30T00:00:00.000Z", runtime_error: null } },
    { eq: ["id", gameId] },
    { eq: ["build_sha256", "a".repeat(64)] },
    { in: ["status", ["VALIDATED", "PUBLISHED"]] },
    { select: "id" },
  ]);
});

test("runtime publication state update rejects a concurrent build or status change", async () => {
  const supabase = {
    from: () => ({
      update() { return this; },
      eq() { return this; },
      in() { return this; },
      select() { return this; },
      maybeSingle: async () => ({ data: null, error: null }),
    }),
  };
  await assert.rejects(updateRuntimePublicationState({
    supabase, gameId, buildHash: "b".repeat(64), readyAt: "2026-12-30T00:00:00.000Z",
  }), /build or status changed/);
});

test("runtime publication state update rejects invalid build hashes", async () => {
  await assert.rejects(updateRuntimePublicationState({
    supabase: {}, gameId, buildHash: "../invalid",
  }), /valid build SHA-256/);
});


import { resolveAiChatCompletionsEndpoint, readChatCompletionContent } from "../lib/ai-provider.mjs";

test("AI provider endpoint appends the chat completions path safely", () => {
  assert.equal(
    resolveAiChatCompletionsEndpoint("https://provider.example/v1/").toString(),
    "https://provider.example/v1/chat/completions",
  );
  assert.equal(
    resolveAiChatCompletionsEndpoint("http://localhost:8080/v1").toString(),
    "http://localhost:8080/v1/chat/completions",
  );
});

test("AI provider endpoint rejects insecure and credential-bearing URLs", () => {
  for (const value of [
    "http://provider.example/v1",
    "https://user:password@provider.example/v1",
    "https://provider.example/v1?token=secret",
    "https://provider.example/v1#fragment",
    "not-a-url",
  ]) assert.throws(() => resolveAiChatCompletionsEndpoint(value));
});

test("AI provider response parser accepts only bounded chat message content", () => {
  assert.equal(readChatCompletionContent({ choices: [{ message: { content: '{"ok":true}' } }] }, 100), '{"ok":true}');
  assert.equal(readChatCompletionContent({ choices: [] }, 100), null);
  assert.equal(readChatCompletionContent({ choices: [{ message: { content: "" } }] }, 100), null);
  assert.equal(readChatCompletionContent({ choices: [{ message: { content: "oversized" } }] }, 3), null);
  assert.equal(readChatCompletionContent(null, 100), null);
});


test("runtime security headers override untrusted object metadata", async () => {
  const signed = await token();
  const response = await runtime.fetch(new Request(`https://games.example/preview/${signed}/${gameId}/index.html`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: {
      get: async () => ({
        body: "html",
        writeHttpMetadata(headers) {
          headers.set("content-security-policy", "default-src *; frame-ancestors *");
          headers.set("access-control-allow-origin", "https://attacker.example");
          headers.set("permissions-policy", "camera=*, microphone=*");
          headers.set("cache-control", "public, max-age=31536000");
          headers.set("x-content-type-options", "nosniff-but-not-the-policy");
        },
      }),
    },
  });
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
  assert.match(response.headers.get("content-security-policy") || "", /frame-ancestors https:/);
  assert.equal((response.headers.get("content-security-policy") || "").includes("frame-ancestors *"), false);
});

test("runtime rejects oversized preview tokens before storage access", async () => {
  let storageRead = false;
  const response = await runtime.fetch(new Request(`https://games.example/preview/${"a".repeat(5000)}/${gameId}/index.html`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { storageRead = true; return null; } },
  });
  assert.equal(response.status, 403);
  assert.equal(storageRead, false);
});

test("runtime rejects oversized asset paths before storage access", async () => {
  let storageRead = false;
  const response = await runtime.fetch(new Request(`https://games.example/preview/${await token()}/${gameId}/${"a".repeat(1025)}.js`), {
    GAME_RUNTIME_SIGNING_SECRET: secret,
    PLATFORM_ORIGIN: "https://platform.example",
    RUNTIME_BUILDS: { get: async () => { storageRead = true; return null; } },
  });
  assert.equal(response.status, 400);
  assert.equal(storageRead, false);
});


import {
  normalizeCreatorProfilePatch,
  toPublicCreatorProfile,
  assertGameOwner,
  normalizePublicationTransition,
} from "../lib/creator-publishing.mjs";

test("creator profile patches allow only bounded editable public fields", () => {
  assert.deepEqual(normalizeCreatorProfilePatch({
    display_name: "  Pixel Maker  ", bio: "  Games for everyone ",
    avatar_url: "https://cdn.example/avatar.png", website_url: "https://creator.example/",
  }), {
    display_name: "Pixel Maker", bio: "Games for everyone",
    avatar_url: "https://cdn.example/avatar.png", website_url: "https://creator.example/",
  });
  assert.throws(() => normalizeCreatorProfilePatch({ role: "admin" }), /not editable/);
  assert.throws(() => normalizeCreatorProfilePatch({ display_name: "x".repeat(61) }), /too long/);
  assert.throws(() => normalizeCreatorProfilePatch({ website_url: "http://creator.example" }), /HTTPS/);
  assert.throws(() => normalizeCreatorProfilePatch({ avatar_url: "https://user:pass@cdn.example/a.png" }), /credential-free/);
});

test("public creator profiles use an explicit allowlist and omit private columns", () => {
  assert.deepEqual(toPublicCreatorProfile({
    id: "creator-1", username: "pixelmaker", display_name: "Pixel Maker", bio: "Hello",
    avatar_url: null, website_url: null, email: "private@example.com", is_suspended: true,
    billing_customer_id: "private-billing-id",
  }), {
    id: "creator-1", username: "pixelmaker", display_name: "Pixel Maker", bio: "Hello",
    avatar_url: null, website_url: null,
  });
  assert.equal(toPublicCreatorProfile({ id: "creator-1" }), null);
});

test("game ownership check rejects missing and foreign creator identities", () => {
  const owned = { id: gameId, creator_id: "creator-1" };
  assert.equal(assertGameOwner(owned, "creator-1"), owned);
  assert.throws(() => assertGameOwner(owned, "creator-2"), (error) => error.code === "GAME_NOT_OWNED");
  assert.throws(() => assertGameOwner(owned, ""), /authenticated user/);
});

test("publishing requires validated status and a SHA-256 build hash", () => {
  assert.deepEqual(normalizePublicationTransition({
    currentStatus: "VALIDATED", action: "publish", buildSha256: "A".repeat(64),
  }), { status: "PUBLISHED", build_sha256: "a".repeat(64) });
  assert.throws(() => normalizePublicationTransition({
    currentStatus: "DRAFT", action: "publish", buildSha256: "a".repeat(64),
  }), /validated game build/);
  assert.throws(() => normalizePublicationTransition({
    currentStatus: "VALIDATED", action: "publish", buildSha256: "invalid",
  }), /SHA-256/);
});

test("unpublishing returns a published game to validated state", () => {
  assert.deepEqual(normalizePublicationTransition({ currentStatus: "PUBLISHED", action: "unpublish" }), {
    status: "VALIDATED",
  });
  assert.throws(() => normalizePublicationTransition({ currentStatus: "DRAFT", action: "unpublish" }), /published game/);
});

import { discoverPublicGames, normalizeGameDiscoveryQuery, toPublicGameCard } from "../lib/game-discovery.mjs";

const discoveryFixtures = [
  { id: "g1", title: "Zeta Racer", description: "Fast racing", category: "racing", status: "PUBLISHED", visibility: "PUBLIC", published_at: "2026-12-20T10:00:00.000Z", play_count: 90, creator: { username: "maker", display_name: "Maker" }, email: "private@example.com" },
  { id: "g2", title: "Alpha Quest", description: "Puzzle adventure", category: "puzzle", status: "PUBLISHED", visibility: "PUBLIC", published_at: "2026-12-25T10:00:00.000Z", play_count: 10 },
  { id: "g3", title: "Hidden Draft", description: "Not public", category: "puzzle", status: "DRAFT", visibility: "PRIVATE" },
  { id: "g4", title: "Private Racer", description: "Private", category: "racing", status: "PUBLISHED", visibility: "PRIVATE" },
];

test("discovery query normalizes filters and bounds pagination", () => {
  assert.deepEqual(normalizeGameDiscoveryQuery({ search: "  Pixel ", category: "Puzzle", limit: 500, offset: 200000 }), {
    search: "pixel", category: "puzzle", sort: "newest", limit: 50, offset: 100000,
  });
  assert.throws(() => normalizeGameDiscoveryQuery({ sort: "random" }), /unsupported game sort/);
  assert.throws(() => normalizeGameDiscoveryQuery({ limit: 0 }), /positive integer/);
});

test("public game card serializer excludes unpublished and private games and private columns", () => {
  assert.equal(toPublicGameCard(discoveryFixtures[2]), null);
  assert.equal(toPublicGameCard(discoveryFixtures[3]), null);
  const card = toPublicGameCard(discoveryFixtures[0]);
  assert.equal(card.id, "g1");
  assert.equal("email" in card, false);
  assert.deepEqual(card.creator, { username: "maker", display_name: "Maker" });
});

test("game library search and category filters return only matching public games", () => {
  const result = discoverPublicGames(discoveryFixtures, { search: "quest", category: "puzzle" });
  assert.deepEqual(result.items.map((game) => game.id), ["g2"]);
  assert.equal(result.page.total, 1);
  assert.equal(result.page.has_more, false);
});

test("newest and popular sorts are deterministic", () => {
  assert.deepEqual(discoverPublicGames(discoveryFixtures, { sort: "newest" }).items.map((game) => game.id), ["g2", "g1"]);
  assert.deepEqual(discoverPublicGames(discoveryFixtures, { sort: "popular" }).items.map((game) => game.id), ["g1", "g2"]);
});

test("pagination reports total and has_more without exposing private games", () => {
  const first = discoverPublicGames(discoveryFixtures, { limit: 1, offset: 0 });
  const second = discoverPublicGames(discoveryFixtures, { limit: 1, offset: 1 });
  assert.equal(first.page.total, 2);
  assert.equal(first.page.has_more, true);
  assert.equal(second.page.has_more, false);
  assert.equal(second.items[0].id, "g1");
});

import { parseAiQuotaRpcResult, planEntitlements, canUsePlanFeature } from "../lib/plan-entitlements.mjs";

test("AI quota RPC results require a known plan and bounded numeric fields", () => {
  assert.deepEqual(parseAiQuotaRpcResult({ allowed: true, plan: "FREE", limit: 10, maxOutputTokens: 2048 }), {
    ok: true, plan: "FREE", limit: 10, maxOutputTokens: 2048,
  });
  assert.deepEqual(parseAiQuotaRpcResult({ allowed: false, plan: "PAID", limit: 100, maxOutputTokens: 8192 }), {
    ok: false, reason: "exhausted", plan: "PAID", limit: 100,
  });
  assert.equal(parseAiQuotaRpcResult(null).reason, "unavailable");
  assert.equal(parseAiQuotaRpcResult({ allowed: true, plan: "ADMIN", limit: 10, maxOutputTokens: 2048 }).reason, "invalid");
  assert.equal(parseAiQuotaRpcResult({ allowed: true, plan: "FREE", limit: -1, maxOutputTokens: 2048 }).reason, "invalid");
  assert.equal(parseAiQuotaRpcResult({ allowed: "yes", plan: "FREE", limit: 10, maxOutputTokens: 2048 }).reason, "invalid");
});

test("free and paid plans share core platform access while paid unlocks advanced AI", () => {
  const free = planEntitlements("FREE");
  const paid = planEntitlements("PAID");
  assert.equal(free.aiStudio, true);
  assert.equal(free.gamePublishing, true);
  assert.equal(free.publicGameLibrary, true);
  assert.equal(free.advancedAiModel, false);
  assert.equal(paid.advancedAiModel, true);
  assert.equal(canUsePlanFeature("PAID", "aiStudio"), true);
  assert.equal(canUsePlanFeature("FREE", "advancedAiModel"), false);
  assert.equal(canUsePlanFeature("PAID", "adminDashboard"), false);
  assert.throws(() => planEntitlements("ADMIN"), /unknown subscription plan/);
});

import { normalizeMobileAppUrl } from "../lib/mobile-config.mjs";

test("Android APP_URL accepts normalized HTTPS deployment URLs", () => {
  assert.equal(normalizeMobileAppUrl("https://games.example/"), "https://games.example");
  assert.equal(normalizeMobileAppUrl("https://games.example/platform"), "https://games.example/platform");
  assert.equal(normalizeMobileAppUrl(undefined), null);
  assert.equal(normalizeMobileAppUrl("   "), null);
});

test("Android APP_URL rejects insecure or ambiguous deployment URLs", () => {
  for (const value of [
    "http://games.example",
    "javascript:alert(1)",
    "https://user:pass@games.example",
    "https://games.example/?token=secret",
    "https://games.example/#fragment",
    "not a URL",
  ]) {
    assert.throws(() => normalizeMobileAppUrl(value), /APP_URL/);
  }
});

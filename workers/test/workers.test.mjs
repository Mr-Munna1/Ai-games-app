import test from "node:test";
import assert from "node:assert/strict";
import runtime, { describeFile } from "../game-runtime/index.mjs";
import { runQueueOnce } from "../lib/upload-queue.mjs";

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

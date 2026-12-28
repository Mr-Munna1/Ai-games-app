#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import yauzl from "yauzl";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 2000;
const MAX_TOTAL_BYTES = 200 * 1024 * 1024;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_RATIO = 100;

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

function mimeType(path) {
  const extension = path.toLowerCase().split(".").pop();
  return ({
    html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8",
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
    gif: "image/gif", svg: "image/svg+xml", ico: "image/x-icon",
    mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", mp4: "video/mp4",
    webm: "video/webm", wasm: "application/wasm", woff: "font/woff",
    woff2: "font/woff2", ttf: "font/ttf", txt: "text/plain; charset=utf-8",
  })[extension] ?? "application/octet-stream";
}

function safeEntryName(name) {
  if (!name || name.includes("\\") || name.includes("\0") || name.startsWith("/") || /^[a-zA-Z]:/.test(name)) {
    throw new Error("Archive contains an unsafe path.");
  }
  const parts = name.split("/");
  const pathParts = name.endsWith("/") ? parts.slice(0, -1) : parts;\n  if (pathParts.some((part) => part === "." || part === ".." || part.length === 0)) {
    throw new Error("Archive contains path traversal or an invalid path.");
  }
  if (parts.some((part) => part.includes(":"))) throw new Error("Archive contains a platform-specific path.");
  return name;
}

function openZip(path) {
  return new Promise((resolve, reject) => {
    yauzl.open(path, { lazyEntries: true, decodeStrings: true, validateEntrySizes: true, strictFileNames: true },
      (error, zip) => error || !zip ? reject(error ?? new Error("Could not open ZIP.")) : resolve(zip));
  });
}

async function uploadArchive(zipPath, gameId, buildHash, s3, bucket, uploaded) {
  const zip = await openZip(zipPath);
  return new Promise((resolve, reject) => {
    let count = 0;
    let total = 0;
    let hasIndex = false;
    let settled = false;
    const names = new Set();

    const fail = (error) => {
      if (settled) return;
      settled = true;
      try { zip.close(); } catch {}
      reject(error);
    };

    zip.on("error", fail);
    zip.on("end", () => {
      if (settled) return;
      settled = true;
      if (!hasIndex) reject(new Error("Archive has no root index.html."));
      else resolve(uploaded);
    });

    zip.on("entry", (entry) => {
      (async () => {
        count += 1;
        if (count > MAX_FILES) throw new Error("Archive contains too many entries.");
        const name = safeEntryName(entry.fileName);
        const isDirectory = name.endsWith("/");
        const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
        if (mode === 0o120000) throw new Error("Symbolic links are not allowed.");
        if (![0, 0o100000, 0o040000].includes(mode)) throw new Error("Special files are not allowed.");
        if ((entry.generalPurposeBitFlag & 1) !== 0) throw new Error("Encrypted ZIP entries are not supported.");
        if (![0, 8].includes(entry.compressionMethod)) throw new Error("Unsupported ZIP compression.");
        const normalized = name.toLowerCase();
        if (names.has(normalized)) throw new Error("Duplicate archive path.");
        names.add(normalized);

        if (isDirectory) { zip.readEntry(); return; }
        if (entry.uncompressedSize > MAX_FILE_BYTES) throw new Error("A file exceeds the 20 MB expanded limit.");
        total += entry.uncompressedSize;
        if (total > MAX_TOTAL_BYTES) throw new Error("Archive exceeds the 200 MB expanded limit.");
        if (entry.uncompressedSize > 0 && (entry.compressedSize === 0 || entry.uncompressedSize / entry.compressedSize > MAX_RATIO)) {
          throw new Error("Archive exceeds the allowed compression ratio.");
        }
        if (name === "index.html") hasIndex = true;

        const key = `${gameId}/${buildHash}/${name}`;
        const stream = await new Promise((resolveStream, rejectStream) => {
          zip.openReadStream(entry, (error, value) => error || !value ? rejectStream(error ?? new Error("Could not read archive entry.")) : resolveStream(value));
        });
        let actual = 0;
        const limiter = new Transform({
          transform(chunk, _encoding, callback) {
            actual += chunk.length;
            if (actual > MAX_FILE_BYTES) callback(new Error("Expanded file exceeded its size limit."));
            else callback(null, chunk);
          },
        });
        const body = new PassThrough();
        const upload = s3.send(new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentLength: entry.uncompressedSize,
          ContentType: mimeType(name),
          CacheControl: "public, max-age=31536000, immutable",
          Metadata: { "game-id": gameId, "build-sha256": buildHash },
        }));
        await pipeline(stream, limiter, body);
        await upload;
        if (actual !== entry.uncompressedSize) throw new Error("Archive entry size did not match its directory record.");
        uploaded.push(key);
        zip.readEntry();
      })().catch(fail);
    });
    zip.readEntry();
  });
}

async function main() {
  const gameId = process.argv[2];
  if (!gameId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(gameId)) {
    throw new Error("Usage: npm run worker:publish-runtime -- <game-uuid>");
  }

  const supabase = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const accountId = env("R2_ACCOUNT_ID");
  const bucket = env("R2_BUCKET_NAME");
  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") },
  });

  const { data: game, error } = await supabase.from("games")
    .select("id,owner_id,status,build_storage_key,file_size_bytes,build_sha256")
    .eq("id", gameId).single();
  if (error || !game) throw new Error("Game record was not found.");
  if (game.status !== "VALIDATED" && game.status !== "PUBLISHED") throw new Error("Only validated games can be deployed.");
  if (!game.build_sha256 || !/^[a-f0-9]{64}$/i.test(game.build_sha256)) throw new Error("Validated build checksum is missing.");
  if (!game.build_storage_key.startsWith(game.owner_id + "/")) throw new Error("Build archive is not in its owner's storage folder.");
  if (game.file_size_bytes < 1 || game.file_size_bytes > MAX_ARCHIVE_BYTES) throw new Error("Stored archive size is outside the allowed limit.");

  await supabase.from("games").update({ runtime_ready_at: null, runtime_error: null }).eq("id", gameId);
  const { data: blob, error: downloadError } = await supabase.storage.from("game-builds").download(game.build_storage_key);
  if (downloadError || !blob) throw new Error("Could not download the private build archive.");
  const bytes = Buffer.from(await blob.arrayBuffer());
  if (bytes.length !== game.file_size_bytes || bytes.length > MAX_ARCHIVE_BYTES) throw new Error("Downloaded archive size does not match upload metadata.");
  const buildHash = createHash("sha256").update(bytes).digest("hex");
  if (buildHash !== game.build_sha256) throw new Error("Build checksum verification failed.");

  const tempDir = await mkdtemp(join(tmpdir(), "game-runtime-"));
  let uploaded = [];
  try {
    const zipPath = join(tempDir, "build.zip");
    await writeFile(zipPath, bytes, { flag: "wx", mode: 0o600 });
    await uploadArchive(zipPath, gameId, buildHash, s3, bucket, uploaded);
    const { error: updateError } = await supabase.from("games")
      .update({ runtime_ready_at: new Date().toISOString(), runtime_error: null })
      .eq("id", gameId);
    if (updateError) throw updateError;
    process.stdout.write(JSON.stringify({ gameId, status: "RUNTIME_READY", uploadedFiles: uploaded.length, buildHash }) + "\\n");
  } catch (processingError) {
    await Promise.all(uploaded.map((key) => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => undefined)));
    const reason = (processingError instanceof Error ? processingError.message : "Runtime deployment failed.").slice(0, 240);
    await supabase.from("games").update({ runtime_ready_at: null, runtime_error: reason }).eq("id", gameId);
    throw processingError;
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : "Runtime deployment failed.") + "\\n");
  process.exitCode = 1;
});

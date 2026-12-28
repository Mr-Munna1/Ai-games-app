#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";
import yauzl from "yauzl";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 2000;
const MAX_TOTAL_UNCOMPRESSED = 200 * 1024 * 1024;
const MAX_FILE_UNCOMPRESSED = 20 * 1024 * 1024;
const MAX_COMPRESSION_RATIO = 100;

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function validateEntryPath(name) {
  if (!name || name.includes("\\") || name.includes("\0")) throw new Error("Archive contains an invalid path.");
  if (name.startsWith("/") || /^[a-zA-Z]:/.test(name)) throw new Error("Archive contains an absolute path.");
  const parts = name.split("/");
  if (parts.some((part) => part === ".." || part === ".")) throw new Error("Archive contains a path traversal entry.");
  if (parts.some((part) => part.length === 0) && !name.endsWith("/")) throw new Error("Archive contains an invalid empty path segment.");
  return name;
}

function openZip(path) {
  return new Promise((resolve, reject) => {
    yauzl.open(path, { lazyEntries: true, decodeStrings: true, validateEntrySizes: true, strictFileNames: true },
      (error, zip) => error || !zip ? reject(error ?? new Error("Could not open ZIP.")) : resolve(zip));
  });
}

async function inspectArchive(path) {
  const zip = await openZip(path);
  return new Promise((resolve, reject) => {
    let count = 0, total = 0, hasIndex = false, settled = false;
    const seen = new Set();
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
      if (!hasIndex) reject(new Error("ZIP must contain index.html at its root."));
      else resolve({ entryCount: count, totalUncompressed: total });
    });
    zip.on("entry", (entry) => {
      try {
        count += 1;
        if (count > MAX_FILES) throw new Error("Archive contains too many files.");
        const name = validateEntryPath(entry.fileName);
        const directory = name.endsWith("/");
        const unixMode = (entry.externalFileAttributes >>> 16) & 0o170000;
        if (unixMode === 0o120000) throw new Error("Symbolic links are not allowed.");
        if ((entry.generalPurposeBitFlag & 1) !== 0) throw new Error("Encrypted ZIP entries are not supported.");
        if (![0, 8].includes(entry.compressionMethod)) throw new Error("Unsupported ZIP compression method.");
        const normalized = name.toLowerCase();
        if (seen.has(normalized)) throw new Error("Archive contains duplicate paths.");
        seen.add(normalized);
        if (directory) { zip.readEntry(); return; }

        if (entry.uncompressedSize > MAX_FILE_UNCOMPRESSED) throw new Error("A file exceeds the 20 MB expanded limit.");
        total += entry.uncompressedSize;
        if (total > MAX_TOTAL_UNCOMPRESSED) throw new Error("Archive exceeds the 200 MB expanded limit.");
        if (entry.uncompressedSize > 0 && (entry.compressedSize === 0 || entry.uncompressedSize / entry.compressedSize > MAX_COMPRESSION_RATIO)) {
          throw new Error("Archive exceeds the allowed compression ratio.");
        }
        if (name === "index.html") hasIndex = true;

        zip.openReadStream(entry, (error, stream) => {
          if (error || !stream) { fail(error ?? new Error("Could not read ZIP entry.")); return; }
          let actual = 0;
          stream.on("data", (chunk) => {
            actual += chunk.length;
            if (actual > MAX_FILE_UNCOMPRESSED) stream.destroy(new Error("Expanded file exceeded its limit."));
          });
          stream.on("error", fail);
          stream.on("end", () => {
            if (actual !== entry.uncompressedSize) { fail(new Error("ZIP entry size does not match its directory record.")); return; }
            zip.readEntry();
          });
        });
      } catch (error) {
        fail(error instanceof Error ? error : new Error("Archive validation failed."));
      }
    });
    zip.readEntry();
  });
}

async function main() {
  const gameId = process.argv[2];
  if (!gameId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(gameId)) {
    throw new Error("Usage: npm run worker:validate -- <game-uuid>");
  }
  const supabase = createClient(requiredEnv("NEXT_PUBLIC_SUPABASE_URL"), requiredEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: game, error: readError } = await supabase.from("games")
    .select("id, owner_id, status, build_storage_key, file_size_bytes").eq("id", gameId).single();
  if (readError || !game) throw new Error("Game upload record was not found.");
  if (game.status !== "UPLOADED") throw new Error(`Only UPLOADED games can be validated (current: ${game.status}).`);
  const { data: claim, error: claimError } = await supabase.from("games").update({ status: "PROCESSING" }).eq("id", gameId).eq("status", "UPLOADED").select("id").single();
  if (claimError || !claim) throw new Error("This upload is already being processed or its status changed.");
  try {
    if (!game.build_storage_key.startsWith(game.owner_id + "/")) throw new Error("Game storage key does not belong to its owner.");
    if (game.file_size_bytes < 1 || game.file_size_bytes > MAX_ARCHIVE_BYTES) throw new Error("Stored archive size is outside the allowed limit.");

    const { data: blob, error: downloadError } = await supabase.storage.from("game-builds").download(game.build_storage_key);
    if (downloadError || !blob) throw new Error("Could not download private game archive.");
    const bytes = Buffer.from(await blob.arrayBuffer());
    if (bytes.length !== game.file_size_bytes || bytes.length > MAX_ARCHIVE_BYTES) throw new Error("Downloaded size does not match upload metadata.");

    const tempDir = await mkdtemp(join(tmpdir(), "game-build-check-"));
    try {
      const archivePath = join(tempDir, "upload.zip");
      await writeFile(archivePath, bytes, { flag: "wx", mode: 0o600 });
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const result = await inspectArchive(archivePath);
      const { error } = await supabase.from("games").update({
        status: "VALIDATED", processing_error: null, validated_at: new Date().toISOString(), build_sha256: sha256,
      }).eq("id", gameId).eq("status", "PROCESSING");
      if (error) throw error;
      process.stdout.write(JSON.stringify({ gameId, status: "VALIDATED", sha256, ...result }) + "\\n");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  } catch (processingError) {
    const reason = (processingError instanceof Error ? processingError.message : "Archive validation failed.").slice(0, 240);
    const { error: updateError } = await supabase.from("games").update({
      status: "REJECTED", processing_error: reason, validated_at: new Date().toISOString(),
    }).eq("id", gameId).eq("status", "PROCESSING");
    if (updateError) throw updateError;
    process.stderr.write(JSON.stringify({ gameId, status: "REJECTED", reason }) + "\\n");
    process.exitCode = 2;
  }
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : "Worker failed.") + "\n");
  process.exitCode = 1;
});

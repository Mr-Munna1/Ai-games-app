"use client";

import { useEffect, useRef, useState } from "react";
import { SecureGameFrame } from "@/components/secure-game-frame";

type BuildManifest = {
  gameId: string;
  buildSha256: string;
  files: Array<{ path: string; size: number; etag: string }>;
  truncated: boolean;
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateManifest(value: unknown, expectedGameId: string, expectedBuild: string) {
  if (!value || typeof value !== "object") throw new Error("Game file manifest is invalid.");
  const manifest = value as BuildManifest;
  if (
    manifest.gameId !== expectedGameId ||
    manifest.buildSha256 !== expectedBuild ||
    manifest.truncated !== false ||
    !Array.isArray(manifest.files) ||
    manifest.files.length === 0 ||
    manifest.files.length > 1000
  ) throw new Error("Game files are incomplete or do not match this build.");

  const paths = new Set<string>();
  let totalBytes = 0;
  for (const file of manifest.files) {
    if (
      !file ||
      typeof file.path !== "string" ||
      !file.path ||
      file.path.length > 1024 ||
      file.path.startsWith("/") ||
      file.path.split("/").some((part) => !part || part === "." || part === ".." || part.includes("\\\\")) ||
      !Number.isSafeInteger(file.size) ||
      file.size < 0 ||
      typeof file.etag !== "string" ||
      !file.etag ||
      paths.has(file.path)
    ) throw new Error("The game manifest contains an invalid file entry.");
    paths.add(file.path);
    totalBytes += file.size;
    if (!Number.isSafeInteger(totalBytes)) throw new Error("The game build is too large to inspect.");
  }
  if (!paths.has("index.html")) throw new Error("The game build is missing its entry file.");
  return { files: manifest.files, fileCount: manifest.files.length, totalBytes };
}

async function preparePersistentCache() {
  if (!("serviceWorker" in navigator)) throw new Error("Persistent game downloads are not supported by this browser.");
  await navigator.serviceWorker.register("/game-cache-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        navigator.serviceWorker.removeEventListener("controllerchange", onChange);
        reject(new Error("Game storage is still starting. Please try again."));
      }, 8000);
      const onChange = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      navigator.serviceWorker.addEventListener("controllerchange", onChange, { once: true });
    });
  }
}

export function PublicGamePlayer({ slug, title }: { slug: string; title: string }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [manifestSummary, setManifestSummary] = useState("");
  const [downloadProgress, setDownloadProgress] = useState({ done: 0, total: 0, bytes: 0, totalBytes: 0 });
  const controllerRef = useRef<AbortController | null>(null);
  const pauseRef = useRef(false);
  const cancelRef = useRef(false);
  const [stopState, setStopState] = useState<"paused" | "cancelled" | null>(null);
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ai-games-download-task-v1");
      if (!raw) return;
      const task = JSON.parse(raw) as { slug?: unknown; status?: unknown };
      if (task.slug === slug && ["downloading", "paused", "cancelled", "failed"].includes(String(task.status))) {
        setRecoveryAvailable(true);
      }
    } catch {
      localStorage.removeItem("ai-games-download-task-v1");
    }
  }, [slug]);

  function stopDownload(mode: "pause" | "cancel") {
    if (mode === "pause") pauseRef.current = true;
    else cancelRef.current = true;
    setStopState(mode === "pause" ? "paused" : "cancelled");
    controllerRef.current?.abort();
  }

  async function launch() {
    if (loading) return;
    setLoading(true);
    pauseRef.current = false;
    cancelRef.current = false;
    setStopState(null);
    controllerRef.current = new AbortController();
    setError("");
    setManifestSummary("");
    setDownloadProgress({ done: 0, total: 0, bytes: 0, totalBytes: 0 });
    try {
      await preparePersistentCache();
      const response = await fetch(`/api/games/${encodeURIComponent(slug)}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const result = await response.json() as {
        previewUrl?: string;
        manifestUrl?: string;
        gameId?: string;
        buildSha256?: string;
        error?: string;
      };
      if (!response.ok || !result.previewUrl || !result.manifestUrl || !result.gameId || !result.buildSha256) {
        throw new Error(result.error ?? "This game could not be launched.");
      }

      const runtimeOrigin = process.env.NEXT_PUBLIC_GAME_RUNTIME_ORIGIN;
      if (!runtimeOrigin) throw new Error("Game runtime is not configured.");
      const trustedOrigin = new URL(runtimeOrigin);
      const manifestTarget = new URL(result.manifestUrl);
      const previewTarget = new URL(result.previewUrl);
      if (
        trustedOrigin.protocol !== "https:" ||
        manifestTarget.origin !== trustedOrigin.origin ||
        previewTarget.origin !== trustedOrigin.origin
      ) throw new Error("Game files were blocked because the runtime origin is not trusted.");

      const token = previewTarget.pathname.split("/")[2];
      if (!token) throw new Error("Game download authorization is invalid.");
      const manifestResponse = await fetch(manifestTarget.toString(), { cache: "no-store" });
      if (!manifestResponse.ok) throw new Error("Could not verify the game files. Please try again.");
      const manifest = validateManifest(await manifestResponse.json() as unknown, result.gameId, result.buildSha256);
      const taskKey = "ai-games-download-task-v1";
      const task = { gameId: result.gameId, buildSha256: result.buildSha256, slug, title, status: "downloading", updatedAt: new Date().toISOString() };
      localStorage.setItem(taskKey, JSON.stringify(task));
      const buildCache = await caches.open(`ai-games-build-${result.gameId}-${result.buildSha256}`);
      let missingBytes = 0;
      let cachedFiles = 0;
      let cachedBytes = 0;
      for (const file of manifest.files) {
        const cachePath = file.path.split("/").map(encodeURIComponent).join("/");
        const cacheKey = new URL(`/__game_cache/${result.gameId}/${result.buildSha256}/${cachePath}`, window.location.origin).toString();
        const cached = await buildCache.match(cacheKey);
        const cachedEtag = (cached?.headers.get("etag") ?? "").replace(/^\"|\"$/g, "");
        const expectedEtag = file.etag.replace(/^\"|\"$/g, "");
        const cachedLength = cached?.headers.get("content-length");
        if (!cached || cachedEtag !== expectedEtag || (cachedLength !== null && cachedLength !== undefined && Number(cachedLength) !== file.size)) {
          missingBytes += file.size;
        } else {
          cachedFiles += 1;
          cachedBytes += file.size;
        }
      }

      let persistentStorage = false;
      if (navigator.storage?.persist) {
        try {
          persistentStorage = await navigator.storage.persist();
        } catch {
          persistentStorage = false;
        }
      }
      if (navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate();
        if (typeof estimate.quota === "number" && typeof estimate.usage === "number") {
          const available = Math.max(0, estimate.quota - estimate.usage);
          if (available < missingBytes) {
            throw new Error("Not enough browser storage is available for the remaining game files. Free device storage and try again.");
          }
        }
      }
      setDownloadProgress({ done: cachedFiles, total: manifest.fileCount, bytes: cachedBytes, totalBytes: manifest.totalBytes });

      let completed = cachedFiles;
      let downloadedBytes = cachedBytes;
      let cursor = 0;
      const concurrency = Math.min(3, manifest.files.length);
      async function downloadWorker() {
        while (true) {
          const index = cursor++;
          if (index >= manifest.files.length) return;
          const file = manifest.files[index];
          const assetPath = file.path.split("/").map(encodeURIComponent).join("/");
          const assetUrl = `/api/game-assets/${encodeURIComponent(token)}/${result.gameId}/${result.buildSha256}/${assetPath}`;
          const cacheName = `ai-games-build-${result.gameId}-${result.buildSha256}`;
          const cacheKey = new URL(`/__game_cache/${result.gameId}/${result.buildSha256}/${assetPath}`, window.location.origin).toString();
          let lastError: unknown;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              if (pauseRef.current || cancelRef.current) throw new DOMException("Download stopped", "AbortError");
              const assetResponse = await fetch(assetUrl, { cache: "no-store", signal: controllerRef.current?.signal });
              if (!assetResponse.ok) throw new Error(`A game file could not be downloaded (${assetResponse.status}).`);
              const data = await assetResponse.arrayBuffer();
              const actualEtag = (assetResponse.headers.get("etag") ?? "").replace(/^"|"$/g, "");
              const expectedEtag = file.etag.replace(/^"|"$/g, "");
              if (data.byteLength !== file.size || actualEtag !== expectedEtag) {
                const cache = await caches.open(cacheName);
                await cache.delete(cacheKey);
                throw new Error(`A downloaded game file failed integrity checks: ${file.path}`);
              }
              const verifiedCache = await caches.open(cacheName);
              await verifiedCache.put(cacheKey, new Response(data, { headers: assetResponse.headers }));
              lastError = null;
              break;
            } catch (cause) {
              lastError = cause;
              if (cause instanceof Error && cause.message.includes("failed integrity checks")) break;
              if (cause instanceof DOMException && cause.name === "AbortError") break;
              if (attempt < 1) await new Promise((resolve) => window.setTimeout(resolve, 500 * (attempt + 1)));
            }
          }
          if (lastError) throw lastError;
          completed += 1;
          downloadedBytes += file.size;
          setDownloadProgress({ done: completed, total: manifest.fileCount, bytes: downloadedBytes, totalBytes: manifest.totalBytes });
        }
      }
      try {
        await Promise.all(Array.from({ length: concurrency }, () => downloadWorker()));
      } catch (cause) {
        if (!pauseRef.current && !cancelRef.current) controllerRef.current?.abort();
        const status = pauseRef.current ? "paused" : cancelRef.current ? "cancelled" : "failed";
        localStorage.setItem(taskKey, JSON.stringify({ ...task, status, updatedAt: new Date().toISOString() }));
        if (pauseRef.current || cancelRef.current) throw new Error(pauseRef.current ? "Download paused. Press Resume to continue; completed files will be reused." : "Download cancelled. Press Play game to start again; completed files will be reused.");
        throw cause;
      }

      const completedCache = await caches.open(`ai-games-build-${result.gameId}-${result.buildSha256}`);
      const manifestCacheKey = new URL(`/__game_cache/${result.gameId}/${result.buildSha256}/.manifest.json`, window.location.origin).toString();
      await completedCache.put(manifestCacheKey, new Response(JSON.stringify(manifest.files), {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      }));

      const cachePrefix = `ai-games-build-${result.gameId}-`;
      const activeCache = `${cachePrefix}${result.buildSha256}`;
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.filter((name) => name.startsWith(cachePrefix) && name !== activeCache).map((name) => caches.delete(name)));

      const localPreviewUrl = `/api/game-assets/${encodeURIComponent(token)}/${result.gameId}/${result.buildSha256}/index.html`;
      const libraryKey = "ai-games-offline-library-v1";
      const savedGames = JSON.parse(localStorage.getItem(libraryKey) ?? "[]") as Array<Record<string, string>>;
      const nextGame = {
        gameId: result.gameId,
        buildSha256: result.buildSha256,
        title,
        slug,
        token,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(libraryKey, JSON.stringify([
        nextGame,
        ...savedGames.filter((game) => game.gameId !== result.gameId),
      ]));
      localStorage.removeItem(taskKey);
      setRecoveryAvailable(false);
      setManifestSummary(`${manifest.fileCount} files · ${formatBytes(manifest.totalBytes)} saved · ${persistentStorage ? "persistent storage granted" : "browser-managed storage"}`);
      setPreviewUrl(localPreviewUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This game could not be downloaded.");
    } finally {
      controllerRef.current = null;
      setLoading(false);
    }
  }

  const progressPercent = downloadProgress.total > 0
    ? Math.round((downloadProgress.done / downloadProgress.total) * 100)
    : 0;

  return <section className="public-player">
    {!previewUrl ? <div className="public-player-start">
      <span className="player-start-icon">▶</span>
      <h2>Ready to play?</h2>
      <p>Game files download automatically before the player opens. Completed files are saved in this browser’s persistent cache.</p>
      {recoveryAvailable ? <p role="status" className="download-recovery-notice">An earlier download for this game was interrupted. Resume will verify the build and reuse valid cached files.</p> : null}
      <button type="button" className="auth-submit player-launch-button" onClick={launch} disabled={loading}>
        {loading ? "Preparing game…" : recoveryAvailable ? "Resume download ↗" : "Play game ↗"}
      </button>
      {loading && downloadProgress.total > 0 ? <div className="game-download-progress" role="status" aria-live="polite">
        <div><strong>Downloading game</strong><span>{progressPercent}%</span></div>
        <progress max={downloadProgress.total} value={downloadProgress.done} />
        <small>{downloadProgress.done} / {downloadProgress.total} files · {formatBytes(downloadProgress.bytes)} / {formatBytes(downloadProgress.totalBytes)}</small>
        <div className="download-manager-actions"><button type="button" className="profile-secondary-button" onClick={() => stopDownload("pause")}>Pause</button><button type="button" className="profile-secondary-button" onClick={() => stopDownload("cancel")}>Cancel</button></div>
      </div> : null}
      {stopState ? <div role="status"><p>{stopState === "paused" ? "Download paused. Resume to continue." : "Download cancelled. You can retry."}</p><button type="button" className="profile-secondary-button" onClick={() => { setStopState(null); void launch(); }}>{stopState === "paused" ? "Resume download" : "Retry download"}</button></div> : null}
      {error ? <p className="publish-warning" role="alert">{error}</p> : null}
      <small>Secure download · Reuses cached files for the same build</small>
    </div> : <div className="public-player-active">
      <div className="public-player-toolbar"><strong>{title}</strong><span>{manifestSummary}</span><button type="button" className="profile-secondary-button" onClick={() => { setPreviewUrl(""); setManifestSummary(""); }}>Close game</button></div>
      <SecureGameFrame previewUrl={previewUrl} title={`${title} game player`} className="public-game-frame" />
    </div>}
  </section>;
}

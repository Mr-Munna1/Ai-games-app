"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SavedGame = {
  gameId: string;
  buildSha256: string;
  title: string;
  slug: string;
  token: string;
  savedAt: string;
};

type GameAvailability = "checking" | "ready" | "missing" | "unsupported";
const LIBRARY_KEY = "ai-games-offline-library-v1";

function cacheName(game: SavedGame) {
  return `ai-games-build-${game.gameId}-${game.buildSha256}`;
}

function cacheUrl(game: SavedGame, path: string) {
  const safePath = path.split("/").map(encodeURIComponent).join("/");
  return new URL(
    `/__game_cache/${game.gameId}/${game.buildSha256}/${safePath}`,
    window.location.origin,
  ).toString();
}

async function measureCachedBuild(game: SavedGame) {
  const cache = await caches.open(cacheName(game));
  const keys = await cache.keys();
  let bytes = 0;
  let files = 0;
  for (const request of keys) {
    const response = await cache.match(request);
    if (!response) continue;
    const payload = await response.clone().arrayBuffer();
    bytes += payload.byteLength;
    files += 1;
  }
  return { bytes, files };
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function verifyCompleteBuild(game: SavedGame) {
  const cache = await caches.open(cacheName(game));
  const manifestResponse = await cache.match(cacheUrl(game, ".manifest.json"));
  if (!manifestResponse) return false;
  const files = await manifestResponse.json() as Array<{ path: string; size: number; etag: string }>;
  if (!Array.isArray(files) || files.length === 0 || files.length > 1000) return false;
  const paths = new Set<string>();
  let hasEntry = false;
  for (const file of files) {
    if (!file || typeof file.path !== "string" || !file.path || file.path.startsWith("/") ||
      file.path.split("/").some((part) => !part || part === "." || part === ".." || part.includes("\\")) ||
      !Number.isSafeInteger(file.size) || file.size < 0 || typeof file.etag !== "string" || !file.etag || paths.has(file.path)) return false;
    paths.add(file.path);
    if (file.path === "index.html") hasEntry = true;
    const response = await cache.match(cacheUrl(game, file.path));
    if (!response) return false;
    const cachedEtag = (response.headers.get("etag") ?? "").replace(/^\"|\"$/g, "");
    const expectedEtag = file.etag.replace(/^\"|\"$/g, "");
    if (cachedEtag !== expectedEtag) return false;
    const contentLength = response.headers.get("content-length");
    if (contentLength !== null && Number(contentLength) !== file.size) return false;
    // Some Cache Storage implementations omit content-length. Verify the
    // actual cached payload size instead of treating a missing header as proof.
    const payload = await response.clone().arrayBuffer();
    if (payload.byteLength !== file.size) return false;
  }
  return hasEntry;
}
export default function OfflineGamesPage() {
  const [games, setGames] = useState<SavedGame[]>([]);
  const [active, setActive] = useState<SavedGame | null>(null);
  const [availability, setAvailability] = useState<Record<string, GameAvailability>>({});
  const [ready, setReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState("");
  const [cacheSizes, setCacheSizes] = useState<Record<string, { bytes: number; files: number }>>({});
  const [refreshingStorage, setRefreshingStorage] = useState(false);
  const [checkingGames, setCheckingGames] = useState(false);
  const scanInProgress = useRef(false);

  const checkAvailability = useCallback(async (items: SavedGame[]) => {
    if (scanInProgress.current) return;
    scanInProgress.current = true;
    setCheckingGames(true);
    if (!("caches" in window)) {
      setAvailability(Object.fromEntries(items.map((game) => [game.gameId, "unsupported"])));
      scanInProgress.current = false;
      setCheckingGames(false);
      return;
    }
    const results: Record<string, GameAvailability> = {};
    const sizes: Record<string, { bytes: number; files: number }> = {};
    await Promise.all(items.map(async (game) => {
      try {
        results[game.gameId] = await verifyCompleteBuild(game) ? "ready" : "missing";
        sizes[game.gameId] = await measureCachedBuild(game);
      } catch {
        results[game.gameId] = "missing";
        sizes[game.gameId] = { bytes: 0, files: 0 };
      }
    }));
    setAvailability(results);
    setCacheSizes(sizes);
    scanInProgress.current = false;
    setCheckingGames(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      let stored: SavedGame[] = [];
      try {
        const parsed = JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? "[]") as SavedGame[];
        stored = Array.isArray(parsed) ? parsed.filter((game) =>
          game && typeof game.gameId === "string" &&
          typeof game.buildSha256 === "string" &&
          typeof game.title === "string" &&
          typeof game.slug === "string" &&
          typeof game.token === "string" &&
          /^[a-f0-9]{64}$/i.test(game.buildSha256) &&
          /^[0-9a-f-]{36}$/i.test(game.gameId)
        ) : [];
      } catch {
        stored = [];
      }
      if (cancelled) return;
      setGames(stored);
      setReady(true);
      if (navigator.storage?.estimate) {
        try {
          const estimate = await navigator.storage.estimate();
          const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
          const used = typeof estimate.usage === "number" ? estimate.usage : null;
          const quota = typeof estimate.quota === "number" ? estimate.quota : null;
          const format = (bytes: number) => bytes >= 1024 * 1024
            ? (bytes / (1024 * 1024)).toFixed(1) + " MB"
            : (bytes / 1024).toFixed(0) + " KB";
          setStorageInfo(used !== null && quota !== null
            ? "Storage used: " + format(used) + " of " + format(quota) + " · " + (persisted ? "persistent storage granted" : "browser may clear cached data")
            : persisted ? "Persistent storage granted" : "Browser-managed storage");
        } catch {
          setStorageInfo("Storage details are not available on this device.");
        }
      } else {
        setStorageInfo("This browser does not expose storage estimates.");
      }
      await checkAvailability(stored);
    }
    void load();
    return () => { cancelled = true; };
  }, [checkAvailability]);

  async function refreshStorageInfo() {
    setRefreshingStorage(true);
    try {
      if (!navigator.storage?.estimate) {
        setStorageInfo("Storage estimates are not available on this device.");
        return;
      }
      const estimate = await navigator.storage.estimate();
      const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      const used = typeof estimate.usage === "number" ? formatBytes(estimate.usage) : "unknown";
      const quota = typeof estimate.quota === "number" ? formatBytes(estimate.quota) : "unknown";
      setStorageInfo(`Storage used: ${used} of ${quota} · ${persisted ? "persistent storage granted" : "browser-managed storage"}`);
    } catch {
      setStorageInfo("Storage details are not available on this device.");
    } finally {
      setRefreshingStorage(false);
    }
  }

  async function removeGame(gameId: string) {
    const removed = games.find((game) => game.gameId === gameId);
    if (!removed) return;
    const size = cacheSizes[gameId]?.bytes;
    const detail = typeof size === "number" ? ` (${formatBytes(size)} cached)` : "";
    if (!window.confirm(`Remove "${removed.title}" from this device${detail}? This deletes its offline files.`)) return;
    try {
      if ("caches" in window) await caches.delete(cacheName(removed));
      const next = games.filter((game) => game.gameId !== gameId);
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      setGames(next);
      setCacheSizes((current) => {
        const copy = { ...current };
        delete copy[gameId];
        return copy;
      });
      setAvailability((current) => {
        const copy = { ...current };
        delete copy[gameId];
        return copy;
      });
      if (active?.gameId === gameId) setActive(null);
      await refreshStorageInfo();
    } catch {
      window.alert("The game could not be removed from local storage. Please try again.");
    }
  }

  function playGame(game: SavedGame) {
    if (availability[game.gameId] !== "ready") return;
    setActive(game);
  }

  return (
    <main style={{ minHeight: "100vh", padding: "28px 20px", background: "#080b12", color: "#f2f5f9", fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 920, margin: "0 auto" }}>
        <a href="/explore" style={{ color: "#a8f078", textDecoration: "none", fontSize: 13 }}>← Back to Explore</a>
        <p style={{ marginTop: 34, color: "#a8f078", fontSize: 10, letterSpacing: "0.18em", fontWeight: 700 }}>YOUR DEVICE</p>
        <h1 style={{ margin: "10px 0", fontSize: "clamp(32px, 7vw, 52px)", letterSpacing: "-0.06em" }}>Offline game library</h1>
        <p style={{ color: "#98a3b4", lineHeight: 1.7 }}>Games downloaded to this browser. Every listed game asset is checked against the saved build manifest before it can be opened.</p>
        {storageInfo ? <p role="status" style={{ color: "#8491a2", fontSize: 12, lineHeight: 1.6 }}>{storageInfo}</p> : null}
        <button type="button" onClick={() => void refreshStorageInfo()} disabled={refreshingStorage} style={{ ...secondaryButtonStyle, marginTop: 8 }}>
          {refreshingStorage ? "Refreshing storage…" : "Refresh storage usage"}
        </button>
        {games.length > 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
            <button
              type="button"
              onClick={() => void checkAvailability(games)}
              disabled={checkingGames}
              style={{ ...secondaryButtonStyle, opacity: checkingGames ? 0.6 : 1 }}
            >
              {checkingGames ? "Checking downloaded games…" : "Recheck downloaded games"}
            </button>
            <small style={{ color: "#8491a2" }}>Checks every cached file, including its actual saved size.</small>
          </div>
        ) : null}

        {active ? (
          <section style={{ marginTop: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12 }}>
              <strong>{active.title}</strong>
              <button onClick={() => setActive(null)} style={buttonStyle}>Close game</button>
            </div>
            <iframe
              title={active.title}
              src={`/api/game-assets/${encodeURIComponent(active.token)}/${active.gameId}/${active.buildSha256}/index.html`}
              sandbox="allow-scripts allow-pointer-lock"
              allow="fullscreen"
              allowFullScreen
              referrerPolicy="no-referrer"
              style={{ width: "100%", height: "min(72vh, 720px)", border: "1px solid #263343", borderRadius: 12, background: "#101722" }}
            />
            <p style={{ color: "#8491a2", fontSize: 12 }}>The player can open offline only while the complete cached build and service-worker storage remain available.</p>
          </section>
        ) : !ready ? (
          <p style={{ color: "#98a3b4", marginTop: 28 }}>Checking local game storage…</p>
        ) : games.length === 0 ? (
          <section style={emptyStyle}>
            <h2 style={{ marginTop: 0 }}>No downloaded games yet</h2>
            <p style={{ color: "#98a3b4", lineHeight: 1.7 }}>Download a game while online. It will appear here after the build has been saved.</p>
            <a href="/explore" style={{ color: "#a8f078" }}>Explore games →</a>
          </section>
        ) : (
          <section style={{ display: "grid", gap: 12, marginTop: 28 }}>
            {games.map((game) => {
              const status = availability[game.gameId] ?? "checking";
              return (
                <article key={game.gameId} style={cardStyle}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: 16 }}>{game.title}</strong>
                    <small style={{ display: "block", marginTop: 7, color: "#8491a2" }}>Build {game.buildSha256.slice(0, 12)} · Saved {new Date(game.savedAt).toLocaleDateString()}</small>
                    <small style={{ display: "block", marginTop: 6, color: status === "ready" ? "#a8f078" : "#e7b86b" }}>
                      {status === "ready" ? "Available in local cache" : status === "checking" ? "Checking storage…" : status === "unsupported" ? "Local cache is not supported" : "Cached files missing — download again while online"}
                    </small>
                    {cacheSizes[game.gameId] ? (
                      <small style={{ display: "block", marginTop: 5, color: "#8491a2" }}>
                        {formatBytes(cacheSizes[game.gameId].bytes)} · {cacheSizes[game.gameId].files} cached entries
                      </small>
                    ) : null}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button onClick={() => playGame(game)} disabled={status !== "ready"} style={{ ...buttonStyle, opacity: status === "ready" ? 1 : 0.45, cursor: status === "ready" ? "pointer" : "not-allowed" }}>Play</button>
                    <button onClick={() => void removeGame(game.gameId)} style={secondaryButtonStyle}>Remove</button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
        <p style={{ marginTop: 30, color: "#687586", fontSize: 11, lineHeight: 1.6 }}>Storage note: browser or operating-system cleanup can remove cached files. The library verifies every manifest-listed cached asset and its ETag before enabling Play. Browser storage can still be evicted, and a fresh install still needs an online download.</p>
      </div>
    </main>
  );
}

const buttonStyle = { border: 0, borderRadius: 7, padding: "10px 15px", background: "#a8f078", color: "#10170d", fontWeight: 750, cursor: "pointer" };
const secondaryButtonStyle = { border: "1px solid #344253", borderRadius: 7, padding: "10px 15px", background: "transparent", color: "#d3dce7", fontWeight: 650, cursor: "pointer" };
const cardStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" as const, gap: 16, padding: 18, border: "1px solid #263343", borderRadius: 10, background: "#111925" };
const emptyStyle = { marginTop: 28, padding: 24, border: "1px solid #263343", borderRadius: 10, background: "#111925" };

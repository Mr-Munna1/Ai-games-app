"use client";

import { useEffect, useState } from "react";

type SavedGame = {
  gameId: string;
  buildSha256: string;
  title: string;
  slug: string;
  token: string;
  savedAt: string;
};

const LIBRARY_KEY = "ai-games-offline-library-v1";

export default function OfflineGamesPage() {
  const [games, setGames] = useState<SavedGame[]>([]);
  const [active, setActive] = useState<SavedGame | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? "[]") as SavedGame[];
      setGames(Array.isArray(stored) ? stored.filter((game) =>
        game && typeof game.gameId === "string" &&
        typeof game.buildSha256 === "string" &&
        typeof game.title === "string" &&
        typeof game.token === "string"
      ) : []);
    } catch {
      setGames([]);
    }
    setReady(true);
  }, []);

  function removeGame(gameId: string) {
    const next = games.filter((game) => game.gameId !== gameId);
    setGames(next);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
    if (active?.gameId === gameId) setActive(null);
  }

  return (
    <main style={{ minHeight: "100vh", padding: "28px 20px", background: "#080b12", color: "#f2f5f9", fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 920, margin: "0 auto" }}>
        <a href="/explore" style={{ color: "#a8f078", textDecoration: "none", fontSize: 13 }}>← Back to Explore</a>
        <p style={{ marginTop: 34, color: "#a8f078", fontSize: 10, letterSpacing: "0.18em", fontWeight: 700 }}>YOUR DEVICE</p>
        <h1 style={{ margin: "10px 0", fontSize: "clamp(32px, 7vw, 52px)", letterSpacing: "-0.06em" }}>Offline game library</h1>
        <p style={{ color: "#98a3b4", lineHeight: 1.7 }}>Games you have downloaded on this device. Open this page once while online so its app shell can be cached for later access.</p>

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
            <p style={{ color: "#8491a2", fontSize: 12 }}>Offline launch works only while the required cached files remain on this device and the service worker controls this page.</p>
          </section>
        ) : !ready ? (
          <p style={{ color: "#98a3b4", marginTop: 28 }}>Loading saved games…</p>
        ) : games.length === 0 ? (
          <section style={emptyStyle}>
            <h2 style={{ marginTop: 0 }}>No downloaded games yet</h2>
            <p style={{ color: "#98a3b4", lineHeight: 1.7 }}>Download a game while online. It will appear here automatically after the full build has been saved.</p>
            <a href="/explore" style={{ color: "#a8f078" }}>Explore games →</a>
          </section>
        ) : (
          <section style={{ display: "grid", gap: 12, marginTop: 28 }}>
            {games.map((game) => (
              <article key={game.gameId} style={cardStyle}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 16 }}>{game.title}</strong>
                  <small style={{ display: "block", marginTop: 7, color: "#8491a2" }}>Build {game.buildSha256.slice(0, 12)} · Saved {new Date(game.savedAt).toLocaleDateString()}</small>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button onClick={() => setActive(game)} style={buttonStyle}>Play</button>
                  <button onClick={() => removeGame(game.gameId)} style={secondaryButtonStyle}>Remove</button>
                </div>
              </article>
            ))}
          </section>
        )}
        <p style={{ marginTop: 30, color: "#687586", fontSize: 11, lineHeight: 1.6 }}>Storage note: browser storage may be cleared by the operating system or browser. This library does not yet guarantee offline access after cache eviction or on a fresh install.</p>
      </div>
    </main>
  );
}

const buttonStyle = { border: 0, borderRadius: 7, padding: "10px 15px", background: "#a8f078", color: "#10170d", fontWeight: 750, cursor: "pointer" };
const secondaryButtonStyle = { border: "1px solid #344253", borderRadius: 7, padding: "10px 15px", background: "transparent", color: "#d3dce7", fontWeight: 650, cursor: "pointer" };
const cardStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" as const, gap: 16, padding: 18, border: "1px solid #263343", borderRadius: 10, background: "#111925" };
const emptyStyle = { marginTop: 28, padding: 24, border: "1px solid #263343", borderRadius: 10, background: "#111925" };

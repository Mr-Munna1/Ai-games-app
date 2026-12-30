"use client";

import { useState } from "react";
import { SecureGameFrame } from "@/components/secure-game-frame";

type GamePreviewLauncherProps = {
  games: Array<{ id: string; title: string; genre: string }>;
};

export function GamePreviewLauncher({ games }: GamePreviewLauncherProps) {
  const [selectedGame, setSelectedGame] = useState(games[0]?.id ?? "");
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const activeGame = games.find((game) => game.id === selectedGame);

  async function launchPreview() {
    if (!selectedGame || loading) return;
    setLoading(true);
    setError("");
    setPreviewUrl("");
    try {
      const response = await fetch("/api/games/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameId: selectedGame }),
      });
      const result = await response.json() as { previewUrl?: string; error?: string };
      if (!response.ok || !result.previewUrl) throw new Error(result.error ?? "Preview could not be started.");
      setPreviewUrl(result.previewUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Preview could not be started.");
    } finally {
      setLoading(false);
    }
  }

  if (games.length === 0) {
    return <section className="upload-form-card"><h2 className="section-title">No runtime-ready games</h2><p className="profile-help">First upload a game, pass ZIP validation, then deploy its build to the isolated runtime. Your preview will appear here.</p></section>;
  }

  return <section className="runtime-launcher">
    <div className="runtime-launcher-controls">
      <label className="auth-field"><span>Choose a deployed game</span><select value={selectedGame} onChange={(event) => { setSelectedGame(event.target.value); setPreviewUrl(""); setError(""); }}>{games.map((game) => <option key={game.id} value={game.id}>{game.title} · {game.genre}</option>)}</select></label>
      <button className="auth-submit runtime-launch-button" type="button" onClick={launchPreview} disabled={!selectedGame || loading}>{loading ? "Preparing preview…" : "Launch secure preview ↗"}</button>
    </div>
    <p className="runtime-expiry-note">Preview links expire after five minutes and are scoped to one game build.</p>
    {error ? <p className="publish-warning" role="alert">{error}</p> : null}
    {previewUrl && activeGame ? <div className="runtime-preview-wrap"><div className="runtime-preview-heading"><strong>{activeGame.title}</strong><span>ISOLATED PREVIEW</span></div><SecureGameFrame previewUrl={previewUrl} title={`${activeGame.title} secure game preview`} className="runtime-game-frame" /></div> : null}
  </section>;
}

"use client";

import { useState } from "react";
import { SecureGameFrame } from "@/components/secure-game-frame";

export function PublicGamePlayer({ slug, title }: { slug: string; title: string }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function launch() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/games/${encodeURIComponent(slug)}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const result = await response.json() as { previewUrl?: string; error?: string };
      if (!response.ok || !result.previewUrl) throw new Error(result.error ?? "This game could not be launched.");
      setPreviewUrl(result.previewUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This game could not be launched.");
    } finally {
      setLoading(false);
    }
  }

  return <section className="public-player">
    {!previewUrl ? <div className="public-player-start">
      <span className="player-start-icon">▶</span>
      <h2>Ready to play?</h2>
      <p>Launch this community game in its isolated player. Your platform account stays separate from the game.</p>
      <button type="button" className="auth-submit player-launch-button" onClick={launch} disabled={loading}>
        {loading ? "Preparing game…" : "Play game ↗"}
      </button>
      {error ? <p className="publish-warning" role="alert">{error}</p> : null}
      <small>Secure session · Link expires in five minutes</small>
    </div> : <div className="public-player-active">
      <div className="public-player-toolbar"><strong>{title}</strong><button type="button" className="profile-secondary-button" onClick={() => setPreviewUrl("")}>Close game</button></div>
      <SecureGameFrame previewUrl={previewUrl} title={`${title} game player`} className="public-game-frame" />
    </div>}
  </section>;
}

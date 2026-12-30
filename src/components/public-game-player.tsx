"use client";

import { useState } from "react";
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
      paths.has(file.path)
    ) throw new Error("The game manifest contains an invalid file entry.");
    paths.add(file.path);
    totalBytes += file.size;
    if (!Number.isSafeInteger(totalBytes)) throw new Error("The game build is too large to inspect.");
  }
  if (!paths.has("index.html")) throw new Error("The game build is missing its entry file.");
  return { fileCount: manifest.files.length, totalBytes };
}

export function PublicGamePlayer({ slug, title }: { slug: string; title: string }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [manifestSummary, setManifestSummary] = useState("");

  async function launch() {
    if (loading) return;
    setLoading(true);
    setError("");
    setManifestSummary("");
    try {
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

      const manifestResponse = await fetch(manifestTarget.toString(), { cache: "no-store" });
      if (!manifestResponse.ok) throw new Error("Could not verify the game files. Please try again.");
      const manifest = await manifestResponse.json() as unknown;
      const summary = validateManifest(manifest, result.gameId, result.buildSha256);
      setManifestSummary(`${summary.fileCount} files · ${formatBytes(summary.totalBytes)}`);
      setPreviewUrl(previewTarget.toString());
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
      <p>Game files are checked before the isolated player opens. Your platform account stays separate from the game.</p>
      <button type="button" className="auth-submit player-launch-button" onClick={launch} disabled={loading}>
        {loading ? "Checking game files…" : "Play game ↗"}
      </button>
      {error ? <p className="publish-warning" role="alert">{error}</p> : null}
      <small>Secure session · Build manifest verified before launch</small>
    </div> : <div className="public-player-active">
      <div className="public-player-toolbar"><strong>{title}</strong><span>{manifestSummary}</span><button type="button" className="profile-secondary-button" onClick={() => { setPreviewUrl(""); setManifestSummary(""); }}>Close game</button></div>
      <SecureGameFrame previewUrl={previewUrl} title={`${title} game player`} className="public-game-frame" />
    </div>}
  </section>;
}

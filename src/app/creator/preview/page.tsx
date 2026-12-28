import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

export default function CreatorPreviewPage() {
  return (
    <PlatformShell active="Creator space">
      <div className="page-heading">
        <div className="section-kicker">ISOLATED GAME PLAYER</div>
        <h1 className="workspace-title">Game <span>preview.</span></h1>
        <p className="workspace-subtitle">
          Uploaded games will run on a separate, restricted runtime origin—not inside your signed-in platform session.
        </p>
      </div>
      <section className="creator-summary" aria-labelledby="preview-status">
        <div className="creator-avatar">▶</div>
        <div>
          <h2 id="preview-status">Secure preview is being prepared</h2>
          <p>
            Your ZIP validation foundation is ready. Automatic extraction, short-lived preview links,
            and runtime hosting still need to be connected before uploaded games can be launched here.
          </p>
        </div>
        <span className="draft-pill">NOT ACTIVE YET</span>
      </section>
      <div className="creator-actions">
        <Link href="/creator/upload">
          <b>↑</b><strong>Upload a game</strong>
          <small>Send a browser-ready ZIP build for private validation.</small>
          <span>OPEN UPLOAD FLOW ↗</span>
        </Link>
        <Link href="/creator">
          <b>⌂</b><strong>Creator space</strong>
          <small>Return to your projects and publishing workspace.</small>
          <span>BACK TO CREATOR ↗</span>
        </Link>
      </div>
    </PlatformShell>
  );
}

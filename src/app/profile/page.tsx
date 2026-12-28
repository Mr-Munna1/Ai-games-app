import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

export default function ProfilePage() {
  return (
    <PlatformShell>
      <div className="page-heading">
        <div className="section-kicker">ACCOUNT SPACE</div>
        <h1 className="workspace-title">Your <span>profile.</span></h1>
        <p className="workspace-subtitle">Your player identity and creator presence will be managed here.</p>
      </div>
      <section className="profile-panel">
        <div className="profile-large-avatar">P</div>
        <div>
          <h2>Player profile</h2>
          <p>Account services are in development. Sign-in and registration are preview screens for now.</p>
          <span className="draft-pill">PREVIEW ACCOUNT</span>
        </div>
      </section>
      <div className="profile-links">
        <Link href="/login">Sign in <span>↗</span></Link>
        <Link href="/register">Create account <span>↗</span></Link>
        <Link href="/creator">Creator space <span>↗</span></Link>
        <Link href="/studio">AI Studio <span>↗</span></Link>
        <Link href="/explore">Explore games <span>↗</span></Link>
      </div>
    </PlatformShell>
  );
}

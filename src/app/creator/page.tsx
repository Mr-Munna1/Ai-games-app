import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

export default function CreatorPage() {
  return <PlatformShell active="Creator space">
    <div className="page-heading"><div className="section-kicker">BUILD YOUR CREATOR IDENTITY</div><h1 className="workspace-title">Creator <span>space.</span></h1><p className="workspace-subtitle">A home for your projects, uploads, and published games.</p></div>
    <div className="creator-summary"><div className="creator-avatar">P</div><div><h2>Your creator profile</h2><p>Your public creator identity will appear here after account setup.</p></div><span className="draft-pill">SETUP PENDING</span></div>
    <div className="creator-stats"><div><span>PROJECTS</span><strong>—</strong></div><div><span>PUBLISHED GAMES</span><strong>—</strong></div><div><span>FOLLOWERS</span><strong>—</strong></div></div>
    <div className="section-topline creator-title"><div><div className="section-kicker">YOUR WORKBENCH</div><h2 className="section-title">Start a project</h2></div></div>
    <div className="creator-actions"><Link href="/studio"><b>✳</b><strong>Create with AI</strong><small>Start from a game concept.</small><span>↗</span></Link><Link href="/creator/upload"><b>↑</b><strong>Upload a game</strong><small>Send a browser-ready ZIP build for validation.</small><span className="coming-label">OPEN UPLOAD FLOW ↗</span></Link><Link href="/creator/preview"><b>▶</b><strong>Game preview</strong><small>Check the isolated runtime preview setup.</small><span className="coming-label">PREVIEW STATUS ↗</span></Link><Link href="/creator/analytics"><b>▥</b><strong>Creator analytics</strong><small>Track launches, daily trends, and top-performing games.</small><span className="coming-label">OPEN ANALYTICS ↗</span></Link><Link href="/creator/games"><b>↗</b><strong>Manage & publish</strong><small>Edit game details and publish validated builds.</small><span className="coming-label">OPEN PUBLISHING ↗</span></Link></div>
  </PlatformShell>;
}

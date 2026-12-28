import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { AiGameWorkbench } from "@/components/ai-game-workbench";

export default function StudioPage() {
  const configured = Boolean(process.env.AI_GATEWAY_BASE_URL && process.env.AI_GATEWAY_API_KEY && process.env.AI_GATEWAY_MODEL);
  return <PlatformShell active="AI Studio">
    <div className="page-heading"><div className="section-kicker">YOUR CREATIVE WORKBENCH</div><h1 className="workspace-title">AI <span>Studio.</span></h1><p className="workspace-subtitle">Turn a game idea into a playable browser prototype. Describe it, generate a first build, preview it, and download the HTML.</p></div>
    {!configured ? <div className="ai-provider-notice"><strong>AI provider setup required</strong><p>The AI creation interface is ready, but generation stays disabled until the server-side provider settings are configured. Your API key must never use a NEXT_PUBLIC_ variable.</p><Link href="/docs/ai-studio-setup">Read setup guide ↗</Link></div> : null}
    <AiGameWorkbench />
    <div className="ai-studio-boundary"><span className="section-kicker">CURRENT BUILD SCOPE</span><p>Stage 18 generates one self-contained HTML prototype. Saving projects to your account, multi-file game exports, AI editing conversations, provider usage quotas, and direct publishing will be added in later stages.</p></div>
    <Link className="back-link" href="/creator">← Back to Creator Space</Link>
  </PlatformShell>;
}

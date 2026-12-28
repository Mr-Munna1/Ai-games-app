import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { AiGameWorkbench } from "@/components/ai-game-workbench";

export default function StudioPage() {
  const configured = Boolean(process.env.AI_GATEWAY_BASE_URL && process.env.AI_GATEWAY_API_KEY && process.env.AI_GATEWAY_MODEL);
  return <PlatformShell active="AI Studio">
    <div className="page-heading"><div className="section-kicker">YOUR CREATIVE WORKBENCH</div><h1 className="workspace-title">AI <span>Studio.</span></h1><p className="workspace-subtitle">Create multi-file browser games, import assets, edit source files, preview safely, and export projects.</p></div>
    {!configured ? <div className="ai-provider-notice"><strong>AI provider setup required</strong><p>The AI creation interface is ready, but generation stays disabled until the server-side provider settings are configured. Your API key must never use a NEXT_PUBLIC_ variable.</p><span>Setup instructions: docs/AI_STUDIO_SETUP.md</span></div> : null}
    <AiGameWorkbench />
    <div className="ai-studio-boundary"><span className="section-kicker">CURRENT BUILD SCOPE</span><p>Stage 21 adds selected-file AI explanations, bug analysis, and targeted file fixes while preserving the rest of the project. Full IDE tooling, provider usage quotas, and direct publishing remain future work.</p></div>
    <Link className="back-link" href="/creator">← Back to Creator Space</Link>
  </PlatformShell>;
}

import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

export default function StudioPage() {
  return <PlatformShell active="AI Studio">
    <div className="page-heading"><div className="section-kicker">YOUR CREATIVE WORKBENCH</div><h1 className="workspace-title">AI <span>Studio.</span></h1><p className="workspace-subtitle">Turn a game concept into a clear plan, then build it step by step.</p></div>
    <section className="studio-intro"><div className="studio-orb">✳</div><div><span className="banner-label"><i /> CREATION WORKFLOW PREVIEW</span><h2>What do you want to create?</h2><p>The AI creation engine will be connected in a later development stage. This screen defines the first creation workflow.</p></div></section>
    <div className="studio-options"><article className="studio-option"><span>01 / START WITH AN IDEA</span><h3>Describe your game</h3><p>Choose a genre, mood, world, and core gameplay loop.</p></article><article className="studio-option"><span>02 / SHAPE THE EXPERIENCE</span><h3>Build the game plan</h3><p>Organise characters, levels, mechanics, and art direction.</p></article><article className="studio-option"><span>03 / MAKE IT PLAYABLE</span><h3>Preview and improve</h3><p>Generate a browser-ready build and test it before publishing.</p></article></div>
    <Link className="back-link" href="/">← Back to overview</Link>
  </PlatformShell>;
}

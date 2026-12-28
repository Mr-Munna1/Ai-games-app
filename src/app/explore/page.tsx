import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

const categories = ["All games", "Adventure", "Racing", "Puzzle", "Strategy", "Arcade"];
const titles = [
  ["Neon Drift", "Racing · Arcade", "neon", "↗"],
  ["Echoes of the Deep", "Adventure · Exploration", "ocean", "◉"],
  ["Tiny Kingdoms", "Strategy · Building", "kingdom", "♜"],
  ["Signal Lost", "Puzzle · Mystery", "signal", "⌁"],
  ["Skybound", "Adventure · Platformer", "sky", "✦"],
  ["Circuit Clash", "Arcade · Action", "circuit", "⌘"],
];

export default function ExplorePage() {
  return <PlatformShell active="Explore games">
    <div className="page-heading"><div className="section-kicker">THE COMMUNITY ARCADE</div><h1 className="workspace-title">Explore <span>games.</span></h1><p className="workspace-subtitle">Find a new world, discover independent creators, and see what is being played.</p></div>
    <div className="filter-row">{categories.map((c,i)=><span className={i===0?"filter-chip selected":"filter-chip"} key={c}>{c}</span>)}</div>
    <div className="game-grid explore-grid">{titles.map(([name,genre,tone,symbol])=><article className="game-card" key={name}><div className={`game-art ${tone}`}><span className="game-tag">COMMUNITY GAME</span><span className="game-symbol">{symbol}</span><span className="game-art-word">{name}</span></div><div className="game-info"><div><h3>{name}</h3><span>{genre.toUpperCase()}</span></div><span className="game-play">↗</span></div></article>)}</div>
    <div className="empty-note">Game discovery is being prepared. These are sample showcase cards, not live published games.</div>
  </PlatformShell>;
}

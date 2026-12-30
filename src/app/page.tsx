import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

const games = [
  { title: "Neon Drift", genre: "RACING · ARCADE", players: "Fast-paced", tone: "neon", symbol: "↗", tag: "FEATURED" },
  { title: "Echoes of the Deep", genre: "ADVENTURE · EXPLORATION", players: "Atmospheric", tone: "ocean", symbol: "◉", tag: "NEW WORLD" },
  { title: "Tiny Kingdoms", genre: "STRATEGY · BUILDING", players: "Creative", tone: "kingdom", symbol: "♜", tag: "CREATOR PICK" },
];

export default function Home() {
  return (
    <PlatformShell>
      <section className="welcome-row">
        <div>
          <div className="section-kicker">YOUR GAMING UNIVERSE</div>
          <h1 className="workspace-title">Make room for <span>play.</span></h1>
          <p className="workspace-subtitle">Discover games, bring your ideas to life, and build something of your own.</p>
        </div>
        <Link className="create-button" href="/studio"><span>✳</span> Create with AI <b>↗</b></Link>
      </section>

      <section className="feature-banner">
        <div className="banner-copy">
          <span className="banner-label"><i /> INTRODUCING YOUR CREATION SPACE</span>
          <h2>Every great game<br />starts with an idea.</h2>
          <p>Describe what you imagine. Shape the world. Make it playable.</p>
          <Link href="/studio" className="banner-button">Explore AI Studio <span>→</span></Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="art-ring ring-a" /><div className="art-ring ring-b" />
          <div className="art-cube"><span>✳</span></div>
          <span className="art-caption">IDEAS IN MOTION</span>
          <span className="art-spark spark-a">✦</span><span className="art-spark spark-b">✧</span>
        </div>
      </section>

      <section className="section-block">
        <div className="section-topline">
          <div><div className="section-kicker">FIND YOUR NEXT ADVENTURE</div><h2 className="section-title">Explore the worlds</h2></div>
          <Link className="text-link" href="/explore">Browse all games ↗</Link>
        </div>
        <div className="game-grid">
          {games.map((game) => (
            <article className="game-card" key={game.title}>
              <div className={`game-art ${game.tone}`}>
                <span className="game-tag">{game.tag}</span><span className="game-symbol">{game.symbol}</span>
                <span className="game-art-word">{game.title}</span>
              </div>
              <div className="game-info"><div><h3>{game.title}</h3><span>{game.genre}</span></div><span className="game-play">↗</span></div>
            </article>
          ))}
        </div>
      </section>

      <section className="quick-grid">
        <Link className="quick-card" href="/creator"><span className="quick-icon">▧</span><span><strong>Your creator space</strong><small>Manage projects and published games.</small></span><b>↗</b></Link>
        <Link className="quick-card" href="/community"><span className="quick-icon">◎</span><span><strong>Meet the community</strong><small>Connect with players and creators.</small></span><b>↗</b></Link>
      </section>
    </PlatformShell>
  );
}

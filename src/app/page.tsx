import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

const featuredGames = [
  { title: "Neon Drift", genre: "Racing · Arcade", note: "Fast lines. Close corners.", tone: "neon", symbol: "↗" },
  { title: "Echoes of the Deep", genre: "Adventure · Exploration", note: "A world beneath the surface.", tone: "ocean", symbol: "◉" },
  { title: "Tiny Kingdoms", genre: "Strategy · Building", note: "Make a small world your own.", tone: "kingdom", symbol: "♜" },
];

export default function Home() {
  return (
    <PlatformShell active="Overview">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <span className="home-overline"><i /> THE PLAYER-CREATOR ARCADE</span>
          <h1 id="home-title">Find a world.<br /><em>Make the next one.</em></h1>
          <p>Explore games from independent creators, then step into the studio and turn your own idea into something playable.</p>
          <div className="home-actions">
            <Link className="home-primary" href="/explore">Explore the arcade <span aria-hidden="true">↗</span></Link>
            <Link className="home-secondary" href="/studio">Create with AI <span aria-hidden="true">✳</span></Link>
          </div>
          <div className="home-promise">
            <span><b>01</b> Discover</span>
            <span><b>02</b> Create</span>
            <span><b>03</b> Share</span>
          </div>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <div className="hero-art-orbit orbit-one" />
          <div className="hero-art-orbit orbit-two" />
          <div className="hero-art-orbit orbit-three" />
          <div className="hero-art-core"><span>G</span><small>GAME SPACE</small></div>
          <span className="hero-art-star star-one">✦</span>
          <span className="hero-art-star star-two">✧</span>
          <span className="hero-art-caption">PLAY / BUILD / REPEAT</span>
        </div>
      </section>

      <section className="home-featured" aria-labelledby="featured-title">
        <div className="home-section-head">
          <div>
            <span className="home-section-label">A GOOD PLACE TO START</span>
            <h2 id="featured-title">Worlds worth exploring</h2>
          </div>
          <Link href="/explore" className="home-inline-link">See the game library <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="home-game-grid">
          {featuredGames.map((game, index) => (
            <Link className="home-game-card" href="/explore" key={game.title}>
              <div className={`home-game-art ${game.tone}`}>
                <span className="home-game-index">0{index + 1} / FEATURED</span>
                <span className="home-game-symbol" aria-hidden="true">{game.symbol}</span>
                <span className="home-game-artline" />
              </div>
              <div className="home-game-copy">
                <div><h3>{game.title}</h3><p>{game.note}</p></div>
                <span className="home-game-arrow" aria-hidden="true">↗</span>
              </div>
              <span className="home-game-genre">{game.genre}</span>
            </Link>
          ))}
        </div>
        <p className="home-demo-note">Featured concepts are preview content. Browse the live catalogue for published community games.</p>
      </section>

      <section className="home-next-steps" aria-label="Ways to get started">
        <Link href="/studio" className="home-next-card home-next-studio">
          <span className="home-next-number">01 / CREATE</span>
          <span className="home-next-icon" aria-hidden="true">✳</span>
          <h2>Your idea deserves a playable world.</h2>
          <p>Open AI Studio to start a project, work with files, and preview your game.</p>
          <span className="home-next-link">Open AI Studio ↗</span>
        </Link>
        <Link href="/creator" className="home-next-card">
          <span className="home-next-number">02 / YOUR WORK</span>
          <span className="home-next-icon" aria-hidden="true">▧</span>
          <h2>Keep every project moving.</h2>
          <p>Manage uploads, drafts, previews, and published games from Creator Space.</p>
          <span className="home-next-link">Go to Creator Space ↗</span>
        </Link>
        <Link href="/community" className="home-next-card">
          <span className="home-next-number">03 / TOGETHER</span>
          <span className="home-next-icon" aria-hidden="true">◎</span>
          <h2>Meet the people behind the games.</h2>
          <p>Discover creators and follow what the community is making.</p>
          <span className="home-next-link">Visit community ↗</span>
        </Link>
      </section>
    </PlatformShell>
  );
}

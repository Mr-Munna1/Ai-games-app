import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";

const categories = [
  { label: "All games", icon: "✦", href: "/explore" },
  { label: "Adventure", icon: "◇", href: "/explore?category=adventure" },
  { label: "Action", icon: "↗", href: "/explore?category=action" },
  { label: "Puzzle", icon: "▦", href: "/explore?category=puzzle" },
  { label: "Strategy", icon: "♜", href: "/explore?category=strategy" },
];

const featuredGames = [
  { title: "Neon Drift", genre: "RACING · ARCADE", note: "Own the night. Find your line.", tone: "neon", symbol: "◈", badge: "TRENDING" },
  { title: "Echoes of the Deep", genre: "ADVENTURE · EXPLORATION", note: "There is more beneath the surface.", tone: "ocean", symbol: "◉", badge: "EDITOR'S PICK" },
  { title: "Tiny Kingdoms", genre: "STRATEGY · BUILDING", note: "A little world. Big decisions.", tone: "kingdom", symbol: "♜", badge: "NEW WORLD" },
];

export default function Home() {
  return (
    <PlatformShell active="Overview">
      <section className="arcade-hero" aria-labelledby="arcade-title">
        <div className="arcade-hero-copy">
          <span className="arcade-kicker"><i /> THE CREATOR-POWERED ARCADE</span>
          <h1 id="arcade-title">Play beyond<br /><em>the ordinary.</em></h1>
          <p>Discover unexpected games from independent creators. Then build a world of your own with AI-powered tools.</p>
          <div className="arcade-hero-actions">
            <Link href="/explore" className="arcade-button arcade-button-primary">Explore games <span>↗</span></Link>
            <Link href="/studio" className="arcade-button arcade-button-quiet">Create a game <span>✳</span></Link>
          </div>
          <div className="arcade-proof"><span><b>01</b> Find your next game</span><span><b>02</b> Make something original</span></div>
        </div>
        <div className="arcade-visual" aria-hidden="true">
          <div className="arcade-visual-glow" />
          <div className="arcade-visual-frame"><div className="arcade-visual-sun" /><div className="arcade-visual-grid" /><span>PLAY / CREATE / SHARE</span></div>
          <span className="arcade-float arcade-float-one">✦</span><span className="arcade-float arcade-float-two">+</span>
          <div className="arcade-side-note">YOUR NEXT<br />FAVOURITE<br />STARTS HERE.</div>
        </div>
        <div className="arcade-hero-foot"><span>INDEPENDENT WORLDS</span><span>BUILT BY CREATORS</span><span>READY WHEN YOU ARE ↘</span></div>
      </section>

      <section className="arcade-categories" aria-label="Browse game categories">
        <div className="arcade-section-heading"><div><span className="arcade-eyebrow">PICK YOUR MOOD</span><h2>What are you in the mood for?</h2></div><Link href="/explore">Browse all ↗</Link></div>
        <div className="arcade-category-row">{categories.map((item) => <Link href={item.href} className="arcade-category" key={item.label}><span>{item.icon}</span>{item.label}<b>↗</b></Link>)}</div>
      </section>

      <section className="arcade-featured" aria-labelledby="arcade-featured-title">
        <div className="arcade-section-heading"><div><span className="arcade-eyebrow">HANDPICKED FOR YOU</span><h2 id="arcade-featured-title">Worlds worth your time.</h2><p>Small discoveries. Big adventures.</p></div><Link href="/explore">See the full library ↗</Link></div>
        <div className="arcade-game-grid">{featuredGames.map((game, index) => <Link className="arcade-game-card" href="/explore" key={game.title}>
          <div className={`arcade-game-art ${game.tone}`}><span className="arcade-game-badge">{game.badge}</span><span className="arcade-game-number">0{index + 1}</span><span className="arcade-game-symbol">{game.symbol}</span><span className="arcade-game-art-caption">DISCOVER THE WORLD ↗</span></div>
          <div className="arcade-game-info"><div><span>{game.genre}</span><h3>{game.title}</h3><p>{game.note}</p></div><b>↗</b></div>
        </Link>)}</div>
        <p className="arcade-demo-disclaimer">These are visual preview concepts. Published community games appear in Explore.</p>
      </section>

      <section className="arcade-create-banner">
        <div><span className="arcade-eyebrow">GOT AN IDEA?</span><h2>Don't just play the next big thing.<br /><em>Make it.</em></h2><p>Start with a thought. Shape it in AI Studio. Test it, improve it, and share it with the world.</p><Link href="/studio" className="arcade-button arcade-button-primary">Enter AI Studio <span>↗</span></Link></div>
        <div className="arcade-create-art" aria-hidden="true"><span>✳</span><i /><b>IDEA → GAME</b></div>
      </section>
    </PlatformShell>
  );
}

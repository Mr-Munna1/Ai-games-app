import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

type FeaturedGame = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  genre: string | null;
  play_count: number | null;
  creator_username: string | null;
  creator_display_name: string | null;
};

const categories = [
  { label: "All games", icon: "✦", href: "/explore" },
  { label: "Adventure", icon: "◇", href: "/explore?category=adventure" },
  { label: "Action", icon: "↗", href: "/explore?category=action" },
  { label: "Puzzle", icon: "▦", href: "/explore?category=puzzle" },
  { label: "Strategy", icon: "♜", href: "/explore?category=strategy" },
];

export default async function Home() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  let games: FeaturedGame[] = [];
  let catalogUnavailable = !configured;

  if (configured) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("public_creator_games")
        .select("id,slug,title,description,genre,play_count,creator_username,creator_display_name")
        .order("play_count", { ascending: false })
        .limit(3);
      games = (data ?? []) as FeaturedGame[];
      catalogUnavailable = Boolean(error);
    } catch {
      catalogUnavailable = true;
    }
  }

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
        <div className="arcade-section-heading"><div><span className="arcade-eyebrow">FROM THE COMMUNITY</span><h2 id="arcade-featured-title">Worlds worth your time.</h2><p>Real games published by creators on the platform.</p></div><Link href="/explore">See the full library ↗</Link></div>
        {catalogUnavailable ? (
          <div className="arcade-catalog-state"><span>CATALOG CONNECTION NEEDED</span><h3>Community games will appear here.</h3><p>The published game catalog is temporarily unavailable. You can still explore the platform or open AI Studio.</p><Link href="/explore">Open game library ↗</Link></div>
        ) : games.length ? (
          <div className="arcade-game-grid">{games.map((game, index) => <Link className="arcade-game-card" href={`/games/${game.slug}`} key={game.id}>
            <div className={`arcade-game-art ${["neon", "ocean", "kingdom"][index % 3]}`}><span className="arcade-game-badge">{(game.play_count ?? 0) > 0 ? "COMMUNITY FAVOURITE" : "NEW RELEASE"}</span><span className="arcade-game-number">0{index + 1}</span><span className="arcade-game-symbol">▶</span><span className="arcade-game-art-caption">{(game.genre || "BROWSER GAME").toUpperCase()}</span></div>
            <div className="arcade-game-info"><div><span>{(game.genre || "GAME").toUpperCase()} · {(game.play_count ?? 0).toLocaleString("en-IN")} LAUNCHES</span><h3>{game.title}</h3><p>{game.description || (game.creator_display_name ? `Created by ${game.creator_display_name}` : "A community-made game.")}</p>{game.creator_username ? <small>by {game.creator_display_name || game.creator_username}</small> : null}</div><b>↗</b></div>
          </Link>)}</div>
        ) : (
          <div className="arcade-catalog-state"><span>THE ARCADE IS OPENING</span><h3>Your next favourite game is still being made.</h3><p>When creators publish their first games, they will appear here. You can be among the first to build and share one.</p><Link href="/creator/upload">Publish a game ↗</Link></div>
        )}
      </section>

      <section className="arcade-create-banner">
        <div><span className="arcade-eyebrow">GOT AN IDEA?</span><h2>Don&apos;t just play the next big thing.<br /><em>Make it.</em></h2><p>Start with a thought. Shape it in AI Studio. Test it, improve it, and share it with the world.</p><Link href="/studio" className="arcade-button arcade-button-primary">Enter AI Studio <span>↗</span></Link></div>
        <div className="arcade-create-art" aria-hidden="true"><span>✳</span><i /><b>IDEA → GAME</b></div>
      </section>
    </PlatformShell>
  );
}

import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

const categories = ["All games", "Adventure", "Racing", "Puzzle", "Strategy", "Arcade"];

export default async function ExplorePage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  let games: Array<{ id: string; slug: string; title: string; description: string; genre: string; play_count: number }> = [];
  let unavailable = !configured;

  if (configured) {
    const supabase = await createClient();
    const { data, error } = await supabase.from("published_games")
      .select("id,slug,title,description,genre,play_count")
      .order("published_at", { ascending: false })
      .limit(60);
    games = data ?? [];
    unavailable = Boolean(error);
  }

  return <PlatformShell active="Explore games">
    <div className="page-heading"><div className="section-kicker">THE COMMUNITY ARCADE</div><h1 className="workspace-title">Explore <span>games.</span></h1><p className="workspace-subtitle">Find a new world, discover independent creators, and see what has been published by the community.</p></div>
    <div className="filter-row">{categories.map((category, index) => <span className={index === 0 ? "filter-chip selected" : "filter-chip"} key={category}>{category}</span>)}</div>
    {unavailable ? <div className="empty-note">The public catalog is not connected yet. Configure Supabase and apply the publishing migration to enable community listings.</div> : null}
    {!unavailable && games.length > 0 ? <div className="game-grid explore-grid">{games.map((game) => <Link className="game-card published-game-card" href={`/games/${game.slug}`} key={game.id}><div className="game-art neon"><span className="game-tag">PUBLISHED GAME</span><span className="game-symbol">▶</span><span className="game-art-word">{game.genre.toUpperCase()}</span></div><div className="game-info"><div><h3>{game.title}</h3><span>{game.genre.toUpperCase()} · {(game.play_count ?? 0).toLocaleString("en-IN")} LAUNCHES</span></div><span className="game-play">↗</span></div></Link>)}</div> : null}
    {!unavailable && games.length === 0 ? <section className="catalog-empty"><span className="section-kicker">THE ARCADE IS OPENING</span><h2>No published games yet.</h2><p>When creators publish validated games, they will appear here for everyone to discover.</p><Link href="/creator/upload">Upload your first game ↗</Link></section> : null}
    <div className="empty-note">Game listings are public. Games with a completed isolated runtime deployment can be launched from their public pages.</div>
  </PlatformShell>;
}

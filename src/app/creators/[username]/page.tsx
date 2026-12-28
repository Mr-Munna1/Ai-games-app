import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

type CreatorGame = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  genre: string | null;
  published_at: string | null;
  play_count: number | null;
};

export default async function PublicCreatorPage({ params }: { params: Promise<{ username: string }> }) {
  const { username: rawUsername } = await params;
  const username = rawUsername.toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) notFound();

  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) notFound();

  const supabase = await createClient();
  const { data: creator, error } = await supabase.from("public_creator_profiles")
    .select("username,display_name,bio,published_game_count,total_launches")
    .eq("username", username)
    .maybeSingle();

  if (error || !creator) notFound();

  const { data: followStats } = await supabase.from("creator_follow_counts").select("followers_count").eq("username", username).maybeSingle();

  const { data: games } = await supabase.from("public_creator_games")
    .select("id,slug,title,description,genre,published_at,play_count")
    .eq("creator_username", username)
    .order("published_at", { ascending: false })
    .limit(100);

  const initials = String(creator.display_name || creator.username).trim().slice(0, 1).toUpperCase() || "C";

  return <PlatformShell active="Explore games">
    <div className="creator-public-hero">
      <div className="creator-public-avatar">{initials}</div>
      <div className="creator-public-identity">
        <div className="section-kicker">COMMUNITY CREATOR</div>
        <h1 className="workspace-title">{creator.display_name}<span>.</span></h1>
        <p className="creator-public-handle">@{creator.username}</p>
        <p className="workspace-subtitle">{creator.bio || "This creator has not added a bio yet."}</p>
      </div>
    </div>
    <div className="creator-public-stats">
      <div><span>PUBLISHED GAMES</span><strong>{Number(creator.published_game_count ?? 0).toLocaleString("en-IN")}</strong></div>
      <div><span>TOTAL LAUNCHES</span><strong>{Number(creator.total_launches ?? 0).toLocaleString("en-IN")}</strong></div>
      <div><span>FOLLOWERS</span><strong>{Number(followStats?.followers_count ?? 0).toLocaleString("en-IN")}</strong></div>
    </div>
    <div className="section-topline creator-title">
      <div><div className="section-kicker">PUBLIC PORTFOLIO</div><h2 className="section-title">Published games</h2></div>
    </div>
    {games && games.length > 0 ? (
      <div className="game-grid explore-grid">
        {(games as CreatorGame[]).map((game, index) => <Link className="game-card published-game-card" href={`/games/${game.slug}`} key={game.id}>
          <div className={`game-art ${["neon","ocean","kingdom","ember"][index % 4]}`}>
            <span className="game-tag">PUBLISHED GAME</span><span className="game-symbol">▶</span><span className="game-art-word">{(game.genre || "BROWSER GAME").toUpperCase()}</span>
          </div>
          <div className="game-info"><div><h3>{game.title}</h3><span>{(game.genre || "GAME").toUpperCase()} · {(game.play_count ?? 0).toLocaleString("en-IN")} LAUNCHES</span></div><span className="game-play">↗</span></div>
        </Link>)}
      </div>
    ) : <section className="catalog-empty"><h2>No published games yet.</h2><p>New public releases from this creator will appear here.</p></section>}
    <Link className="back-link" href="/explore">← Back to Explore</Link>
  </PlatformShell>;
}

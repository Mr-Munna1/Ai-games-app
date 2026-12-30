import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformShell } from "@/components/platform-shell";
import { PublicGamePlayer } from "@/components/public-game-player";
import { CommunityInteractions } from "@/components/community-interactions";
import { createClient } from "@/lib/supabase/server";

export default async function PublicGamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) notFound();

  const supabase = await createClient();
  const { data: game, error } = await supabase.from("public_creator_games")
    .select("id,slug,title,description,genre,published_at,play_count,creator_username,creator_display_name")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !game) notFound();
  const genreLabel = game.genre?.trim() || "Community";

  return <PlatformShell active="Explore games">
    <div className="page-heading"><div className="section-kicker">COMMUNITY GAME / {genreLabel.toUpperCase()}</div><h1 className="workspace-title">{game.title}<span>.</span></h1><p className="workspace-subtitle">{game.description || "A community-created browser game."}</p>{game.creator_username ? <p className="game-creator-attribution">Created by <Link href={`/creators/${game.creator_username}`}>{game.creator_display_name || game.creator_username}</Link></p> : null}</div>
    <section className="public-game-panel">
      <div className="public-game-art"><span>COMMUNITY GAME</span><strong>▶</strong><small>{genreLabel.toUpperCase()}</small></div>
      <div className="public-game-copy"><span className="section-kicker">PUBLISHED GAME</span><h2>{game.title}</h2><p>{game.description || "The creator has not added a description yet."}</p><div className="public-game-meta"><span className="publish-status published">PUBLIC LISTING</span><span>{(game.play_count ?? 0).toLocaleString("en-IN")} launches</span></div></div>
    </section>
    <PublicGamePlayer slug={game.slug} title={game.title} />
    <CommunityInteractions gameId={game.id} creatorUsername={game.creator_username} />
    <p className="upload-stage-note">Games run in a separate isolated environment. Never enter personal information or passwords inside a community-created game.</p>
    <Link className="back-link" href="/explore">← Back to Explore</Link>
  </PlatformShell>;
}

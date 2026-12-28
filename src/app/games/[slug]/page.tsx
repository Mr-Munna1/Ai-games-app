import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformShell } from "@/components/platform-shell";
import { PublicGamePlayer } from "@/components/public-game-player";
import { createClient } from "@/lib/supabase/server";

export default async function PublicGamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) notFound();

  const supabase = await createClient();
  const { data: game, error } = await supabase.from("published_games")
    .select("id,slug,title,description,genre,published_at,play_count")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !game) notFound();

  return <PlatformShell active="Explore games">
    <div className="page-heading"><div className="section-kicker">COMMUNITY GAME / {game.genre.toUpperCase()}</div><h1 className="workspace-title">{game.title}<span>.</span></h1><p className="workspace-subtitle">{game.description || "A community-created browser game."}</p></div>
    <section className="public-game-panel">
      <div className="public-game-art"><span>COMMUNITY GAME</span><strong>▶</strong><small>{game.genre.toUpperCase()}</small></div>
      <div className="public-game-copy"><span className="section-kicker">PUBLISHED GAME</span><h2>{game.title}</h2><p>{game.description || "The creator has not added a description yet."}</p><div className="public-game-meta"><span className="publish-status published">PUBLIC LISTING</span><span>{(game.play_count ?? 0).toLocaleString("en-IN")} launches</span></div></div>
    </section>
    <PublicGamePlayer slug={game.slug} title={game.title} />
    <p className="upload-stage-note">Games run in a separate isolated environment. Never enter personal information or passwords inside a community-created game.</p>
    <Link className="back-link" href="/explore">← Back to Explore</Link>
  </PlatformShell>;
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

export default async function PublicGamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) notFound();

  const supabase = await createClient();
  const { data: game, error } = await supabase.from("published_games")
    .select("id,slug,title,description,genre,published_at")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !game) notFound();

  return <PlatformShell active="Explore games">
    <div className="page-heading"><div className="section-kicker">COMMUNITY GAME / {game.genre.toUpperCase()}</div><h1 className="workspace-title">{game.title}<span>.</span></h1><p className="workspace-subtitle">{game.description || "A community-created browser game."}</p></div>
    <section className="public-game-panel">
      <div className="public-game-art"><span>GAME LISTING</span><strong>▶</strong><small>{game.genre.toUpperCase()}</small></div>
      <div className="public-game-copy"><span className="section-kicker">PUBLISHED GAME</span><h2>{game.title}</h2><p>{game.description || "The creator has not added a description yet."}</p><span className="publish-status published">PUBLIC LISTING</span></div>
    </section>
    <section className="runtime-notice"><strong>Game launch is not available yet</strong><p>This game is published in the catalog, but the isolated game runtime is still being connected. The uploaded build is not opened directly from the platform.</p><Link href="/explore">Discover more games ↗</Link></section>
  </PlatformShell>;
}

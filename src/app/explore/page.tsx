import Link from "next/link";
import { ExploreCatalog } from "@/components/explore-catalog";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

type CatalogGame = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  genre: string | null;
  published_at: string | null;
  play_count: number | null;
  creator_username: string | null;
  creator_display_name: string | null;
};

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  let games: CatalogGame[] = [];
  let unavailable = !configured;

  if (configured) {
    const supabase = await createClient();
    const { data, error } = await supabase.from("public_creator_games")
      .select("id,slug,title,description,genre,published_at,play_count,creator_username,creator_display_name")
      .order("published_at", { ascending: false })
      .limit(100);
    games = (data ?? []) as CatalogGame[];
    unavailable = Boolean(error);
  }

  return <PlatformShell active="Explore games">
    <div className="page-heading">
      <div className="section-kicker">THE COMMUNITY ARCADE</div>
      <h1 className="workspace-title">Explore <span>games.</span></h1>
      <p className="workspace-subtitle">Find a new world, discover independent creators, and explore browser games published by the community.</p>
    </div>
    {unavailable ? (
      <div className="empty-note">The public catalog is not connected yet. Configure Supabase and apply migrations 0001–0009 to enable community listings.</div>
    ) : games.length > 0 ? (
      <ExploreCatalog games={games} initialGenre={category} />
    ) : (
      <section className="catalog-empty">
        <span className="section-kicker">THE ARCADE IS OPENING</span>
        <h2>No published games yet.</h2>
        <p>When creators publish validated games, they will appear here for everyone to discover.</p>
        <Link href="/creator/upload">Upload your first game ↗</Link>
      </section>
    )}
    <div className="empty-note">Only public game details are shown here. Games can launch once their isolated runtime deployment is ready.</div>
  </PlatformShell>;
}

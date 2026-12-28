import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

type RecentGame = { game_id: string; slug: string; title: string; genre: string; play_count: number; first_played_at: string; last_played_at: string };

export default async function ActivityPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) return <PlatformShell><div className="page-heading"><div className="section-kicker">PLAYER HISTORY</div><h1 className="workspace-title">Your <span>activity.</span></h1><p className="workspace-subtitle">Connect Supabase and sign in to view your recently played games.</p></div><Link className="back-link" href="/login">Sign in ↗</Link></PlatformShell>;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return <PlatformShell><div className="page-heading"><div className="section-kicker">PLAYER HISTORY</div><h1 className="workspace-title">Your <span>activity.</span></h1><p className="workspace-subtitle">Sign in to see your recently played games and play history.</p></div><Link className="back-link" href="/login">Sign in ↗</Link></PlatformShell>;

  const { data } = await supabase.from("player_recent_games").select("game_id,slug,title,genre,play_count,first_played_at,last_played_at").order("last_played_at", { ascending: false }).limit(100);
  const games = (data ?? []) as RecentGame[];

  return <PlatformShell active="Activity">
    <div className="page-heading"><div className="section-kicker">PLAYER HISTORY</div><h1 className="workspace-title">Your <span>activity.</span></h1><p className="workspace-subtitle">Pick up where you left off. Your history is private to your account.</p></div>
    {games.length ? <div className="activity-list">{games.map((game) => <article className="activity-item" key={game.game_id}>
      <div className="activity-art">▶</div><div className="activity-copy"><span className="section-kicker">{(game.genre || "GAME").toUpperCase()}</span><h2>{game.title}</h2><p>Played {Number(game.play_count).toLocaleString("en-IN")} times · Last played {new Date(game.last_played_at).toLocaleString()}</p></div><Link href={`/games/${game.slug}`}>Play again ↗</Link>
    </article>)}</div> : <section className="catalog-empty"><h2>No play history yet.</h2><p>When you play a published game while signed in, it will appear here.</p><Link href="/explore">Explore games ↗</Link></section>}
  </PlatformShell>;
}

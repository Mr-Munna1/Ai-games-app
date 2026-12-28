import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";

type GameMetric = {
  game_id: string; slug: string | null; title: string; genre: string | null;
  status: string; total_launches: number | null; launches_7d: number | null;
  launches_30d: number | null; published_at: string | null; last_launch_date: string | null;
};
type DailyMetric = { game_id: string; title: string; launch_date: string; launch_count: number };

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default async function CreatorAnalyticsPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) return <PlatformShell active="Creator space"><div className="page-heading"><div className="section-kicker">CREATOR INSIGHTS</div><h1 className="workspace-title">Creator <span>analytics.</span></h1><p className="workspace-subtitle">Connect Supabase and sign in to view your game performance.</p></div><Link className="back-link" href="/login">Sign in ↗</Link></PlatformShell>;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return <PlatformShell active="Creator space"><div className="page-heading"><div className="section-kicker">CREATOR INSIGHTS</div><h1 className="workspace-title">Creator <span>analytics.</span></h1><p className="workspace-subtitle">Sign in to view private analytics for your games.</p></div><Link className="back-link" href="/login">Sign in ↗</Link></PlatformShell>;

  const [{ data: rawGames, error: gamesError }, { data: rawDaily, error: dailyError }] = await Promise.all([
    supabase.from("creator_game_analytics").select("game_id,slug,title,genre,status,total_launches,launches_7d,launches_30d,published_at,last_launch_date").order("total_launches", { ascending: false }).limit(100),
    supabase.from("creator_daily_analytics").select("game_id,title,launch_date,launch_count").order("launch_date", { ascending: true }).limit(3000),
  ]);
  const games = (rawGames ?? []) as GameMetric[];
  const daily = (rawDaily ?? []) as DailyMetric[];
  const totalLaunches = games.reduce((sum, game) => sum + Number(game.total_launches ?? 0), 0);
  const published = games.filter((game) => game.status === "PUBLISHED").length;
  const launches7d = games.reduce((sum, game) => sum + Number(game.launches_7d ?? 0), 0);
  const launches30d = games.reduce((sum, game) => sum + Number(game.launches_30d ?? 0), 0);
  const days = Array.from({ length: 30 }, (_, index) => {
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - (29 - index));
    const key = dateKey(day);
    return { key, label: day.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), count: daily.filter((item) => item.launch_date === key).reduce((sum, item) => sum + Number(item.launch_count), 0) };
  });
  const peak = Math.max(1, ...days.map((day) => day.count));
  const dataUnavailable = Boolean(gamesError || dailyError);

  return <PlatformShell active="Creator space">
    <div className="page-heading"><div className="section-kicker">CREATOR INSIGHTS / PRIVATE DASHBOARD</div><h1 className="workspace-title">Your game <span>analytics.</span></h1><p className="workspace-subtitle">Understand how your published games are performing. Only you can see these account-level insights.</p></div>
    {dataUnavailable ? <div className="empty-note">Analytics data is not available yet. Apply database migrations 0001–0012 and confirm your Supabase setup.</div> : null}
    <div className="analytics-summary-grid">
      <article><span>TOTAL LAUNCHES</span><strong>{totalLaunches.toLocaleString("en-IN")}</strong><small>Across your games</small></article>
      <article><span>LAST 7 DAYS</span><strong>{launches7d.toLocaleString("en-IN")}</strong><small>Daily aggregate launches</small></article>
      <article><span>LAST 30 DAYS</span><strong>{launches30d.toLocaleString("en-IN")}</strong><small>Daily aggregate launches</small></article>
      <article><span>PUBLISHED GAMES</span><strong>{published.toLocaleString("en-IN")}</strong><small>Of {games.length} games shown</small></article>
    </div>
    <section className="analytics-card">
      <div className="analytics-card-heading"><div><span className="section-kicker">PERFORMANCE TREND</span><h2 className="section-title">Daily launches</h2></div><span className="analytics-range">LAST 30 DAYS</span></div>
      {days.some((day) => day.count > 0) ? <div className="analytics-chart" role="img" aria-label="Daily game launches over the last 30 days">{days.map((day) => <div className="analytics-bar-column" key={day.key} title={day.label + ": " + day.count + " launches"}><span style={{ height: Math.max(day.count ? 5 : 2, day.count / peak * 100) + "%" }} /><small>{day.key.endsWith("-01") || day.key.endsWith("-15") ? day.label : ""}</small></div>)}</div> : <div className="analytics-empty">No daily launch data yet. New launches will appear here after migration 0012 is active.</div>}
      <div className="analytics-chart-legend"><span>Daily launches</span><span>Aggregated, no visitor identity stored</span></div>
    </section>
    <section className="analytics-card">
      <div className="analytics-card-heading"><div><span className="section-kicker">GAME PERFORMANCE</span><h2 className="section-title">Your games</h2></div><Link href="/creator/games">Manage games ↗</Link></div>
      {games.length ? <div className="analytics-game-list">{games.map((game) => <article className="analytics-game-row" key={game.game_id}><div className="analytics-game-main"><span className="section-kicker">{(game.genre || "GAME").toUpperCase()} · {game.status}</span><h3>{game.title}</h3><p>{game.slug ? <Link href={"/games/" + game.slug}>Open public page ↗</Link> : "Not published yet"}</p></div><div className="analytics-game-stat"><strong>{Number(game.total_launches ?? 0).toLocaleString("en-IN")}</strong><small>All-time</small></div><div className="analytics-game-stat"><strong>{Number(game.launches_7d ?? 0).toLocaleString("en-IN")}</strong><small>7 days</small></div><div className="analytics-game-stat"><strong>{Number(game.launches_30d ?? 0).toLocaleString("en-IN")}</strong><small>30 days</small></div></article>)}</div> : <div className="analytics-empty">Your games will appear here after you upload and publish a browser game.</div>}
    </section>
    <p className="analytics-disclaimer">Analytics count successful launches recorded by the platform. They do not represent unique players, session duration, retention, or ad impressions. Daily history begins after migration 0012; existing all-time launch totals remain available.</p>
  </PlatformShell>;
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { PlatformShell } from "@/components/platform-shell";
import { GamePreviewLauncher } from "@/components/game-preview-launcher";
import { createClient } from "@/lib/supabase/server";

export default async function CreatorPreviewPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) {
    return <PlatformShell active="Creator space"><div className="page-heading"><div className="section-kicker">ISOLATED GAME PLAYER</div><h1 className="workspace-title">Game <span>preview.</span></h1><p className="workspace-subtitle">Connect the platform Supabase project to prepare a secure preview.</p></div><section className="upload-form-card"><p className="profile-help">Supabase is not configured yet. Add the project URL and publishable key, then apply database migrations 0001–0007.</p><Link className="back-link" href="/creator">Back to creator space ↗</Link></section></PlatformShell>;
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data } = await supabase.from("games")
    .select("id,title,genre,runtime_ready_at")
    .eq("owner_id", auth.user.id)
    .in("status", ["VALIDATED", "PUBLISHED"])
    .not("runtime_ready_at", "is", null)
    .order("runtime_ready_at", { ascending: false });

  const games = (data ?? []).map((game) => ({ id: game.id, title: game.title, genre: game.genre }));

  return <PlatformShell active="Creator space">
    <div className="page-heading"><div className="section-kicker">ISOLATED GAME PLAYER</div><h1 className="workspace-title">Game <span>preview.</span></h1><p className="workspace-subtitle">Your browser game runs from a dedicated runtime origin, separated from your signed-in platform session.</p></div>
    <GamePreviewLauncher games={games} />
    <div className="creator-actions"><Link href="/creator/games"><b>↗</b><strong>Manage games</strong><small>Review validation status and publish your builds.</small><span>OPEN GAME LIBRARY ↗</span></Link><Link href="/creator/upload"><b>↑</b><strong>Upload a game</strong><small>Submit another browser-ready ZIP build.</small><span>OPEN UPLOAD FLOW ↗</span></Link></div>
  </PlatformShell>;
}

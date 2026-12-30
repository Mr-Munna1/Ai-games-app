import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { NotificationsPanel } from "@/components/notifications-panel";
import { createClient } from "@/lib/supabase/server";

export default async function NotificationsPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) return <PlatformShell><div className="page-heading"><div className="section-kicker">PLAYER INBOX</div><h1 className="workspace-title">Notifications<span>.</span></h1><p className="workspace-subtitle">Connect Supabase and sign in to use your notification inbox.</p></div><Link className="back-link" href="/login">Sign in ↗</Link></PlatformShell>;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return <PlatformShell><div className="page-heading"><div className="section-kicker">PLAYER INBOX</div><h1 className="workspace-title">Notifications<span>.</span></h1><p className="workspace-subtitle">Sign in to view your notifications and manage inbox preferences.</p></div><Link className="back-link" href="/login">Sign in ↗</Link></PlatformShell>;

  const [{ data: items }, { data: preferences }] = await Promise.all([
    supabase.from("player_notifications").select("id,notification_type,title,message,href,read_at,created_at").order("created_at", { ascending: false }).limit(60),
    supabase.from("player_notification_preferences").select("new_followers,new_games,review_updates").eq("user_id", auth.user.id).maybeSingle(),
  ]);

  return <PlatformShell active="Notifications">
    <div className="page-heading"><div className="section-kicker">PLAYER INBOX</div><h1 className="workspace-title">Your <span>notifications.</span></h1><p className="workspace-subtitle">Stay up to date with creators you follow, game releases and review updates.</p></div>
    <NotificationsPanel initialItems={items ?? []} initialPreferences={preferences ?? { new_followers: true, new_games: true, review_updates: true }}/>
  </PlatformShell>;
}

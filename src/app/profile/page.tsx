import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { PlatformShell } from "@/components/platform-shell";
import { ProfileEditor } from "@/components/profile-editor";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  let user: User | null = null;
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
  }
  const displayName = typeof user?.user_metadata?.display_name === "string"
    ? user.user_metadata.display_name
    : user?.email?.split("@")[0] ?? "Player";

  return (
    <PlatformShell active="Profile">
      <div className="page-heading">
        <div className="section-kicker">ACCOUNT SPACE</div>
        <h1 className="workspace-title">Your <span>profile.</span></h1>
        <p className="workspace-subtitle">Manage your player identity, profile visibility and account access.</p>
      </div>
      {user ? (
        <ProfileEditor email={user.email ?? ""} initialDisplayName={displayName} />
      ) : (
        <>
          <section className="profile-panel">
            <div className="profile-large-avatar">P</div>
            <div>
              <h2>Your player profile</h2>
              <p>{configured ? "Sign in to edit your profile and account settings." : "Supabase is not connected. Add your project credentials to enable account services."}</p>
              <span className="draft-pill">{configured ? "GUEST SESSION" : "SETUP REQUIRED"}</span>
            </div>
          </section>
          <div className="profile-links">
            <Link href="/login">Sign in <span>↗</span></Link>
            <Link href="/register">Create account <span>↗</span></Link>
            <Link href="/creator">Creator space <span>↗</span></Link>
            <Link href="/studio">AI Studio <span>↗</span></Link>
            <Link href="/explore">Explore games <span>↗</span></Link>
          </div>
        </>
      )}
    </PlatformShell>
  );
}

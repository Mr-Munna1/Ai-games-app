import Link from "next/link";
import { PlatformShell } from "@/components/platform-shell";
import { GameUploadForm } from "@/components/game-upload-form";
import { createClient } from "@/lib/supabase/server";

export default async function GameUploadPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const supabase = configured ? await createClient() : null;
  const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const user = data.user;

  return (
    <PlatformShell active="Creator space">
      <div className="page-heading">
        <div className="section-kicker">CREATOR WORKBENCH / UPLOAD</div>
        <h1 className="workspace-title">Publish your <span>game.</span></h1>
        <p className="workspace-subtitle">Send us a browser-ready build and prepare it for review.</p>
      </div>
      {user ? (
        <GameUploadForm userId={user.id} />
      ) : (
        <section className="upload-form-card upload-signin-card">
          <div className="section-kicker">ACCOUNT REQUIRED</div>
          <h2 className="section-title">Sign in to upload</h2>
          <p className="profile-help">{configured ? "Your creator account is needed to securely associate this build with you." : "Account services are not configured yet. Connect the platform Supabase project to enable uploads."}</p>
          <div className="upload-signin-links"><Link href="/login">Sign in ↗</Link><Link href="/register">Create account ↗</Link></div>
        </section>
      )}
      <p className="upload-stage-note">Upload intake only: automated ZIP inspection, isolated game preview, moderation review and public publishing are separate upcoming stages.</p>
    </PlatformShell>
  );
}

"use client";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirmPassword) return setError("Passwords do not match.");
    setLoading(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      router.push("/profile"); router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update password. Request a new reset link.");
    } finally { setLoading(false); }
  }
  return <main className="auth-page">
    <section className="auth-visual"><Link href="/" className="auth-brand"><span>G</span> GAME<span>SPACE</span></Link><div className="auth-visual-copy"><span className="auth-kicker">ACCOUNT RECOVERY</span><h1>A fresh start<br/><em>for your account.</em></h1><p>Choose a new password to secure your account.</p></div><div className="auth-orbit auth-orbit-one"/><div className="auth-orbit auth-orbit-two"/><div className="auth-core">✳</div></section>
    <section className="auth-form-side"><Link href="/login" className="auth-back">← Back to sign in</Link><div className="auth-card"><span className="auth-kicker">NEW PASSWORD</span><h2>Set a new password.</h2><p className="auth-description">Use at least 8 characters and keep it unique to this account.</p>
      <form onSubmit={handleSubmit}><label className="auth-field"><span>New password</span><input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} autoComplete="new-password" required/></label><label className="auth-field"><span>Confirm new password</span><input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={8} autoComplete="new-password" required/></label>
      {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}<button className="auth-submit" type="submit" disabled={loading}>{loading?"Updating…":"Update password"} <span>↗</span></button></form>
    </div></section>
  </main>;
}

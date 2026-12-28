"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type AuthLayoutProps = { mode: "login" | "register" | "forgot" };
const content = {
  login: { eyebrow:"WELCOME BACK", title:"Your next world awaits.", description:"Sign in to continue creating, publishing, and playing.", button:"Sign in", footer:"New here?", footerLink:"Create an account", footerHref:"/register" },
  register: { eyebrow:"JOIN THE COMMUNITY", title:"Start your creator journey.", description:"Create an account to save projects and build your gaming profile.", button:"Create account", footer:"Already have an account?", footerLink:"Sign in", footerHref:"/login" },
  forgot: { eyebrow:"ACCOUNT RECOVERY", title:"Get back to your account.", description:"Enter the email address associated with your account.", button:"Send reset link", footer:"Remembered your password?", footerLink:"Back to sign in", footerHref:"/login" },
};
export function AuthLayout({ mode }: AuthLayoutProps) {
  const item=content[mode], router=useRouter();
  const [displayName,setDisplayName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[confirmPassword,setConfirmPassword]=useState("");
  const [message,setMessage]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(false);
  async function handleSubmit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setMessage("");setError("");
    const normalizedEmail=email.trim().toLowerCase();
    if(!normalizedEmail)return setError("Enter your email address.");
    if(mode==="register"&&displayName.trim().length<2)return setError("Display name must be at least 2 characters.");
    if(mode!=="forgot"&&password.length<8)return setError("Password must be at least 8 characters.");
    if(mode==="register"&&password!==confirmPassword)return setError("Passwords do not match.");
    setLoading(true);
    try{
      const supabase=createClient();
      if(mode==="register"){
        const {data,error:authError}=await supabase.auth.signUp({email:normalizedEmail,password,options:{data:{display_name:displayName.trim()},emailRedirectTo:`${window.location.origin}/auth/callback?next=/profile`}});
        if(authError)throw authError;
        setMessage(data.session?"Account created. You are signed in.":"Account created. Check your email for the verification link before signing in.");
        if(data.session){router.push("/profile");router.refresh();}
      }else if(mode==="login"){
        const {error:authError}=await supabase.auth.signInWithPassword({email:normalizedEmail,password});
        if(authError)throw authError;
        router.push("/profile");router.refresh();
      }else{
        const {error:authError}=await supabase.auth.resetPasswordForEmail(normalizedEmail,{redirectTo:`${window.location.origin}/auth/callback?next=/reset-password`});
        if(authError)throw authError;
        setMessage("If an account exists for that email, a password reset link has been sent.");
      }
    }catch(caught){setError(caught instanceof Error?caught.message:"Something went wrong. Please try again.");}
    finally{setLoading(false);}
  }
  return <main className="auth-page">
    <section className="auth-visual" aria-label="Platform introduction"><Link href="/" className="auth-brand"><span>G</span> GAME<span>SPACE</span></Link>
      <div className="auth-visual-copy"><span className="auth-kicker">CREATE · PUBLISH · PLAY</span><h1>Ideas become<br/><em>playable worlds.</em></h1><p>A space for curious players and ambitious creators.</p></div>
      <div className="auth-orbit auth-orbit-one"/><div className="auth-orbit auth-orbit-two"/><div className="auth-core">✳</div><span className="auth-visual-foot">A NEW UNIVERSE IS TAKING SHAPE</span>
    </section>
    <section className="auth-form-side"><Link href="/" className="auth-back">← Back to platform</Link><div className="auth-card">
      <span className="auth-kicker">{item.eyebrow}</span><h2>{item.title}</h2><p className="auth-description">{item.description}</p>
      <form onSubmit={handleSubmit}>
        {mode==="register"&&<label className="auth-field"><span>Display name</span><input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Your display name" autoComplete="nickname" maxLength={40} required/></label>}
        <label className="auth-field"><span>Email address</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
        {mode!=="forgot"&&<label className="auth-field"><span>Password</span><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode==="login"?"current-password":"new-password"} minLength={8} required/></label>}
        {mode==="register"&&<label className="auth-field"><span>Confirm password</span><input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Enter your password again" autoComplete="new-password" minLength={8} required/></label>}
        {error&&<p className="auth-feedback auth-error" role="alert">{error}</p>}{message&&<p className="auth-feedback auth-success" role="status">{message}</p>}
        <button className="auth-submit" type="submit" disabled={loading}>{loading?"Please wait…":item.button}<span>↗</span></button>
      </form>
      {mode==="login"&&<Link className="auth-forgot" href="/forgot-password">Forgot password?</Link>}
      <p className="auth-switch">{item.footer} <Link href={item.footerHref}>{item.footerLink}</Link></p><p className="auth-legal">By continuing, you agree to the platform’s Terms and Privacy Policy.</p>
    </div></section>
  </main>;
}

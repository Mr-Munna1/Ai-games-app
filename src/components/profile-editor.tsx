"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type ProfileEditorProps = {
  email: string;
  initialDisplayName: string;
};

type ProfileRow = {
  username: string | null;
  bio: string;
  is_public: boolean;
};

export function ProfileEditor({ email, initialDisplayName }: ProfileEditorProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const supabase = createClient();
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || !authData.user) throw new Error("Please sign in again to edit your profile.");
        const { data, error: profileError } = await supabase
          .from("user_profiles")
          .select("username, bio, is_public")
          .eq("user_id", authData.user.id)
          .single();
        if (profileError) throw profileError;
        if (active && data) {
          const profile = data as ProfileRow;
          setUsername(profile.username ?? "");
          setBio(profile.bio ?? "");
          setIsPublic(profile.is_public);
        }
      } catch {
        if (active) setError("Profile could not be loaded. Confirm that database migrations 0001–0003 are applied.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    const cleanName = displayName.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanBio = bio.trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      setError("Display name must be between 2 and 40 characters.");
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setError("Username must be 3–24 characters using lowercase letters, numbers, or underscores.");
      return;
    }
    if (cleanBio.length > 280) {
      setError("Bio must be 280 characters or fewer.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Your session has expired. Please sign in again.");

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { display_name: cleanName },
      });
      if (metadataError) throw metadataError;

      const { error: updateError } = await supabase
        .from("user_profiles")
        .update({ username: cleanUsername, bio: cleanBio, is_public: isPublic })
        .eq("user_id", authData.user.id);
      if (updateError) {
        if (updateError.code === "23505") throw new Error("That username is already taken. Try another one.");
        throw updateError;
      }
      setMessage("Profile updated successfully.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-editor-layout">
      <section className="profile-panel profile-identity">
        <div className="profile-large-avatar">{displayName.trim().slice(0, 1).toUpperCase() || "P"}</div>
        <div className="profile-identity-copy">
          <h2>{displayName || "Your player profile"}</h2>
          <p>{email}</p>
          <span className="draft-pill">ACCOUNT ACTIVE SESSION</span>
        </div>
        <form action="/logout" method="post" className="profile-signout">
          <button className="profile-secondary-button" type="submit">Sign out ↗</button>
        </form>
      </section>

      <section className="profile-edit-card">
        <div className="section-kicker">PERSONAL DETAILS</div>
        <h2 className="section-title">Edit your profile</h2>
        <p className="profile-help">Set up the identity other players and creators can recognize.</p>
        {error && <p className="profile-feedback profile-error" role="alert">{error}</p>}
        {message && <p className="profile-feedback profile-success" role="status">{message}</p>}
        <form onSubmit={saveProfile}>
          <label className="auth-field">
            <span>Display name</span>
            <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={40} disabled={loading || saving} required />
          </label>
          <label className="auth-field">
            <span>Username</span>
            <div className="username-input-wrap"><span>@</span><input value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} minLength={3} maxLength={24} autoComplete="username" disabled={loading || saving} required /></div>
            <small className="field-hint">3–24 characters. Lowercase letters, numbers and underscores.</small>
          </label>
          <label className="auth-field">
            <span>Bio</span>
            <textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={280} rows={4} placeholder="Tell the community a little about yourself..." disabled={loading || saving} />
            <small className="field-hint">{bio.length}/280 characters</small>
          </label>
          <div className="privacy-setting">
            <div><strong>Public profile</strong><p>Allow signed-in users to discover your profile.</p></div>
            <label className="toggle-control"><input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} disabled={loading || saving} /><span /></label>
          </div>
          <button className="auth-submit profile-save-button" type="submit" disabled={loading || saving}>
            <span>{loading ? "Loading profile..." : saving ? "Saving changes..." : "Save changes"}</span><span>↗</span>
          </button>
        </form>
      </section>

      <section className="profile-edit-card account-security-card">
        <div className="section-kicker">ACCOUNT & SECURITY</div>
        <h2 className="section-title">Account information</h2>
        <div className="account-info-row"><span>Email address</span><strong>{email}</strong></div>
        <div className="account-info-row"><span>Password</span><a href="/forgot-password">Reset password ↗</a></div>
        <p className="profile-help">Your email address is managed by the secure sign-in provider and cannot be changed here.</p>
      </section>
    </div>
  );
}

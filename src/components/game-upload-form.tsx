"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_FILE_SIZE = 200 * 1024 * 1024;
const genres = ["Adventure", "Arcade", "Puzzle", "Racing", "Strategy", "Action", "Other"];

export function GameUploadForm({ userId }: { userId: string }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("Adventure");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    if (cleanTitle.length < 2 || cleanTitle.length > 60) {
      setError("Game title must be between 2 and 60 characters.");
      return;
    }
    if (cleanDescription.length > 500) {
      setError("Description must be 500 characters or fewer.");
      return;
    }
    if (!file || !file.name.toLowerCase().endsWith(".zip")) {
      setError("Choose a ZIP archive containing your browser game.");
      return;
    }
    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      setError("ZIP file must be 200 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user || authData.user.id !== userId) {
        throw new Error("Your sign-in session could not be verified. Please sign in again.");
      }

      const storageKey = userId + "/" + crypto.randomUUID() + ".zip";
      const { error: storageError } = await supabase.storage
        .from("game-builds")
        .upload(storageKey, file, {
          contentType: file.type || "application/zip",
          cacheControl: "3600",
          upsert: false,
        });
      if (storageError) throw storageError;

      const { error: insertError } = await supabase.from("games").insert({
        owner_id: userId,
        title: cleanTitle,
        description: cleanDescription,
        genre,
        build_storage_key: storageKey,
        file_size_bytes: file.size,
      });

      if (insertError) {
        await supabase.storage.from("game-builds").remove([storageKey]);
        throw insertError;
      }

      setMessage("Upload received. Your game is saved privately and is waiting for server-side validation.");
      setTitle("");
      setDescription("");
      setGenre("Adventure");
      setFile(null);
      const input = document.getElementById("game-zip-file") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="upload-form-card">
      <div className="section-kicker">NEW GAME BUILD</div>
      <h2 className="section-title">Upload your game</h2>
      <p className="profile-help">Upload a ZIP of a browser-ready game. Keep <code>index.html</code> at the archive root. The file remains private until it passes a future validation and publishing process.</p>
      {error && <p className="profile-feedback profile-error" role="alert">{error}</p>}
      {message && <p className="profile-feedback profile-success" role="status">{message}</p>}
      <form onSubmit={submit}>
        <label className="auth-field">
          <span>Game title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={60} placeholder="Give your game a name" disabled={uploading} required />
        </label>
        <label className="auth-field">
          <span>Description <small>(optional)</small></span>
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={4} placeholder="What is your game about?" disabled={uploading} />
          <small className="field-hint">{description.length}/500 characters</small>
        </label>
        <label className="auth-field">
          <span>Genre</span>
          <select value={genre} onChange={(event) => setGenre(event.target.value)} disabled={uploading}>
            {genres.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="auth-field">
          <span>Game build (.zip)</span>
          <input id="game-zip-file" type="file" accept=".zip,application/zip" onChange={(event) => setFile(event.target.files?.[0] ?? null)} disabled={uploading} required />
          <small className="field-hint">Maximum 200 MB · ZIP only · Root entry file must be index.html</small>
        </label>
        {file && <div className="selected-file"><span>▣</span><div><strong>{file.name}</strong><small>{(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload</small></div></div>}
        <div className="upload-security-note"><strong>Private upload</strong><p>Files are stored in your own private folder. ZIP contents are not executed or made public by this upload form.</p></div>
        <button className="auth-submit profile-save-button" type="submit" disabled={uploading}>
          <span>{uploading ? "Uploading securely..." : "Upload game build"}</span><span>↑</span>
        </button>
      </form>
    </section>
  );
}

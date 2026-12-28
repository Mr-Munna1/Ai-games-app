import Link from "next/link";
import { redirect } from "next/navigation";
import { PlatformShell } from "@/components/platform-shell";
import { createClient } from "@/lib/supabase/server";
import { publishGame, unpublishGame, updateGameMetadata } from "./actions";

const genres = ["Adventure", "Arcade", "Puzzle", "Racing", "Strategy", "Action", "Other"];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function CreatorGamesPage({ searchParams }: { searchParams: SearchParams }) {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!configured) {
    return <PlatformShell active="Creator space"><div className="page-heading"><div className="section-kicker">CREATOR WORKBENCH</div><h1 className="workspace-title">My <span>games.</span></h1><p className="workspace-subtitle">Connect the platform Supabase project to manage your game builds.</p></div><section className="upload-form-card"><p className="profile-help">Creator game management is unavailable until Supabase is configured.</p><Link className="back-link" href="/creator">Back to creator space ↗</Link></section></PlatformShell>;
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data: games, error }, params] = await Promise.all([
    supabase.from("games").select("id,title,description,genre,status,processing_error,validated_at,slug,published_at,created_at").eq("owner_id", auth.user.id).order("created_at", { ascending: false }),
    searchParams,
  ]);

  const message = params.saved ? "Game details saved." : params.published ? "Your game is now listed in the public catalog." : params.unpublished ? "Your game has been unpublished." : params.error ? "We could not complete that action. Check the game details and status, then try again." : "";

  return <PlatformShell active="Creator space">
    <div className="page-heading"><div className="section-kicker">CREATOR WORKBENCH / PUBLISHING</div><h1 className="workspace-title">My <span>games.</span></h1><p className="workspace-subtitle">Manage your uploads and control which validated games appear in the public catalog.</p></div>
    {message && <p className="profile-feedback" role="status">{message}</p>}
    {error ? <section className="upload-form-card"><p className="profile-help">Your game list could not be loaded. Confirm that migration 0006 has been applied.</p></section> : null}
    {!error && (!games || games.length === 0) ? <section className="upload-form-card"><h2 className="section-title">No game builds yet</h2><p className="profile-help">Upload a browser-ready ZIP first. Once the trusted validation worker marks it VALIDATED, you can publish it here.</p><Link className="back-link" href="/creator/upload">Upload a game ↗</Link></section> : null}
    <div className="publishing-list">
      {(games ?? []).map((game) => <article className="publishing-card" key={game.id}>
        <div className="publishing-card-head"><div><span className="section-kicker">{game.genre.toUpperCase()}</span><h2>{game.title}</h2></div><span className={game.status === "PUBLISHED" ? "publish-status published" : "publish-status"}>{game.status}</span></div>
        <p className="publishing-description">{game.description || "No description added yet."}</p>
        {game.processing_error ? <p className="publish-warning">Validation: {game.processing_error}</p> : null}
        <form action={updateGameMetadata} className="publish-edit-form">
          <input type="hidden" name="gameId" value={game.id} />
          <label className="auth-field"><span>Game title</span><input name="title" defaultValue={game.title} minLength={2} maxLength={60} required /></label>
          <label className="auth-field"><span>Description</span><textarea name="description" defaultValue={game.description} maxLength={500} rows={3} /></label>
          <label className="auth-field"><span>Genre</span><select name="genre" defaultValue={game.genre}>{genres.map((genre) => <option key={genre}>{genre}</option>)}</select></label>
          <button className="profile-secondary-button" type="submit">Save details</button>
        </form>
        <div className="publishing-actions">
          {game.status === "VALIDATED" ? <form action={publishGame}><input type="hidden" name="gameId" value={game.id} /><button className="auth-submit publish-button" type="submit">Publish game ↗</button></form> : null}
          {game.status === "PUBLISHED" ? <><Link className="profile-secondary-button" href={`/games/${game.slug}`}>View public page ↗</Link><form action={unpublishGame}><input type="hidden" name="gameId" value={game.id} /><button className="profile-secondary-button" type="submit">Unpublish</button></form></> : null}
          {game.status !== "VALIDATED" && game.status !== "PUBLISHED" ? <span className="publish-hint">Publishing unlocks after server-side ZIP validation.</span> : null}
        </div>
      </article>)}
    </div>
    <p className="upload-stage-note">Public game pages are live as listings only. Play/launch remains unavailable until the separate isolated runtime is deployed.</p>
  </PlatformShell>;
}

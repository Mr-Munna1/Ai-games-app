"use client";

import { useEffect, useState } from "react";

type GeneratedGame = { title: string; description: string; html: string };
type Project = GeneratedGame & { id: string; genre: string; current_version: number; updated_at: string };
type Version = { id: string; version_number: number; title: string; description: string; html: string; change_note: string; created_at: string };

const examples = [
  "A colourful one-screen platform game where a small robot jumps over obstacles and collects stars. Include touch buttons for mobile.",
  "A relaxing puzzle game where players rotate tiles to connect a path from the start to the finish.",
  "A top-down space dodging game with a score, increasing difficulty, and simple mobile controls.",
];

export function AiGameWorkbench() {
  const [prompt, setPrompt] = useState("");
  const [genre, setGenre] = useState("Arcade");
  const [style, setStyle] = useState("Premium 2D, vibrant colours, clean readable interface");
  const [game, setGame] = useState<GeneratedGame | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [editInstruction, setEditInstruction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showCode, setShowCode] = useState(false);

  async function loadProjects() {
    try {
      const response = await fetch("/api/ai/projects", { cache: "no-store" });
      const result = await response.json() as { projects?: Project[] };
      if (response.ok) setProjects(result.projects ?? []);
      else if (response.status !== 401) setError(result.error || "Projects could not be loaded.");
    } catch { setError("Projects could not be loaded."); }
  }

  useEffect(() => { void loadProjects(); }, []);

  async function loadVersions(id: string) {
    try {
      const response = await fetch("/api/ai/projects/" + id + "/versions", { cache: "no-store" });
      const result = await response.json() as { versions?: Version[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Version history could not be loaded.");
      setVersions(result.versions ?? []);
    } catch (cause) {
      setVersions([]);
      setError(cause instanceof Error ? cause.message : "Version history could not be loaded.");
    }
  }

  function openProject(project: Project) {
    setProjectId(project.id);
    setGame({ title: project.title, description: project.description, html: project.current_html });
    setGenre(project.genre || "Other");
    setShowCode(false);
    setError("");
    setNotice("Project opened. You can edit it with AI or restore an earlier version.");
    void loadVersions(project.id);
  }

  async function generate() {
    if (loading) return;
    setError("");
    setNotice("");
    setGame(null);
    setProjectId(null);
    setVersions([]);
    setLoading(true);
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, genre, style }),
      });
      const result = await response.json() as { game?: GeneratedGame; error?: string };
      if (!response.ok || !result.game) throw new Error(result.error || "Game generation failed.");
      setGame(result.game);
      setNotice("First build generated. Save it to your project workspace to keep it.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Game generation failed. Try again.");
    } finally { setLoading(false); }
  }

  async function saveProject(changeNote = "Saved project") {
    if (!game || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/ai/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, title: game.title, description: game.description, genre, html: game.html, changeNote }),
      });
      const result = await response.json() as { projectId?: string; error?: string };
      if (!response.ok || !result.projectId) throw new Error(result.error || "Project could not be saved.");
      setProjectId(result.projectId);
      setNotice("Project saved. A new version has been added to its history.");
      await loadProjects();
      await loadVersions(result.projectId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Project could not be saved.");
    } finally { setSaving(false); }
  }

  async function editWithAi() {
    if (!game || editing) return;
    setEditing(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/ai/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: game.title, html: game.html, instruction: editInstruction }),
      });
      const result = await response.json() as { game?: GeneratedGame; error?: string };
      if (!response.ok || !result.game) throw new Error(result.error || "AI edit failed.");
      setGame(result.game);
      setEditInstruction("");
      setNotice("AI changes are ready. Save the project to create a new version.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "AI edit failed.");
    } finally { setEditing(false); }
  }

  function restoreVersion(version: Version) {
    setGame({ title: version.title, description: version.description, html: version.html });
    setNotice("Version " + version.version_number + " restored as your current draft. Save to create a new version.");
    setError("");
    setShowCode(false);
  }

  function downloadGame() {
    if (!game) return;
    const blob = new Blob([game.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = game.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".html";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return <div className="ai-workbench">
    <section className="ai-project-library">
      <div className="ai-library-heading"><div><span className="section-kicker">YOUR PROJECT WORKSPACE</span><h2>Saved projects</h2></div><button type="button" onClick={() => { setGame(null); setProjectId(null); setVersions([]); setNotice("New draft workspace ready."); setError(""); }}>+ New project</button></div>
      {projects.length ? <div className="ai-project-list">{projects.map((project) => <button className={"ai-project-item" + (project.id === projectId ? " active" : "")} type="button" key={project.id} onClick={() => openProject(project)}><span><strong>{project.title}</strong><small>{project.genre} · Version {project.current_version}</small></span><small>{new Date(project.updated_at).toLocaleDateString()}</small></button>)}</div> : <p className="ai-library-empty">Your saved AI game projects will appear here.</p>}
    </section>
    <section className="ai-prompt-card">
      <div className="ai-prompt-heading"><div><span className="section-kicker">01 / YOUR GAME IDEA</span><h2>Describe what you want to build.</h2><p>Start simple. You can refine the idea after the first playable version.</p></div><span className="ai-studio-mark">✳</span></div>
      <label className="ai-field-label" htmlFor="ai-game-prompt">GAME CONCEPT</label>
      <textarea id="ai-game-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={2400} rows={5} placeholder="Example: Create a colourful endless runner with a friendly little character, obstacles, coins, score and mobile touch controls..." />
      <div className="ai-prompt-footer"><small>{prompt.length}/2400 characters · Minimum 20</small><div className="ai-suggestions">{examples.map((example, index) => <button type="button" key={example} onClick={() => setPrompt(example)}>Idea {index + 1}</button>)}</div></div>
      <div className="ai-settings-grid">
        <label className="ai-field-label">GENRE<select value={genre} onChange={(event) => setGenre(event.target.value)}>{["Arcade","Puzzle","Platformer","Adventure","Strategy","Racing","Educational","Other"].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="ai-field-label">VISUAL DIRECTION<input value={style} onChange={(event) => setStyle(event.target.value)} maxLength={80} /></label>
      </div>
      <button className="ai-generate-button" type="button" onClick={generate} disabled={loading || prompt.trim().length < 20}>{loading ? <><span className="ai-spinner" /> Generating your game…</> : <>✳ Generate playable game <span>↗</span></>}</button>
      {loading ? <p className="ai-generation-note">The AI is preparing your first version. This can take up to a minute.</p> : null}
    </section>
    {error ? <p className="publish-warning" role="alert">{error}</p> : null}
    {notice ? <p className="ai-studio-notice" role="status">{notice}</p> : null}
    {game ? <section className="ai-result-card">
      <div className="ai-result-heading"><div><span className="section-kicker">02 / PROJECT DRAFT {projectId ? "· SAVED PROJECT" : "· NOT SAVED"}</span><input className="ai-result-title-input" aria-label="Game title" value={game.title} maxLength={70} onChange={(event) => setGame({ ...game, title: event.target.value })} /><p>{game.description}</p></div><span className="ai-result-status">{projectId ? "PROJECT" : "DRAFT"}</span></div>
      <div className="ai-result-actions"><button type="button" onClick={() => void saveProject()} disabled={saving}>{saving ? "Saving…" : projectId ? "Save new version" : "Save project"}</button><button type="button" onClick={downloadGame}>Download HTML</button><button type="button" onClick={() => setShowCode((value) => !value)}>{showCode ? "Hide code" : "View code"}</button></div>
      <section className="ai-edit-panel"><label className="ai-field-label" htmlFor="ai-edit-instruction">03 / ASK AI TO CHANGE YOUR GAME</label><textarea id="ai-edit-instruction" rows={3} maxLength={1200} value={editInstruction} onChange={(event) => setEditInstruction(event.target.value)} placeholder="Example: Add a second level, improve the mobile controls, and show a best score..." /><button type="button" onClick={editWithAi} disabled={editing || editInstruction.trim().length < 8}>{editing ? "Applying AI changes…" : "✳ Edit with AI"}</button></section>
      {versions.length ? <section className="ai-version-panel"><div className="ai-version-heading"><span className="section-kicker">VERSION HISTORY</span><small>{versions.length} recent versions</small></div>{versions.map((version) => <div className="ai-version-row" key={version.id}><div><strong>Version {version.version_number}</strong><small>{version.change_note} · {new Date(version.created_at).toLocaleString()}</small></div><button type="button" onClick={() => restoreVersion(version)}>Restore</button></div>)}</section> : null}
      <div className="ai-preview-label"><span>LIVE PREVIEW</span><small>Sandboxed · no platform account access</small></div>
      <iframe className="ai-game-preview" title={game.title + " preview"} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={game.html.replace(/<head([^>]*)>/i, '<head$1><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src \'none\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; frame-src \'none\'">')} />
      {showCode ? <pre className="ai-code-output"><code>{game.html}</code></pre> : null}
      <p className="ai-result-footnote">AI changes remain drafts until saved. Restoring a version loads it into the editor; save it to record the restoration as a new version. Project drafts are not automatically published.</p>
    </section> : null}
  </div>;
}

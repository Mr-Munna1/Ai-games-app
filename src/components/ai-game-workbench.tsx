"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { strToU8, zipSync } from "fflate";

type ProjectFiles = Record<string, string>;
type Project = { id: string; title: string; description: string; genre: string; current_html: string; current_files?: ProjectFiles; current_version: number; updated_at: string };
type Version = { id: string; version_number: number; title: string; change_note: string; created_at: string };

const starterFiles: ProjectFiles = {
  "index.html": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>My Game</title><link rel=\"stylesheet\" href=\"styles.css\"></head><body><main id=\"game\"><h1>My Game</h1><p>Start building your game.</p></main><script src=\"game.js\"></script></body></html>",
  "styles.css": "body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101722;color:#f4f7fb;font-family:system-ui,sans-serif}main{text-align:center;padding:2rem}",
  "game.js": "document.querySelector('#game')?.insertAdjacentHTML('beforeend','<button id=\"play\">Play</button>');\ndocument.querySelector('#play')?.addEventListener('click',()=>alert('Your game starts here!'));",
};

function splitHtml(html: string): ProjectFiles {
  let css = "";
  const scripts: string[] = [];
  let source = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_match, inner: string) => { css += inner + "\n"; return ""; });
  source = source.replace(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi, (_match, inner: string) => { scripts.push(inner); return ""; });
  if (!/<link\b[^>]*href=["']styles\.css["']/i.test(source)) source = source.replace(/<\/head>/i, '<link rel="stylesheet" href="styles.css"></head>');
  if (!/<script\b[^>]*src=["']game\.js["']/i.test(source)) source = source.replace(/<\/body>/i, '<script src="game.js"></script></body>');
  return { "index.html": source, "styles.css": css || "/* Add your game styles here */", "game.js": scripts.join("\n\n") || "// Add your game logic here" };
}

function buildPreview(files: ProjectFiles, includeAssets = true): string {
  const resolveAssets = (source: string) => {
    if (!includeAssets) return source;
    return Object.entries(files).reduce(
      (result, [name, value]) => name.startsWith("assets/") && value.startsWith("data:") ? result.replaceAll(name, value) : result,
      source,
    );
  };
  let html = resolveAssets(files["index.html"] || starterFiles["index.html"]);
  const css = resolveAssets(files["styles.css"] || "");
  const js = resolveAssets(files["game.js"] || "");
  html = html.replace(/<link\b[^>]*href=["']styles\.css["'][^>]*>/i, "<style>" + css.replace(/<\/style/gi, "<\\/style") + "</style>");
  html = html.replace(/<script\b[^>]*src=["']game\.js["'][^>]*><\/script>/i, "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>");
  if (/<head\b[^>]*>/i.test(html)) html = html.replace(/<head\b[^>]*>/i, '$&<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; media-src data:; font-src \'none\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; frame-src \'none\'">');
  return html;
}

function safeFileName(name: string) {
  return /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,119}$/.test(name) && !name.includes("..") && !name.includes("//") && !name.startsWith("/");
}

function toZipBytes(value: string): Uint8Array {
  const match = value.match(/^data:[^,]*;base64,(.+)$/);
  if (!match) return strToU8(value);
  const raw = atob(match[1]);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

const examples = [
  "A colourful one-screen platform game where a small robot jumps over obstacles and collects stars. Include touch buttons for mobile.",
  "A relaxing puzzle game where players rotate tiles to connect a path from the start to the finish.",
  "A top-down space dodging game with a score, increasing difficulty, and simple mobile controls.",
];

export function AiGameWorkbench() {
  const [prompt, setPrompt] = useState("");
  const [genre, setGenre] = useState("Arcade");
  const [style, setStyle] = useState("Premium 2D, vibrant colours, clean readable interface");
  const [title, setTitle] = useState("My Game");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<ProjectFiles>(starterFiles);
  const [selectedFile, setSelectedFile] = useState("index.html");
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
  const [assistMode, setAssistMode] = useState<"explain" | "diagnose" | "fix">("diagnose");
  const [assistResult, setAssistResult] = useState("");
  const [assisting, setAssisting] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/ai/projects", { cache: "no-store" });
      const result = await response.json() as { projects?: Project[]; error?: string };
      if (response.ok) setProjects(result.projects ?? []);
      else if (response.status !== 401) setError(result.error || "Projects could not be loaded.");
    } catch { setError("Projects could not be loaded."); }
  }, []);
  useEffect(() => { void loadProjects(); }, [loadProjects]);

  async function loadVersions(id: string) {
    try {
      const response = await fetch("/api/ai/projects/" + id + "/versions", { cache: "no-store" });
      const result = await response.json() as { versions?: Version[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Version history could not be loaded.");
      setVersions(result.versions ?? []);
    } catch (cause) { setVersions([]); setError(cause instanceof Error ? cause.message : "Version history could not be loaded."); }
  }

  async function openProject(project: Project) {
    setError(""); setNotice("Loading project files…");
    try {
      const response = await fetch("/api/ai/projects/" + project.id, { cache: "no-store" });
      const result = await response.json() as { project?: { title: string; description: string; genre: string; current_html: string; current_files?: ProjectFiles }; error?: string };
      if (!response.ok || !result.project) throw new Error(result.error || "Project could not be opened.");
      const loaded = result.project;
      const nextFiles = loaded.current_files && Object.keys(loaded.current_files).length ? loaded.current_files : splitHtml(loaded.current_html);
      setProjectId(project.id); setTitle(loaded.title); setDescription(loaded.description); setGenre(loaded.genre || "Other");
      setFiles(nextFiles); setSelectedFile("index.html"); setShowCode(false);
      setNotice("Project opened. Files, assets and versions are ready to edit.");
      await loadVersions(project.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Project could not be opened."); setNotice(""); }
  }

  async function generate() {
    if (loading) return;
    setError(""); setNotice(""); setProjectId(null); setVersions([]); setLoading(true);
    try {
      const response = await fetch("/api/ai/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, genre, style }) });
      const result = await response.json() as { game?: { title: string; description: string; html: string }; error?: string };
      if (!response.ok || !result.game) throw new Error(result.error || "Game generation failed.");
      setTitle(result.game.title); setDescription(result.game.description); setFiles(splitHtml(result.game.html)); setSelectedFile("index.html");
      setNotice("Game generated and separated into HTML, CSS and JavaScript files. Save the project to keep it.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Game generation failed."); }
    finally { setLoading(false); }
  }

  async function saveProject(changeNote = "Saved project") {
    if (saving) return;
    const html = buildPreview(files);
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/ai/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, title, description, genre, html, files, changeNote }) });
      const result = await response.json() as { projectId?: string; error?: string };
      if (!response.ok || !result.projectId) throw new Error(result.error || "Project could not be saved.");
      setProjectId(result.projectId); setNotice("Multi-file project saved. Version history updated.");
      await loadProjects(); await loadVersions(result.projectId);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Project could not be saved."); }
    finally { setSaving(false); }
  }

  async function editWithAi() {
    if (editing) return;
    setEditing(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/ai/edit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, html: buildPreview(files, false), instruction: editInstruction }) });
      const result = await response.json() as { game?: { title: string; description: string; html: string }; error?: string };
      if (!response.ok || !result.game) throw new Error(result.error || "AI edit failed.");
      setTitle(result.game.title); setDescription(result.game.description); setFiles(splitHtml(result.game.html)); setSelectedFile("index.html"); setEditInstruction("");
      setNotice("AI update applied to the project files. Save to create a new version.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "AI edit failed."); }
    finally { setEditing(false); }
  }

  async function assistSelectedFile() {
    if (assisting || selectedFile.startsWith("assets/")) return;
    setAssisting(true); setError(""); setAssistResult("");
    try {
      const response = await fetch("/api/ai/file-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: assistMode, filePath: selectedFile, content: files[selectedFile] ?? "", projectTitle: title }),
      });
      const result = await response.json() as { explanation?: string; findings?: string[]; updatedContent?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "AI file assistance failed.");
      if (assistMode === "fix" && typeof result.updatedContent === "string") {
        setFiles((current) => ({ ...current, [selectedFile]: result.updatedContent as string }));
        setAssistResult(result.explanation || "The selected file was updated. Review the diff in the editor and save a new project version.");
        setNotice("AI changed only " + selectedFile + ". Save project to keep this change in version history.");
      } else {
        const findings = result.findings?.length ? "\\n\\n" + result.findings.map((item, index) => (index + 1) + ". " + item).join("\\n") : "";
        setAssistResult((result.explanation || "Analysis complete.") + findings);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "AI file assistance failed."); }
    finally { setAssisting(false); }
  }

  async function restoreVersion(version: Version) {
    if (!projectId) return;
    try {
      const response = await fetch("/api/ai/projects/" + projectId + "/versions/" + version.id, { cache: "no-store" });
      const result = await response.json() as { version?: { title: string; description: string; html: string; files?: ProjectFiles; version_number: number }; error?: string };
      if (!response.ok || !result.version) throw new Error(result.error || "Version could not be restored.");
      const loaded = result.version;
      setTitle(loaded.title); setDescription(loaded.description);
      setFiles(loaded.files && Object.keys(loaded.files).length ? loaded.files : splitHtml(loaded.html));
      setSelectedFile("index.html"); setNotice("Version " + loaded.version_number + " loaded. Save to record it as a new version."); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Version could not be restored."); }
  }

  function addFile() {
    const name = window.prompt("New file path (example: scripts/level-two.js)");
    if (!name) return;
    if (!safeFileName(name) || files[name] !== undefined || Object.keys(files).length >= 40) { setError("Invalid, duplicate, or too many files. Use a safe relative path."); return; }
    setFiles((current) => ({ ...current, [name]: "" })); setSelectedFile(name); setError("");
  }

  async function importAsset(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024 || !/^(image|audio)\//.test(file.type)) { setError("Import an image or audio file up to 1 MB."); return; }
    if (Object.keys(files).length >= 40) { setError("Project file limit reached (40)."); return; }
    const name = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = "assets/" + name;
    if (files[path] !== undefined) { setError("An asset with this name already exists."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const total = Object.values(files).reduce((sum, item) => sum + item.length, 0) + value.length;
      if (total > 1900000) { setError("Project asset storage limit reached."); return; }
      setFiles((current) => ({ ...current, [path]: value })); setSelectedFile(path); setNotice("Asset imported. Reference it with its data URL in your game code or use the assets path when exporting.");
    };
    reader.onerror = () => setError("The selected asset could not be read.");
    reader.readAsDataURL(file);
  }

  function downloadZip() {
    try {
      const archive: Record<string, Uint8Array> = {};
      for (const [name, value] of Object.entries(files)) {
        if (!safeFileName(name)) throw new Error("Unsafe file path: " + name);
        archive[name] = toZipBytes(value);
      }
      const zipped = zipSync(archive, { level: 6 });
      const blob = new Blob([new Uint8Array(zipped).buffer], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".zip";
      anchor.click(); URL.revokeObjectURL(url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ZIP export failed."); }
  }

  const fileNames = Object.keys(files).sort((a, b) => a === "index.html" ? -1 : b === "index.html" ? 1 : a.localeCompare(b));
  const preview = buildPreview(files);

  return <div className="ai-workbench">
    <section className="ai-project-library">
      <div className="ai-library-heading"><div><span className="section-kicker">YOUR PROJECT WORKSPACE</span><h2>Saved projects</h2></div><button type="button" onClick={() => { setTitle("Untitled Game"); setDescription(""); setFiles(starterFiles); setProjectId(null); setVersions([]); setSelectedFile("index.html"); setNotice("New multi-file project ready."); setError(""); }}>+ New project</button></div>
      {projects.length ? <div className="ai-project-list">{projects.map((project) => <button className={"ai-project-item" + (project.id === projectId ? " active" : "")} type="button" key={project.id} onClick={() => openProject(project)}><span><strong>{project.title}</strong><small>{project.genre} · Version {project.current_version}</small></span><small>{new Date(project.updated_at).toLocaleDateString()}</small></button>)}</div> : <p className="ai-library-empty">Your saved projects will appear here.</p>}
    </section>
    <section className="ai-prompt-card">
      <div className="ai-prompt-heading"><div><span className="section-kicker">01 / CREATE A GAME</span><h2>Describe what you want to build.</h2><p>Generate a first build, then work across its project files.</p></div><span className="ai-studio-mark">✳</span></div>
      <label className="ai-field-label" htmlFor="ai-game-prompt">GAME CONCEPT</label>
      <textarea id="ai-game-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={2400} rows={5} placeholder="Describe your browser game idea..." />
      <div className="ai-prompt-footer"><small>{prompt.length}/2400 characters · Minimum 20</small><div className="ai-suggestions">{examples.map((example, index) => <button type="button" key={example} onClick={() => setPrompt(example)}>Idea {index + 1}</button>)}</div></div>
      <div className="ai-settings-grid">
        <label className="ai-field-label">GENRE<select value={genre} onChange={(event) => setGenre(event.target.value)}>{["Arcade","Puzzle","Platformer","Adventure","Strategy","Racing","Educational","Other"].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="ai-field-label">VISUAL DIRECTION<input value={style} onChange={(event) => setStyle(event.target.value)} maxLength={80} /></label>
      </div>
      <button className="ai-generate-button" type="button" onClick={generate} disabled={loading || prompt.trim().length < 20}>{loading ? "Generating…" : "✳ Generate playable game ↗"}</button>
    </section>
    {error ? <p className="publish-warning" role="alert">{error}</p> : null}
    {notice ? <p className="ai-studio-notice" role="status">{notice}</p> : null}
    <section className="ai-multifile-workspace">
      <header className="ai-multifile-heading"><div><span className="section-kicker">02 / PROJECT FILES</span><input className="ai-project-title-input" aria-label="Project title" value={title} maxLength={70} onChange={(event) => setTitle(event.target.value)} /><textarea className="ai-project-description-input" aria-label="Project description" value={description} maxLength={240} onChange={(event) => setDescription(event.target.value)} placeholder="Project description" /></div><div className="ai-multifile-actions"><button type="button" onClick={() => void saveProject()} disabled={saving}>{saving ? "Saving…" : "Save project"}</button><button type="button" onClick={downloadZip}>Export ZIP</button></div></header>
      <div className="ai-file-workspace">
        <aside className="ai-file-sidebar"><div className="ai-file-sidebar-head"><strong>FILES</strong><button type="button" onClick={addFile}>+ File</button></div>{fileNames.map((name) => <button key={name} type="button" className={"ai-file-entry" + (name === selectedFile ? " active" : "")} onClick={() => setSelectedFile(name)}><span>{name.startsWith("assets/") ? "▧" : name.endsWith(".css") ? "◈" : name.endsWith(".js") ? "JS" : "◇"}</span>{name}</button>)}<label className="ai-import-asset">Import image / audio<input type="file" accept="image/*,audio/*" onChange={importAsset} /></label></aside>
        <div className="ai-file-editor"><div className="ai-file-editor-head"><strong>{selectedFile}</strong><span>{files[selectedFile]?.length.toLocaleString() ?? 0} chars</span><button type="button" disabled={selectedFile === "index.html"} onClick={() => { setFiles((current) => { const next = { ...current }; delete next[selectedFile]; return next; }); setSelectedFile("index.html"); }}>Delete file</button></div><textarea aria-label={"Edit " + selectedFile} spellCheck={false} value={files[selectedFile] ?? ""} onChange={(event) => setFiles((current) => ({ ...current, [selectedFile]: event.target.value }))} /></div>
      </div>
      <div className="ai-edit-panel"><label className="ai-field-label" htmlFor="ai-edit-instruction">03 / AI PROJECT EDITOR</label><textarea id="ai-edit-instruction" rows={3} maxLength={1200} value={editInstruction} onChange={(event) => setEditInstruction(event.target.value)} placeholder="Ask AI to add a level, improve controls, change gameplay, or fix a bug..." /><button type="button" onClick={editWithAi} disabled={editing || editInstruction.trim().length < 8}>{editing ? "Applying AI changes…" : "✳ Edit project with AI"}</button></div>
      <section className="ai-file-assist">
        <div className="ai-file-assist-heading"><div><span className="section-kicker">04 / FILE INTELLIGENCE</span><strong>AI assistant · {selectedFile}</strong></div><select aria-label="AI file task" value={assistMode} onChange={(event) => setAssistMode(event.target.value as "explain" | "diagnose" | "fix")}><option value="diagnose">Find bugs</option><option value="explain">Explain code</option><option value="fix">Fix this file</option></select></div>
        <button type="button" onClick={() => void assistSelectedFile()} disabled={assisting || selectedFile.startsWith("assets/") || (files[selectedFile] ?? "").length > 60000}>{assisting ? "Analysing…" : assistMode === "fix" ? "Fix selected file with AI" : assistMode === "explain" ? "Explain selected file" : "Analyse selected file"}</button>
        {selectedFile.startsWith("assets/") ? <small>Choose a code, HTML, CSS or JavaScript file to use AI assistance.</small> : null}
        {(files[selectedFile] ?? "").length > 60000 ? <small>AI assistance is limited to 60,000 characters per file.</small> : null}
        {assistResult ? <pre className="ai-file-assist-result" role="status">{assistResult}</pre> : null}
      </section>
      {versions.length ? <section className="ai-version-panel"><div className="ai-version-heading"><span className="section-kicker">VERSION HISTORY</span><small>{versions.length} recent versions</small></div>{versions.map((version) => <div className="ai-version-row" key={version.id}><div><strong>Version {version.version_number}</strong><small>{version.change_note} · {new Date(version.created_at).toLocaleString()}</small></div><button type="button" onClick={() => restoreVersion(version)}>Restore</button></div>)}</section> : null}
      <div className="ai-preview-label"><span>LIVE PREVIEW</span><small>Sandboxed · no platform account access</small></div>
      <iframe className="ai-game-preview" title={title + " preview"} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={preview} />
      <p className="ai-result-footnote">Projects remain private drafts. Review imported assets and generated code before uploading through the normal game validation and publishing flow.</p>
    </section>
  </div>;
}

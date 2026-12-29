"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { strToU8, zipSync } from "fflate";
import { GameTestChecklist } from "./game-test-checklist";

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

type ValidationIssue = { severity: "error" | "warning"; message: string; file?: string };

function validateProject(files: ProjectFiles): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const names = Object.keys(files);
  if (!Object.prototype.hasOwnProperty.call(files, "index.html")) issues.push({ severity: "error", message: "Root index.html is missing." });
  else if (!files["index.html"]?.trim()) issues.push({ severity: "error", message: "index.html is empty." });
  if (names.length > 40) issues.push({ severity: "error", message: "Project exceeds the 40-file limit." });

  let total = 0;
  const normalized = new Set<string>();
  for (const [name, value] of Object.entries(files)) {
    if (!safeFileName(name)) issues.push({ severity: "error", file: name, message: "Unsafe or unsupported relative file path." });
    const key = name.toLowerCase();
    if (normalized.has(key)) issues.push({ severity: "error", file: name, message: "Duplicate file path (case-insensitive)." });
    normalized.add(key);
    if (typeof value !== "string") {
      issues.push({ severity: "error", file: name, message: "File content must be text or a supported data URL." });
      continue;
    }
    total += value.length;
    if (name.startsWith("assets/")) {
      const match = value.match(/^data:[^,]*;base64,([A-Za-z0-9+/=]+)$/);
      if (!match) issues.push({ severity: "error", file: name, message: "Imported asset is not a valid base64 data URL." });
      else if (Math.ceil(match[1].length * 3 / 4) > 1024 * 1024) issues.push({ severity: "error", file: name, message: "Asset exceeds the 1 MiB limit." });
    }
    if (/\.(?:html|css|js)$/i.test(name) && /(?:https?:)?\/\//i.test(value)) {
      issues.push({ severity: "warning", file: name, message: "External URLs found. They may be blocked in the sandbox preview." });
    }
    if (/\.html?$/i.test(name) && /\son[a-z]+\s*=/i.test(value)) {
      issues.push({ severity: "warning", file: name, message: "Inline event handlers found. Prefer addEventListener in JavaScript." });
    }
  }
  if (total > 1900000) issues.push({ severity: "error", message: "Project file map exceeds the editor's safe 1.9 MB content budget." });

  const sourceNames = names.filter((name) => /\.(?:html|css|js)$/i.test(name));
  for (const sourceName of sourceNames) {
    const source = files[sourceName] ?? "";
    const references: string[] = [];
    const attrPattern = /\b(?:src|href)\s*=\s*["']([^"'#]+)["']/gi;
    const cssPattern = /url\(\s*["']?([^"'\s)]+)["']?\s*\)/gi;
    for (const match of source.matchAll(attrPattern)) references.push(match[1]);
    for (const match of source.matchAll(cssPattern)) references.push(match[1]);
    for (const reference of references) {
      if (/^(?:data:|https?:|\/\/|mailto:|tel:|javascript:|#)/i.test(reference)) continue;
      const clean = reference.split(/[?#]/, 1)[0].replace(/^\.\//, "");
      if (!clean) continue;
      const base = sourceName.includes("/") ? sourceName.slice(0, sourceName.lastIndexOf("/") + 1) : "";
      const candidate = (base + clean).replace(/\\/g, "/");
      const parts: string[] = [];
      let unsafe = false;
      for (const part of candidate.split("/")) {
        if (part === "..") { if (!parts.length) unsafe = true; else parts.pop(); }
        else if (part && part !== ".") parts.push(part);
      }
      const resolved = parts.join("/");
      if (unsafe || !Object.prototype.hasOwnProperty.call(files, resolved)) {
        issues.push({ severity: "error", file: sourceName, message: "Missing local reference: " + reference });
      }
    }
  }
  return issues;
}

function toZipBytes(value: string): Uint8Array {
  const match = value.match(/^data:[^,]*;base64,(.+)$/);
  if (!match) return strToU8(value);
  const raw = atob(match[1]);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

const projectTemplates: Record<string, { title: string; description: string; genre: string; files: ProjectFiles }> = {
  platformer: {
    title: "Neon Jump", description: "A one-screen platform jumping game starter.", genre: "Platformer",
    files: {
      "index.html": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Neon Jump</title><link rel=\"stylesheet\" href=\"styles.css\"></head><body><main id=\"game\"><h1>NEON JUMP</h1><p>Tap or press Space to jump.</p><canvas id=\"stage\" width=\"640\" height=\"360\"></canvas><p id=\"score\">Score: 0</p></main><script src=\"game.js\"></script></body></html>",
      "styles.css": "body{margin:0;background:#101722;color:#f4f7fb;font-family:system-ui;text-align:center}main{max-width:680px;margin:auto;padding:20px}canvas{width:100%;max-width:640px;background:linear-gradient(#162d46,#0b1019);border:1px solid #6ee7b7;border-radius:12px;touch-action:manipulation}p{color:#a9b7c8}",
      "game.js": "const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d');let y=280,vy=0,score=0;function jump(){if(y>=280)vy=-12}addEventListener('keydown',e=>{if(e.code==='Space')jump()});canvas.addEventListener('pointerdown',jump);function frame(){ctx.clearRect(0,0,640,360);ctx.fillStyle='#6ee7b7';ctx.fillRect(0,320,640,40);vy+=.55;y=Math.min(280,y+vy);if(y===280)vy=0;ctx.fillStyle='#fbbf24';ctx.fillRect(90,y,38,40);score++;document.querySelector('#score').textContent='Score: '+Math.floor(score/8);requestAnimationFrame(frame)}frame();"
    }
  },
  puzzle: {
    title: "Tile Connect", description: "A simple interactive tile puzzle starter.", genre: "Puzzle",
    files: {
      "index.html": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Tile Connect</title><link rel=\"stylesheet\" href=\"styles.css\"></head><body><main><h1>Tile Connect</h1><p>Find the matching pairs.</p><div id=\"board\" aria-label=\"Puzzle board\"></div><button id=\"reset\">Shuffle</button><p id=\"status\" aria-live=\"polite\">Choose two tiles.</p></main><script src=\"game.js\"></script></body></html>",
      "styles.css": "body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101722;color:#f4f7fb;font-family:system-ui}main{width:min(92vw,460px);text-align:center}#board{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:20px 0}.tile{aspect-ratio:1;border:1px solid #38506a;border-radius:10px;background:#1b2b3d;color:#a8f078;font-size:24px}.tile:focus-visible,button:focus-visible{outline:3px solid #a8f078}button{padding:10px 18px;border:0;border-radius:7px;background:#a8f078;color:#101722;font-weight:700}",
      "game.js": "const board=document.querySelector('#board'),status=document.querySelector('#status');let first=null,matched=0,values=[];function shuffle(){values=['◆','●','▲','★','◆','●','▲','★'].sort(()=>Math.random()-.5);first=null;matched=0;board.innerHTML='';values.forEach((v,i)=>{const b=document.createElement('button');b.className='tile';b.textContent='?';b.setAttribute('aria-label','Hidden tile '+(i+1));b.onclick=()=>{if(b.disabled||b===first)return;b.textContent=v;if(!first){first=b;return}if(first.textContent===v){first.disabled=true;b.disabled=true;matched+=2;status.textContent=matched===8?'Puzzle solved!':'Match found.';first=null}else{const prev=first;first=null;setTimeout(()=>{prev.textContent='?';b.textContent='?'},650)}};board.append(b)})}document.querySelector('#reset').onclick=shuffle;shuffle();"
    }
  },
  space: {
    title: "Orbit Dash", description: "A quick reflex space dodging game starter.", genre: "Arcade",
    files: {
      "index.html": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Orbit Dash</title><link rel=\"stylesheet\" href=\"styles.css\"></head><body><main><h1>Orbit Dash</h1><p>Move with ← → or tap the sides.</p><canvas id=\"game\" width=\"480\" height=\"520\"></canvas><p id=\"score\">Score: 0</p></main><script src=\"game.js\"></script></body></html>",
      "styles.css": "body{margin:0;background:#090f1c;color:#f3f6fb;font-family:system-ui;text-align:center}main{width:min(94vw,500px);margin:auto;padding:12px}canvas{width:100%;max-height:68vh;background:radial-gradient(circle,#172a47,#080d18);border:1px solid #54759b;border-radius:12px;touch-action:pan-y}",
      "game.js": "const c=document.querySelector('#game'),x=c.getContext('2d');let px=220,ob=[],score=0,dead=false;function move(e){const r=c.getBoundingClientRect();px=Math.max(12,Math.min(448,(e.clientX-r.left)/r.width*480-16))}c.addEventListener('pointermove',move);addEventListener('keydown',e=>{if(e.key==='ArrowLeft')px-=24;if(e.key==='ArrowRight')px+=24});function loop(){x.clearRect(0,0,480,520);x.fillStyle='#a8f078';x.fillRect(px,455,32,32);if(Math.random()<.035)ob.push({x:Math.random()*450,y:-20});ob.forEach(o=>{o.y+=3+score/500;x.fillStyle='#fb7185';x.fillRect(o.x,o.y,22,22);if(o.y>430&&o.y<490&&Math.abs(o.x-px)<25)dead=true});ob=ob.filter(o=>o.y<540);score++;document.querySelector('#score').textContent=dead?'Game over · Score '+score:'Score: '+score;if(!dead)requestAnimationFrame(loop)}loop();"
    }
  }
};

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
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewKey, setPreviewKey] = useState(0);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [usage, setUsage] = useState<{ plan: string; used: number; limit: number; projects: number; maxProjects: number } | null>(null);

  const loadUsage = useCallback(async () => {
    try {
      const response = await fetch("/api/ai/usage", { cache: "no-store" });
      const result = await response.json() as { usage?: { plan: string; used: number; limit: number; projects: number; maxProjects: number } };
      setUsage(response.ok && result.usage ? result.usage : null);
    } catch { setUsage(null); }
  }, []);
  useEffect(() => { void loadUsage(); }, [loadUsage]);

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
    finally { setLoading(false); void loadUsage(); }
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
    finally { setSaving(false); void loadUsage(); }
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
    finally { setEditing(false); void loadUsage(); }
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
        const findings = result.findings?.length ? "\n\n" + result.findings.map((item, index) => (index + 1) + ". " + item).join("\n") : "";
        setAssistResult((result.explanation || "Analysis complete.") + findings);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "AI file assistance failed."); }
    finally { setAssisting(false); void loadUsage(); }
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

  function applyTemplate(key: string) {
    const template = projectTemplates[key];
    if (!template) return;
    if ((Object.keys(files).length > 3 || Object.values(files).some((value) => value.length > 0)) && !window.confirm("Replace the current editor contents with this template? Save your project first if you want to keep it.")) return;
    setTitle(template.title); setDescription(template.description); setGenre(template.genre);
    setFiles(template.files); setSelectedFile("index.html"); setProjectId(null); setVersions([]);
    setAssistResult(""); setNotice("Template loaded. Customize it, then save as a new project."); setError("");
  }

  function renameAsset() {
    if (!selectedFile.startsWith("assets/")) return;
    const nextName = window.prompt("New asset filename", selectedFile.slice(7));
    if (!nextName || nextName === selectedFile.slice(7)) return;
    const safeName = nextName.replace(/[^a-zA-Z0-9._-]/g, "-");
    const nextPath = "assets/" + safeName;
    if (!safeFileName(nextPath) || files[nextPath] !== undefined) { setError("That asset name is invalid or already used."); return; }
    setFiles((current) => { const next = { ...current, [nextPath]: current[selectedFile] }; delete next[selectedFile]; return next; });
    setSelectedFile(nextPath); setNotice("Asset renamed. Update any references in your game code if needed."); setError("");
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
    const blocking = validateProject(files).filter((item) => item.severity === "error");
    if (blocking.length) { setError("Fix " + blocking.length + " validation error(s) before exporting the ZIP."); return; }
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
  const validation = validateProject(files);
  const validationErrors = validation.filter((item) => item.severity === "error");
  const validationWarnings = validation.filter((item) => item.severity === "warning");

  return <div className="ai-workbench">
    <section className="ai-project-library">
      <div className="ai-library-heading"><div><span className="section-kicker">YOUR PROJECT WORKSPACE</span><h2>Saved projects</h2></div><button type="button" onClick={() => { setTitle("Untitled Game"); setDescription(""); setFiles(starterFiles); setProjectId(null); setVersions([]); setSelectedFile("index.html"); setNotice("New multi-file project ready."); setError(""); }}>+ New project</button></div>
      {projects.length ? <div className="ai-project-list">{projects.map((project) => <button className={"ai-project-item" + (project.id === projectId ? " active" : "")} type="button" key={project.id} onClick={() => openProject(project)}><span><strong>{project.title}</strong><small>{project.genre} · Version {project.current_version}</small></span><small>{new Date(project.updated_at).toLocaleDateString()}</small></button>)}</div> : <p className="ai-library-empty">Your saved projects will appear here.</p>}
    </section>
    <section className="ai-template-panel">
      <div><span className="section-kicker">START WITH A BLUEPRINT</span><h2>Game templates</h2><p>Choose a working starter project, then customize its code and assets.</p></div>
      <div className="ai-template-grid">
        <button type="button" onClick={() => applyTemplate("platformer")}><span className="ai-template-icon">↗</span><strong>Neon Jump</strong><small>Platformer · Canvas controls</small></button>
        <button type="button" onClick={() => applyTemplate("puzzle")}><span className="ai-template-icon">◇</span><strong>Tile Connect</strong><small>Puzzle · Matching mechanics</small></button>
        <button type="button" onClick={() => applyTemplate("space")}><span className="ai-template-icon">✦</span><strong>Orbit Dash</strong><small>Arcade · Reflex dodging</small></button>
      </div>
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
    {usage ? <p className="ai-studio-notice">{usage.plan} plan · {usage.used}/{usage.limit} AI requests this month · {usage.projects}/{usage.maxProjects} saved projects</p> : null}
    {error ? <p className="publish-warning" role="alert">{error}</p> : null}
    {notice ? <p className="ai-studio-notice" role="status">{notice}</p> : null}
    <section className="ai-multifile-workspace">
      <header className="ai-multifile-heading"><div><span className="section-kicker">02 / PROJECT FILES</span><input className="ai-project-title-input" aria-label="Project title" value={title} maxLength={70} onChange={(event) => setTitle(event.target.value)} /><textarea className="ai-project-description-input" aria-label="Project description" value={description} maxLength={240} onChange={(event) => setDescription(event.target.value)} placeholder="Project description" /></div><div className="ai-multifile-actions"><button type="button" onClick={() => void saveProject()} disabled={saving}>{saving ? "Saving…" : "Save project"}</button><button type="button" onClick={downloadZip} disabled={validationErrors.length > 0}>Export ZIP</button></div></header>
      <section className="ai-validation-panel" aria-live="polite">
        <div className="ai-validation-heading"><div><span className="section-kicker">05 / BUILD CHECK</span><strong>Game validation</strong><small>{validationErrors.length ? validationErrors.length + " error(s) blocking export" : "No blocking errors"} · {validationWarnings.length} warning(s)</small></div><span className={"ai-validation-status" + (validationErrors.length ? " has-errors" : " is-ready")}>{validationErrors.length ? "FIX REQUIRED" : "CHECK COMPLETE"}</span></div>
        {validation.length ? <ul>{validation.map((item, index) => <li key={item.severity + item.file + item.message + index} className={item.severity}><span>{item.severity === "error" ? "Error" : "Warning"}</span><p>{item.file ? item.file + " — " : ""}{item.message}</p></li>)}</ul> : <p className="ai-validation-clean">Entry point, file paths, project limits and local references passed the available static checks.</p>}
        <small>Static checks only. This does not execute, compile or certify your game. Test the preview and review the exported build.</small>
      </section>
      <div className="ai-file-workspace">
        <aside className="ai-file-sidebar"><div className="ai-file-sidebar-head"><strong>FILES</strong><button type="button" onClick={addFile}>+ File</button></div>{fileNames.filter((name) => !name.startsWith("assets/")).map((name) => <button key={name} type="button" className={"ai-file-entry" + (name === selectedFile ? " active" : "")} onClick={() => setSelectedFile(name)}><span>{name.endsWith(".css") ? "◈" : name.endsWith(".js") ? "JS" : "◇"}</span>{name}</button>)}<div className="ai-asset-sidebar-title">ASSET LIBRARY · {fileNames.filter((name) => name.startsWith("assets/")).length}</div>{fileNames.filter((name) => name.startsWith("assets/")).map((name) => <button key={name} type="button" className={"ai-file-entry ai-asset-entry" + (name === selectedFile ? " active" : "")} onClick={() => setSelectedFile(name)}><span>{files[name]?.startsWith("data:image/") ? "▧" : "♫"}</span>{name.slice(7)}</button>)}<label className="ai-import-asset">+ Import image / audio<input type="file" accept="image/*,audio/*" onChange={importAsset} /></label></aside>
        <div className="ai-file-editor"><div className="ai-file-editor-head"><strong>{selectedFile}</strong><span>{files[selectedFile]?.length.toLocaleString() ?? 0} chars</span>{selectedFile.startsWith("assets/") ? <button type="button" onClick={renameAsset}>Rename</button> : null}<button type="button" disabled={selectedFile === "index.html"} onClick={() => { setFiles((current) => { const next = { ...current }; delete next[selectedFile]; return next; }); setSelectedFile("index.html"); }}>Delete</button></div>{selectedFile.startsWith("assets/") ? <div className="ai-asset-preview">{files[selectedFile]?.startsWith("data:image/") ? <img src={files[selectedFile]} alt={selectedFile.slice(7)} /> : <audio controls preload="metadata" src={files[selectedFile]} /> }<p>{selectedFile.slice(7)} · imported asset · stored in project file map</p></div> : <textarea aria-label={"Edit " + selectedFile} spellCheck={false} value={files[selectedFile] ?? ""} onChange={(event) => setFiles((current) => ({ ...current, [selectedFile]: event.target.value }))} />}</div>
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
      <GameTestChecklist />
      <div className="ai-preview-label"><span>LIVE PREVIEW</span><small>Sandboxed · no platform account access</small></div>
      <div className="ai-preview-toolbar" role="group" aria-label="Preview controls">
        <span>VIEWPORT</span>
        {(["desktop", "tablet", "mobile"] as const).map((device) => <button key={device} type="button" className={previewDevice === device ? "active" : ""} aria-pressed={previewDevice === device} onClick={() => setPreviewDevice(device)}>{device[0].toUpperCase() + device.slice(1)}</button>)}
        <button type="button" onClick={() => setPreviewKey((value) => value + 1)}>Reload preview</button>
        <button type="button" onClick={() => { const stage = previewStageRef.current; if (!stage) return; if (document.fullscreenElement) { void document.exitFullscreen().catch(() => setError("Could not exit fullscreen mode.")); } else if (stage.requestFullscreen) { void stage.requestFullscreen().catch(() => setError("Fullscreen is not available in this browser.")); } else { setError("Fullscreen is not supported in this browser."); } }}>Fullscreen</button>
      </div>
      <div ref={previewStageRef} className={"ai-preview-stage viewport-" + previewDevice}>
        <iframe key={previewKey} className="ai-game-preview" title={title + " preview"} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={preview} />
      </div>
      <p className="ai-result-footnote">Projects remain private drafts. Review imported assets and generated code before uploading through the normal game validation and publishing flow.</p>
    </section>
  </div>;
}

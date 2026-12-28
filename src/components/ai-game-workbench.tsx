"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { strToU8, zipSync } from "fflate";

type ProjectFiles = Record<string, string>;
type Project = { id: string; title: string; genre: string; current_version: number; updated_at: string };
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
  }  async function restoreVersion(version: Version) {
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

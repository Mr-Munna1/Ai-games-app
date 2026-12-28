"use client";

import { useCallback, useEffect, useState } from "react";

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

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/ai/projects", { cache: "no-store" });
      const result = await response.json() as { projects?: Project[] };
      if (response.ok) setProjects(result.projects ?? []);
      else if (response.status !== 401) setError(result.error || "Projects could not be loaded.");
    } catch { setError("Projects could not be loaded."); }
  }, []);

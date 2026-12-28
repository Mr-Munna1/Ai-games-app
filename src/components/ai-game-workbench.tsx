"use client";

import { useEffect, useState } from "react";

type GeneratedGame = { title: string; description: string; html: string };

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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    return () => undefined;
  }, []);

  async function generate() {
    if (loading) return;
    setError("");
    setGame(null);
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Game generation failed. Try again.");
    } finally {
      setLoading(false);
    }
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
      {error ? <p className="publish-warning" role="alert">{error}</p> : null}
    </section>
    {game ? <section className="ai-result-card">
      <div className="ai-result-heading"><div><span className="section-kicker">02 / FIRST BUILD GENERATED</span><h2>{game.title}</h2><p>{game.description}</p></div><span className="ai-result-status">DRAFT</span></div>
      <div className="ai-result-actions"><button type="button" onClick={downloadGame}>Download HTML</button><button type="button" onClick={() => setShowCode((value) => !value)}>{showCode ? "Hide code" : "View code"}</button></div>
      <div className="ai-preview-label"><span>LIVE PREVIEW</span><small>Sandboxed · no platform account access</small></div>
      <iframe className="ai-game-preview" title={game.title + " preview"} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={game.html.replace(/<head([^>]*)>/i, '<head$1><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src \'none\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; frame-src \'none\'">')} />
      {showCode ? <pre className="ai-code-output"><code>{game.html}</code></pre> : null}
      <p className="ai-result-footnote">This is an editable draft preview. Review generated code before sharing or uploading it. Downloaded HTML is not automatically saved to your account or published.</p>
    </section> : null}
  </div>;
}

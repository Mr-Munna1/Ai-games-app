"use client";

import { useMemo, useState } from "react";

type Result = "not-tested" | "passed" | "failed";
const checks = [
  { id: "launch", title: "Game launches", detail: "Preview loads without a blank screen or startup error." },
  { id: "controls", title: "Core controls work", detail: "Keyboard, pointer and touch interactions behave as intended." },
  { id: "mobile", title: "Mobile layout works", detail: "Text, buttons and gameplay fit a narrow phone screen." },
  { id: "gameplay", title: "Main gameplay loop works", detail: "The player can complete the main action and receive feedback." },
  { id: "restart", title: "Restart and replay work", detail: "Reset, retry or replay returns the game to a usable state." },
  { id: "assets", title: "Assets load correctly", detail: "Images, audio and other local files appear as expected." },
  { id: "errors", title: "No obvious runtime errors", detail: "Check the browser console and watch for broken behaviour." },
] as const;

export function GameTestChecklist() {
  const [results, setResults] = useState<Record<string, Result>>({});
  const summary = useMemo(() => {
    const passed = Object.values(results).filter((value) => value === "passed").length;
    const failed = Object.values(results).filter((value) => value === "failed").length;
    return { passed, failed, checked: passed + failed, total: checks.length };
  }, [results]);

  function setResult(id: string, result: Result) {
    setResults((current) => ({ ...current, [id]: result }));
  }

  return (
    <section className="ai-test-checklist" aria-labelledby="ai-test-checklist-title">
      <div className="ai-test-heading">
        <div><span className="section-kicker">06 / MANUAL QA</span><h3 id="ai-test-checklist-title">Play-test checklist</h3><p>Run these checks in the live preview on desktop and mobile, then record the result.</p></div>
        <div className="ai-test-summary"><strong>{summary.passed}/{summary.total}</strong><small>passed · {summary.failed} failed</small></div>
      </div>
      <div className="ai-test-progress" role="progressbar" aria-label="Passed test checks" aria-valuemin={0} aria-valuemax={summary.total} aria-valuenow={summary.passed}><span style={{ width: (summary.passed / summary.total) * 100 + "%" }} /></div>
      <ul className="ai-test-list">
        {checks.map((check) => {
          const result = results[check.id] ?? "not-tested";
          return <li key={check.id}>
            <div className="ai-test-copy"><strong>{check.title}</strong><small>{check.detail}</small></div>
            <div className="ai-test-actions" aria-label={check.title + " result"}>
              <button type="button" className={result === "passed" ? "selected pass" : ""} aria-pressed={result === "passed"} onClick={() => setResult(check.id, result === "passed" ? "not-tested" : "passed")}>Pass</button>
              <button type="button" className={result === "failed" ? "selected fail" : ""} aria-pressed={result === "failed"} onClick={() => setResult(check.id, result === "failed" ? "not-tested" : "failed")}>Fail</button>
            </div>
          </li>;
        })}
      </ul>
      <div className="ai-test-footer"><small>{summary.checked} of {summary.total} checks recorded. Results are temporary and reset when this editor session reloads.</small><button type="button" onClick={() => setResults({})}>Reset checklist</button></div>
      {summary.failed > 0 ? <p className="ai-test-warning" role="status">Fix the failed checks and play-test again before publishing.</p> : summary.passed === summary.total ? <p className="ai-test-success" role="status">All manual checks marked as passed. This is a self-reported checklist, not an automated certification.</p> : null}
    </section>
  );
}

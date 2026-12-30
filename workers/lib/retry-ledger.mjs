// Durable retry-ledger adapter for the trusted Node.js upload processor.
export function retryKey(script, gameId) {
  return `${script === "validate-game-build.mjs" ? "validate" : "publish"}:${gameId}`;
}

export function retryRowToState(row) {
  return {
    key: `${row.job_type}:${row.game_id}`,
    attempt: row.attempt_count,
    state: row.state,
    nextRetryAt: row.next_retry_at ? Date.parse(row.next_retry_at) : 0,
  };
}

export async function loadRetryLedger(supabase) {
  const { data, error } = await supabase.from("upload_job_retries")
    .select("game_id,job_type,attempt_count,state,next_retry_at");
  if (error) throw error;
  return (data ?? []).map(retryRowToState);
}

export async function saveRetryLedger(supabase, {
  gameId, jobType, attempt, maxAttempts, state, error = null, nextRetryAt = null,
}) {
  const now = new Date().toISOString();
  const { error: writeError } = await supabase.from("upload_job_retries").upsert({
    game_id: gameId,
    job_type: jobType,
    attempt_count: attempt,
    max_attempts: maxAttempts,
    state,
    last_error: error ? String(error).slice(0, 500) : null,
    next_retry_at: nextRetryAt,
    started_at: state === "running" ? now : undefined,
    finished_at: ["completed", "dead_letter"].includes(state) ? now : null,
  }, { onConflict: "game_id,job_type" });
  if (writeError) throw writeError;
}

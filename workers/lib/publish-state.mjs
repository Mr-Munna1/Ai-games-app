// Guard runtime publication state changes against concurrent edits or status changes.
export async function updateRuntimePublicationState({ supabase, gameId, buildHash, readyAt = null }) {
  if (!/^[a-f0-9]{64}$/i.test(buildHash)) {
    throw new TypeError("A valid build SHA-256 is required.");
  }
  const patch = readyAt
    ? { runtime_ready_at: readyAt, runtime_error: null }
    : { runtime_ready_at: null, runtime_error: null };
  const { data, error } = await supabase.from("games")
    .update(patch)
    .eq("id", gameId)
    .eq("build_sha256", buildHash)
    .in("status", ["VALIDATED", "PUBLISHED"])
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Game build or status changed during runtime publication.");
  return data;
}

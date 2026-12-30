import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const requestOrigin = new URL(request.url).origin;
  if (request.headers.get("origin") !== requestOrigin) {
    return jsonError("Request origin could not be verified.", 403);
  }

  const signingSecret = process.env.GAME_RUNTIME_SIGNING_SECRET;
  const runtimeOriginValue = process.env.NEXT_PUBLIC_GAME_RUNTIME_ORIGIN;
  if (!signingSecret || signingSecret.length < 32 || !runtimeOriginValue) {
    return jsonError("Secure game runtime is not configured.", 503);
  }

  let runtimeOrigin: URL;
  try {
    runtimeOrigin = new URL(runtimeOriginValue);
  } catch {
    return jsonError("Runtime origin is invalid.", 503);
  }
  if (runtimeOrigin.protocol !== "https:" || runtimeOrigin.username || runtimeOrigin.password) {
    return jsonError("Runtime origin must be a trusted HTTPS origin.", 503);
  }

  let gameId = "";
  try {
    const body = await request.json() as { gameId?: unknown };
    if (typeof body.gameId === "string") gameId = body.gameId;
  } catch {
    return jsonError("A valid game ID is required.", 400);
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(gameId)) {
    return jsonError("A valid game ID is required.", 400);
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return jsonError("Sign in to preview your game.", 401);

  const { data: game, error } = await supabase.from("games")
    .select("id,owner_id,status,build_sha256,runtime_ready_at")
    .eq("id", gameId)
    .eq("owner_id", auth.user.id)
    .maybeSingle();

  if (error || !game) return jsonError("Game was not found for this account.", 404);
  if (game.status !== "VALIDATED" && game.status !== "PUBLISHED") {
    return jsonError("Only validated game builds can be previewed.", 409);
  }
  if (!game.runtime_ready_at || !game.build_sha256 || !/^[a-f0-9]{64}$/i.test(game.build_sha256)) {
    return jsonError("This build has not been deployed to the isolated runtime yet.", 409);
  }

  const expiresAt = Math.floor(Date.now() / 1000) + 5 * 60;
  const payload = Buffer.from(JSON.stringify({
    aud: "game-preview",
    gameId: game.id,
    buildSha256: game.build_sha256,
    exp: expiresAt,
  })).toString("base64url");
  const signature = createHmac("sha256", signingSecret).update(payload).digest("base64url");
  const token = `${payload}.${signature}`;
  const previewUrl = new URL(`/preview/${token}/${game.id}/index.html`, runtimeOrigin).toString();

  return NextResponse.json(
    { previewUrl, expiresAt },
    { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } },
  );
}

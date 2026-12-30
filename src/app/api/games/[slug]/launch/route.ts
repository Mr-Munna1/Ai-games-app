import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const origin = new URL(request.url).origin;
  if (request.headers.get("origin") !== origin) return failure("Request origin could not be verified.", 403);

  const signingSecret = process.env.GAME_RUNTIME_SIGNING_SECRET;
  const runtimeValue = process.env.NEXT_PUBLIC_GAME_RUNTIME_ORIGIN;
  if (!signingSecret || signingSecret.length < 32 || !runtimeValue) return failure("Game runtime is not configured.", 503);

  let runtimeOrigin: URL;
  try {
    runtimeOrigin = new URL(runtimeValue);
  } catch {
    return failure("Game runtime URL is invalid.", 503);
  }
  if (runtimeOrigin.protocol !== "https:" || runtimeOrigin.username || runtimeOrigin.password) {
    return failure("Game runtime must use a trusted HTTPS origin.", 503);
  }

  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 90) return failure("Game was not found.", 404);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_game_runtime", { p_slug: slug });
  const game = Array.isArray(data) ? data[0] : null;
  if (error || !game?.game_id || !/^[a-f0-9]{64}$/i.test(game.build_sha256 ?? "")) {
    return failure("This game is not ready to play yet.", 409);
  }

  const expiresAt = Math.floor(Date.now() / 1000) + 5 * 60;
  const payload = Buffer.from(JSON.stringify({
    aud: "game-preview",
    gameId: game.game_id,
    buildSha256: game.build_sha256,
    exp: expiresAt,
  })).toString("base64url");
  const signature = createHmac("sha256", signingSecret).update(payload).digest("base64url");
  const signedToken = `${payload}.${signature}`;
  const previewUrl = new URL(
    `/preview/${signedToken}/${game.game_id}/index.html`,
    runtimeOrigin,
  ).toString();
  const manifestUrl = new URL(
    `/manifest/${signedToken}/${game.game_id}`,
    runtimeOrigin,
  ).toString();

  await supabase.rpc("record_public_game_play", { p_game_id: game.game_id });

  return NextResponse.json(
    { previewUrl, manifestUrl, gameId: game.game_id, buildSha256: game.build_sha256, expiresAt },
    { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } },
  );
}

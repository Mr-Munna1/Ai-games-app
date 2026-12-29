import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { consumeAiRequest, modelForPlan } from "@/lib/ai/quota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PROMPT_LENGTH = 2400;
const MAX_OUTPUT_LENGTH = 180_000;
const allowedGenres = new Set(["Arcade", "Puzzle", "Platformer", "Adventure", "Strategy", "Racing", "Educational", "Other"]);

type GeneratedGame = { title: string; description: string; html: string };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function extractJson(content: string): unknown {
  const cleaned = content.trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
  return JSON.parse(cleaned);
}

function validateGame(value: unknown): GeneratedGame | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.title !== "string" || typeof item.description !== "string" || typeof item.html !== "string") return null;
  if (!item.title.trim() || item.title.length > 70 || item.description.length > 240 || item.html.length > MAX_OUTPUT_LENGTH) return null;
  const html = item.html.trim();
  if (!/^<!doctype html>/i.test(html) || !/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html)) return null;
  if (/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bhref\s*=|<iframe\b|<object\b|<embed\b/i.test(html)) return null;
  if (/https?:\/\//i.test(html) || /\b(fetch|XMLHttpRequest|WebSocket|EventSource|importScripts)\s*\(/i.test(html)) return null;
  return { title: item.title.trim(), description: item.description.trim(), html };
}

export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  if (request.headers.get("origin") !== origin) return fail("Request origin could not be verified.", 403);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Sign in to use AI Studio.", 401);

  let body: { prompt?: unknown; genre?: unknown; style?: unknown };
  try { body = await request.json() as typeof body; } catch { return fail("Invalid request body.", 400); }
  if (typeof body.prompt !== "string" || body.prompt.trim().length < 20 || body.prompt.length > MAX_PROMPT_LENGTH) {
    return fail("Describe your game in 20–2,400 characters.", 400);
  }
  const genre = typeof body.genre === "string" && allowedGenres.has(body.genre) ? body.genre : "Other";
  const style = typeof body.style === "string" ? body.style.slice(0, 80) : "Clean, polished 2D game";

  const baseUrl = process.env.AI_GATEWAY_BASE_URL;
  const apiKey = process.env.AI_GATEWAY_API_KEY;
  const model = process.env.AI_GATEWAY_MODEL;
  if (!baseUrl || !apiKey || !model) return fail("AI Studio is not configured yet. Add the server-side AI provider settings.", 503);

  let endpoint: URL;
  try {
    endpoint = new URL(baseUrl);
    endpoint.pathname = endpoint.pathname.replace(/\/$/, "") + "/chat/completions";
    if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost") throw new Error("HTTPS required");
  } catch { return fail("AI provider endpoint must be a valid HTTPS URL.", 503); }

  const systemPrompt = [
    "You generate a small, complete, self-contained browser game for a beginner creator.",
    "Return ONLY valid JSON with exactly these keys: title, description, html.",
    "html must be a complete HTML document beginning with <!doctype html>, containing inline CSS and inline JavaScript only.",
    "No external URLs, network requests, imports, remote assets, iframes, forms, downloads, popups, browser storage, cookies, or platform integration.",
    "Use keyboard and on-screen touch controls where appropriate. Make controls understandable and include a restart button.",
    "Use accessible contrast, responsive layout, and a clear objective. No copyrighted characters, brands, or copied game levels.",
    "Keep the game simple, original, and playable. Do not include markdown fences or explanatory text.",
  ].join(" ");

  const quota = await consumeAiRequest(supabase);
  if (!quota.ok) return fail(quota.message, quota.status);

  let providerResponse: Response;
  try {
    providerResponse = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelForPlan(quota.plan, model),
        temperature: 0.7,
        max_tokens: quota.maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Genre: " + genre + "\nVisual direction: " + style + "\nGame idea: " + body.prompt.trim() },
        ],
      }),
      signal: AbortSignal.timeout(55_000),
      cache: "no-store",
    });
  } catch {
    return fail("The AI provider could not be reached. Please try again shortly.", 502);
  }
  if (!providerResponse.ok) return fail("The AI provider could not complete this request.", 502);

  let providerData: { choices?: Array<{ message?: { content?: string } }> };
  try { providerData = await providerResponse.json() as typeof providerData; } catch { return fail("The AI provider returned an unreadable response.", 502); }
  const content = providerData.choices?.[0]?.message?.content;
  if (!content || content.length > MAX_OUTPUT_LENGTH + 5000) return fail("The AI response was empty or too large. Try a smaller game idea.", 502);

  let game: GeneratedGame | null = null;
  try { game = validateGame(extractJson(content)); } catch { game = null; }
  if (!game) return fail("The AI response did not pass the safe game format checks. Please regenerate with a simpler idea.", 502);

  return NextResponse.json({ game }, { headers: { "Cache-Control": "no-store" } });
}

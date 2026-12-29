import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { consumeAiRequest, modelForPlan } from "@/lib/ai/quota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function validHtml(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 180000) return false;
  const html = value.trim();
  return /^<!doctype html>/i.test(html)
    && /<html[\s>]/i.test(html)
    && /<body[\s>]/i.test(html)
    && !/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bhref\s*=|<iframe\b|<object\b|<embed\b/i.test(html)
    && !/https?:\/\//i.test(html)
    && !/\b(fetch|XMLHttpRequest|WebSocket|EventSource|importScripts)\s*\(/i.test(html);
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return fail("Request origin could not be verified.", 403);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Sign in to edit a project.", 401);

  let body: { html?: unknown; instruction?: unknown; title?: unknown };
  try { body = await request.json() as typeof body; } catch { return fail("Invalid request body.", 400); }
  if (!validHtml(body.html)) return fail("The current project HTML is invalid or too large.", 400);
  if (typeof body.instruction !== "string" || body.instruction.trim().length < 8 || body.instruction.length > 1200) {
    return fail("Describe the change in 8–1,200 characters.", 400);
  }

  const baseUrl = process.env.AI_GATEWAY_BASE_URL;
  const apiKey = process.env.AI_GATEWAY_API_KEY;
  const model = process.env.AI_GATEWAY_MODEL;
  if (!baseUrl || !apiKey || !model) return fail("AI Studio provider is not configured.", 503);

  let endpoint: URL;
  try {
    endpoint = new URL(baseUrl);
    endpoint.pathname = endpoint.pathname.replace(/\/$/, "") + "/chat/completions";
    if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost") throw new Error("HTTPS required");
  } catch { return fail("AI provider endpoint is invalid.", 503); }

  const quota = await consumeAiRequest(supabase);
  if (!quota.ok) return fail(quota.message, quota.status);

  let providerResponse: Response;
  try {
    providerResponse = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelForPlan(quota.plan, model),
        temperature: 0.45,
        max_tokens: quota.maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are editing an existing original single-file browser game. Return ONLY JSON with exactly title, description, html. Preserve working features unless the user explicitly asks to change them. Keep all code self-contained: inline CSS and JavaScript only. No external URLs, network requests, imports, iframes, forms, downloads, popups, browser storage, cookies, or platform integration. Support keyboard and touch where practical. Do not add copyrighted characters, brands, or copied levels. HTML must be a complete document starting with <!doctype html>. Do not return markdown fences." },
          { role: "user", content: "Current title: " + String(body.title || "Untitled Game").slice(0, 70) + "\nChange request: " + body.instruction.trim() + "\n\nCurrent complete HTML:\n" + body.html },
        ],
      }),
      signal: AbortSignal.timeout(55_000),
      cache: "no-store",
    });
  } catch { return fail("AI provider could not be reached.", 502); }
  if (!providerResponse.ok) return fail("AI provider could not complete the edit.", 502);

  let result: { choices?: Array<{ message?: { content?: string } }> };
  try { result = await providerResponse.json() as typeof result; } catch { return fail("AI provider returned unreadable output.", 502); }
  const content = result.choices?.[0]?.message?.content;
  if (!content || content.length > 190000) return fail("AI edit response was empty or too large.", 502);

  try {
    const cleaned = content.trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    if (typeof parsed.title !== "string" || typeof parsed.description !== "string" || parsed.title.trim().length < 1 || parsed.title.length > 70 || parsed.description.length > 240 || !validHtml(parsed.html)) {
      return fail("The edited game did not pass the safe HTML format checks.", 502);
    }
    return NextResponse.json({ game: { title: parsed.title.trim(), description: parsed.description.trim(), html: parsed.html } }, { headers: { "Cache-Control": "no-store" } });
  } catch { return fail("The AI provider returned invalid game data.", 502); }
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Sign in to access your projects.", 401);
  const { data, error } = await supabase
    .from("ai_studio_projects")
    .select("id,title,description,genre,current_version,updated_at")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) return fail("Projects could not be loaded. Apply migration 0014 and try again.", 503);
  return NextResponse.json({ projects: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  if (request.headers.get("origin") !== origin) return fail("Request origin could not be verified.", 403);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Sign in to save projects.", 401);

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return fail("Invalid request body.", 400); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description : "";
  const genre = typeof body.genre === "string" ? body.genre : "Other";
  const files: Record<string, unknown> = body.files && typeof body.files === "object" && !Array.isArray(body.files)
    ? body.files as Record<string, unknown>
    : { "index.html": typeof body.html === "string" ? body.html : "" };
  const html = typeof files["index.html"] === "string" ? files["index.html"] : "";
  const changeNote = typeof body.changeNote === "string" ? body.changeNote : "Saved project";
  const projectId = typeof body.projectId === "string" ? body.projectId : null;
  const invalidFile = Object.entries(files).some(([name, value]) =>
    !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,119}$/.test(name)
    || name.includes("..") || name.includes("//") || typeof value !== "string"
  );
  if (!title || title.length > 70 || description.length > 240 || html.length > 180000
      || !/^<!doctype html>/i.test(html) || JSON.stringify(files).length > 2000000
      || invalidFile || Object.keys(files).length < 1 || Object.keys(files).length > 40) {
    return fail("Project details or files are invalid.", 400);
  }
  if (projectId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    return fail("Invalid project ID.", 400);
  }
  const { data, error } = await supabase.rpc("save_ai_studio_project_files", {
    p_project_id: projectId,
    p_title: title,
    p_description: description,
    p_genre: genre.slice(0, 30),
    p_files: files,
    p_change_note: changeNote.slice(0, 300),
  });
  if (error?.message.includes("AI_PROJECT_LIMIT")) return fail("Your plan's saved project limit is reached.", 403);
  if (error || typeof data !== "string") return fail("Project could not be saved. Confirm migration 0014 is applied.", 503);
  return NextResponse.json({ projectId: data }, { headers: { "Cache-Control": "no-store" } });
}

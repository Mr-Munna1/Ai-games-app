import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string; versionId: string }> }) {
  const { id, versionId } = await context.params;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(id) || !uuid.test(versionId)) return NextResponse.json({ error: "Invalid version reference." }, { status: 400 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in to restore versions." }, { status: 401 });
  const { data, error } = await supabase
    .from("ai_studio_project_versions")
    .select("id,version_number,title,description,html,files,change_note,created_at")
    .eq("project_id", id)
    .eq("id", versionId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Version could not be loaded." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Version not found." }, { status: 404 });
  return NextResponse.json({ version: data }, { headers: { "Cache-Control": "no-store" } });
}

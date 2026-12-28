import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in to view versions." }, { status: 401 });
  const { data, error } = await supabase
    .from("ai_studio_project_versions")
    .select("id,version_number,title,description,html,files,change_note,created_at")
    .eq("project_id", id)
    .order("version_number", { ascending: false })
    .limit(30);
  if (error) return NextResponse.json({ error: "Version history could not be loaded. Apply migration 0013." }, { status: 503 });
  return NextResponse.json({ versions: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

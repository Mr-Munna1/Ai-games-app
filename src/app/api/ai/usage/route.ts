import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in to see AI usage." }, { status: 401, headers });
  const { data, error } = await supabase.rpc("get_ai_entitlement");
  if (error || !data) return NextResponse.json({ error: "AI usage is unavailable." }, { status: 503, headers });
  return NextResponse.json({ usage: data }, { headers });
}

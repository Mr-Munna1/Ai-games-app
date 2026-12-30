import type { createClient } from "@/lib/supabase/server";
import { parseAiQuotaRpcResult } from "../../../../workers/lib/plan-entitlements.mjs";

type Client = Awaited<ReturnType<typeof createClient>>;
type Quota =
  | { ok: true; plan: "FREE" | "PAID"; maxOutputTokens: number }
  | { ok: false; status: 429 | 503; message: string };

// The database RPC is the authority for active plan, monthly usage and limits.
export async function consumeAiRequest(supabase: Client): Promise<Quota> {
  const { data, error } = await supabase.rpc("consume_ai_request");
  const result = parseAiQuotaRpcResult(data, error);
  if (!result.ok && result.reason === "exhausted") {
    return { ok: false, status: 429, message: `You have used all ${result.limit} AI requests for this month on the ${result.plan} plan.` };
  }
  if (!result.ok) {
    return { ok: false, status: 503, message: "AI usage could not be checked. Confirm the quota migration and database function are available." };
  }
  return { ok: true, plan: result.plan, maxOutputTokens: result.maxOutputTokens };
}

export function modelForPlan(plan: "FREE" | "PAID", defaultModel: string): string {
  return (plan === "PAID" && process.env.AI_GATEWAY_MODEL_PAID) || defaultModel;
}

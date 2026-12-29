import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
type Quota =
  | { ok: true; plan: "FREE" | "PAID"; maxOutputTokens: number }
  | { ok: false; status: 429 | 503; message: string };

// Call right before contacting the AI provider. Fails closed if the quota cannot be checked.
// A request counts even if the provider then fails, so it cannot be used to get free retries.
export async function consumeAiRequest(supabase: Client): Promise<Quota> {
  const { data, error } = await supabase.rpc("consume_ai_request");
  const result = data as { allowed?: boolean; plan?: "FREE" | "PAID"; limit?: number; maxOutputTokens?: number } | null;
  if (error || !result || !result.plan || typeof result.maxOutputTokens !== "number") {
    return { ok: false, status: 503, message: "AI usage could not be checked. Confirm migration 0016 is applied." };
  }
  if (!result.allowed) {
    return { ok: false, status: 429, message: `You have used all ${result.limit} AI requests for this month on the ${result.plan} plan.` };
  }
  return { ok: true, plan: result.plan, maxOutputTokens: result.maxOutputTokens };
}

export function modelForPlan(plan: "FREE" | "PAID", defaultModel: string): string {
  return (plan === "PAID" && process.env.AI_GATEWAY_MODEL_PAID) || defaultModel;
}

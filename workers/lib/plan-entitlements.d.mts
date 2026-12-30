export function parseAiQuotaRpcResult(data: unknown, error?: unknown):
  | { ok: true; plan: "FREE" | "PAID"; limit: number; maxOutputTokens: number }
  | { ok: false; reason: "unavailable" | "invalid" }
  | { ok: false; reason: "exhausted"; plan: "FREE" | "PAID"; limit: number };

export function planEntitlements(plan: "FREE" | "PAID"): {
  plan: "FREE" | "PAID";
  aiStudio: true;
  gamePublishing: true;
  publicGameLibrary: true;
  advancedAiModel: boolean;
  higherUsageAllowance: boolean;
};

export function canUsePlanFeature(plan: "FREE" | "PAID", feature: string): boolean;

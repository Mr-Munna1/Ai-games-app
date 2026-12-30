const PLAN_NAMES = new Set(["FREE", "PAID"]);

export function parseAiQuotaRpcResult(data, error = null) {
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, reason: "unavailable" };
  }
  const plan = data.plan;
  const limit = data.limit;
  const maxOutputTokens = data.maxOutputTokens;
  if (!PLAN_NAMES.has(plan) || !Number.isSafeInteger(limit) || limit < 1 ||
      !Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 1 ||
      typeof data.allowed !== "boolean") {
    return { ok: false, reason: "invalid" };
  }
  if (!data.allowed) return { ok: false, reason: "exhausted", plan, limit };
  return { ok: true, plan, limit, maxOutputTokens };
}

/** Product-level feature access. Usage counts and limits remain DB-authoritative. */
export function planEntitlements(plan) {
  if (!PLAN_NAMES.has(plan)) throw new TypeError("unknown subscription plan");
  return {
    plan,
    aiStudio: true,
    gamePublishing: true,
    publicGameLibrary: true,
    advancedAiModel: plan === "PAID",
    higherUsageAllowance: plan === "PAID",
  };
}

export function canUsePlanFeature(plan, feature) {
  const entitlements = planEntitlements(plan);
  if (!Object.hasOwn(entitlements, feature)) return false;
  return entitlements[feature] === true;
}

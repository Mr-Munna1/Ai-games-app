-- Stage 28: Free/Paid AI Studio entitlements and server-enforced quotas.
-- Apply after migrations 0001-0015.

-- Edit these rows to change limits; no code change is needed.
CREATE TABLE IF NOT EXISTS public.ai_plan_limits (
  plan TEXT PRIMARY KEY CHECK (plan IN ('FREE', 'PAID')),
  monthly_requests INTEGER NOT NULL CHECK (monthly_requests >= 0),
  max_projects INTEGER NOT NULL CHECK (max_projects >= 0),
  max_output_tokens INTEGER NOT NULL CHECK (max_output_tokens BETWEEN 256 AND 32000)
);
INSERT INTO public.ai_plan_limits VALUES ('FREE', 20, 3, 7000), ('PAID', 500, 50, 12000)
ON CONFLICT (plan) DO NOTHING;

-- Written only by trusted server code (for example a future payment webhook).
CREATE TABLE IF NOT EXISTS public.ai_subscriptions (
  user_id UUID PRIMARY KEY REFERENCES public.app_users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL REFERENCES public.ai_plan_limits(plan),
  expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  period DATE NOT NULL,
  requests INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period)
);

-- No client access to the tables. Users go through the functions below.
ALTER TABLE public.ai_plan_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_plan_limits, public.ai_subscriptions, public.ai_usage FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ai_plan_for(p_user UUID)
RETURNS public.ai_plan_limits
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT l.* FROM public.ai_plan_limits l
  WHERE l.plan = COALESCE(
    (SELECT s.plan FROM public.ai_subscriptions s
     WHERE s.user_id = p_user AND (s.expires_at IS NULL OR s.expires_at > NOW())),
    'FREE');
$$;
REVOKE ALL ON FUNCTION public.ai_plan_for(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_ai_entitlement()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user UUID := auth.uid();
  v_limits public.ai_plan_limits;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  v_limits := public.ai_plan_for(v_user);
  RETURN jsonb_build_object(
    'plan', v_limits.plan,
    'used', COALESCE((SELECT requests FROM public.ai_usage
      WHERE user_id = v_user AND period = date_trunc('month', NOW() AT TIME ZONE 'UTC')::date), 0),
    'limit', v_limits.monthly_requests,
    'projects', (SELECT count(*) FROM public.ai_studio_projects WHERE owner_id = v_user),
    'maxProjects', v_limits.max_projects
  );
END; $$;

-- Atomically takes one request from this month's allowance.
CREATE OR REPLACE FUNCTION public.consume_ai_request()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user UUID := auth.uid();
  v_period DATE := date_trunc('month', NOW() AT TIME ZONE 'UTC')::date;
  v_limits public.ai_plan_limits;
  v_used INTEGER;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  v_limits := public.ai_plan_for(v_user);
  INSERT INTO public.ai_usage (user_id, period) VALUES (v_user, v_period)
  ON CONFLICT (user_id, period) DO NOTHING;
  UPDATE public.ai_usage SET requests = requests + 1
  WHERE user_id = v_user AND period = v_period AND requests < v_limits.monthly_requests
  RETURNING requests INTO v_used;
  RETURN jsonb_build_object(
    'allowed', v_used IS NOT NULL,
    'plan', v_limits.plan,
    'limit', v_limits.monthly_requests,
    'maxOutputTokens', v_limits.max_output_tokens
  );
END; $$;

REVOKE ALL ON FUNCTION public.get_ai_entitlement() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.consume_ai_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ai_entitlement(), public.consume_ai_request() TO authenticated;

-- Project capacity is enforced on the table, so direct RPC calls cannot skip it.
CREATE OR REPLACE FUNCTION public.enforce_ai_project_limit()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_limits public.ai_plan_limits;
BEGIN
  -- Serialize inserts per user so parallel saves cannot pass the limit together.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.owner_id::text));
  v_limits := public.ai_plan_for(NEW.owner_id);
  IF (SELECT count(*) FROM public.ai_studio_projects WHERE owner_id = NEW.owner_id) >= v_limits.max_projects THEN
    RAISE EXCEPTION 'AI_PROJECT_LIMIT';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS ai_studio_project_limit ON public.ai_studio_projects;
CREATE TRIGGER ai_studio_project_limit BEFORE INSERT ON public.ai_studio_projects
  FOR EACH ROW EXECUTE FUNCTION public.enforce_ai_project_limit();

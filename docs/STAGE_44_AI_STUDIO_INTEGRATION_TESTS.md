# Stage 44 — AI Studio Provider Boundary & Integration Checks

## Scope

This stage hardens the shared boundary used by the AI Studio generation, editing, and file-assistance routes. It does not claim that a live model provider, Supabase project, or paid subscription is configured.

## Changes

- Added `workers/lib/ai-provider.mjs` as a shared provider URL and response-content validator.
- Added `workers/lib/ai-provider.d.mts` so the TypeScript route handlers can consume the JavaScript module with explicit types.
- Updated `POST /api/ai/generate`, `POST /api/ai/edit`, and `POST /api/ai/file-assist` to use the shared helpers.
- Provider URLs now require HTTPS, except loopback development endpoints (`localhost`, `127.0.0.1`, and `[::1]`). URLs containing user-info credentials, query parameters, or fragments are rejected before a provider request is made.
- Chat completion parsing now accepts only a non-empty string at `choices[0].message.content` within the route-specific character bound.
- Added unit tests for endpoint construction, insecure/malformed URL rejection, and bounded provider response parsing.

## Existing controls confirmed during review

- All three provider routes authenticate the Supabase user before quota consumption and provider access.
- All three enforce same-origin request checks.
- All three call the shared server-side monthly quota RPC before contacting the provider.
- Provider API keys and model identifiers are read from server-only environment variables.
- Provider calls have a 55-second timeout and disable caching.
- Project save APIs use an authenticated Supabase client and an RPC for ownership-aware persistence; database enforcement still depends on applying the required migrations.

## Remaining gaps / external verification

- No real provider credentials were available; live generation, editing, provider billing, and provider-specific compatibility were not tested.
- No live Supabase project was connected; migration application, RLS behavior, quota exhaustion, and concurrent quota consumption remain deployment checks.
- The application code does not activate paid subscriptions. Trusted subscription provisioning/payment webhook integration remains a separate requirement.
- AI output validation is a format/sanity check, not a proof that generated HTML or JavaScript is harmless. Keep generated games in the isolated preview and review code before publishing.
- The repository's current automated test script runs the Node worker test suite. This stage adds provider-boundary unit tests there; it does not add a full Next.js route integration harness.

## Verification status

The changes and tests were committed to `foundation/bootstrap`. GitHub Actions status must be checked for the latest commit before describing CI as passed. No live provider or Supabase integration is claimed.

# Stage 18 — AI Studio generation foundation

## User workflow
1. Open `/studio`.
2. Describe a browser-game idea (20–2,400 characters).
3. Select a genre and visual direction.
4. Generate a self-contained HTML prototype.
5. Preview it in a sandboxed iframe, inspect the HTML, or download the single-file draft.

## Provider configuration
The server route uses an OpenAI-compatible Chat Completions API. Configure these server-only environment variables:
- `AI_GATEWAY_BASE_URL`: provider API base URL, for example `https://api.openai.com/v1`.
- `AI_GATEWAY_API_KEY`: provider secret key.
- `AI_GATEWAY_MODEL`: model identifier supported by that provider.

Do not expose provider credentials in browser code or variables beginning with `NEXT_PUBLIC_`. The configured model/provider must support JSON-object response format. Provider credentials and billing are external; this repository does not create an AI provider account or API key.

## API boundary
- `POST /api/ai/generate` requires a valid signed-in Supabase user and same-origin request.
- Prompt length is bounded; output is size-bounded and checked for a small single-document HTML format.
- The route returns only title, description, and generated HTML.
- Provider calls have a 55-second timeout.
- No AI API key is sent to the client.

## Preview boundary
- Preview iframe uses `sandbox="allow-scripts"` without `allow-same-origin`.
- A restrictive in-document CSP denies network connections, external assets, forms, frames, and base URL changes.
- The generated code is untrusted. Validation is a format filter, not a guarantee that code is harmless.
- Review generated code before downloading or uploading. The downloaded HTML is not automatically published.

## Current limitations
- Single-file HTML output only; no multi-file ZIP generation.
- No project persistence or AI edit/revision conversation yet.
- No server-enforced free/paid quotas, usage ledger, abuse throttling, or billing integration yet. Add durable per-account rate and cost controls before enabling broad public access.
- No provider fallback or background job queue.
- AI Studio returns an error until the server-side provider settings are configured.
- Generated game quality and browser compatibility can vary by model.

## Production follow-up
Before public launch, add durable per-account quotas and abuse controls, provider spend ceilings, request auditing without storing sensitive prompt data unnecessarily, automated HTML tests, and a trusted conversion path from generated draft to the existing validated upload/publish pipeline.

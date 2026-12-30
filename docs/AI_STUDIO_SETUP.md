# AI Studio setup and current implementation

## User workflow

1. Open `/studio`.
2. Describe a browser-game idea and choose a genre/visual direction.
3. Generate a self-contained browser-game draft.
4. Preview and edit the draft, then save work in the AI Studio project workspace.
5. Use project files, version history, and AI file assistance where available.

## Implemented application capabilities

The current development branch includes:

- Single-file game generation through `POST /api/ai/generate`.
- AI-assisted editing through `POST /api/ai/edit`.
- File explain/diagnose/fix assistance through `POST /api/ai/file-assist`.
- Authenticated project and version APIs, including multi-file project data.
- Server-side Free/Paid plan quota checks through migration `0016_ai_plans_and_quotas.sql`.
- Free/Paid limits currently seeded in the migration: 20/500 AI requests per month, 3/50 projects, and 7,000/12,000 maximum output tokens respectively.

The limits are database defaults and can be changed by editing the migration/plan configuration for a new deployment. The application code does not itself activate a paid subscription.

## Provider configuration

The server routes use an OpenAI-compatible Chat Completions API. Configure these server-only environment variables:

- `AI_GATEWAY_BASE_URL`: provider API base URL, for example `https://api.openai.com/v1`.
- `AI_GATEWAY_API_KEY`: provider secret key.
- `AI_GATEWAY_MODEL`: model identifier supported by that provider.
- `AI_GATEWAY_MODEL_PAID`: optional stronger model for PAID plan users.

The configured provider/model must support the request format used by the application. Never expose provider credentials in browser code or variables beginning with `NEXT_PUBLIC_`. Provider account, credentials, usage billing, and spend limits are external setup; this repository does not create them.

## Access and safety boundaries

- AI routes require an authenticated Supabase user and same-origin requests.
- Prompt/file/output sizes are bounded and provider calls have a timeout.
- AI requests consume a server-enforced monthly quota before contacting the provider.
- Generated HTML is untrusted. Format checks and sandboxed preview reduce risk but do not prove that arbitrary generated code is harmless.
- Review generated code before downloading or publishing it.

## Not yet verified as live

- A real AI provider has not been configured or tested by repository CI.
- Supabase migrations must be applied to the dedicated platform project before project persistence and quotas can work.
- Paid-plan activation requires trusted server-side subscription provisioning, such as a future payment webhook.
- End-to-end browser tests for generation, editing, multi-file saves, and quota exhaustion are still required.

See `docs/STAGE_30_AUDIT.md` for the full integration and release audit.

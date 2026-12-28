# Stage 11 — Isolated game runtime deployment

## Architecture

1. The creator uploads a ZIP to the private Supabase `game-builds` bucket.
2. The trusted validation worker marks the archive `VALIDATED` and stores its SHA-256.
3. `workers/publish-runtime-build.mjs` re-downloads the private ZIP, verifies its checksum, re-checks paths, entry types, expanded sizes, compression ratio and root `index.html`, then streams each file into a dedicated Cloudflare R2 bucket under `<game-id>/<sha256>/`.
4. A Cloudflare Worker serves only R2 objects addressed by a signed, short-lived preview token. It runs on a separate HTTPS origin.
5. The Next.js preview API verifies the signed-in creator owns the game and that the build is validated and deployed, then issues a five-minute HMAC token.
6. The creator preview page embeds the returned URL using the restrictive sandboxed iframe from Stage 9.

## Setup

### Database
Apply migrations 0001 through 0007 in order to the dedicated platform Supabase project. Migration 0007 adds private runtime readiness/error fields.

### Cloudflare runtime
- Create a dedicated R2 bucket for game files.
- Set `bucket_name` in `workers/game-runtime/wrangler.toml`.
- Set `PLATFORM_ORIGIN` to the exact production platform origin.
- Provision a separate registrable domain for the game runtime. Do not use the main platform domain or a domain that receives platform authentication cookies.
- Configure that custom domain for the Worker in Cloudflare; do not enable a shared `workers.dev` preview as the production game origin.
- Add the Worker secret `GAME_RUNTIME_SIGNING_SECRET` using Wrangler secrets. Use the exact same high-entropy secret in the Next.js server environment. Never prefix it with `NEXT_PUBLIC_`.

### Server environment
Add the following secrets to the isolated deployment worker environment:
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `R2_ACCOUNT_ID`
- `R2_BUCKET_NAME`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`

Add to the Next.js server environment:
- `GAME_RUNTIME_SIGNING_SECRET` (same secret as the runtime Worker)
- `NEXT_PUBLIC_GAME_RUNTIME_ORIGIN` (the dedicated HTTPS runtime origin)

The R2 credentials should be scoped to the one runtime bucket. Never place any server secret in browser code or commit real credentials.

## Commands

Install dependencies with `npm install`. After configuring the server secrets, deploy one validated build with:

```bash
npm run worker:publish-runtime -- <game-uuid>
```

Deploy the runtime Worker from its directory with Wrangler after reviewing the bucket binding and production origin configuration.

## Security properties
- ZIP entries are streamed; the extraction worker does not execute uploaded code.
- Absolute paths, traversal, backslashes, duplicate paths, symlinks, special files, encrypted entries, unsupported compression, excessive entry counts, large expanded files, large total expanded size and extreme compression ratios are rejected.
- The ZIP checksum is re-computed before deployment and must match the validation record.
- R2 object keys are immutable per game ID and build hash.
- Preview tokens are HMAC-signed, expire after five minutes, and are scoped to one game and build hash.
- The runtime Worker serves only GET/HEAD requests and never exposes bucket listing or write operations.
- Runtime responses use `nosniff`, no-referrer, a restrictive CSP and no-store caching.
- Creator HTML remains inside an iframe sandbox without `allow-same-origin`, popups, forms, downloads or top navigation.

## Current limitations
This repository now contains the runtime deployment and serving code, but no Cloudflare account resources, R2 bucket, custom domain, secrets, or Supabase migrations have been provisioned automatically. The runtime is not live until those external setup steps are completed and a validated game build is deployed. The current preview endpoint is creator-owner-only; public player launch is a later stage.

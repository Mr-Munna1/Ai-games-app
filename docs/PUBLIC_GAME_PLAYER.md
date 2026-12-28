# Stage 12 — Public game player

## Included
- Public launch API for published games whose runtime deployment is ready.
- Supabase security-definer RPC returns only a game ID and immutable build checksum for a published, runtime-ready slug.
- HMAC-signed, five-minute game token generated server-side.
- Reuses the trusted runtime origin and sandboxed iframe boundary.
- Aggregate play counter on the games table and public catalog view.
- Mobile-responsive launch/player controls.

## Apply
Apply migrations 0001–0008 in order to the dedicated platform Supabase project. Migration 0008 adds the public runtime lookup and aggregate play counter.

## Runtime requirements
The Cloudflare R2 bucket, dedicated runtime domain, Worker secret, Next.js signing secret, and runtime origin must already be configured as described in `GAME_RUNTIME_DEPLOYMENT.md`. The game must have a published status and `runtime_ready_at` set by the trusted deployment worker.

## Security
- Public launch never accepts a game ID, storage key, URL, or checksum from the browser.
- Slug is validated; the database function only returns the immutable build hash for a published and runtime-ready game.
- Token is signed server-side and expires after five minutes.
- The game remains in the separate-origin sandboxed iframe; platform cookies and APIs are not granted to it.
- Public catalog exposes only listing fields and aggregate play count.

## Not included yet
- Individual play history and user profiles linked to plays.
- Ratings, reviews, reporting, moderation workflows.
- Gamepad/touch input adapters. Uploaded games must implement their own responsive controls.
- Automated runtime provisioning, CDN analytics, or production load testing.
- Public launch is unavailable until external Cloudflare and Supabase setup is complete.

# Stage 9 — Isolated runtime and preview boundary

## Included in this stage
- `src/components/secure-game-frame.tsx`: reusable iframe boundary that accepts only HTTPS preview URLs from the exact configured runtime origin.
- `src/app/creator/preview/page.tsx`: creator-facing preview status page. It intentionally does not launch games yet.
- The iframe uses a restrictive sandbox: `allow-scripts allow-pointer-lock`. It does not grant same-origin, popups, forms, downloads, or top navigation. Fullscreen is explicitly permitted.
- The component sets `referrerPolicy="no-referrer"` and lazy-loads the iframe.
- `NEXT_PUBLIC_GAME_RUNTIME_ORIGIN` documents the one trusted runtime origin. It must be a separately hosted origin, not a path or subdomain sharing platform authentication cookies.

## Runtime origin configuration
Set `NEXT_PUBLIC_GAME_RUNTIME_ORIGIN` to the exact HTTPS origin dedicated to untrusted game content, for example `https://play.example-game-domain.com`. The example is illustrative; provision and control your own domain before setting it.

Do not point this variable at the main platform domain, a user-controlled host, or a generic shared hosting origin. Avoid cookies and authentication credentials on the runtime domain. Use a separate registrable domain where practical, not merely a sibling subdomain that may share broad cookies.

## Required next backend work before previews can launch
1. A trusted processing service must extract validated ZIPs into a per-game, immutable directory in private/object storage. It must reject unsafe paths, links, special files, and enforce file-count, per-file, and total expanded-size limits during extraction.
2. Publish only static assets to the isolated runtime origin. Do not proxy creator HTML through the authenticated Next.js origin.
3. Create an authenticated server endpoint that checks game ownership and status, then issues a short-lived, single-purpose preview URL/token. Do not expose the Supabase service-role key or storage credentials to the browser.
4. Runtime host must validate preview token and game path; token should be short-lived and scoped to one game/build. Do not put long-lived secrets in query strings.
5. Configure runtime-host response headers: restrictive CSP, `X-Content-Type-Options: nosniff`, no cookies, no platform CORS permissions, and no service-worker registration unless separately designed and reviewed.
6. Keep the iframe sandbox restrictive. Never add `allow-same-origin` to creator-controlled HTML. Never allow top navigation, popups, downloads, or forms by default.
7. If parent/iframe messaging is later added, use exact origin checks and a strict message schema; never use wildcard target origins for sensitive data.

## Important status
This is a security boundary and UI scaffold, not a deployed runtime. No archive extraction, signed preview URL endpoint, runtime hosting, or actual game execution is connected yet. The preview page clearly reports that status. The admin control panel remains a separate application.

# Stage 51 — Immutable game build manifest

## Implemented

- Added a signed runtime manifest endpoint at `/manifest/{token}/{gameId}`.
- The existing short-lived HMAC token is verified and scoped to one game and one immutable SHA-256 build, just like asset requests.
- The endpoint lists up to 1,000 objects under that exact build prefix and returns each relative path, byte size, and ETag.
- The response is explicitly non-cacheable and marks whether the R2 listing was truncated.
- Added a worker test proving that objects from another build are not exposed.

## Download/cache integration status

This is the server-side inventory foundation, not the complete automatic download/cache feature. The player still needs a same-origin delivery path and a persistent client cache before it can safely download every asset, verify the build, and launch offline. The current cross-origin iframe cannot read a platform-origin Cache Storage entry directly, and the runtime currently marks individual assets `no-store`; those constraints must be addressed in the next implementation slice rather than claiming offline play works today.

## Deployment requirements

The deployed runtime needs an R2 binding that supports `list` as well as `get`. The endpoint is protected by the same `GAME_RUNTIME_SIGNING_SECRET` and platform-origin policy as the preview route.

## Verification

Run `npm test` and the full GitHub Actions workflow. A passing worker test does not by itself prove a production R2 deployment or offline launch on Android.

## Launch preflight integration

- The launch API now returns the signed manifest URL alongside the preview URL, game ID, and immutable build SHA-256.
- The public player fetches the manifest with `no-store` before opening the iframe.
- The client rejects mismatched game/build IDs, truncated or empty manifests, duplicate/unsafe paths, invalid sizes, and builds without `index.html`.
- The player displays the verified file count and total declared bytes after preflight.

This is a manifest integrity/preflight check only. It does **not** download game assets, persist them on the device, resume downloads, or provide offline launch. Those require a same-origin delivery/cache design and a separate download integration stage.

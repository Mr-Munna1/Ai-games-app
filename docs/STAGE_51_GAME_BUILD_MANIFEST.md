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

## Stage 52 — automatic download and persistent cache

- Added a same-origin asset proxy. Game HTML and its relative asset requests now use the platform origin while the isolated runtime still verifies the short-lived signed token.
- Added a service worker that stores successful game asset responses in Cache Storage under an immutable game ID + build SHA-256 cache key.
- The player registers the service worker, validates the signed manifest, downloads the build assets with bounded concurrency and retry, and opens the local same-origin cached route only after every listed file has been fetched successfully.
- Download progress reports completed files and declared bytes. Replaying the same build reuses the persistent cache; a new build gets a different cache and the old cache for that game is pruned after successful download.
- This cache is persistent browser/WebView storage and may still be evicted by the operating system or browser. It is not a guaranteed Android Filesystem archive.
- Offline relaunch from a cold app start is not yet claimed: the platform page and a fresh launch authorization still depend on the deployed web/API being reachable. A later stage must add a durable offline game library/launch record and test real Android WebView behavior.

## Stage 53 — downloaded asset integrity checks

- Each downloaded asset is now checked against the signed manifest's declared byte size and ETag before the player is allowed to launch the game.
- A cached entry that fails either check is deleted so a later attempt can fetch it again.
- The same checks apply when an asset is served from the existing Cache Storage entry, preventing a stale or partial cached response from silently being treated as a complete download.
- ETag and size checks are consistency checks, not a substitute for a cryptographic per-file digest. The immutable build SHA-256 remains the build identity; a future manifest format can include per-file SHA-256 values for stronger client-side verification.
- CI and real-device testing are required before treating this stage as production-verified. Cache Storage can still be evicted, and cold-start offline launch is still not implemented.

## Stage 54 — offline game library and app-shell cache

- Added an Offline library page that lists game builds fully downloaded on the current browser/device.
- After a full successful download, the player saves the game ID, immutable build SHA-256, title, slug, and launch token in the device's local storage.
- The library can launch the saved build through the same-origin asset route, and users can remove entries from the local list.
- The service worker now caches the offline-library navigation response and Next.js static chunks after they have been visited/fetched online, allowing a later offline visit when those entries remain cached.
- Added the library to the platform navigation.
- This is an offline-access foundation, not a guarantee: the library page must be opened once online, the service worker must control the page, and the browser must retain the cached page, static chunks, and game assets. Browser storage can be evicted or cleared. A fresh install, first visit, or missing cached chunk still requires connectivity.
- The launch token is short-lived, but the service worker serves already-cached game assets before attempting the network. Any missing asset after token expiry will fail offline and require a new online download.
- Android WebView cold-start, process-restart, storage eviction, and airplane-mode behavior still need real-device testing. Do not advertise universal offline play until those tests pass.

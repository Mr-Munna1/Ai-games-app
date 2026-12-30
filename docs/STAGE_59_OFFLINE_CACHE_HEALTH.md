# Stage 59 — Offline cache health recheck

## Implemented

- The Offline game library now verifies the actual byte length of every cached asset by reading a cloned cached response body.
- This closes a gap on browsers or storage implementations that omit the `content-length` response header: a missing header is no longer treated as sufficient evidence that the cached file has the expected size.
- The existing manifest checks remain in place: safe and unique paths, declared sizes, ETags, and the required `index.html` entry point.
- Added a **Recheck downloaded games** action so users can run the full cache-health check again after storage cleanup, device changes, or an interrupted session.

## Verification

- CI must pass lint, typecheck, worker tests, release checks, and the production build.
- On a browser, download a game, open Offline game library, and run the recheck action. A complete build should remain playable.
- Remove or truncate a cached asset in browser developer tools and recheck. The build should be marked unavailable.
- Test on a physical Android device and Android WebView before claiming device-level reliability.

## Limitations

- Reading cached payloads during a recheck uses additional time and memory, especially for large games.
- The check verifies byte length and ETag metadata; it does not independently recompute SHA-256 for every cached asset.
- Browser or operating-system storage cleanup can still evict data. A missing/corrupt build must be downloaded again while online.
- Real Android device and airplane-mode tests remain outstanding.

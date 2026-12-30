# Stage 60 — Offline storage manager

## Implemented

- The Offline game library measures each saved game's cached entries and displays an approximate byte total and entry count.
- Added a storage-usage refresh action using the browser's Storage Estimate API when available.
- Removing a game now asks for confirmation and identifies the approximate cached size before deletion.
- After removal, the library updates its local game list and refreshes the browser storage estimate.
- Cache deletion is guarded for browsers without Cache Storage support.

## Verification

- CI must pass lint, typecheck, worker tests, release checks, and the production build.
- Download multiple games and confirm each card displays its own approximate cache usage.
- Refresh storage usage and confirm the browser-reported estimate updates.
- Remove one game after confirmation and verify other game caches remain playable.
- Cancel the confirmation and verify no game data is deleted.
- Repeat on physical Android devices and supported WebViews.

## Limitations

- Per-game usage is measured by reading cached response bodies, so it can take time and memory for large games.
- Browser-reported storage usage is approximate and includes other origin data, not just this app's games.
- Cache deletion and storage estimates depend on browser support; operating-system cleanup can still evict data.
- This is not native Android storage management and does not provide background cleanup.

# Stage 55 — Complete offline cache verification

## Implemented

- The automatic game download now stores the validated build manifest inside the same immutable Cache Storage namespace as the game assets.
- The Offline game library reads that cached manifest and checks every listed file before enabling Play.
- The library rejects missing files, unsafe or duplicate paths, malformed sizes, absent ETags, and cached ETag mismatches.
- The entry file must be present in the manifest. A partial cache is shown as unavailable and the user is directed to download the game again while online.
- The saved manifest is scoped by game ID and immutable build SHA-256, so it cannot be confused with a different published build.

## Verification

- Web CI must pass lint, TypeScript, worker tests, release structure checks, and the production build.
- Verify a complete download appears as available in the Offline game library.
- Delete one cached asset in browser developer tools and confirm the library marks the build unavailable.
- Confirm a new build receives a separate cache and the old build is not selected for launch.

## Limitations

- This is a client-side completeness check using the signed manifest and cached ETags. It does not independently recompute cryptographic SHA-256 for every asset.
- Cache Storage can be evicted or cleared by the browser or operating system.
- Real Android WebView cold-start, process-restart, airplane-mode, and storage-eviction tests are still required. Do not claim universal offline availability until those tests pass.

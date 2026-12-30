# Stage 61 — Offline library scan coordination

- Prevents overlapping manual and initial offline-library integrity scans.
- Disables the recheck control while a scan is active and shows a clear in-progress label.
- Prevents a second scan from racing the first and replacing its results with stale cache status or size information.
- This is a client-side coordination guard; it does not change browser storage guarantees or replace Android WebView testing.

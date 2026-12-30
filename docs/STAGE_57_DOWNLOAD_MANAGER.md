# Stage 57 — Game download manager

## Implemented
- Download progress reports completed files and bytes.
- Asset requests use a shared AbortController so Pause and Cancel stop in-flight requests.
- Resume and Retry restart the verified manifest flow. The service-worker cache reuses already stored assets, so the app requests only assets not already cached.
- Each download attempt records a small status marker in localStorage (downloading, paused, cancelled, or failed). A fresh app session can start the game again; the launch flow revalidates the manifest and cached assets rather than trusting the old marker.
- Failed asset requests receive a bounded retry with a short delay.
- Downloads remain isolated to the selected game build cache.

## Important behavior
Pause is implemented as an abort-and-resume operation, not byte-range continuation inside a single HTTP response. The current asset that was in flight may need to be fetched again. Completed assets remain cached and are reused.
The queue is currently one active game download per player component; a cross-game background queue and native Android background transfer service are not included in this stage.
The download marker is recovery metadata, not a guarantee that the browser will preserve storage. Browser cache eviction can still require a fresh download.

## Verification
GitHub Actions Web CI runs lint, typecheck, and production build. Physical Android pause/resume, process-kill recovery, and low-storage testing still require device QA.

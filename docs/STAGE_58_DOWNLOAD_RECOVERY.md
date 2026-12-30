# Stage 58 — Interrupted download recovery

## Implemented
- The player checks the persisted download task marker when the game page mounts.
- If a matching game has a task marked downloading, paused, cancelled, or failed, the player displays an interrupted-download notice and a Resume download action.
- Resume requests a fresh launch authorization and manifest, validates the build, and reuses valid assets already present in that build's Cache Storage.
- When one worker fails unexpectedly, the remaining active asset requests are aborted to avoid continuing unnecessary transfers after the overall download has failed.
- Successful completion clears the recovery marker.

## Limits
- Recovery is offered when the user returns to the same game page; it does not silently start network transfers in the background.
- The marker is local to the browser profile. Clearing site data or cache can remove it.
- Native Android background downloads and cross-device queue synchronization are not included.
- Device-level process-kill and offline recovery tests remain necessary.

## Verification
Check the GitHub Actions lint, typecheck, and production build result for the commit containing this stage. Browser and physical Android QA are separate.

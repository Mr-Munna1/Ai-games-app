# AI Games Platform

A creator-first gaming platform for AI-assisted game creation, manual game publishing, discovery, and play.

> The public product name is not finalized. This repository uses a temporary technical project name.

## Current foundation
- Next.js App Router + React + TypeScript
- Responsive web workspace
- Supabase Auth integration code for email/password accounts
- PostgreSQL account schema and Supabase Auth synchronization migrations
- Planned Android delivery using Capacitor after the web foundation

## Product principles
- AI game creation and manual game uploads are both first-class workflows.
- Free and paid AI Studio access will be supported.
- Uploaded games are untrusted and must run in an isolated, sandboxed environment.
- The admin control panel is a separate application and repository, not part of the main app.

## Local development
Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Checks
```bash
npm run lint
npm run typecheck
npm run build
```

## Documentation
- [Product scope](docs/PRODUCT_SCOPE.md)
- [Initial architecture](docs/ARCHITECTURE.md)
- [Database foundation](docs/DATABASE_FOUNDATION.md)
- [Authentication plan](docs/AUTHENTICATION_PLAN.md)
- [Account synchronization and RLS](docs/ACCOUNT_SYNC_AND_RLS.md)
- [Profile management](docs/PROFILE_MANAGEMENT.md)
- [Game upload intake](docs/GAME_UPLOAD_INTAKE.md)
- [Game build validation](docs/GAME_BUILD_VALIDATION.md)
- [Isolated game runtime](docs/ISOLATED_GAME_RUNTIME.md)
- [Game publishing](docs/GAME_PUBLISHING.md)
- [Isolated runtime deployment](docs/GAME_RUNTIME_DEPLOYMENT.md)
- [Public game player](docs/PUBLIC_GAME_PLAYER.md)
- [Game discovery](docs/GAME_DISCOVERY.md)
- [Creator profiles](docs/CREATOR_PROFILES.md)
- [Community interactions](docs/COMMUNITY_INTERACTIONS.md)
- [Notifications and player activity](docs/NOTIFICATIONS_AND_ACTIVITY.md)
- [Creator analytics](docs/CREATOR_ANALYTICS.md)
- [AI Studio setup](docs/AI_STUDIO_SETUP.md)
- [AI Studio project workspace](docs/AI_STUDIO_PROJECT_WORKSPACE.md)
- [AI Studio multi-file projects](docs/AI_STUDIO_MULTIFILE_PROJECTS.md)

## Stage tracking
- Stage 0: project foundation
- Stage 1: responsive platform workspace UI
- Stage 2: account access preview UI
- Stage 3: PostgreSQL account schema foundation
- Stage 4: Supabase Auth integration code
- Stage 5: Auth-to-account synchronization and RLS migration
- Stage 6: Profile management UI and username database migration
- Stage 7: Private browser-game ZIP upload intake and owner-scoped storage policies
- Stage 8: Trusted ZIP validation worker and validation metadata
- Stage 9: Isolated runtime iframe boundary and creator preview status page
- Stage 10: Owner-controlled publishing workflow, safe public catalog view, and public game detail pages
- Stage 11: R2 runtime deployment worker, signed preview tokens, and isolated Cloudflare game-serving Worker
- Stage 12: public game launch API, sandboxed player UI, and aggregate play counts
- Stage 13: live catalog search, dynamic genre filters, popular/recent sorting, and locally saved games
- Stage 14: public creator profiles, creator portfolios, aggregate creator stats, and creator attribution on game pages
- Stage 15: creator follows, moderated game ratings/reviews, helpful votes, and content reporting
- Stage 16: in-app notifications, notification preferences, and private recently played history
- Stage 17: private creator analytics, daily launch trends, and per-game performance
- Stage 18: authenticated AI game generation gateway, sandboxed HTML preview, and downloadable single-file drafts
- Stage 19: saved AI Studio projects, AI-assisted game edits, and immutable version history
- Stage 20: multi-file AI Studio editor, asset imports, sandboxed preview, and ZIP export
- Stage 21: selected-file AI explanation, bug analysis, and targeted fixes
- Stage 22: reusable browser-game templates and visual asset library with image/audio previews, rename, and delete
- Stage 23: pre-export game build checks, local asset reference validation, and error-gated ZIP export
- Stage 57: in-player download progress, pause/cancel, resume/retry, bounded asset retries, and persisted task status
- Stage 58: interrupted-download detection on return to a game page, resume prompt, manifest revalidation, and cache reuse

## Deployment status
Authentication and database features require a separately configured Supabase project, allowed redirect URLs, email settings and environment variables. Database migrations must be applied in order (0001–0014) for the current account, publishing, runtime, creator-profile, and community schema. Stage 13 discovery requires the public catalog view from migration 0008. Stage 14 creator profiles require migration 0009; Stage 15 community interactions require migration 0010 and a separate trusted moderation workflow. Stage 16 notifications and player activity require migration 0011. Stage 17 creator analytics require migration 0012. Stage 19 AI Studio projects require migration 0013. Stage 20 multi-file projects require migration 0014. Repository code alone does not mean the remote database or live sign-in flow is configured.


### Stage 21 — Advanced AI Studio
- Selected-file AI explanation, static bug analysis, and targeted file fixes.
- Fixes modify only the selected source file; save to record the change in project version history.
- Provider-backed API is authenticated, same-origin checked, server-secret only, and applies source/path/size limits.
- Diagnostics are AI-assisted static review, not execution or guaranteed bug detection. Full IDE syntax tooling and automated tests remain future work.
- See `docs/AI_STUDIO_MULTIFILE_PROJECTS.md` for details.


### Stage 22 — Game templates and visual asset manager
- Three starter templates: platformer, matching puzzle, and arcade dodging.
- Visual asset library groups imported image/audio files separately from source files.
- Image and audio previews, asset rename and delete controls.
- Templates load into the existing multi-file editor and can be customized, previewed, saved, and exported.
- Asset references in source code may need manual updates after renaming. Existing 40-file / 1 MiB-per-asset / 2 MiB serialized project limits remain.


### Stage 23 — Game build validator and testing lab
- Static pre-export checks for entry point, safe paths, duplicate paths, file and content limits, imported asset data URLs, and missing local references.
- Errors block ZIP export; external URL and inline event-handler findings are warnings.
- Checks are not a browser execution or compilation environment and do not replace server-side ZIP validation.


### Stage 24 — Manual game play-testing
- Added a seven-point manual QA checklist for startup, controls, mobile layout, gameplay loop, replay, assets and obvious runtime errors.
- Creators can record Pass or Fail for each check, view progress, and reset the checklist.
- Results are session-only and are not saved to the database or treated as automated certification.

 
### Stage 25 — Responsive preview viewports
- Added desktop, tablet and mobile viewport presets to the AI Studio live preview.
- Viewport presets change the preview frame layout only; they do not emulate a physical device or replace real-device testing.

### Stage 26 — Preview controls
- Added a reload action that restarts the sandboxed preview iframe and a browser fullscreen action for focused play-testing.
- Fullscreen availability depends on browser/device support. The preview remains sandboxed and does not receive platform account access.

### Stage 27 — Engine web builds and automatic processing
- The isolated runtime now sends the headers that engine web exports (Unity, Godot) need, including pre-compressed Unity files.
- Upload limits: 200 MB ZIP, 150 MB per file, 500 MB expanded. Apply migration 0015. Supabase Free projects still cap uploads at 50 MB.
- `npm run worker:process` validates and deploys new uploads automatically. It must run on a trusted server with the worker secrets; redeploy the runtime Worker after this change.
- Not yet tested with a real Unity or Godot build. Godot threaded exports are not supported, and browser storage (saved progress) is unavailable inside the sandbox.

### Stage 28 — AI Studio plans and quotas
- FREE: 20 AI requests per month and 3 saved projects. PAID: 500 and 50. Edit `ai_plan_limits` to change them.
- Limits are enforced in the database (migration 0016). A request counts even if the AI provider fails.
- No payment provider is connected. To grant PAID, insert a row into `ai_subscriptions` with trusted server access.
- Migration 0016 has not yet been run against a live Supabase project.

### Stage 29 — Android shell
- Capacitor configuration and a GitHub Actions debug APK build. See [Android build](docs/ANDROID_BUILD.md).


### Stage 49 — Android app integration and test workflow
- Hardened Capacitor APP_URL validation: HTTPS only, without credentials, query parameters, or fragments.
- Android debug workflow installs dependencies, runs worker regression tests, creates and syncs the Capacitor Android platform, verifies the APK output, and uploads the debug APK artifact.
- If the GitHub Actions repository variable APP_URL is absent, the debug shell displays the bundled offline fallback page.
- Android native project files are generated in CI and are not committed. Debug build is not a signed Play Store release.
- See [Stage 49 Android integration and testing](docs/STAGE_49_ANDROID_APP_INTEGRATION_TESTING.md).


### Stage 50 — Full platform QA and release preparation
- Added a repeatable repository release gate for required files, npm validation scripts, and database migration files 0001–0018.
- Web CI runs the repository release gate before the production build.
- Added an external production checklist covering Supabase/RLS, Cloudflare runtime, AI and paid-plan provisioning, web deployment, Android device QA, signing, and store readiness.
- This stage does not claim production readiness; live services, payment integration, signed release artifacts, and real-device checks remain external release blockers.
- See [Stage 50 release preparation](docs/STAGE_50_FULL_PLATFORM_QA_RELEASE_PREPARATION.md).


### Stage 51 — Immutable game build manifest
- Added a signed, build-scoped runtime manifest and preflight validation for game asset inventory.
- The player checks manifest identity, safe paths, file count, sizes, and entry-point presence before download.

### Stage 52 — Automatic download and persistent cache
- Game assets download automatically before play with bounded concurrency and retry.
- Same-build assets are reused from Cache Storage; new immutable builds use separate cache namespaces.

### Stage 53 — Downloaded asset consistency checks
- Downloaded and cached assets are checked against manifest-declared byte sizes and ETags.
- Failed cache entries are deleted rather than treated as valid downloads.

### Stage 54 — Offline game library and app-shell cache
- Added a device-local Offline game library and cached navigation/static chunks.
- Offline access remains dependent on the browser retaining the app shell and complete game cache.

### Stage 55 — Complete offline cache verification
- The validated manifest is stored alongside each immutable game cache.
- The Offline game library checks every manifest-listed asset and its ETag before enabling Play.
- Missing or mismatched files are marked unavailable and must be downloaded again online.
- See [Stage 55 offline cache integrity](docs/STAGE_55_OFFLINE_CACHE_INTEGRITY.md).

### Stage 56 — Android storage reliability and recovery
- Game downloads request persistent browser storage where supported and check the reported available quota before starting.
- The Offline game library displays approximate storage usage and persistence status.
- Persistent storage is best-effort; Android WebView and real-device restart/offline QA remain required.
- See [Stage 56 Android storage reliability](docs/STAGE_56_ANDROID_STORAGE_RELIABILITY.md).

### Stage 57 — Game download manager
- Added download progress, pause/cancel, bounded retry, and cache reuse on resume/retry.
- See [Stage 57 download manager](docs/STAGE_57_DOWNLOAD_MANAGER.md).

### Stage 58 — Interrupted download recovery
- The player detects interrupted download state and offers a recovery action that requests fresh launch authorization and revalidates the build manifest.
- See [Stage 58 download recovery](docs/STAGE_58_DOWNLOAD_RECOVERY.md).

### Stage 59 — Offline cache health recheck
- The Offline game library checks actual cached payload byte lengths as well as manifest paths and ETags, including when `content-length` is absent.
- Added a manual recheck action for downloaded games.
- See [Stage 59 offline cache health](docs/STAGE_59_OFFLINE_CACHE_HEALTH.md).


### Stage 60 — Offline storage manager
- Shows approximate per-game cached size and entry count.
- Adds storage-usage refresh and confirmed per-game cache removal, followed by a storage estimate refresh.
- See [Stage 60 offline storage manager](docs/STAGE_60_OFFLINE_STORAGE_MANAGER.md).

### Stage 61 — Offline library scan coordination
- Prevents overlapping integrity scans from racing and publishing stale cache results.
- Shows a disabled in-progress state while downloaded games are being rechecked.
- See `docs/STAGE_61_OFFLINE_SCAN_COORDINATION.md`.

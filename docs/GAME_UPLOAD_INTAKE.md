# Stage 7 — Game upload intake

## Included
- Authenticated creator upload page at /creator/upload.
- Browser-ready ZIP upload form with title, description and genre metadata.
- Client-side limits: ZIP extension and maximum 200 MB.
- Private Supabase Storage bucket named game-builds.
- Game metadata table with owner-scoped row-level security.
- Column-level grants prevent normal creator sessions from changing owner, upload key, file size or workflow status.
- Storage object policies restrict upload, read and delete access to the authenticated user's own folder.
- Uploads are stored privately and are not executed, publicly served, or marked published.

## Apply migration
In the dedicated platform Supabase project, apply in order:
1. database/migrations/0001_account_foundation.sql
2. database/migrations/0002_supabase_auth_sync_and_rls.sql
3. database/migrations/0003_profile_management.sql
4. database/migrations/0004_game_upload_intake.sql

Do not apply to the CastDoo project. Never put a service-role key in browser code or repository files.

## ZIP contract
- One .zip archive, maximum 200 MB.
- The expected entry file is index.html at the archive root.
- This stage checks extension and size only. It does not inspect ZIP paths, decompress files, validate index.html, scan malware, or execute uploaded content.
- The upload remains in a private bucket. No public URL or iframe is generated.

## Required next backend work before public launch
- Add a trusted background worker to inspect archive paths, reject traversal and symlink entries, enforce decompressed-size/file-count limits, validate the entry point and process the archive.
- Run any preview only on an isolated origin with a restrictive sandboxed iframe and CSP; never expose platform auth cookies, tokens or privileged APIs to game content.
- Add moderation/review and an explicit publish transition controlled by trusted server-side code.
- Add cleanup for abandoned uploads and a creator-owned delete workflow.
- Add server-side MIME/content inspection; browser-provided MIME types are untrusted.

## Verification checklist
- Apply migrations 0001–0004 in order.
- Configure the platform Supabase URL and publishable key.
- Test signed-out upload rejection.
- Test a valid ZIP upload and confirm a games row is created with UPLOADED status.
- Confirm the Storage bucket is private and another user cannot read or upload into the owner's folder.
- Confirm client sessions cannot set status to PUBLISHED or alter owner_id/storage key.
- Test oversized and non-ZIP file rejection.
- Run npm run lint, npm run typecheck and npm run build.

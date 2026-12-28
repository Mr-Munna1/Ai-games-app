# Stage 8 — ZIP validation worker

## Included
- Trusted Node.js worker at workers/validate-game-build.mjs.
- Downloads creator archives from private Supabase Storage using a server-only service-role key.
- Streams ZIP entries for integrity checking without extracting or executing game code.
- Rejects absolute paths, traversal segments, backslashes, symlinks, encrypted entries, duplicate paths, unsupported compression, too many files, oversized files, excessive total expansion and suspicious compression ratios.
- Requires root-level index.html.
- Records SHA-256 and VALIDATED or REJECTED status with a bounded error reason.
- Deletes its temporary working directory after processing.

## Apply migration
Apply migrations 0001–0004 first, then:
5. database/migrations/0005_game_build_validation.sql

## Worker environment and run
Use a trusted, isolated worker environment with Node.js 20.9+.
Required environment variables:
- NEXT_PUBLIC_SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY (server-side secret only; never commit or expose in browser code)

Run:
```bash
npm install
npm run worker:validate -- <game-uuid>
```
The game record must exist with status UPLOADED and the archive must be stored in the private game-builds bucket.

## Security boundaries
- This worker validates ZIP structure and streams entry contents; it does not extract, execute, render, or publish the game.
- Service-role credentials bypass RLS. Store them only in a dedicated worker secret manager and tightly restrict access.
- Processing is manually invoked. A durable queue, automatic retries, worker deployment and monitoring are not yet connected.
- VALIDATED does not mean approved or published. A later stage must extract in a constrained environment and preview on a separate origin with sandboxed iframe and restrictive CSP. Never serve untrusted game HTML from the authenticated platform origin.
- Browser MIME types and file extensions are not security validation.

## Verification checklist
- Apply migrations 0001–0005 in order and configure the dedicated platform Supabase project.
- Upload a valid ZIP with root index.html and run the worker for its game UUID.
- Confirm status becomes VALIDATED and SHA-256 is recorded.
- Test path traversal, symlink, duplicate entries, encrypted ZIP, missing index.html, excessive file count, expansion and compression ratio; confirm REJECTED.
- Confirm no archive contents are executed or publicly served during validation.

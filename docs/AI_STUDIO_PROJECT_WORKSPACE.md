# Stage 19 — AI Studio project workspace

## Included
- Authenticated saved project list (up to 50 recent projects).
- Save a generated HTML draft as a project.
- Save subsequent changes as immutable numbered versions.
- Open a saved project in the editor.
- Ask AI to modify the current single-file HTML game using a natural-language instruction.
- Restore an earlier version into the editor and save it as a new version.
- Download the current HTML draft.

## Database
Apply `database/migrations/0013_ai_studio_projects.sql` after migrations 0001–0012.

Tables:
- `ai_studio_projects`: current project state, owner, title, genre, HTML and current version.
- `ai_studio_project_versions`: immutable snapshots with version number, HTML, change note and timestamp.

The `save_ai_studio_project` function uses the authenticated Supabase user, checks ownership on updates, and creates the project snapshot in the same database transaction. Browser roles cannot directly insert or update either table. RLS limits reads to the owner.

## API routes
- `GET /api/ai/projects`: list current user's projects.
- `POST /api/ai/projects`: create or save a version through the database function.
- `GET /api/ai/projects/[id]/versions`: read the owner's recent version history.
- `POST /api/ai/edit`: authenticated AI edit request. Returns a revised HTML draft; it does not save automatically.

## AI edit safety boundary
- The existing server-side AI provider settings from Stage 18 are reused.
- The current HTML and requested edit are sent to the configured AI provider. Configure a provider whose data handling terms are appropriate for your use.
- The endpoint applies output size and single-file HTML format checks, and blocks common external-resource and network API patterns.
- These checks are not a complete security proof. Generated HTML remains untrusted and is previewed in a sandboxed iframe with a restrictive CSP.
- Review the result before downloading or submitting it to the existing game upload validation pipeline.

## Limits and follow-up
- One self-contained HTML file per project.
- Up to 50 projects are listed and up to 30 recent versions are displayed per project.
- No multi-file project assets, collaboration, automatic publishing, or cloud runtime deployment from AI Studio.
- No durable AI request quotas, per-plan free/paid limits, billing ledger, or provider cost ceiling yet. Add these before enabling broad public access.
- Project and version data are not backfilled from Stage 18 downloads; those drafts existed only in the user's browser session.

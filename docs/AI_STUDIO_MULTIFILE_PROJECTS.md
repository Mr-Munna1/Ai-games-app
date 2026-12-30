# Stage 20 — Multi-file AI Studio projects

## Included
- Project files stored as a private JSONB file map.
- File explorer and editable source pane for HTML, CSS, JavaScript and additional text/code files.
- Create new files in safe relative paths.
- Import image/audio assets (up to 1 MB each) as data-URL-backed asset entries.
- Sandboxed preview that assembles the HTML, CSS and JavaScript files.
- ZIP export with file paths preserved and data-URL assets decoded into binary files.
- Multi-file version snapshots and restore.
- AI edit flow continues to accept the assembled single-file preview and splits the returned game back into HTML/CSS/JavaScript files.

## Database
Apply `database/migrations/0014_ai_studio_multifile_projects.sql` after migrations 0001–0013.

The migration adds `current_files` to `ai_studio_projects` and `files` to `ai_studio_project_versions`. The new `save_ai_studio_project_files` RPC verifies the signed-in owner, checks file count/path/value constraints, and writes the current project plus its version snapshot atomically. Direct client writes remain revoked. Each file map is limited to 2 MiB serialized JSON and 40 entries.

The older Stage 19 single-file save RPC is retained for compatibility. Existing projects without a populated file map are converted in the editor from their stored HTML when opened.

## API behavior\n- `GET /api/ai/projects` returns metadata only.\n- `GET /api/ai/projects/[id]` loads one owner's project files.\n- `GET /api/ai/projects/[id]/versions` returns version metadata only.\n- `GET /api/ai/projects/[id]/versions/[versionId]` loads one snapshot when the owner selects Restore.\n- This avoids returning dozens of megabytes of file contents in the initial Studio page response.\n\n## Limits
- Up to 40 files per project.
- Serialized project file map: 2 MiB maximum.
- Imported image/audio: 1 MiB per file; overall file-map limit still applies.
- Project listing: latest 50 metadata-only rows; project file contents are fetched on demand.
- Version listing: latest 30 metadata-only rows; snapshot files are fetched only when a restore is requested.
- The file editor is a lightweight source editor, not a full IDE: no syntax highlighting, language server, terminal, package manager, build system or collaborative editing.
- Imported asset paths are resolved to data URLs in the preview. ZIP export restores the binary asset file under its `assets/` path.
- AI edits operate on the assembled game HTML and may not preserve complex file structures or asset references perfectly. Review the result and re-import/reconnect assets if needed.
- Multi-file projects are private drafts. They are not automatically deployed or published. Use the existing upload and validation workflow after exporting a build.
- The preview remains an untrusted sandbox and is not a substitute for server-side ZIP validation.

## Dependency
ZIP export uses `fflate`. Run `npm install` after pulling the change so the dependency is installed.


## Stage 21 — Advanced AI file assistance

The Studio now provides selected-file AI tasks: explain code, diagnose likely issues, and request a fix for the selected file. The file-assist API authenticates the Supabase user, checks same-origin requests, restricts file paths and supported source types, limits source and response sizes, and calls the configured server-side OpenAI-compatible gateway. Imported assets are not sent to the provider. Fix mode returns only the selected file content; other project files remain unchanged. The creator must review changes and save the project to create a version snapshot.

AI diagnostics are static model-assisted reviews, not execution, compilation, or guaranteed bug detection. The editor remains a lightweight textarea rather than a full IDE; syntax highlighting, language-server diagnostics, terminal/build tooling, and project-wide automated tests are not included. Provider configuration is still required. Generated and edited source remains untrusted and should be reviewed before export or publishing.


## Stage 22 — Templates and asset library

The Studio includes three local starter templates: a canvas platformer, a tile-matching puzzle, and an arcade dodging game. Selecting a template replaces the current unsaved editor contents after confirmation when the workspace is non-empty. Templates are starter code, not certified or production-ready games.

Imported image/audio files are grouped in an asset library, can be previewed in the editor, renamed, and deleted. Renaming an asset does not rewrite references inside HTML/CSS/JavaScript; update those references manually. Imported assets remain embedded as data URLs in the private project JSON file map and are decoded into files under `assets/` during ZIP export. Existing limits remain: 40 files, 1 MiB per imported asset, and 2 MiB serialized file map. Asset data is untrusted and remains subject to the existing sandbox preview and upload validation boundaries.


## Stage 23 — Game Build Validator & Testing Lab

The AI Studio runs client-side static pre-export checks for a root and non-empty `index.html`, safe relative paths, case-insensitive duplicate paths, the 40-file limit, the editor's 1.9 MB content budget, imported asset data-URL shape and 1 MiB asset limit, and local `src`, `href`, and CSS `url()` references. Missing local references and invalid project structure are errors and block ZIP export. External URLs and inline HTML event handlers are warnings.

These checks are a convenience layer, not a security boundary or a browser test suite. They do not parse or compile HTML/CSS/JavaScript, execute the game, guarantee runtime correctness, or replace server-side ZIP validation. The generated project remains untrusted; test it in the sandbox preview and use the existing server-side upload validation before publishing.


## Stage 24 — Manual game play-testing

The workbench includes a seven-point manual checklist covering game startup, core controls, mobile layout, the main gameplay loop, restart/replay, local asset loading, and obvious runtime errors. Each check can be marked Pass or Fail; progress and a failed-check warning are shown. Creators can reset the checklist at any time.

Checklist results are client-side session state only. They are not persisted, do not inspect the iframe automatically, and do not certify a build. Creators should test the sandboxed preview on the target devices and review browser-console errors themselves.


## Stage 25 — Responsive game preview viewports

The live preview now includes Desktop, Tablet, and Mobile viewport presets. Selecting a preset resizes the sandboxed iframe within a centered preview stage so creators can inspect responsive layouts at representative widths. The game still runs in the same restricted iframe sandbox; the presets do not emulate physical devices, browser engines, touch hardware, or real device performance. Always test on actual target devices before publishing.

 
## Stage 26 — Preview reload and fullscreen
The live preview toolbar includes a reload control that remounts the sandboxed iframe, useful after testing a game state, and a fullscreen control that uses the browser Fullscreen API on the preview stage. Browsers may restrict fullscreen behavior; the toolbar reports unsupported or failed requests. Reloading resets the current preview session. These controls do not add platform access to the iframe and do not replace manual device testing.

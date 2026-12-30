# Stage 10 — Game publishing

## Included
- Creator-owned game management page at `/creator/games`.
- Metadata editing for title, description and allowed genre.
- Publish action available only when the trusted validation worker has set status to `VALIDATED`.
- Unpublish action returns a published game to `VALIDATED`.
- Public catalog view `public.published_games` exposes only ID, slug, title, description, genre and publication timestamp.
- Public detail route at `/games/[slug]`.
- Explore page is being connected to the public catalog; sample showcase cards must not be mistaken for real community uploads.

## Security model
- Migration `0006_game_publishing.sql` adds publication metadata.
- Authenticated users retain column-level permission to edit only title, description and genre.
- Clients cannot write status, slug or published_at.
- `publish_game(UUID)` and `unpublish_game(UUID)` are SECURITY DEFINER functions with a fixed search_path. Both require `auth.uid()` and verify ownership.
- Publishing is rejected unless the game is already `VALIDATED` or is currently `PUBLISHED`.
- The public view excludes storage keys, owner IDs, validation errors, checksums and private processing fields.
- The underlying games table is not granted to anon; public reads use the restricted view.
- No admin panel or admin role is added to this application.

## Setup
Apply migrations 0001 through 0006 in order to the dedicated platform Supabase project. Then configure the existing Supabase URL and publishable key environment variables. This repository change does not apply migrations to a remote Supabase project automatically.

## Current limitation
A published game is a public catalog listing only. It cannot be launched yet. ZIP extraction, short-lived runtime authorization, separate-origin hosting, restrictive runtime CSP and runtime monitoring remain future work. Do not expose private ZIP storage URLs or embed uploaded builds on the platform origin.

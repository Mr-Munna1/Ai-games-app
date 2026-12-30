# Stage 46 — Creator Profiles & Game Publishing

## Implemented safeguards

This stage adds reusable domain helpers for creator-profile input and game publication boundaries.

- Profile updates accept only `display_name`, `bio`, `avatar_url`, and `website_url`.
- Text fields are trimmed and length-bounded; profile URLs must be credential-free HTTPS URLs.
- Public profile serialization uses an explicit allowlist and never spreads a database row, preventing private columns from leaking through this helper.
- Game ownership is checked against the authenticated creator ID and fails closed for missing or mismatched identities.
- Publishing requires a `VALIDATED` game and a 64-character SHA-256 build hash.
- Unpublishing is permitted only from `PUBLISHED` and returns the game to `VALIDATED`.

## Important integration boundary

These helpers are deliberately framework- and database-neutral. They do not, by themselves, add or modify Next.js routes, database schema, or row-level security policies. Route handlers must call the ownership check using the authenticated Supabase user, persist only normalized patches, and keep database updates conditional on both game ID and creator ID. Public profile routes must select only public columns. Live Supabase behavior and RLS enforcement require a configured project and separate integration tests.

No admin panel or admin role is introduced into the consumer app.

## Tests

Regression tests cover allowlisted profile updates, length and URL validation, public-field redaction, owner mismatch, publish preconditions, build-hash validation, and unpublish state transitions.

GitHub Actions and live Supabase checks must be verified separately; a commit alone does not mean CI or production integration passed.

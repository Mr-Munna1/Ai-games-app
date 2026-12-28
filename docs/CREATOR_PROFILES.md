# Stage 14 — Creator profiles and public portfolios

## Included
- Public creator profile route: `/creators/[username]`.
- Public profile directory view exposes username, display name, bio, published-game count, and aggregate launches only.
- Public creator game view joins published game presentation fields to public creator identity.
- Explore cards link to creator profiles.
- Public game detail pages show creator attribution and link to the profile.
- Private profiles and accounts without a public username are omitted from public creator views.
- Only ACTIVE accounts with public profiles and a valid username are included.

## Database
Apply `database/migrations/0009_public_creator_profiles.sql` after migrations 0001–0008.

The migration creates two limited views:
- `public_creator_profiles`
- `public_creator_games`

They intentionally do not expose email addresses, account UUIDs, auth identities, storage keys, build hashes, private upload metadata, or moderation/account status details. The views are granted to anon and authenticated read roles; no public write access is added.

## Privacy and scope
- A creator must set a username and keep Public profile enabled to appear.
- Disabling profile visibility removes the creator from these views and their games from the creator-attributed catalog view. The underlying public game catalog remains a separate view and should be reconciled with the platform's privacy policy before production.
- Aggregate counts are derived from published games only.
- This stage does not add follower relationships, direct messages, public activity feeds, reviews, or comments. Those require separate abuse controls, reporting and moderation workflows, rate limits, and privacy decisions before implementation.

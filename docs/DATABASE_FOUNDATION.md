# Stage 3 — Database & Account Data Foundation

## What is included
- PostgreSQL migration for users, public profile data, role grants, and external auth identity mapping.
- Case-insensitive unique email index, account lifecycle status, and timestamps.
- A user may hold both PLAYER and CREATOR roles.
- Admin roles are intentionally absent because the admin app is a separate security boundary.
- Example environment-variable template with no real credentials.

## Why credentials are not stored here
The identity provider has not been selected. This schema maps an external provider subject to an internal user ID. Password hashes, OAuth tokens, refresh tokens, and sessions must be managed by the chosen authentication provider. Do not build a custom password system or store plaintext passwords.

## Registration transaction
After a trusted server verifies the identity provider signup result, it should atomically:
1. Create the internal user record using the verified email.
2. Create the profile row.
3. Grant the PLAYER role.
4. Store the provider and provider-subject mapping.

CREATOR should be granted only through a server-authorized creator onboarding flow. Never accept roles from client form data.

## Local database setup
1. Provision a PostgreSQL database (PostgreSQL 15+ recommended).
2. Copy .env.example to .env.local and set DATABASE_URL locally.
3. Apply database/migrations/0001_account_foundation.sql using a trusted PostgreSQL migration runner or psql.
4. Keep database credentials server-only. Never prefix them with NEXT_PUBLIC_.

Example command:

    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/0001_account_foundation.sql

## Current limitations
This repository does not yet connect to a live database. No database host, credentials, migration runner, or authentication provider has been configured. The migration is a versioned schema foundation, not proof of a deployed database.

## Security requirements for the next integration
- Resolve identity from a verified server-side session, never a client-provided user ID.
- Enforce ownership checks on every profile update.
- Validate and normalize email and display name on the server.
- Rate-limit authentication and account-recovery endpoints.
- Do not expose private profile fields or provider identifiers in public profile responses.
- Keep admin authentication and admin APIs separate from player/creator sessions.
- Add automated migration and authorization tests before production use.
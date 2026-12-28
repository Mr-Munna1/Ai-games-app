# Stage 2 — Authentication & User Accounts

## Stage outcome

This stage establishes the account-entry experience and the security requirements for the real authentication integration.

### UI routes
- `/login` — sign-in screen
- `/register` — account creation screen
- `/forgot-password` — account recovery screen

These are intentionally preview-only screens. Inputs and submit buttons are disabled because no authentication provider or database has been configured. They do not create accounts, authenticate users, or send recovery emails.

## Required production design

- Use a maintained authentication provider/library and a persistent PostgreSQL database.
- Store password hashes only when password authentication is selected; never store plaintext passwords.
- Use secure, HTTP-only, same-site session cookies and rotate/revoke sessions appropriately.
- Validate all inputs on the server, apply rate limits to sign-in and recovery endpoints, and use generic recovery responses to reduce account enumeration.
- Verify email ownership before enabling sensitive account actions.
- Keep role assignment server-controlled. Never accept creator/admin privileges from client form fields.
- Enforce authorization on every protected server route and mutation.
- Keep the admin application in its own repository with separate access controls. Normal player/creator sessions must never receive admin privileges.

## Account model planned

- User identity: stable ID, normalized email, display name, email verification status, created/updated timestamps.
- Profile: avatar reference, bio, public profile settings.
- Role: player and creator capabilities; administrative access is managed separately.
- Session: provider-managed secure session lifecycle.

## Integration decision still required

Before implementing live authentication, choose the identity provider and confirm the database deployment. No provider credentials, database URL, email service, or secrets are included in this repository.

## Verification

The preview routes should be checked with lint, TypeScript, and production build. A successful UI build does not mean authentication is live.

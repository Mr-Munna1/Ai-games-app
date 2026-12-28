# AI Games Platform

A creator-first gaming platform for AI-assisted game creation, manual game publishing, discovery, and play.

> The public product name is not finalized. This repository uses a temporary technical project name.

## Current foundation

- Next.js App Router + React + TypeScript
- Responsive first landing page
- Initial product scope and architecture documentation
- Planned web-first delivery, followed by an Android shell using Capacitor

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

## Current status

- Stage 0: project foundation
- Stage 1: responsive platform workspace UI
- Stage 2: account access preview routes (login, registration, password recovery)
- Stage 3: PostgreSQL account schema migration and data model foundation

Authentication and database connectivity are not live yet. The Stage 2 forms are intentionally disabled until an identity provider and database are configured. Stage 3 adds a versioned PostgreSQL migration but does not provision or connect a database. Upload processing, AI provider integration, game runtime, community backend, billing, and Android packaging are not implemented yet.

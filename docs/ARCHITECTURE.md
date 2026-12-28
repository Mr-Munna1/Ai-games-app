# Initial Architecture

## Stack direction
- Next.js App Router, React, and TypeScript for the web application.
- Shared UI and domain packages where sharing is practical.
- Capacitor for the Android application shell after the responsive web experience is stable.
- PostgreSQL as the primary relational database.
- Object storage for game builds and media, fronted by a CDN.
- Background workers for upload validation, processing, and AI jobs.
- A server-side AI provider gateway; provider credentials must never ship to clients.
- GitHub Actions for repeatable checks and builds.

Specific infrastructure vendors and production deployment choices remain open until requirements and costs are reviewed.

## Application boundaries
- apps/web: public web and creator experience.
- apps/mobile: future Capacitor wrapper around shared web experience.
- apps/admin: intentionally excluded from this repository; separate repository and application.
- packages: shared UI, types, validation, and API client code.
- services: background processing and AI orchestration.

## Game execution security
Uploaded games must not execute in the trusted application origin. Serve game content from a separate, cookieless origin and launch it in a restrictive sandboxed iframe. Apply a restrictive Content Security Policy, validate archive paths and file sizes, and block access to platform credentials and privileged APIs. Do not assume that file scanning alone makes a game safe.

## Backend evolution
Start with a modular backend and clearly separated domains. Add queues and workers for long-running tasks. Split into independent services only when operational scale or team boundaries justify it.

## Suggested monorepo direction
ai-games-platform/
  apps/
    web/
    mobile/
  packages/
    ui/
    shared/
    types/
    api-client/
    game-runtime/
    validation/
  services/
    ai/
    game-processing/
    background-jobs/
  infrastructure/
  docs/
  tests/
  .github/workflows/

This is the target structure, not a claim that every module has already been implemented.

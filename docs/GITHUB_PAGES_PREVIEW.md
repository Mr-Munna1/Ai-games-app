# GitHub Pages interactive prototype

The `site-preview/` directory contains a standalone, responsive, clickable prototype for reviewing the AI Games Platform experience. It is published from `foundation/bootstrap` by the GitHub Pages workflow.

## Prototype screens
- Home dashboard with featured sample games and a prominent **Create a game** action
- Explore library with working title/genre search and category filters
- AI Game Studio with prompt input, genre/platform selectors, example prompts, local demo concept generation, starter-code preview, and a tiny interactive collection demo
- Creator Space with sample projects and a visual-only upload action
- Community with sample creator posts and local follow toggles
- Mobile bottom navigation and desktop sidebar

## Important limitations
This is a front-end prototype using sample data and browser-local interactions only. The Generate action does not call an AI model; it creates a sample concept and starter-code text. No real game compilation, project persistence, account/authentication, file upload, publishing, Supabase, or live community backend is connected. These are future implementation stages in the main Next.js application.

## Deployment
The workflow publishes `site-preview/` using GitHub Actions. In repository Settings → Pages, the source must be set to **GitHub Actions**. A successful workflow run and deployment job are required before the public URL is considered live.

Expected project Pages URL: https://mr-munna1.github.io/Ai-games-app/

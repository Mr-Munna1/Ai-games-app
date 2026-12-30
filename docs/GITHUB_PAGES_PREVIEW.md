# GitHub Pages static preview

The `site-preview/` directory is a standalone static preview for visual and responsive-layout testing.

## Included
- Responsive landing page for mobile and desktop
- Preview-only navigation and sample game cards
- Creator-space concept overview
- Clear preview-only disclosure

## Not included
GitHub Pages does not run this platform's Next.js server. The preview does not provide authentication, Supabase sessions, API routes, AI generation, game uploads, publishing, or dynamic creator/game pages. Those features remain in the main Next.js application and require a server-capable deployment later.

## Deployment
The `.github/workflows/pages-preview.yml` workflow publishes `site-preview/` from `foundation/bootstrap` when preview files change. In repository Settings → Pages, the source must be set to **GitHub Actions**. The workflow must complete successfully before the public URL is considered live.

Expected project Pages URL: https://mr-munna1.github.io/Ai-games-app/

# Full website deployment

The production Next.js application is deployed as a full-stack Cloudflare Worker using the OpenNext adapter. GitHub Pages remains a separate static preview and is not the production app.

## GitHub Actions configuration

Add these repository settings under Settings → Secrets and variables → Actions:

### Variables
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL (when the live project is ready).
- `AI_PROVIDER_URL`: server-side AI provider endpoint (when configured).
- `APP_URL`: deployed HTTPS website URL used by the Android shell.

### Secrets
- `CLOUDFLARE_API_TOKEN`: scoped token with permission to deploy Workers.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase publishable/anon key.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only Supabase service-role key; never expose it in client code.
- `AI_PROVIDER_API_KEY`: server-only AI provider key.

The Cloudflare account ID is already declared in `wrangler.jsonc`, so a separate `CLOUDFLARE_ACCOUNT_ID` repository variable is not needed. Only the Cloudflare API token is required to deploy the web Worker. Supabase and AI values may be added when those services are configured. Do not commit secrets or paste tokens into chat.

## Android integration

After the first successful website deployment, set `APP_URL` to the HTTPS Worker URL. The Android workflow reads this value and packages the same live website in the Capacitor shell. Re-run the Android APK workflow after setting it.

## Important

The Worker needs a workers.dev subdomain or a custom domain in Cloudflare. The first-time workers.dev subdomain setup may require opening Workers & Pages in the Cloudflare dashboard. This deployment does not claim that Supabase, AI provider, R2, or payment services are live merely because the website deploys.

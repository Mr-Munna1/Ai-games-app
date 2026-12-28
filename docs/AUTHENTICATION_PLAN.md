# Stage 4 — Supabase Authentication Integration

## Provider decision
Supabase Auth is selected as the identity provider. Supabase Auth owns identity, password handling, email verification, recovery and session lifecycle. Platform PostgreSQL account tables remain the application-data layer.

## Implemented
- Supabase browser and server clients using `@supabase/ssr`.
- Cookie-based session refresh through Next.js middleware.
- Email/password registration with display-name user metadata.
- Email/password sign-in.
- Email verification callback at `/auth/callback`.
- Password recovery email and password update screen at `/reset-password`.
- Generic recovery confirmation text to avoid revealing whether an email is registered.
- Environment variable template for project URL and publishable key.
- No service-role key or provider secret exposed to the browser.

## Required Supabase setup
1. Create or select the Supabase project.
2. Copy Project URL and publishable key from Supabase project API/Connect settings into environment variables.
3. Add local and deployed application URLs to Supabase Auth allowed redirect URLs.
4. Configure email provider/templates and verify confirmation and recovery redirects.
5. Set the same environment variables in the hosting provider.
6. Test registration, verification, sign-in, sign-out, recovery and reset.

## Environment
Copy `.env.example` to `.env.local` and fill `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The publishable key is intended for client use. Never put a service-role/secret key in a `NEXT_PUBLIC_*` variable or commit it to Git.

## Status and boundaries
Integration code is committed, but authentication is not live until project credentials, allowed redirect URLs, email configuration and deployment environment variables are supplied. The existing account SQL migration has not been applied; user/profile/role synchronization is a later stage. Never grant creator or admin permissions from client metadata. Admin remains a separate application and security boundary.

## Verification checklist
- [ ] Lint and TypeScript pass.
- [ ] Production build passes.
- [ ] Registration sends a verification email.
- [ ] Callback establishes a session.
- [ ] Sign-in and session refresh work.
- [ ] Recovery email and password update work.

# Stage 50 — Full Platform QA & Release Preparation

## Repository QA gate
A repeatable repository-level release check is available:

```bash
npm run release:check
```

It checks the required source/configuration files, expected npm scripts, and presence of migration files 0001–0018. Web CI runs it after lint, typecheck, and worker tests, before the production build.

This is a structural gate only. It does not connect to Supabase, Cloudflare, an AI provider, a payment processor, or an Android device, and it does not prove that migrations are safe to apply or the product is production-ready.

## Required external release checklist

### Supabase
- [ ] Create/select the production Supabase project and configure the correct production environment variables.
- [ ] Review and apply migrations 0001–0018 in order in a controlled environment.
- [ ] Complete the outstanding full RLS review. Stage 42 was a report and did not establish a complete live RLS audit.
- [ ] Verify auth signup, email confirmation, login, logout, password recovery, redirect allowlists, and session refresh.
- [ ] Verify owner isolation for profiles, uploads, AI projects, versions, and analytics using separate test accounts.
- [ ] Verify upload queue processing, retry, lease expiry, and failure recovery against the live database.

### Cloudflare and game runtime
- [ ] Configure R2 bucket, scoped credentials, runtime Worker bindings, custom cookieless runtime domain, and signing secret.
- [ ] Deploy the current runtime Worker and trusted upload processor.
- [ ] Verify preview and published game flows on the deployed isolated origin.
- [ ] Test malicious archive names, oversized archives, invalid content, expired tokens, and cross-account access.
- [ ] Confirm CSP and sandbox behavior on supported browsers and mobile devices.

### AI and plans
- [ ] Configure server-only AI provider URL, key, model, and optional paid model.
- [ ] Verify generation, edit, file-assist, provider failure, rate/quota exhaustion, and output bounds.
- [ ] Verify effective plan is derived from trusted server-side subscription state.
- [ ] Implement and test a real payment webhook/entitlement provisioning flow before selling subscriptions. No payment provider is connected by this stage.

### Web and Android
- [ ] Deploy the web application over HTTPS and set GitHub Actions variable `APP_URL`.
- [ ] Confirm Web CI and Android APK workflows complete successfully.
- [ ] Install the debug APK on supported Android devices and test login, navigation, uploads, AI Studio, game preview, back navigation, rotation, keyboard, and network loss/recovery.
- [ ] Review the remote website loading approach, deep links, app identity, privacy disclosures, permissions, and store policy requirements before release.
- [ ] Create and protect a release signing key; configure a signed release build and verify the resulting AAB/APK. Do not commit signing material.
- [ ] Add final app icon, splash screen, screenshots, store listing, privacy policy, and support contact.

## Known implementation gaps carried forward
- Stages 46 and 47 added reusable creator/publishing and discovery helpers; production API/database integration still needs completion.
- Stage 42's RLS audit was not a complete live audit.
- No production Supabase or Cloudflare service has been configured or verified from this repository work.
- No real payment integration or verified paid subscription provisioning exists.
- No deployed web URL, successful current APK workflow run, signed release artifact, or real-device test has been verified.
- A successful local repository gate or CI run does not close these external release gates.

## Release decision
Do not mark the platform production-ready or submit it to an app store until all applicable external checklist items are completed and evidence is recorded. The separate admin application remains out of scope for this repository.

# Stage 45 — Game Runtime Security Audit

## Scope

Reviewed the Cloudflare game preview runtime at `workers/game-runtime/index.mjs`, focusing on signed preview tokens, asset path handling, R2 object metadata, and browser response policies.

## Findings and fixes

### 1. Untrusted object metadata could override runtime security headers

The runtime initially created security headers and then called `object.writeHttpMetadata(headers)`. R2 object metadata can include HTTP headers, so stored metadata could replace CSP, CORS, permissions, or cache policy values.

**Fix:** after applying object metadata, the runtime now reapplies its complete security header policy. The content type and content encoding are also explicitly set from the validated asset path.

### 2. Preview token and payload bounds

The token parser previously accepted unbounded token and payload sizes and did not require a canonical SHA-256 signature length before verification.

**Fix:** preview tokens are now bounded; the payload segment is capped; the HMAC signature must be the expected 32-byte SHA-256 length; base64url input is character-validated; payloads must be JSON objects; expiry must be a safe integer; and build hashes must be strings containing exactly 64 hexadecimal characters.

### 3. Asset path resource bounds

Path traversal and malformed encodings were already rejected. Very long paths and segments did not have explicit length limits.

**Fix:** runtime asset paths are capped at 1,024 characters and each segment at 255 characters before R2 lookup.

## Tests added

- Stored object metadata cannot override CSP, CORS, Permissions-Policy, cache, or nosniff protections.
- Oversized preview tokens are rejected before storage access.
- Oversized asset paths are rejected before storage access.

Existing runtime tests continue to cover signed-token tampering, expiry, audience/game binding, malformed encodings, traversal, unsupported methods, missing assets, HEAD responses, and isolation headers.

## Remaining risks and verification

- These checks do not replace the isolation provided by the platform's sandboxed iframe. Keep untrusted games isolated from the main application origin.
- The runtime intentionally allows inline scripts and `unsafe-eval` for compatibility with generated games and some WebGL engines. This is a compatibility trade-off; the preview origin must remain separate and sandboxed.
- No live Cloudflare Worker or R2 deployment was available in this stage. Deployment configuration, actual browser isolation, and live object metadata behavior remain to be verified in the deployed environment.
- GitHub Actions status must be checked independently; code commits alone do not establish that CI passed.

## Status

Runtime hardening and regression tests have been committed to `foundation/bootstrap`. No production deployment or live penetration test is claimed.

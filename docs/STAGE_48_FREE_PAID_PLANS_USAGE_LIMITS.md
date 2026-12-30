# Stage 48 — Free/Paid Plans & Usage Limits

## Implemented
- Added a shared FREE/PAID entitlement policy. Both plans retain core AI Studio, publishing, and public-library access; the paid plan enables the advanced AI model and higher usage allowance flags.
- Added strict validation for the Supabase quota RPC response: known plan only, boolean allow decision, positive safe-integer monthly limit, and positive safe-integer output-token limit.
- Updated the AI quota adapter to fail closed when the RPC response is unavailable or malformed.
- Monthly request limits and output-token ceilings remain authoritative in the database RPC; client-supplied plan names or local counters cannot grant usage.
- Added tests for malformed RPC responses, exhausted quota, plan entitlements, and unknown feature denial.

## Billing boundary
This stage does not implement payment checkout, payment-provider webhooks, subscription renewal, refunds, or trusted paid-plan provisioning. A paid account must only be activated by a verified server-side billing event and persisted subscription state. The current quota RPC remains the source of truth for the effective plan and usage.

No admin dashboard or ADMIN role is added to this app. Payment and entitlement administration belongs in the separate future admin system.

## Verification
Automated regression tests were added. GitHub Actions and live Supabase/payment integration must be checked separately; no live paid subscription or billing flow is claimed.

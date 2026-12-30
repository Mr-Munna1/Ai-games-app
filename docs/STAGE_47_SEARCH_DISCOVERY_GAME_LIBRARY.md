# Stage 47 — Search, Discovery & Game Library

## Implemented
- Normalizes search text and category filters with strict length bounds.
- Supports newest, popular, and title sorting.
- Caps page size at 50 and offset at 100,000.
- Public card serialization is an explicit allowlist; creator email and unrelated database columns are not returned.
- Draft and private games are excluded from public discovery.
- Search matches title, description, and creator username.
- Pagination returns total count, offset, limit, and has_more.

## Integration boundary
The discovery helper is framework- and database-neutral. A public API route still needs to query Supabase with a server-side filter for PUBLISHED and public visibility, apply normalized filters/order/limit at the database layer, and use a minimal column selection. The in-memory helper is suitable for deterministic tests and small bounded collections; it must not be used to load an unbounded production catalogue.

Search ranking, tags, creator follow feeds, recommendations, and database full-text indexes are not introduced here. No admin panel or admin role is added.

## Verification
Regression tests cover validation, public/private filtering, safe card projection, search/category filtering, sorting, and pagination. GitHub Actions and live Supabase behavior require separate verification.

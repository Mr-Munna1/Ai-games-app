# Stage 17 — Creator analytics

## Included
- Private creator analytics page at `/creator/analytics`.
- All-time launch totals per creator and per game.
- Rolling 7-day and 30-day launch totals.
- Daily launch trend for the most recent 30 days.
- Creator game performance list, ordered by all-time launches.
- Link from Creator Space to the analytics dashboard.

## Database
Apply `database/migrations/0012_creator_analytics.sql` after migrations 0001–0011.

Objects:
- `game_launch_daily`: daily aggregate launch counter, keyed by game and date.
- `creator_game_analytics`: owner-filtered per-game totals and 7/30-day aggregates.
- `creator_daily_analytics`: owner-filtered daily counts for the last 30 days.
- Updated `record_public_game_play(UUID)`: retains Stage 16 personal history and increments daily aggregate counts.

## Privacy
- Daily aggregates store only game ID, date, and count; no IP, device fingerprint, or visitor identity.
- Analytics views filter by `auth.uid()`; only the owning creator can read their analytics.
- Direct table access to daily aggregates is revoked from browser roles.
- The launch RPC updates aggregates only for a published game with a deployed runtime.
- Anonymous launches count toward aggregate metrics but are not added to personal player history.

## Metric definitions and limitations
- Launch means a successful platform launch RPC, not a unique player.
- All-time totals use the existing game launch counter.
- Daily / rolling-window metrics begin after migration 0012 is applied. Historical daily data is not backfilled.
- The dashboard currently shows up to 100 games and up to 3,000 daily game rows.
- No unique visitors, session duration, retention, referrals, revenue, or ad analytics are claimed.
- Analytics become accurate only when the public game launch API calls `record_public_game_play` for each successful launch.

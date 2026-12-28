# Stage 16 — Notifications and player activity

## Included
- Authenticated in-app notification inbox.
- New-follower notifications for creators.
- New-game notifications for followers when a creator publishes a game.
- Review approval/rejection notifications for the review author.
- Mark one notification read or mark all read.
- Per-account preferences for follower, new-game, and review notifications.
- Private recently played game history for signed-in players.
- Navigation links to Notifications and Activity.

## Database
Apply `database/migrations/0011_notifications_and_activity.sql` after migrations 0001–0010.

Tables:
- `player_notifications`
- `player_notification_preferences`
- `player_game_activity`

View:
- `player_recent_games` — explicitly scoped to `auth.uid()`; it exposes only the signed-in account's history.

Functions:
- `mark_notification_read(UUID)`
- `mark_all_notifications_read()`
- Updated `record_public_game_play(UUID)` — preserves aggregate public play counts and records a user's play when signed in.

## Privacy and security
- Notification inbox reads are owner-scoped by RLS.
- Clients cannot directly insert or edit notification content; trusted database triggers create notifications and security-definer functions mark them read.
- Preference writes are limited to the three boolean preference columns and the authenticated user's own row.
- Player history is private and filtered by the current authenticated user in the view.
- Anonymous play still contributes to aggregate game launch counts but is not attributed to a player history.
- No email, SMS, push notification, direct messaging, or cross-device notification delivery is included.

## Trigger behaviour
- A new creator follow can notify the creator.
- A transition to PUBLISHED can notify existing followers who have new-game notifications enabled.
- A review transition to APPROVED or REJECTED can notify its author when review notifications are enabled.
- Notification preferences default to enabled until a player saves a preference row.

## External setup and limitations
- Apply migrations 0001–0011 in order in the dedicated Supabase project.
- Ensure the public game launch endpoint calls `record_public_game_play` for each successful launch.
- Existing play history is not backfilled; history starts after this migration is applied.
- Notifications are in-app only. Push/email delivery requires separate provider setup and consent handling.

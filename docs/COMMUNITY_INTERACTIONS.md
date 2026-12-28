# Stage 15 — Community interactions

## Included
- Follow/unfollow creators from public game pages.
- Public creator follower totals on creator profiles.
- One rating/review per signed-in account per published game.
- Reviews are created as PENDING and are not visible in the public review feed until approved by a trusted moderation process.
- Approved reviews display with author attribution and helpful-vote totals.
- Signed-in players can vote helpful once per review.
- Signed-in players can report a game or review using a fixed reason taxonomy.
- Reports are private to the reporter at the database policy layer; no report-management UI or admin surface is included in this application.

## Database
Apply `database/migrations/0010_community_interactions.sql` after migrations 0001–0009.

Tables:
- `creator_follows`
- `game_reviews`
- `review_helpful_votes`
- `community_reports`

Read-only views:
- `approved_game_reviews`
- `game_review_summaries`
- `creator_follow_counts`

Functions:
- `follow_creator`
- `unfollow_creator`
- `is_following_creator`

RLS ensures users can manage only their own follow edges, reviews, votes, and reports. Public review reads are limited to approved content. Review status cannot be changed by the client through granted update columns.

## Moderation requirement
A separate trusted moderation workflow is required to move review rows from PENDING to APPROVED or REJECTED and to process reports. This must be implemented in the separately maintained admin application or a restricted server-side moderation service. Never expose service-role credentials in the browser. Until moderation is deployed, newly submitted reviews remain pending and do not appear publicly.

## Safety and limitations
- No direct messages, public comment threads, follower activity feed, or user-to-user messaging.
- No automatic content moderation claim is made.
- Reports are captured but not automatically actioned.
- Add rate limiting, abuse monitoring, retention rules, appeals, and moderation staffing before public launch.
- The client report dialog uses a fixed reason list; the server-side schema validates the same reason set.

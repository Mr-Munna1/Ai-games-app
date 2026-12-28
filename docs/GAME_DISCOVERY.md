# Stage 13 — Game discovery

## Included
- Live catalog search across game title, description, and genre.
- Genre filters generated from the published catalog, rather than a hard-coded list.
- Sorting by recently published, launch count (popular), and title.
- Saved games stored locally in the current browser/device.
- Clear-filter and no-results states with responsive mobile layout.
- Catalog reads only the safe `published_games` view and does not expose runtime storage data.

## Behaviour
- The catalog loads up to 100 public listings from Supabase.
- Popular means highest aggregate launch count; it is not a personalized or editorial ranking.
- Saved games use browser local storage and are not synced between devices or accounts.
- Search and filters operate on the loaded catalog; pagination and server-side full-text search are future work.

## Requirements
Configure the dedicated Supabase project and apply migrations 0001–0008. Public listings still require games to be published. Actual play still requires the separate runtime deployment from Stage 11.

## Not included
- Creator profile cards or creator follow system.
- Personalized recommendations.
- Server-synced favourites, play history, ratings, reviews, or moderation.
- Pagination/infinite scrolling and indexed full-text search.
- Automated thumbnail generation or creator-uploaded cover image pipeline.

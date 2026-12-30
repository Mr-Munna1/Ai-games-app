# Product Scope

## Product direction
A creator-first gaming platform where people can create games with AI, upload and publish games they have built, discover and play games, build creator profiles, and join a moderated gaming community.

The platform name is intentionally undecided. Do not invent a permanent brand name or logo yet.

## Initial release targets
- Web: responsive desktop, tablet, and mobile experience.
- Android: delivered through Capacitor after the web experience is stable.
- iOS: later phase.

## AI Studio access
AI Studio will have both free and paid access. Plan limits and entitlements must be enforced by the backend. Exact pricing and limits are not defined yet.

## Supported game formats at launch
The first release targets browser-compatible game builds, including static HTML/CSS/JavaScript and supported web framework or game-engine exports. Native desktop and console packages are not directly playable in the browser and are outside initial runtime scope.

## Main product areas
- Public discovery and game detail pages
- Player runtime
- Creator dashboard
- Manual game upload and publishing
- AI Game Studio
- User profiles and community
- Subscription and entitlement flows
- Notifications and user reporting

## Explicit separation
There is no admin control panel inside the main application. The administration interface will be a separate application and repository. It may use shared backend services, but it must have separately protected access and a separate frontend.

## Safety and trust requirements
- Treat every uploaded game as untrusted content.
- Run uploaded games in an isolated origin and sandboxed runtime.
- Never expose platform authentication tokens or privileged APIs to game code.
- Validate uploads, enforce resource limits, and support reporting and moderation.
- Keep administrative endpoints inaccessible to ordinary player and creator sessions.

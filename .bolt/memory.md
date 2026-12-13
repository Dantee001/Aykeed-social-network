# Project memory

## Product intent & audience

- Project is **AYKEED**, a social network (Figma Make design, Vite + React) backed by Supabase: feeds, stories, posts, communities, real-time messaging, notifications, profiles, search, settings.
- Audience is worldwide social app users; local (city/area) feed matters alongside a worldwide feed.

## Brand personality & voice

- Not yet inferred beyond the existing Figma design language.

## Visual design & UX direction

- Preserve existing AYKEED Figma design exactly: blue color scheme, dark backgrounds, existing cards, buttons, typography, navigation, screen layouts, and branding.
- Make existing interfaces functional rather than replacing with generic templates.
- Must be fully responsive: mobile browsers, tablets, desktop.

## Decisions, constraints & rationale

- Supabase is the backend (auth, PostgreSQL, Storage, Realtime, RLS). Database fully created: profiles, posts, comments, likes, stories (24h expiry), follows, blocks, reports, communities (with roles), conversations/messages, notifications (with triggers), a private `media` storage bucket, and location RPC functions.
- Auth: email/password + Google OAuth (Supabase), email verification, password strength/username uniqueness validation, auto-created member profile, protected routes redirecting unauthenticated users. Never plain-text passwords; Google Cloud OAuth credentials must be supplied by user via Supabase dashboard — never invent them.
- Location: real browser geolocation with permission, reverse geocoding to city/country only; exact GPS coordinates stored privately, never exposed; distance queries via server-side/RPC; users can disable sharing and are excluded from location discovery.
- RLS enforced: users edit only their own profiles/posts/comments; only conversation participants read messages; private GPS not accessible via public queries; community permissions enforced; service-role keys never in frontend.
- Design-to-functional wiring is implemented across all screens (feed with worldwide/local tabs, stories, create post with media, likes/comments with replies, explore search/trending/nearby, communities create/join/leave, realtime messaging, notifications with unread counts, settings with privacy/block/report/password change).
- Typecheck and build pass, but the full build was too large to complete end-to-end in one turn; final testing remains.
- Prior constraint retained: Figma Make export expected `.figma/make/site.json` (recreated after it was missing — without it dev server/build crashes); app source lives at project root.

## Open questions & assumptions

- End-to-end browser testing of every flow is still pending.
- Local feed radius tuning and post-live-design tweaks are deferred.
- Whether the recreated `.figma/make/site.json` matches original settings is unconfirmed.
- Assumption: Google OAuth and Supabase email sender will be configured by the user in Supabase/Google Cloud dashboards.
# Project memory

## Product intent & audience

- Project is **AYKEED**, a social network (Figma Make design, Vite + React) backed by Supabase: feeds, stories, posts, communities, real-time messaging, notifications, profiles, search, settings.
- Audience is worldwide social app users; local (city/area) feed matters alongside a worldwide feed.

## Brand personality & voice

- Not yet inferred beyond the existing Figma design language.

## Visual design & UX direction

- Preserve existing AYKEED Figma design exactly: blue color scheme, dark backgrounds, existing cards, buttons, typography, navigation, screen layouts, and branding.
- Make existing interfaces functional rather than replacing with generic templates; no redesigns, no removing working features.
- Must be fully responsive: mobile browsers, tablets, desktop.

## Decisions, constraints & rationale

- Supabase backend (auth, PostgreSQL, Storage, Realtime, RLS): profiles, posts, comments, likes, stories (24h expiry), follows, blocks, reports, communities (with roles), conversations/messages, notifications (with triggers), private `media` storage bucket, location RPC functions.
- Auth: email/password + Google OAuth (Supabase), email verification, auto-created profile, protected routes. Google OAuth credentials must be supplied by the user via Supabase dashboard — never invent them.
- Location: browser geolocation with permission, reverse geocoding to city/country; exact GPS stored privately, distance via server-side RPC; users can opt out of location discovery.
- RLS enforced: own-content editing, participant-only messages, private GPS owner-only, community permissions, service-role keys never in frontend.
- **Security audit completed and fixed (one migration)**:
  - Community posting membership check had a self-referencing column tautology bug — anyone could post into any community; fixed.
  - Same bug let non-owners change community member roles; fixed (owner-only).
  - A definer notification-helper function was callable by anyone (notification forgery); fixed.
  - Overly broad grants: `anon` role had full read/write on tables despite sign-in app; revoked.
  - Profile edits restricted to safe fields (can't alter own email/ID).
  - Missing insert policy on conversations broke starting new chats; fixed.
- All 18 tables have RLS enabled; build and typecheck pass.
- Prior constraint retained: Figma Make export expects `.figma/make/site.json` (recreated after missing — without it dev server/build crashes); app source lives at project root.
- User explicitly forbids: mock data replacing real DB functionality, redesigns, removing features.

## Open questions & assumptions

- Feature-by-feature end-to-end testing still pending: auth flows (registration, login, logout, email verification, password reset), posts CRUD, likes/comments/replies/sharing, stories 24h expiry, profile editing/follow/private accounts, real-time messaging/image sharing/message deletion, notifications/unread counts, communities join/leave, Explore/search/local feed, storage uploads & permissions with real files.
- Whether the recreated `.figma/make/site.json` matches original settings is unconfirmed.
- Google OAuth + Supabase email sender configuration is on the user (Google Cloud Console + Supabase dashboard).
- Next steps after testing: local-feed radius tuning, user-requested design tweaks. User was told to say "continue the audit" to resume.
# Project memory

## Product intent & audience

- **AYKEED**, a social network (Vite + React, originally Figma Make design) backed by Supabase: feeds, stories, posts, communities, real-time messaging, notifications, profiles, search, settings.
- Worldwide audience; a local (city/area) feed matters alongside the worldwide feed.

## Brand personality & voice

- Not yet inferred beyond the existing Figma design language.

## Visual design & UX direction

- Preserve existing AYKEED Figma design exactly: blue color scheme, dark backgrounds, existing cards, buttons, typography, navigation, layouts, branding. No redesigns, no removing working features.
- Fully responsive: mobile, tablet, desktop.
- UX standards: modal editors must keep action buttons (e.g. "Make Changes") visible above mobile keyboards; settings headings should navigate to separate pages rather than accordion sub-options.

## Decisions, constraints & rationale

- Supabase backend (auth, PostgreSQL, Storage, Realtime, RLS): profiles, posts, comments, likes, stories (24h expiry), follows, blocks, reports, communities (with roles), conversations/messages, notifications, private `media` bucket, location RPCs.
- Auth: email/password + Google OAuth (Supabase), email verification, auto-created profile, protected routes. OAuth credentials are supplied by the user via dashboards — never invent them.
- Location: browser geolocation with permission, reverse geocoding; exact GPS stored privately, distance via server-side RPC; opt-out supported.
- RLS on all 18 tables; owner-only content editing, participant-only messages, community permission checks, service-role keys never in frontend.
- Prior security audit fixed (one migration): community posting/role tautology bugs, notification-forgery helper, over-broad `anon` grants, safe profile-edit fields, missing conversations insert policy.
- Figma Make export requires `.figma/make/site.json` (recreated after it went missing); app source lives at project root.
- Codebase map: `src/lib/auth.tsx` (session handling), `src/lib/data.ts` (`formatTime`, `timeAgo`), `src/App.tsx` (routing, unread hook, fake status bar "9:41"), `src/screens/` (auth, home, create, profile, settings, communities, messages, notifications), `src/components/shared.tsx` (`ActionModal` — shared by bio edit, story text, report form, community creation), modal styles in `src/index.css`.
- Hard user constraints: no mock data replacing real DB functionality, no disconnecting/replacing Supabase, no breaking auth, no deleting tables/records, no unnecessary changes to unrelated components.
- Awaiting user approval before code changes; agreed fix order: ~~notification badge~~ ✅ → ~~modal overlap~~ ✅ → draft persistence → settings pages → date/time display (pending clarification) → Google OAuth config.
- **Notification badge fix implemented**: `src/screens/notifications.tsx` takes a `refreshUnread` prop; `markRead`/`markAllRead` call it only after the DB update succeeds; failure leaves local list unchanged and shows an error. `App.tsx` passes `refreshUnread` down. Realtime count bumping preserved.
- **Modal/keyboard fix implemented**: `src/components/shared.tsx` tracks the visible viewport (keyboard-aware) only while a modal is open, cleaned up on close; `src/index.css` `.modal-backdrop`/`.modal-card` cap the sheet at visible viewport height, scroll internally (`overflow-y`, momentum scroll, contained overscroll), safe-area bottom padding, focused inputs auto-scroll clear of keyboard, 16px inputs to avoid iOS zoom. Only these two files touched; all functionality preserved.

## Open questions & assumptions

- **Remaining audit fixes awaiting approval:**
  1. Google OAuth "Could not connect to server" — root cause is Supabase URL Configuration / Google provider setup, not code; user must configure dashboard.
  2. Rotation loses drafts — no persistence; plan is sessionStorage keyed drafts.
  3. Settings accordion → proposed separate sub-pages reusing existing `GroupContent` components.
  4. Unwanted date/time — ambiguous: chat timestamps (`formatTime` in messages) vs decorative fake status bar in `App.tsx`; awaiting user's choice.
- **Newly spotted, not yet fixed:** username-availability check during sign-up throws a permissions error ("permission denied") — likely a missing DB grant from the earlier audit migration; may break new sign-ups. Fix offered as its own change.
- End-to-end feature testing still pending (auth flows, posts, stories expiry, messaging, notifications, uploads).
- Whether recreated `.figma/make/site.json` matches original settings is unconfirmed.
- After fixes: local-feed radius tuning, user-requested design tweaks.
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
- Modals behave as bottom sheets on mobile with fixed-height fit to the visible viewport, independently scrolling form areas, and internally-capped textareas so action buttons stay clear; desktop modal layout is separate and must remain untouched.

## Decisions, constraints & rationale

- Supabase backend (auth, PostgreSQL, Storage, Realtime, RLS): profiles, posts, comments, likes, stories (24h expiry), follows, blocks, reports, communities (with roles), conversations/messages, notifications, private `media` bucket, location RPCs.
- Auth: email/password + Google OAuth (Supabase), email verification, auto-created profile, protected routes. OAuth credentials are supplied by the user via dashboards — never invent them.
- Location: browser geolocation with permission, reverse geocoding; exact GPS stored privately, distance via server-side RPC; opt-out supported.
- RLS on all 18 tables; owner-only content editing, participant-only messages, community permission checks, service-role keys never in frontend.
- Prior security audit fixed (one migration): community posting/role tautology bugs, notification-forgery helper, over-broad `anon` grants, safe profile-edit fields, missing conversations insert policy.
- Figma Make export requires `.figma/make/site.json` (recreated after it went missing); app source lives at project root.
- Codebase map: `src/lib/auth.tsx` (session handling), `src/lib/data.ts` (`formatTime`, `timeAgo`), `src/App.tsx` (routing, unread hook, fake status bar "9:41"), `src/screens/` (auth, home, create, profile, settings, communities, messages, notifications), `src/components/shared.tsx` (`ActionModal` — shared by bio edit, story text, report form, community creation), modal styles in `src/index.css`.
- Hard user constraints: no mock data replacing real DB functionality, no disconnecting/replacing Supabase, no breaking auth, no deleting tables/records, no unnecessary changes to unrelated components. Never hide/remove/disable buttons to fix layout.
- Awaiting user approval before code changes; agreed fix order: ~~notification badge~~ ✅ → ~~modal overlap~~ ✅ → ~~mobile modal overlap (round 2)~~ ✅ → draft persistence → settings pages → date/time display (pending clarification) → Google OAuth config.
- **Notification badge fix implemented**: `src/screens/notifications.tsx` takes a `refreshUnread` prop; `markRead`/`markAllRead` call it only after the DB update succeeds; failure leaves local list unchanged and shows an error. `App.tsx` passes `refreshUnread` down. Realtime count bumping preserved.
- **Modal/keyboard fixes implemented** (`src/components/shared.tsx` + `src/index.css` only): shared.tsx tracks the keyboard-aware visible viewport while a modal is open, cleaned up on close; `.modal-backdrop`/`.modal-card` cap the sheet, scroll internally, safe-area padding, 16px inputs to avoid iOS zoom. Round 2 (user reported mobile still broken on Create Community modal despite desktop working): mobile-only media query now gives the sheet a **fixed height** equal to the tracked visible viewport (not just max-height), flex-column layout with the form area scrolling independently, textareas capped (~25vh, internal scroll) so they can't cover buttons, safe-area bottom padding. Applied to all `ActionModal` consumers (community creation, bio edit, story text). Desktop untouched; build and typecheck verified.
- Prior round-1 modal fix (max-height + viewport tracking) proved insufficient on mobile; fixed-height approach in round 2 supersedes it. User tests on both laptop and phone — validate mobile rendering explicitly.

## Open questions & assumptions

- **Remaining audit fixes awaiting approval:**
  1. Google OAuth "Could not connect to server" — root cause is Supabase URL Configuration / Google provider setup, not code; user must configure dashboard.
  2. Rotation loses drafts — no persistence; plan is sessionStorage keyed drafts.
  3. Settings accordion → proposed separate sub-pages reusing existing `GroupContent` components.
  4. Unwanted date/time — ambiguous: chat timestamps (`formatTime` in messages) vs decorative fake status bar in `App.tsx`; awaiting user's choice.
- **Urgent, not yet fixed:** username-availability check during sign-up throws "permission denied" — likely a missing DB grant from the earlier audit migration; may block new registrations. Fix offered as its own change.
- Mobile modal round-2 fix not yet confirmed by user's phone testing.
- End-to-end feature testing still pending (auth flows, posts, stories expiry, messaging, notifications, uploads).
- Whether recreated `.figma/make/site.json` matches original settings is unconfirmed.
- After fixes: local-feed radius tuning, user-requested design tweaks.
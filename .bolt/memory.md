# Project memory

## Product intent & audience

- **NEIGBOR** (rebranded from AYKEED, request 1 done): social network (Vite + React, originally Figma Make design) on Supabase — feeds, stories, posts, communities, real-time messaging, notifications, profiles, search, settings.
- Worldwide audience; genuine LOCAL (city-filtered) vs WORLDWIDE (unfiltered) feeds.

## Brand personality & voice

- Existing Figma-derived design language (blue scheme, dark backgrounds) retained through the rebrand; premium, community-focused feel emphasized in recent composer work; no other tone signals yet.

## Visual design & UX direction

- Preserve original design: blue palette, dark backgrounds, cards, typography, layouts. No redesigns beyond requested; never hide/remove buttons to fix layout.
- Fully responsive; user tests on laptop and phone — always validate mobile rendering explicitly.
- Modals: bottom sheets on mobile with fixed height = tracked visible viewport, internally scrolling forms, capped textareas (~25vh); desktop modal layout separate (`ActionModal` in `src/components/shared.tsx`, styles in `src/index.css`).
- **Create Post composer redesigned** per user spec: single rounded premium composer card matching feed post cards; profile header (avatar, full name, "Member · city" label, audience badge right — blue "Local · Lagos, Nigeria" style vs green "Worldwide"); two large selectable audience tiles with checkmark; auto-growing textarea with "What's happening in your community?" placeholder; media thumbnail previews with remove buttons; location-sharing row; publish bar (photo icon, video icon, prominent Publish Post button).
- Settings headings navigate to separate pages (proposed, not yet implemented).
- New community UI: Groups/Pages tabs, hero cover + profile image cards, search, Feed/Members/About tabs in community detail.

## Decisions, constraints & rationale

- Supabase backend (auth, PostgreSQL, Storage, Realtime, RLS): profiles, posts, comments, likes, stories (24h expiry), follows, blocks, reports, communities (with roles), conversations/messages, notifications, private `media` bucket, location RPCs. Auth: email/password + Google OAuth, email verification, auto-created profile, protected routes.
- Location: browser geolocation with permission, reverse geocoding; GPS stored privately, distance via server-side RPC; opt-out supported.
- RLS on all tables; service-role keys never in frontend. Prior security-audit migration fixed community role tautologies, notification forgery, over-broad `anon` grants, missing conversations insert policy.
- Codebase map: `src/lib/auth.tsx` (session), `src/lib/data.ts` (`formatTime`, `timeAgo`, feed queries), `src/App.tsx` (routing, unread hook, fake "9:41" status bar), `src/screens/`, `src/components/shared.tsx`, modal styles in `src/index.css`.
- Hard user constraints: no mock data replacing real DB functionality, no disconnecting Supabase, no breaking auth, no deleting tables/records (preserve "gamers" community and data), no unrelated changes. Figma Make export needs `.figma/make/site.json` at root.
- Completed upgrades: rebrand (title/metadata/favicon config, "N" logo + wordmark everywhere; favicon image still default); Local/Worldwide feed split with distinct queries; post location privacy (`share_location` toggle, off = nothing stored); communities redesign (media, categories, join approval, moderators, private RLS, admin ops; Pages tab is honest "coming soon"); terms acceptance gating signup (checkbox + server-side validation table).
- **Composer redesign done**: builds on existing post-create flow — validation (content or attachment), upload to existing storage, audience + location saved, "Your post is live." confirmation, feed refresh. Typecheck/build verified.
- Inspect existing DB before changes; reuse tables; migrations only where needed; authorization-scoped policies.

## Open questions & assumptions

- **Reference image for composer never arrived** — built from written spec; user may re-attach and request visual adjustments.
- **End-to-end testing pending** for: registration flows, Local/Worldwide filtering across cities, community admin actions, terms gating, stories expiry, messaging, uploads, new composer publish flow.
- User hasn't confirmed mobile modal round-2 fix on their phone.
- Favicon logo file still needed; Google OAuth "Could not connect to server" is a Supabase dashboard/provider config issue on the user's side.
- Whether recreated `.figma/make/site.json` matches original settings is unconfirmed.
- Remaining roadmap: rotation draft persistence (sessionStorage plan), settings accordion → sub-pages, date/time display choice (chat timestamps vs fake status bar), username-availability "permission denied" fix (likely missing grant, may block sign-ups), local-feed radius tuning.
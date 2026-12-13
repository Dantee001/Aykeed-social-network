# Project memory

## Product intent & audience

- Project is **AYKEED**, a social app (Figma Make export) with a feed, communities, messages, and sign-in screens.

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Not yet inferred; design originates from a Figma Make export.

## Decisions, constraints & rationale

- Project is a Figma Make export; build config expects `.figma/make/site.json`, which was missing from the export. This support file was recreated — without it the dev server/build crashes.
- App source lives at project root (was previously nested in a `code/` folder, since removed).
- Build verified passing after fixes; dependencies installed.

## Open questions & assumptions

- No `.bolt/prompt` instructions exist yet.
- Product details (target audience, brand voice, visual identity) remain unknown.
- Whether the recreated `.figma/make/site.json` matches original intended settings is unconfirmed.
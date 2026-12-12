# UXD-056 — Long reading text and the captions are Inter, self-hosted; Crimson Pro is gone

- **Status**: accepted (built; typecheck, unit tests, validate-data and dev-server screenshots, see Verification; e2e not run)
- **Date**: 2026-12-07 (proposed and decided)
- **Decider**: the operator, 2026-12-07: Crimson Pro "screams AI slop"; the reading text switches to Inter, self-hosted, and the Inter font files may be added
- **Answers**: 0.9.13 mobile feedback list, 2026-12-07
- **Builds on**: [UXD-002](UXD-002-type-scale-and-the-11px-floor.md) (the type scale, italic only for quotes and captions)
- **Changes**: ADR-032's Crimson Pro identity (the ADR text is not edited; this record supersedes that part), the IA.md `font-editorial` rule, [UXD-012](UXD-012-one-page-shell.md) point 3 ("long-form essay and science prose keeps upright Crimson"). Files: `src/lib/styles/tokens.css` (`--font-editorial` becomes `--font-reading`), `src/lib/styles/fonts.css` (Inter blocks in, Crimson Pro blocks out), `scripts/fetch-assets.ts` (the `FONTS` list), `static/fonts/` (Inter files and `OFL-Inter.txt` in, Crimson Pro files out), `src/lib/styles/entity-card-grid.css`, and the Crimson Pro rules of the 21 components and routes (the essay page, the science pages, credits, `/explore` HUD, the panels' captions), `tests/e2e/catalogue-pattern.spec.ts`, `AGENTS.md`, `docs/adr/TA.md`, `docs/uxs/IA.md`, `docs/uxs/UXS-013.md`, `docs/concept/05_Design_System.md`.

## Context

ADR-032 gave the site three faces: Bebas Neue (titles), Space Mono (labels, data, UI) and Crimson Pro (the "historian" voice, then reading text and captions). TA.md said Inter was bundled too; it was not (the only Inter use was a canvas font stack in `station-decals.ts`). The operator finds the serif generic and dislikes it.

## Decision

1. Long reading text (essay bodies, science section and chapter prose, credits notes, panel captions and quotes) is **Inter**, token `--font-reading: 'Inter', system-ui, sans-serif`. The token `--font-editorial` is removed.
2. Bebas Neue stays for titles, Space Mono for labels, data and UI. Panel overviews stay upright Space Mono (UXD-002; the shared `.editorial` class never used Crimson).
3. Sizes: the essay body is 17 px / 1.65 (was Crimson 19 px / 1.72), the science section and chapter text 16 px / 1.6 (was 16 px / 1.7), the essay card summary 14 px (was 15.5 px), credits notes 13 px (were 14 px), the `/explore` paths-legend tip 14 px (was 16 px). A sans of the same nominal size looks larger than a serif.
4. Italic stays only on real quotes and photo captions (`a1-keep` markers unchanged), at 14 px or more (UXD-002).
5. CJK and Arabic: ADR-044 and ADR-045 name Noto Sans CJK and Noto Sans Arabic; there is no per-locale font override in the code, so `system-ui` in the token covers those scripts with the system sans. No serif is bundled or mapped.
6. Licence: SIL Open Font License 1.1, Rasmus Andersson (The Inter Project Authors); the licence text ships as `static/fonts/OFL-Inter.txt`. No page recorded Crimson Pro's licence, so there was no record to remove.

## Font files

`npm run fetch-assets` fetches `Inter:ital,wght@0,400;0,600;1,400` from Google Fonts (variable woff2; the 400 and 600 upright blocks share one file per subset). Subsets: cyrillic-ext, cyrillic, greek-ext, greek, vietnamese, latin-ext, latin (15 files, 319,268 bytes on disk; a browser loads only the subsets the page's characters need, `unicode-range`). Crimson Pro had 3 subsets in 14 files (140,516 bytes), none for Cyrillic or Greek; they are deleted.

## Verification

Screenshots of `/science/cosmology/cosmic-distance-ladder` and `/essays/delta-v` at 393 and 1280 px, before and after. `npm run typecheck`, `npm run test` and `npm run validate-data`: see the commit.

Not checked: Safari and iOS rendering; the e2e suite (the `catalogue-pattern.spec.ts` essay-card assertion is updated to Inter and 14 px, the 142 px body height was confirmed on the dev server); a pass over every locale's essay text.

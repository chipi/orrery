# UXD-057 — One footer rule: scene pages have no footer; their links sit in the top bar's More menu

- **Status**: accepted (built; typecheck, lint, prettier, unit tests and dev-server screenshots, see Verification; e2e not run)
- **Date**: 2026-12-07 (proposed and decided)
- **Decider**: the operator, 2026-12-07: one footer rule. The full-screen scene pages have no footer at all; the floating "More" button at the bottom right goes
- **Answers**: 0.9.13 mobile feedback list, 2026-12-07
- **Builds on**: [UXS-013](../UXS-013.md) (the F2 amendment, 2026-11-25: a content page's strip ends the page), [UXD-016](UXD-016-compact-nav-and-more-menu.md) (the bar's More menu)
- **Changes**: the F2 rule that "the full-screen scenes keep the fixed strip". Files: `src/routes/+layout.svelte` (the `<footer>` renders only on a text page; the floating strip, its More button, `footerMoreOpen`, the compact-strip media queries and the panel z-index rule are gone), `src/lib/components/Nav.svelte` (the More menu lists the footer links), `src/lib/surface-scene/SurfaceScene.svelte` (the footer-lift effect for `--ruler-clear` is gone), `tests/e2e/footer-dock.spec.ts`, `tests/e2e/footer-rule.spec.ts` (new), `tests/e2e/nav-controls.spec.ts`.

## Context

A text page ends with the real footer strip in the flow (F2). The full-screen scenes had no page end, so they kept a fixed strip at the bottom right, folded to a "More" button on narrow windows. It shared the lower-right corner with each scene's HUD (the scale panel, the time dock, the drawer buttons), needed its own z-index and panel rules, and was a second place for the same links beside the top bar's ⋯ "More" menu.

## Decision

1. The scene pages have **no footer at all**: `/explore`, `/worlds`, `/earth`, `/moon`, `/mars`, `/venus`, `/iss`, `/tiangong`, `/mir`, `/skylab`, `/salyut-7`, `/fly`, `/plan` (`SCENE_FOOTER_ROUTES`), and the pane pages under `/science` (`PANE_FOOTER_PREFIXES`; the window never scrolls there, so a strip had no place either). Their `[id]` entity pages are text pages and keep the footer.
2. A text page keeps its real footer, unchanged.
3. The footer's links are reachable from the top bar's ⋯ More menu (above 600 px): below the High contrast, Share and Debug rows, a divider, Gallery, Credits, Colophon, Library, Glossary, then an About group (Privacy, License, README) and the version. They reuse the existing `layout_footer_*` strings; no new text. The arrow keys, Home and End walk the links as they walk the rows. The menu scrolls if the window is short.
4. On a phone (600 px and below) and on touch the nav drawer already carried the same links (`drawer-footer`, About group, version chip); it is unchanged.
5. Space the floating button needed is not reserved any more: `--ruler-clear` (lifting the bottom-left HUD column over a centred footer) is removed from `SurfaceScene`; `/explore` still sets its own value for the time dock.

## Verification

`npm run typecheck` (two errors in `scripts/build-lab-science-links.ts`, not from this change), `eslint --no-cache` and `prettier --check` on the changed files, `npm run test` (only the i18n corpus audits fail, from other work in the tree). Screenshots of `/explore` and `/moon` at 1280x800 and 393x852 (bottom-right corner, the open More menu, the drawer) and `/credits` bottom.

Not checked: the e2e suite (not run; `footer-rule.spec.ts` and the edited `nav-controls.spec.ts` and `footer-dock.spec.ts` are written without a browser run); the More menu in every locale's string lengths and in RTL.

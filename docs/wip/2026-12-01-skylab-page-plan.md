# /skylab: the station page, like /mir

2026-12-01. The operator approved "/skylab station page, like /mir" in the Skylab / Salyut 7 /
ASTP plan (`2026-12-01-skylab-salyut7-astp-plan.md`), then "continue with the plan".

- **Template:** /mir (`station-route-mir.ts`, `mir-station.ts`, commit `a92ead82305` for every
  touch point, and its plan `2026-11-27-mir-plan.md` §B).
- **The model exists:** `buildSkylab` in `src/lib/three/showcase/early-stations.ts` (true size,
  EP-107 and the parasol report as sources; the as-found form for Skylab 1 and 2).

## A. The model

- **Split by module:** the Orbital Workshop (OWS), the Instrument Unit (IU), the Airlock Module
  with the Fixed Airlock Shroud (AM), the Multiple Docking Adapter (MDA) and the Apollo Telescope
  Mount (ATM). Each gets a named group, so the page can pick it. The showcase look stays the same.
- **The page form:** `buildSkylabPage()` at page scale and `skylabPageLayout()` for the blueprint,
  as `buildMirPage` / `mirPageLayout`.
- **The visitor:** the Apollo CSM on the MDA's axial port (all three crews docked there).
- **By date (if the walker can show it):** as found (25 May 1973), the parasol (26 May), the wing
  freed (7 June), the twin-pole sail over the parasol (Skylab 3 EVA, 6 August 1973). The sail is
  new geometry and needs its sources read first.

## B. The page

**Code:** `src/routes/skylab/+page.svelte`, `station-route-skylab.ts`; `'skylab'` added to
`ModularStationId` and to every place /mir was added (`station-route.ts`, `sync-station-url.ts`,
`app.d.ts`, the AR files, the `StationRoute.svelte` root CSS).

**Data:** `skylab-modules.json`, `skylab-visitors.json`, `skylab-galleries.json`, schemas, types,
loaders and `validate-data` hooks; overlays in `i18n-src/<loc>/skylab-modules|skylab-visitors/`
in 14 locales.

**Assembly:** no assembly in orbit. The timeline is the station's life: the launch (14 May 1973),
then the three crews' dockings (25 May, 28 July, 16 November 1973).

**Messages:** the 28 config slots plus the landing title and description, the nav entry and the AR
hint, in 14 locales, hand-translated.

**Discovery:** `+layout.svelte`, `Nav.svelte`, the landing and catalog cards, a `RouteGlyph`,
`LanguageSuggestion`, `site-routes.mjs`, `route-lastmod`, `route-budget.json`, `validate-prod`,
`e2e-affected`.

**Not for Skylab** (re-entered 11 July 1979): TLEs, live markers, a "watch live" link.

## C. Images

Module galleries from NASA (the Skylab 2/3/4 fly-around and EVA photos), staged in one batch for
the operator's per-image approval.

## D. Tests and docs

- **Unit tests:** the model's modules and layout, the sync-url, `data.test`, and the fleet links.
- **e2e:** the e2e lists get the route, but **e2e runs only on the operator's go**.
- **Docs:** TA.md, AGENTS.md, the module READMEs, and an ADR-048-style decision.

## Needs the operator

- **Route budget:** the new route's three `route-budget.json` entries.
- **Images:** the gallery images (per-image approval).
- **e2e:** any e2e run.

## Order

A, then B, then C, then D. Commit as checkpoints and don't push.

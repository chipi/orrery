# 0.9.15: what is open (2026-12-17)

0.9.14 shipped on 2026-12-17 (tag `v0.9.14` on `66ce9effd87`, deployed, `validate-prod` 77 passed).
Its list, with the evidence behind each item: [0.9.14 OPEN.md](../2026-12-14-0.9.14/OPEN.md).

## Moved here from 0.9.14 (operator, 2026-12-17)

- #672: 3D Lambert porkchops.
- Done (checked 2026-12-20): the mini flight map on /fly linking /fly and the Lab
  (`../2026-12-08-fly-flight-map-next.md`, superseded). Built in 0.9.14 as the CAPCOM wall's flight
  map ([UXD-059](../../uxs/decisions/UXD-059-capcom-wall-led-clock-flight-map-and-numbered-flight-plan.md),
  0.9.14 OPEN.md "Flight map and the CAPCOM wall"). /fly links to the Lab from the wall
  (`CapcomWall.svelte`, `labGoalFor()`); the Lab links to /fly from each goal's connections
  (`goals.ts`, 52 `/fly?mission=` links; all six map goals have some). The
  Apollo 11 LOI and MCC-2 times were fixed in 0.9.13 (`d37b6ef54fc`: 3.16 d, 1.115 d). Built
  2026-12-20: a "Fly <mission> on /fly" link under five of the six Lab maps (`FLY_MISSIONS` in
  `flight-maps.ts`; Apollo 11 for reach-orbit, reach-the-moon and apollo-round-trip, Voyager 2,
  Perseverance; none for the generic plan-a-mission), key `lab_map_fly_it` in 14 locales.
- Waiting on the operator: C4 (museum rows, five open questions), R2 (#652, streamed 3D tiles),
  C6 (observability drill, which path to take down), W8-S2 (real devices on prod), a look at F8
  phase 1 on prod.

## Waiting on the operator

- Done 2026-12-20: `LAUNCHES_BOT_TOKEN` renewed by the operator (secret dated
  2026-12-20T09:05:11Z). Regenerate visual snapshots on `tech-debt/0.9.15` (run 50605459608)
  succeeded: checkout passed (it failed there before, `could not read Username`), and it found
  "No baseline changes", so the bot's push was not exercised. The next push with the token is
  Refresh station TLEs (04:00 UTC daily, failing at checkout since at least 2026-12-17): check its
  run on 2026-12-21.
- The e2e build's compression (about 3 min a docker-e2e leg): skipping it there means nginx's
  `.br` serving is no longer tested. Compressing the client output only, without `.map` files,
  is safe for prod and e2e alike.

## Watch

- explore-readability hover flake: cause unknown (0.9.14 OPEN.md, item 12).
- `fly-launch.spec.ts:105` (a phone scrubbed back into the launch, mobile 6-of-6 on
  `e0ec101692d`, passed on retry): the MISSION tap hit Apollo 11's descent scene, open over the
  tab bar (`descent-scene`, class `external`) for the whole 90 s. How the landing act opened after
  the opening's SKIP is not known (the tap reaching ▼ SKIP TO LANDING, or a re-armed opening);
  not reproduced locally (mobile-chromium, 10/10, 23-25 s each). The CI artifact has no
  screenshot.
- docker-e2e retries: the two of 2026-12-17 (`fly-event-pips` play bar, `fly-render-validation`
  Mars 3) are fixed in `604ccc94558` and `e0ec101692d`.

## Later (operator, 2026-12-17)

The anniversaries, real-phone act opens, flight films v2, A11Y, D9 (`.impeccable/`), W7, W4,
F8 phase 2, Itokawa, the four Earth missions with two events or fewer, and the rendering items
under "Rendering, not now" in the 0.9.14 list. The artifact page comes over from the operator's
other account.

## Release (when 0.9.15 is cut)

Version bump, `build-offline-manifest`, `build-tech-bom`, iOS `MARKETING_VERSION`, CHANGELOG date,
`route-lastmod` last; `preflight:coverage`; full local e2e on the three projects, one project per
run (one run of all three passes the 2 h background limit); docker-e2e green on the branch and on
`main`; deploy; `validate-prod`; tag and Release; IndexNow (operator's go).

## Scratch and untracked

Never stage `docs/wip/2026-11-29-w12-closeout/`, `scripts/data/horizons/raw/fly/`,
`static/images/missions/mars2/02-640.webp`, `.impeccable/`, `data-sheet/` or `zz-*.tmp.*`.

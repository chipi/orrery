# 0.9.15: what is open (2026-12-17)

0.9.14 shipped on 2026-12-17 (tag `v0.9.14` on `66ce9effd87`, deployed, `validate-prod` 77 passed).
Its list, with the evidence behind each item: [0.9.14 OPEN.md](../2026-12-14-0.9.14/OPEN.md).

## Moved here from 0.9.14 (operator, 2026-12-17)

- #672: 3D Lambert porkchops (RFC-043). Done: steps 0–4; step 5 (/plan references, C3 view, exact
  dates, 180° line, hatch, credit line, Lab card markers and /plan link, MCP `references`, e2e;
  design round 1 approved by the operator 2026-12-20, critique in `672-design-critique.md`). Open:
  step 6 (copy sweep, science review, translations of the new strings), step 7 (docs), the gates,
  the PR. Follow-ups #680 (multi-rev), #681 (moons), #682 (Earth→Moon in 3D).
- Next, in this order (operator, 2026-12-20), each its own design round: (1) the per-destination
  colour scale and (2) Pluto's chart edge, below; then #681 (built 2026-12-20, see its decisions note), #680, #682.
- Open question for the operator (from #672 design round 1): Saturn and Jupiter are almost all red
  on /plan's fixed 3.2–16.2 km/s colour scale (the cheapest Saturn cell is 16.10 km/s), as before
  3D; scale the colours per destination (the grid format already has `dv_color_range`)? Also: the
  Pluto chart's cheapest 3D cell sits on the axis edge (12000 d).
- The audio episodes' porkchop errors (#672 copy sweep): not doing (operator, 2026-12-20).
- Fixed on the branch (also on prod): after `/plan?dest=saturn`, choosing Mars in the select
  snapped back to Saturn.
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

## RFC-044 (arrivals), in progress

- Steps 1–5 done (5: the Lab's `mission-dv` and `rocket-lift` cards and MCP tools, the "Reach
  Europa" goal). Next: step 6 (/fly design round, the planet-centred arrival act), step 7 (docs).
- The rocket names /plan shows were the curves' English labels in every locale until step 5; they
  now come from the Lab's `lab_f_rocketlift_r_*` messages (`plan/rocket-name.ts`).
- The dv waterfall drew a false "Short by" row under every cost-only figure (dv-to-orbit, the
  descent cards); fixed in the shared chart in step 5, not looked at card by card on /lab.
- /fly Moon plan flights (no craft model): mid-transit the chase camera sits on the cislunar
  craft glyph (`fly-cislunar-overlays.ts`, the red sprite), which fills the view as a pixelated red
  disc. Seen 2026-12-22 on ORBIT and FLYBY under SwiftShader; not checked against the branch point
  or on a GPU. The catalog Moon missions carry models.
- /fly arrival at Bennu: at true scale with the 20 km station (Hayabusa2's at Ryugu), Bennu (245 m)
  is a speck in the wide shots; OSIRIS-REx's own 1.75 km orbit would frame it better (a per-body
  station is a design call).
- ru: the arrival act's strings put a nominative body name where Russian needs the genitive
  (`fly_arrival_cap_approach` "гравитации {body}" and others from 6a); the moon-trip strings were
  rewritten with "планеты {host}" / "спутника {moon}" (2026-12-22 grade), the 6a ones not yet.
- hi: `chip_label_apsides_perihelion` uses दृष्टिकोण (viewpoint) for "approach"; the arrival act's
  string was fixed to निकटतम पहुँच (2026-12-22 grade), this one not yet.
- Second versions left: the launch act (LaunchScene, LaunchTelemetry) keeps its own copy of the
  console, header and clock styles that the descent and arrival acts now share (`fly/act-hud.css`,
  TelemetryConsole, TelemetryGroup); moving it is its own change, checked pixel for pixel.
- Second versions left (advisor 2026-12-21): four lists of which bodies are giants or planets
  (`GAS_GIANTS` mission-dv.ts, `PLANETS` plan/chart.ts, `FLYBY_ONLY` /plan page,
  `HELIO_FLYBY_DESTINATIONS` fly/trajectory-type.ts) — the /plan and /fly ones go with their
  design rounds; the moons' µ
  and radii are "fact sheets", not NAIF;
- Europa Clipper's launch mass is 6,065 kg across the repo (mission, fleet, launch profile, 13
  locales) where NASA's press kit says about 5,800 kg (12,800 lb incl. 6,060 lb propellant; the
  6,065 looks like the propellant figure). Kept for now (decision 7 B: no extra research); a
  correction touches every copy and its translations.

## Waiting on the operator

- Done 2026-12-20: `LAUNCHES_BOT_TOKEN` renewed by the operator (secret dated
  2026-12-20T09:05:11Z). Regenerate visual snapshots on `tech-debt/0.9.15` (run 50605459608)
  succeeded: checkout passed (it failed there before, `could not read Username`). The bot pushes with
  it too: Refresh station TLEs pushed `4826cbf54fa` (scheduled, 09:59 UTC) and `bcff8e24803`
  (dispatched, 14:49 UTC) to `main`.
- The e2e build's compression (about 3 min a docker-e2e leg): skipping it there means nginx's
  `.br` serving is no longer tested. Compressing the client output only, without `.map` files,
  is safe for prod and e2e alike.

## Watch

- Dev-server e2e failures that pass alone were Vite re-optimising deps mid-run ("Failed to fetch
  dynamically imported module", a 500 page); on the production build the /plan specs pass (desktop
  47, mobile 48).

- Full e2e runs against the dev server (2026-12-21, three runs) fail a few tests that then pass
  alone (credit line, Psyche, Saturn, the ?dep deep links: element not found). Step 4's e2e runs on
  a production build (`vite preview`), as CI does; a failure there is real.

- `plan-references.spec.ts` "the credit line names JPL…" failed twice (with its retry) in a
  four-spec desktop run against the dev server (2026-12-21, after the per-type bake: no
  "NASA Glenn" link inside 5 s); then passed alone and in its own spec, 6/6. Cause unknown.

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

- **Better Earth imagery: satellite land (operator, 2026-12-22; take it up with that item).**
  Satellite land for both apps from NASA's Blue Marble, a true-colour satellite mosaic of the whole
  planet at 500 m per pixel.
  - Licence: NASA imagery is generally free to use with a credit ("NASA Earth Observatory"). Read
    the exact terms on NASA's page first, and stop if they block us.
  - The ocean keeps its depth colours and shading. The coastline is blended, not a hard jagged
    edge, and the seam at the edge of the detailed places is fixed in the same pass.
  - Both apps get the same land, with the credit on screen.

## Release (when 0.9.15 is cut)

Version bump, `build-offline-manifest`, `build-tech-bom`, iOS `MARKETING_VERSION`, CHANGELOG date,
`route-lastmod` last; `preflight:coverage`; full local e2e on the three projects, one project per
run (one run of all three passes the 2 h background limit); docker-e2e green on the branch and on
`main`; deploy; `validate-prod`; tag and Release; IndexNow (operator's go).

## Scratch and untracked

Never stage `docs/wip/2026-11-29-w12-closeout/`, `scripts/data/horizons/raw/fly/`,
`static/images/missions/mars2/02-640.webp`, `.impeccable/`, `data-sheet/` or `zz-*.tmp.*`.

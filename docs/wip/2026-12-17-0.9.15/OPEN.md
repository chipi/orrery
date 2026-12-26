# 0.9.15: what is open (2026-12-17)

0.9.14 shipped on 2026-12-17 (tag `v0.9.14` on `66ce9effd87`, deployed, `validate-prod` 77 passed).
Its list, with the evidence behind each item: [0.9.14 OPEN.md](../2026-12-14-0.9.14/OPEN.md).

## Moved here from 0.9.14 (operator, 2026-12-17)

- #672: 3D Lambert porkchops (RFC-043): done, RFC-043 closed 2026-12-20 by ADR-108 (steps 0–7).
  Its follow-ups: the per-destination colour scale and the axes that hold the optimum
  (`13b3fccecfe`, Pluto's 180° line `c3bdb0db443`) and #681, the moon leg in 3D (`4964ea75ba4`),
  are done. #680 (multi-rev) is done: built in RFC-045 steps 1–5 and closed 2026-12-23 by ADR-110.
  #682 (Earth→Moon in 3D) is done: built in RFC-046 steps 1–6 and closed 2026-12-24 by ADR-111.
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

## A push takes hours (operator, 2026-12-23: "fully unacceptable")

Checking and pushing one branch must not take hours, however big the change. Measured on the X3,
2026-12-22/23, for the RFC-044 checkpoint push:

- `preflight:coverage`: about 20 min (typecheck, lint, 733 unit files twice, validate-data twice,
  the full build).
- Full e2e, one project per run, `--workers=1`, 2,314 tests each: desktop 1.7 h, mobile 1.1 h,
  mobile-landscape 1.2 h (2026-12-23), so 4 h for the three, before any fix and re-run. That is
  past the 2 h background limit, so one command cannot run them all.
- Why so slow, as far as is known:
  - One worker, because a shared preview server dropped connections with two (CLAUDE.md).
  - SwiftShader: no GPU, so a planet scene draws at about 1.3 fps.
  - The machine is shared: load average 50-110 on 32 cores. It made unit tests time out
    (moon-transfer, 5 s) and one e2e page miss hydration in 30 s.
- To decide: which checks a push needs and which only a release does; e2e sharding or more workers
  on separate preview servers; a GPU or a quieter machine for e2e; and the slowest specs, measured
  from the run's durations.

## RFC-044 (arrivals): done

Closed 2026-12-22 by ADR-109 (steps 1–7, 6a–6g). Closed with it (2026-12-22):

- The Moon plan flight's red disc: under the craft-led coast shot's long lens the glyph, sized for
  the wide frame's lens, filled the view; the glyph now keeps the wide frame's size there, the
  catalog craft models keep theirs (`fly-camera-controller.ts`; e2e in `plan-to-fly.spec.ts`).
- Bennu's station: OSIRIS-REx's first orbit, 1.75 km from the centre, not 20 km (ADR-109 decision
  6; its caption in 13 locales; the altitude gauge keeps tenths under 10 km).
- ru: the 6a arrival strings take "тела {body}" / a colon where the name would need the genitive;
  hi: `chip_label_apsides_perihelion` says निकटतम पहुँच.
- One HUD: the launch act's console, title, clock and scrim are the shared ones (`act-hud.css`,
  `TelemetryConsole`, `TelemetryGroup`); pixel-identical but for the three ⓘ chips, now beside
  their headings as in the other acts. The way home, the deploy and the winged return share
  `fly/scene-act.css` (they were three copies; computed styles identical before and after).
- One answer to "is this body in the analytic ephemeris": `isAnalyticPlanet` (`planets.ts`), for
  `bodies.ts`, `plan/chart.ts`, `arrival-spec.ts` and the MCP registry (four copies). `FLYBY_ONLY`
  was already gone (`965a1dccd1c`); `GAS_GIANTS` (no surface) and `HELIO_FLYBY_DESTINATIONS` (a pass
  by default, Pluto included) answer different questions and stay apart, each saying why.
- /fly named Juno, Cassini, Galileo and every /plan ORBIT or LANDING at a giant a "Heliocentric
  flyby" and linked their CAPCOM wall to "Leave the solar system": a flight whose arrival act stops
  at the body is a transfer now (`trajectory-type.ts`).
- The moons' µ and radii are JPL SSD's satellite table (the ephemerides' GMs), not fact sheets:
  Phobos, Deimos, Io, Ganymede and Triton changed by 0.06–2 %; the Ganymede, Io and Triton grids
  re-baked.
- The full e2e of the RFC-044 checkpoint (2026-12-23; desktop 2,208 passed, mobile 1,685, landscape
  1,603) found and the branch fixed:
  - /plan's Δv/C3 switch is the shared chip radio.
  - The in-orbit tours link their shaders during the opening card.
  - The Lab's repeat cards get unique field ids.
  - The MESSENGER peakHold case flies its first Mercury flyby.
  - On a landscape phone /plan's chart was 40 px tall: the controls take one row each there, and the
    credit sits on the chart's edge (operator, 2026-12-23).
  - plan.spec's pin test picks its cells inside the heatmap (`plot-margin.ts`; operator,
    2026-12-23).
- Done: the `plan-selector-bar` baseline on mobile-landscape (it dated from 0.9.9, before the
  ORBIT chip) was regenerated on the branch, run 51285122571, `e9d9f958bd2`. Before the branch
  lands on main, add a real commit after that bot commit: docker-e2e skips a main push headed by
  one (regen-snapshots.yml).
- Watch: flaky in the full run, passed on retry and alone: /explore?mode=exhibit missed hydration
  in 30 s (desktop); universe-panels "the hero opens the lightbox" (landscape). A plan.spec re-run
  on mobile failed once on `net::ERR_NETWORK_CHANGED` (the host's network changed), then passed.
- Done 2026-12-23 (operator): Europa Clipper's launch mass is JPL's press-kit figure, about
  5,800 kg incl. 2,750 kg propellant, everywhere (mission, fleet, the Falcon Heavy profile, 14
  locales); 6,065 kg is in no NASA source (science review). Its C3 of 41.7 km²/s² has no source
  found: Spaceflight Now's 45,648 km/h at injection gives about 41 if burnout was ~300 km up
  (derived, not quoted).

## RFC-045 (#680, loop transfers): done

Closed 2026-12-23 by ADR-110 (steps 1–6). Kernel `revs` / `branch`; 16 baked family grids; /plan LOOPS
and `loops` / `branch`; /fly flies the looped arc; the Lab card and MCP tool take the inputs; Magellan
is the flown reference. e2e on the build, all three projects (steps 4 and 5). Reviewed by the science
reviewer and the advisor (2026-12-23); their fixes are in: the reference family rule, one loop guard
and URL writer, the kernel property test, the Magellan sources and wording, /credits. Watch: Magellan's
C3 and arrival v∞ are unpublished; NASA's 1990 guide's speeds near Venus are not v∞.

Mobile: mobile-e2e's size gate was red from the checkpoint fb0fe2dc299 (91.4 MB of 90; missed at the
time) and at 52615dd4662 (94.7 MB). Fixed 2026-12-23 (operator: "Stream loops + 92 MB"): the 16 loop
grids stream on the device, the budget is 92 MB for RFC-044's per-type grids. Watch the headroom.

## RFC-046 (#682, one Moon and the Earth→Moon chart in 3D): done, with open items

Closed 2026-12-24 by ADR-111 (steps 1–6). The one JPL Horizons Moon, 1900–2100; the chart from six
launch sites (six baked grids, five streamed on mobile); /plan's LAUNCH SITE and `site=`; /fly flies a
/plan Moon flight in the real planes from its site's window, Earth on its true axis; the Lab card and
MCP take `site`. Decisions: [682-design-decisions.md](682-design-decisions.md).

Open, from the ADR's "What was not done":

- Decision 6's flown references: done 2026-12-24 for Apollo 8, 10, 11, 12, 14–17 (LOI-1 from SP-4029,
  R52; Apollo 11's TLI too). Still not compared (no primary-sourced Δv found): Artemis I, Chang'e 5,
  the Luna missions. The other five sites' charts show no flown row. Chandrayaan-3 and SLIM are listed,
  not compared, as decided.
- Vostochny (R50) and Wenchang (R51): their site limits are from secondary sources, marked "2nd-hand"
  in the UI. They want primary sources.
- Not checked by eye: the craft over the pad at liftoff on /fly (the window test pins it within 5 km).
- Sriharikota, Tanegashima, Vostochny: no primary launch range found (searched 2026-12-24 and
  2026-12-25); the chart sets no limit there, and the code, credit and Lab assumption say "no primary
  range found". Secondary ranges exist (aggregators: 102–140°, 60–120°, 55–170°), not used. Leads not
  yet read: ISRO's PSLV User's Manual Issue 4 (1999, only on Scribd), the H3 User's Manual, JAXA's
  2010 Tanegashima range press release, the LVM3-M3 brochure (138°). A primary range would replace
  the open one (re-bake that site's grid).

## Kernel consolidation (ADR-112): done, with open items

Plan and status: [kernel-consolidation.md](kernel-consolidation.md) (A1–F5 done). Open:

- The flown entry corridor covers Earth, Venus and Jupiter only (the bodies with a mission's entry
  interface); Mars and Titan are not in it.
- /explore's wall-clock moon animations and the heliocentric moon systems keep their own motion
  (period from the kernel).
- Earth's equatorial radius: the kernel's 6,378.137 km (WGS 84); R16 prints 6,378.1366 (0.4 m).
- The audits covered `src/lib/physics/` and its callers, not `scripts/`.
- Route budgets: /plan 77 (75.8 measured), /lab 157; little headroom for the rest of the release.

- The Lab's ascent-guidance card (PEG): the lowest commanded pitch flips between about −12.4° and
  PEG's −30° clamp (`maxSinPitch` 0.5) every 10 kN of upper-stage thrust, before the US 1976 change
  and after it (200 km, 150–320 kN; old air: −12.4 at 180, 220, 250, 260 kN; new: 160, 200, 210,
  250, 270 kN). The card says lower thrust lofts harder; it does not hold. The default moved
  220 → 210 kN (operator, 2026-12-25), off the clamp. Operator, 2026-12-25: the first thing in
  0.9.16, not 0.9.15 (a look had begun: PEG's clamp is `maxSinPitch` 0.5, the card reports the
  minimum over every closed-loop state, so one clamped step sets it).

- Prod containers without swap (homelab's audit, 2026-12-26; operator: a 0.9.16 item): in
  `compose/docker-compose.prod.yml` no service sets `memswap_limit`, so each may swap as much again
  as its memory limit. cAdvisor on svc-1 at about 11:55Z: orrery-lab-api 384M limit, 23M swap in
  use; orrery-mcp 384M, 33M; orrery-web 192M, 6M. Infra sets `memswap_limit = mem_limit` on its own
  services. A prod-compose change: its own go, then a deploy.

## Science review, 2026-12-25: open items

Fixed in `e703c0487dc` and `92241a1f582`; not fixed, each needs a source:

- The Apollo CM's ballistic coefficient, 5,486 kg / 17.7 m² = 310 kg/m² (/fly's, every corridor
  figure): the 17.7 m² drag area is the profile's estimate, not a published Cd·A, and the 5,486 kg
  entry mass was not re-checked. The reviewer's recollection, 340–350 kg/m², is unverified.
- Galileo's entry angle, −8.6° (the Jupiter goal's preset and copy): not traced; JPL's arrival
  page says about 8.5°, the ASI reconstruction −8.4° ±0.1 (both via search summaries).
- The Moon landing's powered descent, 2.1336 km/s (the integrator flying Apollo 11's profile): no
  published Apollo 11 powered-descent Δv found to compare it with (its DOI, 23.3 m/s, matches
  SP-4029).
- Lower: Apollo 11's "~74°" azimuth is the inertial one (flown ~72° geodetic), not labelled; the
  6,378.1366 km attributed to the IAU may be IERS 2010's; Galileo's 255 g (model) against ~230 g
  (flown) is not labelled model against flown in the copy.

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

- validate-data warns "1 science section(s) changed since last review: skip-entry" (a warning, not a
  failure). The section last changed in 0.9.13 (`d37b6ef54fc`), the same on `main`: its review stamp
  is stale; re-review and `npm run stamp-science-review -- skip-entry`.
- `plan-to-fly.spec.ts` "the Moon plan flight's craft-led coast keeps the craft glyph small": failed
  once in the desktop e2e of RFC-046 step 2 and passed on retry (`897a7038b12`). Cause unknown.
  Re-run 2026-12-25 on a fresh production build (`ab7491b9593`, port 4174, `--repeat-each=12`):
  24/24 passed on desktop-chromium and mobile-chromium. Not reproduced; the stale preview servers
  on 4173 that day (404s on new hashed files) are a candidate, not shown.
- explore-readability hover flake: cause unknown (0.9.14 OPEN.md, item 12).
- universe-panels "black holes: the hero opens the lightbox" (release e2e, 2026-12-26): failed
  first try on mobile and landscape (passed on retry). Repeats: the branch 3 of 10 on landscape once,
  then 20 of 20 alone; main 10 of 10 and 20 of 20. Read as a load-dependent flake, not a branch
  regression (no /explore change in 0.9.15); cause not found.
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

# 0.9.14: what is open (2026-12-14)

One list for the release. It takes over from `../2026-12-07-0.9.13/OPEN.md`: what that list left
open and this one repeats is still open; anything not repeated here shipped in 0.9.13.

Branch: `tech-debt/0.9.14`, from `origin/main` at `cb8b2c4e404`.

## How 0.9.13 shipped (2026-12-12/13)

- PR #677 squash-merged as `d37b6ef54fc` (admin merge: `main` requires one approving review, as
  with #669 and #673). Two commits went straight to `main` after it: `7a10580fef6` (the Apollo 11
  reduced-motion marker tests, which failed main's docker-e2e) and `cb8b2c4e404` (the inlang
  plugin pinned in the repo, see below).
- Deployed `7a10580fef6` (run 49047639023); `validate-prod` 77 passed, 0 failed, footer v0.9.13.
  Tagged `v0.9.13`, Release published. IndexNow sent 17,360 URLs (both batches 200).
- The release PR took five pushes after the release commit, all for e2e: stale `/lab` figure
  assertions, a stale-tab menu that reloaded instead of opening (#588), the opening card over the
  play bar and over the site menus on a landscape phone, a shader warm-up that linked in view when
  capped, and test helpers that pressed PROCEED, which now plays the film under reduced motion.
- **What to do differently:** run docker-e2e on the branch early (`gh workflow run docker-e2e.yml
  --ref tech-debt/0.9.14`); it only runs on its own for the PR, and the 0.9.13 branch reached the PR
  with three weeks of untested e2e drift. Watch the shard list, not only the first failure: the
  watcher's output is truncated.
- **Local e2e pitfall:** killing a Playwright run by PID leaves its `vite preview` on 4173
  running, and the next run reuses it (`reuseExistingServer`). Two full runs failed by the
  thousand that way. Check `ss -ltnp | grep 4173` before a full run.

## Next up (operator, 2026-12-14)

1. **Two tests that pass only on retry** on `main`'s docker-e2e:
   `panel-gallery-viewer.spec.ts:51` (ISS module gallery; flaky on three runs) and
   `fly-apollo11-phase-markers.spec.ts:217` (the overlay on Mars missions, Mariner 4; once).
2. **RFC-042 (shader warm-up) to its end:** record the Apollo 11 phone result in §5d (34 links,
   233 ms blocked, longest 100 ms, 43 fps, likely partly cached from the STS-1 visits); step 6, the
   ADR; redo the end-user simulation on the shipped build.

## /fly

- Done 2026-12-14 (operator go): a quick SKIP no longer links the cruise's programs while the
  film runs; the clocks hold until the cruise warm-up is done (ADR-106, guard in
  `fly-shader-warmup.spec.ts`).
- Done 2026-12-14 (operator go): two causes of the descent's open stall.
  - **Every Moon mission rebuilt both trajectory tubes on every frame.** The tubes' `$effect`
    called the apsides update, which reads the film's day on a Moon mission. Apollo 11's cruise
    (prod build, phone profile, 8 s): script 23.8-37.1 ms a frame before, 8.7-13.7 after; 642 tube
    builds in one load before, 6 after. Guard: `fly-cruise-rebuilds.spec.ts` (93 rebuilds in 3 s
    before, 0 after), through `__flyTubeBuilds` (ADR-056 hooks).
  - **The ground texture now comes from a worker** (`src/workers/ground-texture.worker.ts`). Its
    idle slices did not finish before Apollo 11's descent, which computed the rest in one frame
    (566 ms, dev). The descent waits for it with its models.
  - **The acts' texture canvases stay in CPU memory** (`TEXTURE_2D`, `willReadFrequently`; 43
    calls in 26 files under `src/lib/three`, guarded by `texture-canvas.test.ts`). The descent's
    remaining ~480 ms frame was its main thread waiting on the GPU process, which spent 350 ms
    writing the pixels of its 2D canvases on their first upload (Chromium trace; the WebGL context,
    its sizing, first draw and links were ruled out earlier, and a context pool was reverted). Prod
    build, phone profile, 3 runs, worst frame: descent open 450-483 ms -> 167-250 ms; STS-1 launch
    1,083-1,100 ms -> 700-983 ms. Not measured: a real phone; whether the pixels change (the
    software 2D path draws the same gradients and image data; not diffed).
- **Done 2026-12-15 (operator: items 1-3):**
  - **The hero environment is per renderer** (`hero-materials.ts`). It is a render target, which
    exists only in the context that drew it; shared, every renderer after the first (each act after
    the cruise) bound a texture its context did not have and got no image-based lighting. Seen on
    `?quality=high`: the launch act's environment had no GL texture (`glTexture=false`, then
    `true`). The cost on SwiftShader, desktop, high tier: the launch's worst frame 1,000-1,367 ms
    -> 1,500-1,850 ms (the first lit draw; a real GPU not measured).
  - **The launch is prepared while the opening screen waits** (`prepareLaunch` in the page, then
    `ascentSummaryFor` and `prepareLauncherModel`, one idle slot each). STS-1, dev, phone profile,
    3 runs: the launch's worst frame 633-750 ms -> 400-417 ms; the opening screen's worst frame
    150-283 -> 167-300 ms (no clear change).
  - **Beat views linked with the cruise** (see ADR-106, not built): Vega 1's balloon and Voyager 1's
    narrow-angle camera, 2 links each in view before, 0 after. The moon pass no longer sets
    `needsUpdate` on every frame.
- **Still open on act opens:** coast, deploy/docking, return and winged return unmeasured; the
  moon-pass view on missions other than Dawn. The phone measurement in the FLY debug tab decides
  between a persistent act renderer and the one-context refactor.
- **Test duration (docker-e2e on 72710de7345):** 43 min wall, each shard ~9.5 min setup (6.6 min of
  it `npm run build`, done by all 20 shards) plus 10.7-33.5 min of tests (393 test-minutes in all).
  Playwright shards contiguous test ranges by count in file order, so the `explore-*` specs bunch.
  - **Done 2026-12-15 (operator go):** each leg's spec files come from `scripts/e2e-shard.mjs`,
    packed by recorded duration (`tests/e2e/shard-durations.json`, seeded from run 49512752194's
    logs). Simulated on that run: legs 8.9-31.3 min of tests -> ~20 each. Every leg now uploads
    `playwright-results.json` (artifact `e2e-results-*`); refresh the durations with
    `scripts/e2e-durations.mjs` when legs drift apart. The five grid keyboard-nav specs count as
    the median until then (the log names their helper, not them).
  - **Not done: building once.** `build/` is 3.9 GB, 3.3 GB of it `static/` copied (1,325 static
    files left out on purpose). A build job before the shards would add its ~8 min to the wall
    instead of the shards' parallel 6.6 min, and the minutes are free (public repo).
  - Open: the heaviest specs (`explore-hud` 28 min over three projects, `footer-dock` 18.5,
    `i18n-all-routes` 16.7, `select-focus` 16.6).

- **Flight films v2** (the HUD changed): the 12 in `~/Videos/orrery-flights/2026-12-04/` and the 18
  other iconic missions, to `~/Videos/orrery-flights/2026-12-12-v2/`, with
  `scripts/record-flights.mjs <outDir> --iconic`. Needs a working GPU: this machine's has no
  render node, and SwiftShader draws 3-4 fps at 1080p.
- Iconic missions, seen on the boards and not fixed: Rosetta's wake-up frame has no craft; its
  third Earth flyby is on the night side; the small bodies are stand-ins; the comet tail's sheath
  reads as a dark band; Shoemaker-Levy 9, the Enceladus plume and Galileo's probe at release are
  not drawn. The beat card's date drops the launch's time of day.
- Mission-file disagreements, reported, not changed (catalogue data changes only on approval):
  Hayabusa2's credit (three MINERVA-II hoppers; two flew); Dawn's Ceres insertion 2717.53 against
  JPL's 12:39 UTC (2717.05); Galileo's probe 47.4 against 47.6; Dactyl 1.4 / 1.5; JUICE's flyby
  distances; Juno's Europa time; the Roscosmos agency; Vega items.
- Anniversaries on the site, not tuned: Mariner 2 (14 Dec), Galileo at Jupiter (7 Dec), Huygens
  (25 Dec), New Horizons at Arrokoth (1 Jan), Chang'e 4 (3 Jan).
- `/fly`'s first load is 400 of 405 KB, lazy 208 of 215: moving the beat scenes and their source
  strings out of the first load gives back about 8 KB.

## Flight map and the CAPCOM wall (operator, 2026-12-15)

Mockups, rounds 1-4: https://claude.ai/artifact/H7GZXP2NEk7nJNA23ufyeq (scripts in the session
scratchpad). Design: CAPCOM keeps its name and becomes a small mission-control wall: an LED strip
(flight day, MET, UTC date and time, next event, T-minus), the flight map as the main screen
captioned with the trajectory label, LAST / NEXT screens, the flight plan as numbered console rows.
The anomaly monitor and the comms block go. Phones: the EVENTS tab becomes CAPCOM, no MAP tab.
Every value comes from the mission file, the launches data or the film clock; /plan flights get no
date.

Build order: PR 1 the plan drawing out of `draw2d` (`fly-frame-runner.ts:546-1098`) into one
function shared by the 2D view and the map, the launch-time test and data fixes, TA.md and the HUD
UXD/ADR; PR 2 the wall on desktop; PR 3 phone, landscape, RTL. The Lab silhouettes on their own.

Data, for the wall:
- Launch time: use the instant /fly already resolves (`resolveLaunchContext`,
  `src/lib/launches/launch-instant.ts`; `static/data/launches-historic/`, 7,296 entries). A unit test
  runs it for all 175 missions with their launchers and fails on a flown mission without a timed
  launch. My count, not that test: 81 by mission ref (second or minute precision), 65 with one
  timed launch on the date, 16 with several, 13 with none.
- Vostok 4: its launch (1962-08-12T08:02:17Z, "Vostok-3A No. 6") carries
  `orrery_mission_ref: "vostok-3"`, as does the 1962-08-11 launch. Waiting on the operator.
- Freedom 7: no launch on 1961-05-05 in the dataset (suborbital); a sourced time to add. Liberty
  Bell 7 not checked.
- Huygens: take Cassini's launch (as its trajectory does). Spectrum flight 2 (2026-09-05): flown or
  not, not checked.
- 51 of the 68 Earth missions have no events: the map shows launch and landing only.

Found on the way, not fixed:
- /fly's 2D view of Voyager 2: Earth, Neptune's ring and a dotted line; no Jupiter, Saturn or
  Uranus, and the inner system a few pixels wide.
- The 2D toggle did not respond for STS-1 and JWST in a scripted run (timeout on
  `fly-view-toggle`); cause not looked at.
- `voyager-2.json` lists Triton (4387.77 d) after Neptune (4388 d); the map sorts by MET.
- Parker's fly trajectory ends at the first perihelion (`ends_at_perihelion_au`): later events clamp
  to the end of the path.
- The anomaly banner's CRITICAL needs `dv_used`, which no mission carries; it reads NOMINAL on most
  flights. The comms block repeats the left panel's light time.
- `../2026-12-08-fly-flight-map-next.md` was stale: the Apollo 11 LOI/MCC-2 times were fixed in
  0.9.13 (`d37b6ef54fc`), and the /fly budget is 405 KB eager in `scripts/route-budget.json`.
- Phone tabs at 360 px: EREIGNISSE / ÉVÉNEMENTS need 85 px of an 80 px tab when four tabs show
  (moot with three).

Not covered yet:
- Mockup geometry: planet angles from mean longitudes, the Moon and Lambert paths drawn by hand;
  the build uses /fly's own arcs. One example mission per kind; the other 162 not looked at.
- Short desktop screens (under ~700 px tall), RTL, landscape phones: not mocked.
- The `draw2d` refactor size and the map's bundle cost: not measured. What `draw2d` draws for
  Earth-orbit and L1/L2 missions: not checked.
- The Lab silhouettes: the Apollo strip's 11 icons only; `probe`, `probe-burn`, `aeroshell` not
  drawn.
- The UXD that owns CAPCOM: not identified.

## e2e trim (operator, 2026-12-15)

- Four cuts applied, not committed, not run as specs: `footer-dock` and `i18n-all-routes`
  desktop-only, the two phase-marker parity specs off landscape, the `type-floor` sprite-label
  duplicate deleted. They do not shorten the wall clock: desktop sets it (advisor replay of run
  49512752194: desktop 20.1 min, mobile 17.7, landscape 17.1). `shard-durations.json` must zero the
  skipped entries in the same commit.
- Next, by wall time per risk (advisor, not measured): skip `validate-data` in the e2e legs on
  pull_request and workflow_run (37 s a leg; `ci.yml:122` runs it); attribute the 149 s silent
  stretch in `npm run build` with one timed build (brotli q11 suspected; lowering it is the
  operator's call); expose the explore dolly in `__exploreCameraState` and drop the 2.5 s sleeps
  (explore-hud, explore-readability, select-focus, surface-orbiter-select, surface-flat-patch);
  desktop trims (orbit-ruler locale checks to vitest, `surface-selected-site-zoom` poll,
  `type-floor` Lab fold); landscape skips only together with a leg move; Playwright install in the
  background during the build.
- Rejected: the keyword-grep landscape skip, station-assembly de/ar desktop-only, readability
  narrow-only, workers=2 (0.9.10 run 44638239726 timed out), retries changes (0 retries in all 20
  legs).
- Not covered: about half the desktop test time is in specs nobody read (`fly-render-validation`
  371 s, `footer-dock`'s body, `image-weight`, ...); flake rate beyond one run; the 20-job cap.

## Deferred to this release (operator, 2026-12-08 and 2026-12-10)

- #672: 3D Lambert porkchops.
- A mini flight map on /fly linking /fly and the Lab (`../2026-12-08-fly-flight-map-next.md`):
  assessment only, decide scope first. It includes two Apollo 11 event times in `apollo11.json`
  that disagree with NASA (LOI, MCC-2).

## Test and CI health

- Regenerate-snapshots workflow: checkout fails, `LAUNCHES_BOT_TOKEN` refused. The operator renews
  it in the repo's Actions secrets; the launches bot uses the same secret.
- Arabic scale-ladder test flaky on CI (`explore-hud.spec.ts:426`, ar, Milky Way, 393 px): right
  edge 412.5625 against 386 on two CI runs; passes locally. Reproduce in the docker-e2e image on
  the dev engine.
- Curiosity phase-marker flake (`fly-curiosity-phase-markers.spec.ts:130`, 0.9.12); first-attempt
  error not read.
- /explore specs about 1.5x slower per test on CI since 0.9.12: time the same specs on local
  `v0.9.11` and `v0.9.12` builds.
- docker-e2e is at 20 jobs, the concurrent limit: another shard means rebalancing.
- Mobile on-device budget 86 MB, measured 83.7.
- Fixed in 0.9.13, for reference: the MCP compute budget is checked on bare code, not under
  coverage (`test:coverage` sets `ORRERY_COVERAGE`); the inlang plugin no longer comes from a CDN
  (`inlang-plugins/`).

## Carried from the 0.9.12 plan

- A11Y: the a11y backlog (`a11y-gap-2026-05-15.md` items 2 and 5–14); check each in code first.
- D9: the impeccable review of the whole site (`.impeccable/`, gitignored).
- W7: flight lengths for 18 Earth-orbit missions with `transit_days` 0. W4: assess NASA's Eyes on
  the Solar System.
- F8 phase 2 (the scrubber layout).
- Waiting on the operator: C4 (museum rows, five open questions), R2 (#652, streamed 3D tiles),
  C6 (observability drill, which path to take down), W8-S2 (real devices on prod), a look at F8
  phase 1 on prod.

## Release (when 0.9.14 is cut)

- Version bump in the release commit, with the generated files: `build-offline-manifest`,
  `build-tech-bom` (`check-version-sync` names them), and the iOS `MARKETING_VERSION`.
- `preflight:coverage`, the full e2e on desktop, mobile and landscape on a free machine, docker-e2e
  green on the PR and on `main`, deploy, `validate-prod`, tag and Release, IndexNow.

## Scratch and untracked

Never stage `docs/wip/2026-11-29-w12-closeout/`, `scripts/data/horizons/raw/fly/`,
`static/images/missions/mars2/02-640.webp`, `.impeccable/` or `zz-*.tmp.*`. The untracked 0.9.13
notes (`iconic-missions-plan.md`, `iconic-sources/`, `lab-visuals/`, `mobile-feedback/`,
`rendering-fixes-plan.md`, `threejs-performance-opportunities.md`, `../rendering-todo.md`) are
the operator's to keep or drop.

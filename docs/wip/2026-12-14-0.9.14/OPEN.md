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

## Plan (operator, 2026-12-16: "plan is good, keep going"; everything lands on this branch)

1. Tighten: this list, the four retry-only e2e tests (Test and CI health), /fly first-load headroom
   (measured: no free move, see /fly below).
2. ADR-107 leftovers together: the wall's UTC column by precision; Gemini 6A's negative MET.
3. The 2D toggle that did not respond for STS-1 and JWST.
4. Note events on /fly and the busy play bar: mockups on the artifact page first, the operator
   picks, then build. The CAPCOM checks still open (touch wall, phone launch with panels, the map
   on more missions) go in its screenshot round.
5. Parker's path end; the Lab silhouettes (this branch, not a PR of their own).

### Inventory (2026-12-16; operator: "fix 1-7, one by one", then "look into 9-14")

1. OSIRIS-REx's SKIP not shown in 90 s on dev: not a defect, it shows within 5 s on the preview
   build.
2. Parker's HUD ETA beside ARRIVAL: `224fdf43baf`.
3. The iconic boards: Rosetta's wake-up and Earth #3 `3fda0351dda`, comet tail `49e258e153e`, SL9
   `7bd4ce9b19e`, Enceladus plume `b78fa7071c5`, probe releases `98cfeaba302`, small-body shapes
   `ec311115d1a` (Itokawa not shaped).
4. Beat card date: `9d4acff5b94`.
5. Earth missions with two events or fewer: Shenzhou 5, STS-1, STS-51-L `6bb47009012`. Left: Vostok
   4, Spectrum 1 and 2, Artemis III (no source with times, or not flown).
6. Lab map labels: `4f9b9a3a118`.
7. Data against sources: `c71a7ea3466`. Checked and left: Galileo probe 47.4 km/s, Dactyl, Juno's
   Europa time, Apollo 11 LOI and MCC-2, JUICE 2026. Reported, not changed: Shenzhou 5 landing MET
   0.8908 vs 0.8910 (06:23), STS-1 37 vs 36 revolutions, the `agency` "Roscosmos" on 26 Soviet
   records (operator's decision).
8. ~~`LAUNCHES_BOT_TOKEN`: the operator's (Test and CI health).~~ **Done 2026-12-20** (renewed; 0.9.15 OPEN.md).
9. Mobile budget: 88.4 of 90 MB (`npm run build:mobile`, no source maps, EXIT=0).
10. Act opens, SwiftShader, links in view: coast, deploy, docking, winged, the way home 0 each; the
    moon-pass view 5-8 at Enceladus, Io, Europa, 67P, now 0 (`e121ceb1e6d`).
11. /explore on CI: the multisampled scene target on a software renderer; fixed (Test and CI
    health).
12. explore-readability hover flake: cause still unknown. CI drew /explore at about 10 fps
    until item 11's fix; whether that moved the label is not shown. Watch the next docker-e2e runs.
13. The CAPCOM map on all 175 missions (dev, SwiftShader, 1280 px, contact sheets): no mark off
    the map or on another. Earth-orbit flights draw Earth, the orbit and the craft, no marks (by
    design). Open: Giotto, Vega 1 and 2 put the whole flight and its marks on the Sun at the
    centre (the frame fits Halley's orbit); Voyager 1's ARRIVAL ring is cut by the top edge.
14. The descent and the wall: on desktop the CAP chip reads pressed over the descent and no wall
    shows (the wall is for the cruise and the coast); on a phone the descent covers the HUD and
    CAP tabs (`elementFromPoint` at CAP: the descent canvas), so the wall cannot be opened there.
    The coast's raised tabs (`97c280033bb`) were an operator decision; the descent's is theirs too.
Also reported: the Shuttle ascent's OMS-2 beat at T+35:12 (STS-68 profile) against STS-1's own
OMS-2 at about T+44 min (its final mission report).

Operator, 2026-12-17 ("fix those 2"; "1a, 2a, 3a"):
- Data: STS-1 36 orbits (fixed); STS-1's own OMS-2 replaces the profile's beat (fixed, by
  `withoutOwnBeats`: also drops Shenzhou 1's generic ORBIT for its sourced one at 10 min);
  Shenzhou 5's landing MET 0.8908 is right (22:22:48 UTC), my report was wrong.
- 1a: the `agency` "Roscosmos" on Soviet-era records stays.
- 2a: CAP disabled in every act with no wall (opening, launch, descent, recovery), not only the
  descent: the launch had the same pressed-and-nothing state.
- 3a: the wall map fits the flight (`wallExtentAu`) and keeps 14 px for the anchor rings.

Done from the 2026-12-14 list: the gallery and Mars phase-marker retries (`3a83423ba87`,
`73d4f48097c`); RFC-042 to its end (§5d, ADR-106's end-user simulation).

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
- **Act opens, measured 2026-12-16 (SwiftShader):** every act and beat links 0 programs in view
  (the moon-pass view since `e121ceb1e6d`). Open: a real phone, which decides between a persistent
  act renderer and the one-context refactor.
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
- Done 2026-12-16 (inventory items 3, 4, 7 above): the iconic-board findings, the beat card's
  date and the mission-file disagreements. Open: Itokawa keeps the generic rock (its shape not
  confirmed against a source).
- Anniversaries on the site, not tuned: Mariner 2 (14 Dec), Galileo at Jupiter (7 Dec), Huygens
  (25 Dec), New Horizons at Arrokoth (1 Jan), Chang'e 4 (3 Jan).
- Done 2026-12-17 (operator: "explain and adjust"): the debug viewers load on demand
  (`1dee9a1b812`). `/fly` first load 411 -> 407 of 415 KB, lazy 213 -> 221, lazy budget 215 -> 230
  (SENTRY_SOURCEMAPS=1). As their own chunks they are 8.3 KB br; inside the page node they cost
  about 4.

## Flight map and the CAPCOM wall (operator, 2026-12-15; built 2026-12-16)

Built on `tech-debt/0.9.14` as [UXD-059](../../uxs/decisions/UXD-059-capcom-wall-led-clock-flight-map-and-numbered-flight-plan.md)
(plan `plan-findings-then-capcom.md` §7). Mockups rounds 1-5 and the built screenshots:
https://claude.ai/artifact/H7GZXP2NEk7nJNA23ufyeq. /fly budget 405 -> 415 KB br (operator go).

Done: CI green on `8f9b1e90823` with the `fly-mobile-tabs` baselines (CAP); ADR-107 migrated
(the UTC column and negative METs are plan step 2); Vostok 4's launch (e1ec7ca7f97); Voyager 2's
Triton after Neptune (4387.56 d, 4387.77 d since the migration).

Still open to close it:
1. Stale: the wall on touch screens over the coast was built in `97c280033bb` (HUD and CAP tabs
   over the coast); guard `fly-launch.spec` "a phone opens the CAPCOM wall over the coast".
2. Stale: the phone launch with a panel open keeps the compact frame (same commit); guard
   `fly-launch.spec` "compact frame". It failed once on the new pips (a stage tick took the tap),
   fixed in `26d8140d429`.
3. Done 2026-12-16: the map swept on 13 more missions (Cassini, Juno, New Horizons, Rosetta, Dawn,
   MESSENGER, Hayabusa2, Chandrayaan-3, Artemis I, Magellan, Ulysses, Hera, Psyche). Found and
   fixed (`fd5d91021ca`): discs that grew with their text, groups overlapping, marks off the edge.
   2026-12-16/17: all 175 missions swept (inventory item 13); OSIRIS-REx's SKIP showed in 5 s on
   the preview build.
4. Done 2026-12-16 (operator: "I agree with recommendations: fix it all"): the Lab filmstrip draws
   the filled silhouettes, all 14 kinds (`src/lib/lab/filmstrip-icons.ts`, SVG images on the canvas,
   the line icon until one decodes). Get to Mars: ORBIT INSERTION below MARS, MARS ORBIT on the
   ring's left, TRANS-MARS INJECTION above and left of the path; a label above its dot takes its
   leader under its last line (all six maps screenshotted). Found, not changed: Plan a Mission's
   LAUNCH WINDOW sits on EARTH and OBERTH DEPARTURE's text on dot 1.
5. Done 2026-12-16, round 6 option A: the play bar's numbered event pips (the wall's numbers, NEXT
   ringed, notes hollow; beats and stages faint ticks), the note caption (as the film passes a
   note, or on a click on its pip), and on desktop HUD, CAP and 2D in the play bar over the films.
   Guards: `journey-markers.test.ts` (eventPct, eventPips, notePassed), `fly-event-pips.spec.ts`.

Found on the way, not fixed:
- Fixed 2026-12-16 (the toggles moved into the play bar, item 5 above). The 2D toggle did not
  respond for STS-1 and JWST: On a desktop the
  page's toggle row (HUD, CAP, 2D; z-index 35) is under the launch and coast films (fixed, z 200)
  for the whole of both acts; the click hits the film's canvas, and keyboard focus still reaches
  the hidden buttons. Phones lift their tabs over the coast (z 202); desktops lift only the wall,
  so over a coast nothing closes the wall, hides the readouts or switches to 2D. Where the row
  goes over the films is a layout choice: it joins the play-bar mockups (plan step 4).
- Fixed 2026-12-16: the coast HUD's (i) chips took no click (its readout layer is
  `pointer-events: none` and they inherited it; 4/4 dead on Gemini 6A, 4/4 live in the launch
  scene). Guard in `fly-launch.spec.ts` (STS-1 coast).
- The flight computer (launch and descent scenes) and the CAPCOM wall (cruise and coast) are never
  on screen together: both follow `flyAct`, and no scene fades out after its act. Screenshots on
  the artifact page. The descent shot 2026-12-16 (inventory item 14); CAP is disabled there now.
- Done 2026-12-16: Parker and Solar Orbiter run on to their last event (Parker's P22, 2024-12-24;
  Solar Orbiter's polar imaging, 2026-02-18): JPL Horizons paths fetched to those dates
  (`RUN_ON_TO`), the film to the last event (`FLY_PATH_TO_LAST_EVENT`). Parker's wall: 0 of 8
  events "after the film" (was 4). The HUD's ETA counts to ARRIVAL since `224fdf43baf`. The two
  paths grew 8 -> 102 KB and 11 -> 187 KB.
- 4 of the 68 Earth missions have two events or fewer (Vostok 4, Spectrum 1 and 2, Artemis III):
  no source with times found, or not flown. Shenzhou 5, STS-1 and STS-51-L got theirs
  (`6bb47009012`).

## e2e trim (operator, 2026-12-15)

- Committed: the four cuts (`ce2c2d9a639`: `footer-dock` and `i18n-all-routes` desktop-only, the
  phase-marker parity specs off the phone legs, the `type-floor` duplicate gone), `validate-data`
  skipped in the e2e builds (`2cd7a59addd`), the /explore 2.5 s sleeps replaced by a camera-rest
  wait (`8deb72918b8`, `b8c0911353f`), durations refreshed (`16254f178bb`).
- 2026-12-17 (operator: "do now"), from run 49955261443's 20 logs (`1005d3c5c17`; 5,456 tests,
  333 test-minutes: desktop 150 over 8 legs, mobile 88 over 6, landscape 96 over 6; wall 31 min):
  - The legs are packed evenly on the recorded times (18.5-18.7 min each on desktop); the
    15.0-22.4 min they ran is each file's run-to-run spread, not the packing.
  - Done: `type-floor`'s Lab test waits for its canvases, not 1.5 s a goal (`48d6e8e22fd`;
    54.0 -> 30.6 s desktop, same machine).
  - Not done: the orbit-ruler locale tests check rendered line wrapping, which vitest cannot;
    `surface-selected-site-zoom`'s 800 ms waits also let the phone's follow-up click land on the
    gallery preview (about 40 s in all, a flake risk). /explore's load alone is 4-6 s a test on
    desktop, so the four heavy /explore specs shrink only by merging tests.
  - The build's two silent stretches (117 s after the client chunks, 86 s after the server's) are
    the compression plugin: brotli and gzip over every js, json, svg and map file, the server
    output included. docker-e2e serves those `.br` files through nginx, so skipping it there
    changes what the e2e tests; the operator's call.
  - The Playwright install already runs during the build (`ce2c2d9a639`).
- Rejected: the keyword-grep landscape skip, station-assembly de/ar desktop-only, readability
  narrow-only, workers=2 (0.9.10 run 44638239726 timed out), retries changes (0 retries in all 20
  legs).
- Not covered: about half the desktop test time is in specs nobody read (`fly-render-validation`
  371 s, `footer-dock`'s body, `image-weight`, ...); flake rate beyond one run; the 20-job cap.

## Moved to the next release (operator, 2026-12-17)

Items 4-5 of the 2026-12-17 list: the two deferred items below, and everything waiting on the
operator under "Carried from the 0.9.12 plan". Later: the anniversaries (ignored for now), real-phone
act opens, flight films v2, A11Y, D9, W7, W4, F8 phase 2, Itokawa, the four Earth missions with two
events or fewer. The artifact page comes over from the operator's other account.

## Deferred to this release (operator, 2026-12-08 and 2026-12-10)

- #672: 3D Lambert porkchops.
- ~~A mini flight map on /fly linking /fly and the Lab (`../2026-12-08-fly-flight-map-next.md`):~~ **Done** (built in 0.9.14 as the CAPCOM wall's flight map, UXD-059; Apollo 11's LOI and MCC-2 fixed in `d37b6ef54fc`):
  assessment only, decide scope first. It includes two Apollo 11 event times in `apollo11.json`
  that disagree with NASA (LOI, MCC-2).

## Test and CI health

- ~~Regenerate-snapshots workflow: checkout fails, `LAUNCHES_BOT_TOKEN` refused.~~ **Done 2026-12-20** (token renewed). The operator renews
  it in the repo's Actions secrets; the launches bot uses the same secret.
- /explore specs slower on CI since 0.9.12 (docker-e2e 45645545789 at v0.9.11 against
  49023278576 at v0.9.12): common tests 3,718 → 5,104 s (x1.37), per-test median x1.29; the
  non-explore specs slowed x1.29 too, on the same runner image (20261111.635), and so did `npm ci`
  (43-47 → 49-58 s) and the build (22-23 → 29-37 s). Local A/B (same machine, desktop-chromium,
  five /explore specs, 48 tests): 195 s at v0.9.11, 295 s at v0.9.12 (x1.52, median per test
  x1.54). Cause: the multisampled composer target (`createAaComposer`, 0.9.12). On SwiftShader
  /explore drew 29-30 fps at v0.9.11 and 9-10 at v0.9.12; `low` (2 samples) 10, `minimal` (none)
  34-36, the default tier with samples forced to 0 30-31. Fixed: a software renderer's auto tier
  does not multisample (`forRenderer` in quality-tier.ts); /explore 31.7-32.7 fps after. An
  explicit `?quality=` or saved choice still multisamples.
- Retry-only tests, checked 2026-12-16 against the last 15 docker-e2e runs:
  - `explore-readability.spec.ts:144` (pin hover, desktop shard 5): on `8f9b1e90823` the label sat
    1.22 and 1.79 px lower on hover, `cy` only; not reproduced locally (15/15, 6x CPU throttle, the
    idle drift running, fonts delayed; the drift turns about Sgr A*, so it does not move it). The
    test now measures the label against its own pin, the MW2 claim; with the hover-grown glow put
    back it fails by 20.2 px. What moved the whole scene on CI is not known.
  - ~~`explore-hud.spec.ts:426` (ar ladder at 393 px):~~ **Resolved** (no failure since): no failure in the 15 runs; the re-clamp and
    its guard test came in 0.9.12.
  - ~~`fly-curiosity-phase-markers.spec.ts:130`:~~ **Resolved** (desktop-only, no failure since): no failure in the 15 runs; desktop-only since
    `ce2c2d9a639`.
  - `fly-apollo11-phase-markers.spec.ts`: failed on landscape in two runs, both on commits before
    `78858d23098` (the on-screen check polls); none since.
- docker-e2e is at 20 jobs, the concurrent limit: another shard means rebalancing.
- Mobile on-device budget 90 MB (operator go 2026-12-16), measured 88.1.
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

## Rendering, not now (from the 0.9.13 notes, 2026-12-11)

Not started, each with what would start it. Nothing here was measured on a phone GPU; the frame
rates behind it are SwiftShader's.

- KTX2 / Basis textures (136 JPEGs in `static/textures`, 48 at 4k): new dependencies (operator
  approval). Start: an iOS memory problem (tab killed, context lost).
- One WebGL context for the cruise and every act (two at once today; a refactor of six act
  components). Start: iOS memory pressure, or first-visit shader links too slow.
- `alpha: false` on the renderers (F7; MDN: "can cause significant performance cost on some
  platforms"): a compositor effect SwiftShader cannot show. Start: an iPhone Safari measurement.
- The acts' film clock runs slow when frames are slow (STS-1 launch at about 4 fps: T+00:17 after
  15 s of wall time); the cause (a per-frame dt clamp?) was not read. Not checked since RFC-042.
- MSAA on /fly: the tier's `msaaSamples` never reaches the /fly composers (`fly-helio-scene.ts`).
  Quality, not speed. Start: the operator wants smoother edges.
- Static shadow maps for the landed descent (high+ only); context restore in place (a lost context
  reloads the page, `webgl-recovery.ts`); WebGPU, a render worker, pmndrs `postprocessing`, and
  geometry compression (no glTF shipped): later, each after a measured need.
- Two phone layout points from 2026-12-10 (the arrival title over the status card, the play bar
  over MISSION / EVENTS): reported then, not checked against today's layout.

## Release (when 0.9.14 is cut)

- Version bump in the release commit, with the generated files: `build-offline-manifest`,
  `build-tech-bom` (`check-version-sync` names them), and the iOS `MARKETING_VERSION`.
- `preflight:coverage`, the full e2e on desktop, mobile and landscape on a free machine, docker-e2e
  green on the PR and on `main`, deploy, `validate-prod`, tag and Release, IndexNow.

## Scratch and untracked

Never stage `docs/wip/2026-11-29-w12-closeout/`, `scripts/data/horizons/raw/fly/`,
`static/images/missions/mars2/02-640.webp`, `.impeccable/` or `zz-*.tmp.*`. The untracked 0.9.13
notes were deleted on 2026-12-17 (operator: "delete all we don't need"); what was still open in
them is under "Rendering, not now" above. Done there and not carried: the rendering fixes F1-F6
(`770e779f1c5`, `e6278e2689a`, `c321631c959`, `8f7cb213529`, `391a8d7ed8d`, F4, F5) and the 64
iconic heroes with their source notes (in `flight-beats.ts`).

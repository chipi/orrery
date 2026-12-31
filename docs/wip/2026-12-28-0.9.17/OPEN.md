# 0.9.17: what is done, closed and open

Branch `tech-debt/0.9.17` from main `8908e66ea82`. One PR for the batch, at the end. Nothing is
pushed yet. Figures are what the model reads at the branch head (2026-12-29); the CHANGELOG's
[Unreleased] section and the ADR amendments (ADR-088, ADR-104, ADR-113) carry the same numbers.

## Open

These are the items still open. Everything below this section is done or closed.

1. **Close-out, 2026-12-30: all gates PASS** (tooling; preflight 797 s; lint-cold 146 s), after
   these fixes, each the batch's own: two term misses kept (ru / sr-Cyrl render the stage's burn
   as its firing); link provenance regenerated (the skip-entry NTRS paper); InSight cut on a phone
   (its new events moved the seeded ground-shot angle 0.56 -> 0.76 rad and the lens hit its 80
   degree cap: the camera now backs off); Shenzhou's load-limit solve stopped at the chute
   (532 -> 248 ms, results byte-identical); the Mars atmospheres moved from the /fly bundle into
   the profiles (432 -> 430 KB) and the /fly JS budget raised 429 -> 431 KB (operator's go: 0.9.16
   was 427, the beat link +0.9, staged canopies +0.4, a Rollup chunk split +0.7). Four unit
   timeouts in one run were machine load (load 43.6 on 32 cores, another session's tests): the
   coverage run passed 12,074 tests when it fell. Touched e2e specs (fly-descent,
   fly-beats-layout, pwa, pwa-update) 57 passed on desktop and phone. Also fixed today: the
   precached i18n route maps (Firefox on iOS "500 Internal Error").
   Was: **Close-out gates not run** on this batch: `npm run close-out` (tooling, preflight with coverage,
   cold lint, the production build with route budgets), then docker-e2e on the release PR's head
   (all three projects) for the release, per the 2026-12-29 rule. The three e2e fixes from 0.9.16
   (lightbox, select-focus, fly-launch phone frame) and the Tests and CI items (item 2) are checked
   there: on CI after the push (operator: wait for CI).
   Then the release: version bump, the batch's one PR, merge, deploy, validate-prod, tag and
   release (AGENTS.md release order).
   The storyboard (operator, 2026-12-30: frames kept out of git, a zip on the release). After
   docker-e2e is green on the release PR's head and before the tag: serve that commit's
   production build (`node scripts/baseline-worktree.mjs <sha> --dir <scratchpad>/rel-0917`),
   run `npx tsx scripts/fly/beat-storyboard.ts --base <url> --out
   ~/.cache/orrery/storyboards/v0.9.17 --vp both` over all 109 beats (about 2 h, in the open
   with Monitor), and read every sheet by eye. A beat that fails or looks wrong is fixed before
   the tag. After `gh release create v0.9.17`, zip that folder and attach it:
   `gh release upload v0.9.17 storyboard-v0.9.17.zip`. 0.9.17's run is the first baseline; from
   0.9.18 the run passes `--against ~/.cache/orrery/storyboards/v0.9.17`.

2. **The Tests and CI items, on CI after the push** (operator, 2026-12-29: wait for CI): re-run
   the three 0.9.16 e2e fixes (`410cd11d232` lightbox, `b976550439f` select-focus, `2ba3e7d5a59`
   fly-launch phone frame) and the open flakes (`explore-readability.spec.ts:144` pin hover; the
   dev-server-only `plan-to-fly` and `plan-references`; `essays-head`, `gallery-head` and
   `science-tabs` from the 2026-12-29 dev-server phone run); time the slow specs never worked on
   (`fly-render-validation` 371 s, the four heavy /explore specs, `footer-dock`, `image-weight`, the
   orbit-ruler locale tests, `surface-selected-site-zoom`'s 800 ms waits); docker-e2e at its 20-job
   cap and the build's compression (about 3 min a leg); the route and mobile budget headroom
   (/plan 70.07 of 77 KB, mobile 86.4 of 92 MB); the entry-predictor Lab timing under load (1,515
   ms at load 54).

3. **Every signature beat checked, 2026-12-29** (operator: "find all missions that have moments and
   run each one"): the 109 beats of 28 missions, desktop 1280 x 800 and Pixel 5 portrait, played into
   on this branch and on a 0.9.16 branch-point server side by side (`beat-check-learnings.md`).
   No 0.9.17 regression on desktop. Found and fixed (this commit):
   - phone: the cruise and coast beat captions ran under the tabs raised in `0d75dd94f8d` (Gemini 8,
     Pioneer 10): both captions now sit at `--fly-caption-bottom`, 120 px up in portrait;
   - Apollo 11's touchdown (on 0.9.16 too): the two buttons covered the caption's last line on
     desktop, and on a phone (two rows) the readout strip and the caption; they now stack, measured;
   - desktop (on 0.9.16 too): the JPL credit, a fixed four-line block, covered a tall left column's
     last card; it is now the column's foot, one line under 1000 px of height.
   Still open, for the operator:
   - ~~at 1280 x 800, Cassini's left column ran under the play bar~~ fixed (operator's go): a
     desktop column taller than its box scrolls inside it (the wheel over a card scrolls it, 102 px
     for Cassini; no sideways scroll); Flight Params' Why? opens in the corner;
   - ~~the performance toast under the phone beat captions; Gemini 8's docking text twice (the note
     card and the beat caption)~~ fixed (operator's go): while a beat is on screen the toast waits
     and a note's card stays back (`beatOnScreen`);
   - ~~the film's end title over the phone's top status card; the flight-phase labels near Earth
     ("Separation", "Cruise") overprinting~~ fixed (operator's go): the end title sits under the
     top row on phones; the phase labels step down a line as the milestone labels did
     (`$lib/fly/label-stack`, shared by both);
   - ~~`fly-arrival.spec.ts` "the Moon" on the branch's dev server: desktop failed, failed, passed, passed;
     phone failed, failed, passed (its 5 s poll for `__flyMissionId`; the hook installs in 3-6 s at
     load 35-50)~~ settled (operator, 2026-12-30): on the production build it passed 9 of 9
     (`--repeat-each=3 --retries=0`, all three projects, 13.6-16.7 s each); the misses were the dev
     server's slow start under load, no spec change.
   Not covered: phone landscape; Philae's touchdown frame on a phone (its descent opens; the
   capture played on past it); pixel diffs are by eye on contact sheets.

4. **Beat links and the beat layout spec** (operator, 2026-12-29: public `?beat=` link, a gate on
   desktop and phone portrait, screenshots after a green release): `beatWindow()` and
   `/fly?mission=&beat=` (ADR-101 amendment), and `fly-beats-layout.spec.ts` over 13 key beats.
   Checked: on the dev server, all 13 links reach their beat on desktop and phone (one phone
   run lost Webb's separation to a dropped dynamic import under load; the spec passes it). On the
   production build: `fly-beats-layout` 26 passed (13 desktop, 13 phone portrait, landscape
   skipped); `fly-iconic-peakhold`, `fly-descent` and `fly-launch` pass on both projects. The
   caption check is a hit test (`elementFromPoint` over the overlap), because an act's full-frame
   scene covers the page's tabs and toast beneath it; a caption moved onto the tabs fails it.
   To run on CI with the batch.
   Not covered: phone landscape, the canvas, the other 96 beats. ~~Vostok 1's liftoff beat shows
   its caption but does not clear the frame~~ fixed (operator, 2026-12-30): `launchLiftoffBeat`
   joins `beatFrame`; the spec now also requires the clean frame on every captioned beat (it
   failed Vostok 1 on the old build and passes all 26 on the new).
   Screenshot baselines (layer 3) wait for a green release.
   The beat-check tooling (operator, 2026-12-30): `scripts/fly/beat-storyboard.ts` and
   `scripts/baseline-worktree.mjs` built, and the toast kept away when the tier was chosen
   (`offersDemotion`; the storyboard passes `?quality=low`). Checked: the helper's refusals (no
   dir, a dir inside the checkout, a bad ref, a worktree at another commit) exit 2; a fresh
   prepare at 8908e66 took 1 m 29 s, served 0.9.16 on its own port, and `--remove` left this
   checkout's node_modules whole; the storyboard on a preview build, Gemini 8 and Apollo 11 on
   both viewports, twice (the second `--against` the first): 4 of 4 shown each time, sheets read.
   Not run: a full storyboard of all 109 beats (about 2 h).
   Advisor review (2026-12-30) and the fixes (operator's go): the helper reused or removed any
   worktree of the repository, this checkout included, with `--force`; it now acts only on a
   worktree it made (a marker in the worktree's git folder), refuses one with changes before
   touching it, and serves a preview build unless `--dev` (a baseline dev server shares the
   linked `node_modules/.vite`). Checked: this checkout and a plain-git decoy worktree refused for
   reuse and removal (the real 0.9.16 worktree was not used as a target); a changed tree refused
   with its node_modules link intact; its own worktree reused and removed. The spec's note-card
   check could not fail (the card is `pointer-events: none`, invisible to the hit test, and sits at
   the top, never over the caption); it now requires no note card while a beat shows, and a mutant
   without the `beatOnScreen` gate failed Gemini 8 on desktop and phone ("a note card beside the
   beat caption"); restored, the spec passed 26 of 26. Storyboard: `--out` equal to `--against`
   and an unknown `--vp` refused; file URLs encoded; sheets wait for their images; phone cells
   240 x 520; the clean-frame flag read when the beat shows; trial `--against` the earlier run, 4
   of 4. Accepted as they are: the toast steps down once (Apply is a chosen tier, the operator's
   rule); the `?descent=1` prefetch's silent catch (the opening's prefetch does the same).
   Where a release's frames live, decided (operator, 2026-12-30): a local copy in
   `~/.cache/orrery/storyboards/<tag>/` plus one zip on the GitHub Release, never the repo; the
   steps are in item 1.
   ~~Found on the way, the same on 0.9.16: `?descent=1` keeps the play bar at 0 through
   the whole descent. The bar is banded only once a launch profile has loaded (`bandedBar`), and
   the descent link never loads it. A beat link to a landing loads the launch first, as a viewer's
   film does, and sets the mission clock to the landing; then its bar matches the pip-click path.
   Making the bar banded for any flight with a descent was tried and reverted: it moves every
   lander's opening pips.~~ Fixed (operator, 2026-12-30): the descent link fetches the launch
   profile alongside (the opening's own preparation, no launch act), so the bar is banded; Apollo
   11's opens at 0.804 and runs on (0.9.16: 0 throughout). `fly-descent` "the play bar runs in the
   descent band" failed on the old build (received 0) and passes; `fly-descent` and `fly-launch`
   63 passed, 51 skipped, all three projects.

### Moved into 0.9.17 and closed (operator, 2026-12-29)

From the earlier releases' carried lists (0.9.13-0.9.16 OPEN.md):

- **Phone descent act:** done. HUD and CAP ride over the descent at the top right (CAP disabled,
  no wall), at their own width (`0d75dd94f8d`).
- **Two phone layout points** (2026-12-10): done. Checked on a Pixel 5 portrait and landscape: the
  pip tooltip only on hover-capable pointers (it stuck over the arrival's status card and off the
  edge after a tap), the tabs raised clear of the pip numbers with the sheets, toast and start
  card, the JPL credit hidden under an open sheet (`0d75dd94f8d`).
- **Push speed** (operator 2026-12-23: "fully unacceptable"): decided a and b, done
  (`c0fe06362e6`). Release e2e is docker-e2e green on the release PR's head plus the touched specs
  locally (AGENTS.md and CLAUDE.md); `npm run close-out` runs its full-e2e gates only with
  `--with-full-e2e`; `preflight:coverage` and close-out run the unit suite once, with coverage
  (`preflight-smart.mjs --with-coverage`, `--plan-only` to print a plan). Not chosen: more local
  workers on separate preview servers, a quieter machine or a GPU.
- **F8 phase 2:** already built in 0.9.12 (`33ec4685927`: `wallTimeLayout`, the launch and descent
  bands laid out by watching time); the carried note was stale.
- **Itokawa:** done. The Gaskell shape model, 3,072 triangles, CC0, credited (`69d713f9cf8`).
- **The four Earth missions with two events or fewer:** done. Vostok 4 gained retrofire and
  ejection (secondary); Spectrum 1's liftoff is Isar's own; Spectrum 2 and Artemis III have no
  further timed events, Artemis III not flown (`07fbf383fcf`).
- **Science-review stamps:** done. skip-entry and flight-computers reviewed, fixed, retranslated
  in 13 locales and stamped (`07fbf383fcf`).

## Closed as documented (owner's go, 2026-12-29)

Researched to the end of the sources found. The model stays as it is; the reasons are here and in
each profile's provenance.

- **Vega C** cutoff: no flight's own state data (no VV25 or VV26 kit page like VV12's page 8) and
  no P120C or Zefiro 40 nozzle data (Bianchi et al., AIAA 2021-3703, 403; Betti et al., EUCASS
  2025, abstract only). The it.todo in `launch-timeline.test.ts` stays.
- **Proton/Briz-M:** about 120 m/s of stage 3's excess unexplained after the payload difference.
  The launch azimuth is fixed (below); stage times match ExoMars's own (RussianSpaceWeb); the stage
  masses are the guide's own (PMPG Rev 7 Section A). Unread: spaceflight101's ExoMars page (403).
  The it.todo stays.
- **Gemini VII** 5.22 g against 4.5 (a reconstruction; the crew reported 3.9): not the constant
  bank (the CMC's closed loop reads 5.00 g), and TM X-58100 tabulates no roll angles for VII, so
  there is no sourced bank to fly.
- **Entry headings** still missing: Artemis II (NASA's re-entry log gives the range, already in the
  profile, but no entry position or heading); Luna 16 and 24 (at 60-80° Earth's rotation moves the
  peak under 5 %, inside what the fitted angle absorbs).
- **Luna 16/24 entry angle:** the 80° fit stays. The 5-6° figure came from a 2020 paper on a crewed
  return; Popov's Russian original gives the 350 g "because of the large entry angle". Two pages
  (Roscosmos: 315 g, 10,950 m/s; epizodsspace.airbase.ru: 30° from vertical) were seen only in
  search summaries: one answered 403, the other and both web.archive.org copies were refused here.
- **Apollo-Soyuz** peak (4.18 g, not validated): JSC-10607 times entry interface to drogues at
  937 s, the model 742 s; meeting it needs about 4,400-4,800 km, across which the peak swings 2.4 to
  4.3 g, so the timing cannot settle it. The profile says so.
- **Apollo splashdowns** 1-4 % early (Apollo 11 900 s against 929 flown; 922 s before the reefing):
  the mains already fly close to TN D-7437's 1,171 m² (1,154), and landing on time would need about
  1,350 m². Part of it is the model's drogues opening 19 s after the flown ones.
- **Mars landers, good enough (2026-12-29):** InSight (trim lift fitted to its own track; 334 m/s
  and 462 Pa at the chute against about 352 and 511), Viking 1 (on its own file's entry state; 229
  m/s and 290 Pa against about 237 and 320; its lift direction fits the flight but is not sourced),
  Curiosity (its chute phase 98 s against 117: the area that fits the time puts its opening load 41 %
  over), Perseverance (on its reconstruction's entry state with Curiosity's drag area, 452 m/s and
  651 Pa against 414 and 518, the exponential atmosphere standing in for its unpublished table).
  Searched again (2026-12-29): no tabulated atmosphere for Perseverance (Dutta 2022 slides and
  Mischna 2022 give figures only; nothing on PDS) or Schiaparelli (Ferri et al. 2018 unreadable here;
  ESA's archive: 'No public data available yet'). Schiaparelli's chute already sits near ESA's
  figures: 177.2 s, 511 m/s, Mach 2.13 against 181 s, 480.6 m/s, Mach 2.05. Tianwen-1 and Mars 3:
  no reconstruction. All keep the exponential atmosphere and the generic opening.
- **Gemini XII's margin** (closed 2026-12-29, owner's go): it reads 0.863 of its flown 6.2 g
  against a 0.85 floor, on a derived range. TM X-58100 gives its sequence (45° from 400,000 ft,
  maximum lift 80-168 s after 300,000 ft, a constant roll to 215 s, reversals), but the peak falls
  in the reversal period, whose bank is not given; flown on that sequence it over-ranges whatever
  that bank (by 111 km at zero vertical lift), so the flight's lower L/D matters too. Both are in
  Table X, a scan that needs a PDF renderer lean-ctx does not allow (gs, pdftoppm). Re-check its
  check after any descent change.
- **Vostok and Voskhod** keep the generic canopy ramp: no chute sequence found, and their entry
  peaks (8.3-8.5 g) are above any opening.
- **Shenzhou's main opening** reads 4.43 g, above its 4.00 g entry and CAST's 4 g: it flies Soyuz's
  sequence (borrowed), so this is Soyuz's 13-ton limit carried onto a heavier module, not a Shenzhou
  figure.
- **Soyuz's heat-shield beat** stays at 2,000 m (an estimate), now long after the main opens at
  7.5 km.

## Done

### Entry and descent

- **Entry peak:** `entryPeakDecel` (before the first parachute) is what load limits, the lifting
  band, the Lab's entry cards and the flown-peak checks use; /fly's debug readouts and
  `scripts/descent-report.ts` show it beside the whole-descent peak. ADR-088 amendment.
- **Reefed parachute openings** (ADR-088 amendment): a parachute phase carries reefing stages (a
  share of the area the canopy adds, held for a time) and a fill time.
  - Sourced: the Apollo CM family (TN D-7437), Orion (CPAS: 8 s and 16 s cutters; reefing ratios are
    drag-area ratios), Soyuz (Lobanov, NASA TM-75577: drogue to 90 m/s, main reefed 4 s to 35 m/s;
    reads 90 / 34 m/s and about 126 kN against the 13-ton limit).
  - Borrowed and labelled: Crew Dragon, Gemini, Mercury (Apollo's stage areas on Orion's timing),
    Shenzhou (Soyuz's sequence).
  - Mars: Curiosity's disk-gap-band fills in MSL's reconstructed 0.635 s (Perseverance borrows it);
    its opening load reads 124.8 kN against 153.8 reconstructed, tested within 25 %.
  - Descent peaks now equal the entry peak except Shenzhou's reefed main (Dragon 5.64 -> 4.29 g,
    Soyuz 5.89 -> 4.84 g, Apollo 9 3.85 -> 3.25 g). Descents change length: Apollo 1-4 % sooner,
    Mercury and Dragon about 30 s, Gemini VIII 17 s sooner, Soyuz and Shenzhou about 230 s longer.
  - Fixed on the way: Skylab 2-4's unsourced chute areas (371 / 1,392 m²) became Apollo's; Gemini's,
    Chang'e 5/6's and OSIRIS-REx's drogue phases had less drag than the body; a provenance note had
    landed inside Apollo-Soyuz's beats in `3c2fbe6` (now a test checks every beat has a type).
- **Apollo CM Earth-orbit entries** (Apollo 7, 9, Skylab 2-4, Apollo-Soyuz) fly the CMC: Apollo 7
  3.37 g and Apollo 9 3.25 g against 3.33 and 3.35, checked within 15 %. ADR-104 amendment.
- **Chang'e 5 and 6:** the entry speed flies in its sourced Earth-fixed frame (Meng 2015) at L/D
  0.25: pulses 5.35 / 4.10 g against 4.984 / 3.973 flown. The first-pulse band went back from
  +18 % to 15 % (owner's go). ADR-113 amendment.
- **Gemini:** drag area 6.4 m² from TM X-58100's axial-force coefficient (reference area assumed).
  VIII 5.89 g (5.4 flown) and XII 5.35 g (6.2) checked within 15 %. III flies its flight L/D (0.11)
  and sourced bank sequence: 4.31 g against 4.3, in its own test labelled partly fitted (its L/D was
  picked with the 4.3 g in view).
- **Crew Dragon:** range 2,900 -> 3,000 km on all three flights: 4.29 g against Behnken's "about
  4.2 Gs" (secondary), held by a labelled regression pin (the range was set to meet it).
- **Earth's rotation** on derived inclinations: Freedom 7 (31.9°), Liberty Bell 7 (30.2°, from
  spacefacts' splashdown point, which matches NASA's 262.5 n mi), Hayabusa 2 (63°).
- **Lunar first pulses:** no defect found (Apollo 11 6.13 g against 6.73; 0.12° of entry angle
  covers it).

### Ascent

- **Vega:** the pitch table is fitted to VV12's flown states (kit page 8); P80 and Zefiro 23 carry
  sea-level ratings derived from their nozzles (secondary source); the AVUM's first burn ends on
  VV12's near-circular orbit (new `injectionOrbit` form with only `perigeeAltM`, 342 km; AVUM dry
  mass refitted 600 -> 650 kg): cutoff 995 s / 348 km against 997 s / 353 km, a timeline row again.
  Zefiro 9 separation 214 km and about 7,440 m/s against 213 km and 7,397 m/s (Earth-relative).
  Apogee band 300-600 km (owner's go).
- **Proton/Briz-M** launches on its derived 63.6° azimuth (51.55° parking orbit) instead of due
  east: stage 3 separates 30 m/s slower, Briz-M first cutoff 935 s.

### Other

- **Timeouts:** free-return and the Galilean gradient get a measured 20 s timeout (operator's go).
- **Budgets:** /lab and /plan import their data loaders directly (161.9 -> 153.9 KB, and
  77.10 -> 70.07 KB); /fly 429 and /moon 306 for the regrouped chunks (operator's go). Mobile:
  the image credits stream with the images, 92.0 -> 86.4 MB of 92.
- **Reviews:** two read-only advisor reviews (2026-12-29); their findings are fixed or listed above.

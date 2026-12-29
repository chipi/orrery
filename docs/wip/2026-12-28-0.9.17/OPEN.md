# 0.9.17: what is done, closed and open

Branch `tech-debt/0.9.17` from main `8908e66ea82`. One PR for the batch, at the end. Nothing is
pushed yet. Figures are what the model reads at the branch head (2026-12-29); the CHANGELOG's
[Unreleased] section and the ADR amendments (ADR-088, ADR-104, ADR-113) carry the same numbers.

## Open

These are the items still open. Everything below this section is done or closed.

1. **Close-out gates not run** on this batch: `npm run close-out` (tooling, preflight with coverage,
   cold lint, the production build with route budgets), then docker-e2e on the release PR's head
   (all three projects) for the release, per the 2026-12-29 rule. The three e2e fixes from 0.9.16
   (lightbox, select-focus, fly-launch phone frame) and the Tests and CI items (item 8) are checked
   there: on CI after the push (operator: wait for CI).
   Then the release: version bump, the batch's one PR, merge, deploy, validate-prod, tag and
   release (AGENTS.md release order).

### Moved into 0.9.17 (operator, 2026-12-29)

From the earlier releases' carried lists (0.9.13-0.9.16 OPEN.md):

2. **Done 2026-12-29:** ~~**Phone descent act:**~~ HUD and CAP ride over the descent at the top
   right (CAP disabled: no wall), sized at their own width. **Phone descent act:** on a phone the descent covers the HUD and CAP tabs, so neither can be
   reached there (0.9.14 OPEN.md item 14; CAP is disabled in acts with no wall since 0.9.14's 2a,
   the phone case was left). The coast raises its tabs (`97c280033bb`); the descent's is the
   operator's call.
3. **Done 2026-12-29:** ~~**Two phone layout points**~~ checked on a Pixel 5 (portrait and
   landscape) and fixed: the pip tooltip only on hover-capable pointers (it stuck over the arrival's
   status card and off the edge after a tap), the tabs raised clear of the pip numbers (with the
   sheets, toast and start card), the JPL credit hidden under an open sheet. **Two phone layout points** reported 2026-12-10, never checked against today's layout: the
   arrival title over the status card, the play bar over MISSION / EVENTS.
4. **Decided 2026-12-29 (operator: a and b), done:** release e2e is docker-e2e green on the release
   PR's head plus the touched specs locally (AGENTS.md and CLAUDE.md rewritten; `npm run
   close-out` runs its full-e2e gates only with `--with-full-e2e`); `preflight:coverage` and the
   close-out run the unit suite once, with coverage (`preflight-smart.mjs --with-coverage`,
   `preflight:full:coverage:body`; `--plan-only` prints a plan without running it). **Push speed** (0.9.15 OPEN.md, operator 2026-12-23: "fully unacceptable"): preflight:coverage
   about 20 min, full e2e about 4 h for the three projects at one worker. To decide: which checks a
   push needs and which only a release does; e2e sharding or more workers on separate preview
   servers; a GPU or a quieter machine; the slowest specs.
   Looked at 2026-12-29 (no new measurement; the figures are 0.9.15's): a push already runs only
   the smart preflight (`scripts/preflight-smart.mjs`, checks chosen by what changed), and CI runs
   on every push to `tech-debt/**`. The hours are the release rule in CLAUDE.md / AGENTS.md: the
   full local e2e on the three projects at one worker (about 4 h on this machine, SwiftShader, load
   50-110), plus `preflight:coverage` running the unit suite twice (`npm run preflight && npm run
   test:coverage`, about 20 min). Options, for the operator:
   a. Release e2e on CI instead of locally: docker-e2e already runs the three projects in 20
      shards (31-43 min wall in 0.9.14); the release check becomes "docker-e2e green on the release
      PR's head", plus a local run of only the specs the batch touched. Needs the CLAUDE.md and
      AGENTS.md rule changed.
   b. `preflight:coverage` runs the unit suite once, with coverage (drop the plain run before it):
      about one suite's time saved.
   c. Local e2e on more workers, each with its own preview server (the shared one dropped
      connections at two): engineering work, still on a software renderer.
   d. A quieter machine or a GPU for e2e (infrastructure).
5. **Already done (found 2026-12-29):** the scrubber layout follows the activity clock since 0.9.12 (`33ec4685927`: `wallTimeLayout` in `src/lib/fly/fly-clock.ts`, used by /fly's launch and descent bands); the carried note was stale. ~~**F8 phase 2:** the scrubber layout (descent-timewarp, launch-coast-warp) still follows the old
   time-warp, not the activity clock (`2026-11-25-f8-activity-clock.md`). Mockups first, the
   operator picks, then build.~~
6. **Done 2026-12-29:** Itokawa flies the Gaskell shape model (3,072 triangles, CC0, credited in data-sources). ~~**Itokawa** flies the generic stand-in rock (`src/lib/three/fly-rock.ts`, axes 535:294:209): its
   own shape model is the Hayabusa team's (to be sourced, with its licence).~~
7. **Done 2026-12-29:** Vostok 4 gained retrofire and ejection (secondary); Spectrum 1's liftoff is Isar's own; Spectrum 2 and Artemis III have no further timed events. ~~**The four Earth missions with two events or fewer:** Vostok 4, Spectrum 1 and 2 (no timed source
   found in 0.9.14), Artemis III (not flown).~~
8. **Tests and CI:**
   - Re-run the three e2e fixes from 0.9.16 (`410cd11d232` lightbox, `b976550439f` select-focus,
     `2ba3e7d5a59` fly-launch phone frame) and the open flakes: `explore-readability.spec.ts:144`
     pin hover (cause unknown), the dev-server-only `plan-to-fly` and `plan-references` failures.
   - Slow specs never worked on (0.9.14 "e2e trim"): `fly-render-validation` (371 s), the four heavy
     /explore specs, `footer-dock`, `image-weight`, orbit-ruler locale tests,
     `surface-selected-site-zoom`'s 800 ms waits.
   - docker-e2e at the 20-job cap; the build's compression stretches (about 3 min a leg).
   - Budget headroom: /plan 70.07 of 77 KB, mobile 86.4 of 92 MB; /fly and /moon raised again.
   - Science-review stamps: `validate-data` reports "2 science section(s) changed since last
     review: flight-computers, skip-entry": re-review, then `npm run stamp-science-review`.
   - The timing tests under load: the entry-predictor Lab budget (1,515 ms at load 54) was not
     followed up after 0.9.16.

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

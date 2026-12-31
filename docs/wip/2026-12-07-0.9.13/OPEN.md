# 0.9.13: what is really open (2026-12-10)

One list, consolidated from the 0.9.13 wip notes (mobile-feedback, lab-visuals, explore-scale-panel,
science-lab-links, next-phase-open-items), which were deleted once this file held what they left
open; they stay in git history. Everything those notes listed as open and the code shows shipped is
not repeated here. New missions are out of scope (`candidate-missions.md`).

## Decided 2026-12-10 (operator)

- /science navigation: direction C shipped in 0a16364e617 (topic banner, tab strip, icon rail).
- /explore comparison lines: the five with published sources ship (sources in `ScaleStrip.svelte`);
  the Cosmic Web line (our own lookback integration) is dropped, as are the three design ideas.
- Lab entry heights for Venus and Jupiter: kept as labelled model settings.
- ~~Lab figure pieces never built~~ **Dropped by the operator 2026-12-10:** (speed arrows, Mars 2020's flown transfer, drag handles, the
  launch-window play control and the rest of the 2026-12-07 list): dropped.
- The launch-window and cislunar caveats: a sentence each in the card text.
- Lab constants: all labelled model settings on their figures or sourced; the descent footer now
  also names the 1 m/s target. The 6 g hold, 400 m/s hand-off and 4.5–6.0° corridor are no longer
  in the code.

## Decided 2026-12-10, afternoon (operator): phone screens

- /explore: on a phone the scale panel is a chip (SCALE · value), opened by a tap.
- /missions/launches: the search and the agency row are in the SEARCH / FILTER panel, as on
  /missions and /programs; /gallery/deep-sky has a FILTERS panel for its observatory chips.
- Browse toolbar on a phone: the sort dropdown alone, in the GRID / LIST row, in the chips' type.
- Filter labels above their chips on every browse page; the search field 480 px wide on desktop.
- A sweep of 50 routes (en, de; 393 × 852) found nothing else over 6 % of the screen but the /fly
  start card (meant to cover it) and /plan's closed sheet handle.

## Open

- Done 2026-12-11: the e2e specs the phone changes touch, on desktop and mobile. explore-hud and
  explore-scale-panel measured the scale panel closed (a chip below 600 px); they open it now
  (`_helpers/scale-panel.ts`) and pass, 53 of 53 on mobile; explore-hint, explore-milky-way and
  catalogue-pattern-programs-launches passed unchanged.
- Review the topic icons of the new /science navigation again (the phone's topic banner and
  sheet, the desktop icon rail).
- Local commits not pushed (operator decides when).

## Iconic missions (batches 1-4, `f7f20417b85`): open

- Seen on the boards, not fixed: Rosetta's wake-up frame has no craft; its third Earth flyby is
  on the night side; the small bodies are stand-ins (shape and colour, not models); the comet
  tail's sheath reads as a dark band; Shoemaker-Levy 9, the Enceladus plume and Galileo's probe
  at release are not drawn.
- The beat card's date drops the launch's time of day (beats count MET from the launch moment,
  the film's day 0 is the departure date at midnight).
- Mission-file disagreements, reported and not changed (operator: catalogue data changes only on
  approval): Hayabusa2's credit says three MINERVA-II hoppers (two flew); Dawn's Ceres insertion
  2717.53 against JPL's 12:39 UTC (2717.05); Galileo's probe 47.4 against 47.6; Dactyl 1.4 / 1.5;
  JUICE's flyby distances; Juno's Europa time; the Roscosmos agency; Vega items.
- Two catalogue days batch 1 had overwritten without approval (Voyager 2 at Neptune, Pioneer 11
  at Saturn) were restored in `bbde107a425`.

## Standing backlog (from the 2026-12-06 handover)

Merged 2026-12-10. The early SKIP and the landed hold were fixed in `cc594fd459d`; for the rest no
fix commit was found. 0.9.13 takes only the first two /fly items (the empty frame, the re-render);
everything else rolls over to 0.9.14 (operator, 2026-12-10).

/fly:

- Done 2026-12-11: the launch-to-cruise empty frame (Apollo 17). The cruise canvas drew its old
  wide shot in the frame the ascent ended, before the camera reset; the ascent's last frame now
  holds one frame until the cruise has drawn framed on Earth. Measured per frame (every canvas
  read after each animation frame): the first cruise frame went from 21-30 lit pixels at 320x200
  to 128, like the frames after it.
- Done 2026-12-11: boards 10 and 11 on the Horizons paths. The craft is at the body at 6 of 7
  flyby beats; BepiColombo's orbit insertion (MET 2954) sat on the film's last day and drew black
  in the closing fade. Running the film on did not work (Horizons' path leaves Mercury after
  21 November, 3 million km by day 2972), so the beat is gone and the arrival's capture-burn shot
  is the moment.
- Anniversaries on the site and not tuned: Mariner 2 (14 Dec), Galileo at Jupiter (7 Dec),
  Huygens (25 Dec), New Horizons at Arrokoth (1 Jan), Chang'e 4 (3 Jan).

Test and CI health:

- Arabic scale-ladder test flaky on CI (`explore-hud.spec.ts:426`, ar, Milky Way, 393 px): right
  edge 412.5625 against 386, the same value on two CI runs; passes locally. Reproduce in the
  docker-e2e image on the dev engine.
- ~~Curiosity phase-marker flake~~ **Resolved in 0.9.14** (no failure in 15 runs): (`fly-curiosity-phase-markers.spec.ts:130`, once on main's
  docker-e2e for `33ec4685927`, passed on retry); first-attempt error not read.
- /explore specs about 1.5x slower per test on CI since 0.9.12 (landscape shard 2: 319 s to 450 s
  for the same 40 tests). Time the same specs on local `v0.9.11` and `v0.9.12` builds.
- docker-e2e is at 20 jobs, the concurrent limit: another shard means rebalancing.
- ~~Regenerate-snapshots workflow broken:~~ **Done 2026-12-20** (token renewed): checkout fails, `LAUNCHES_BOT_TOKEN` refused (repo
  settings: operator).
- Mobile on-device budget 86 MB, measured 83.7: 2.3 MB of headroom.

Carried from the 0.9.12 plan:

- A11Y: the a11y backlog (`a11y-gap-2026-05-15.md` items 2 and 5–14); check each in code first.
- D9: the impeccable review of the whole site (`.impeccable/`, gitignored).
- W7: flight lengths for 18 Earth-orbit missions with `transit_days` 0. W4: assess NASA's Eyes on
  the Solar System.
- F8 phase 2 (the scrubber layout).
- Waiting on the operator: C4 (museum rows, five open questions), R2 (#652, streamed 3D tiles),
  C6 (observability drill, which path to take down), W8-S2 (real devices on prod), a look at F8
  phase 1 on prod.

Deferred to the next release (operator):

- #672: 3D Lambert porkchops.
- ~~A mini flight map on /fly linking /fly and the Lab~~ **Done** (0.9.14, UXD-059; LOI and MCC-2 fixed in `d37b6ef54fc`): (`../2026-12-08-fly-flight-map-next.md`),
  including two Apollo 11 event times in `apollo11.json` that disagree with NASA (LOI, MCC-2).

## Release (when 0.9.13 is cut)

- Linux visual baselines (dev engine); `preflight:coverage` and a cold-cache lint; the full e2e on
  desktop, mobile and landscape; version bump, deploy, `validate-prod`, then tag and Release.

# 0.9.13: what is really open (2026-12-10)

One list, consolidated from the 0.9.13 wip notes (mobile-feedback, lab-visuals, explore-scale-panel,
science-lab-links, next-phase-open-items), which were deleted once this file held what they left
open; they stay in git history. Everything those notes listed as open and the code shows shipped is
not repeated here. New missions are out of scope (`candidate-missions.md`).

## A. Decisions for the operator

1. **/science navigation.** Three directions, mockups in `science-nav-mockups/` (A two pickers;
   B breadcrumb and contents sheet; C topic banner, tab strip, icon rail). The note recommends C.
   Nothing built.
2. **/explore comparison lines.** Six light-travel lines, fact-checked 2026-12-07, not shipped
   (table below). Also three design ideas: a "× the level below" row (69×, 4.8×, 3×, 5.2×, 3.8×
   from the Milky Way outward), tapping the size row to open the level's story, a "light left in
   <year>" row for the neighbourhood.
3. **Lab entry heights for Venus and Jupiter.** Deferred 2026-12-08: today the 122 km start and
   60 km floor are labelled model settings there; the options are heights scaled to each
   atmosphere, or real probe entry altitudes with a source.
4. **Lab figure pieces never built.** orbit: speed arrows. transfer-ellipse: Mars 2020's flown
   transfer, dragging the arrival point. cislunar-eci: the burn arc and escape-speed margin.
   launch-window: play/pause, the window's width. ascent: the true-geometry inset, the open-loop
   switch, Atlas V 541's events. moon-phase: the axis position angle. assist-turn: the
   trailing/leading switch (teaches nothing with a Hohmann arrival), the atmosphere band (no
   source). entry-corridor: the capsule glyph, dragging the entry line. entry-range: dragging the
   pin. entry-steering: dragging L/D, angle and bank; Artemis I's skip apogee (no downrange in the
   source). ground-track: observer pin, space-fixed inset, UTC readout, PageUp/Down. descent:
   an Apollo anchor (the model is vertical from 2.5 km). escape verdict: the tour's speeds run high
   (32 km/s leaving Neptune against Voyager 2's ~16).
5. **Card text for two caveats.** The launch-window (circular model, 259-day flight against Mars
   2020's 203) and cislunar (a few km miss) caveats sit in figure footers; the note says a sentence
   in the card would say it better.

### The comparison lines (fact-checked 2026-12-07, not shipped)

| Level | Line | Check |
| --- | --- | --- |
| Milky Way | Light from the galactic centre left about 26,700 years ago; crossing the whole disc takes about 100,000 years. | 8.178 kpc (GRAVITY 2019, A&A 625, L10) × 3.2616 = 26,673 ly; disc: NASA Imagine |
| Local Group | The light you see from Andromeda left about 2.5 million years ago, long before Homo sapiens (about 300,000 years). | 783 kpc (McConnachie 2012) = 2.55 Mly; Hublin et al. 2017, Nature 546, 289 |
| Local Sheet | A beam crossing the sheet would have set out about 33 million years ago, around the start of the Oligocene (33.9 million years ago). | 10.4 Mpc (McCall 2014) = 33.9 Mly; ICS chart |
| Virgo Supercluster | Light from the Virgo Cluster, 16.5 Mpc (about 54 million light-years) away, set out about 54 million years ago, near the start of the Eocene (56 million years ago); the distance is good to about 7%. | Mei et al. 2007, ApJ 655, 144 (16.5 ± 1.1 Mpc); ICS chart |
| Laniakea | Light crossing Laniakea set out about 520 million years ago, in the Cambrian, when the first trilobites appeared. | 160 Mpc (Tully et al. 2014) = 522 Mly; Cambrian 538.8–485.4 Ma; first trilobites ~521 Ma |
| Cosmic Web | Light from the Sloan Great Wall, the farthest structure drawn (about 300 Mpc), set out about 1 billion years ago, before the first animals. | z = 0.071, lookback 0.95 Gyr (own integration, flat ΛCDM H0 = 70, Ωm = 0.3: not a published figure); Ediacaran animals ~575 Ma |

## B. Unsourced numbers in Lab figures (to source or label as model settings)

- entry-corridor: capture floor `CAPTURE_ALT_KM = 60`; entry interface 122 km (R3's 400,000 ft
  is 121.92 km); µ = g·R² from the card's inputs.
- entry-range: the 7.82 km/s return; ballistic coefficient 400 kg/m².
- entry-steering: ballistic coefficient 400 kg/m², the 6 g hold, the 400 m/s hand-off; the model
  corridor (4.5–6.0° at L/D 0.3) leaves Apollo 11's flown 6.48° outside.
- descent-guidance: start height 2.5 km, gain 0.09 /s, terminal 1 m/s, soft line 3 m/s.

## C. Small checks (measure first; fix if real)

- /explore/black-holes/sagittarius-a-star at 393 px: the credit link under the figure is 18 px tall.
- /lab at 393 px: "Focus this cell" sits over a long card title.
- /gallery/deep-sky: the observatory chips wrap to 3 lines (7 in de).
- Lab launch-window: no play control.

## D. From the /fly HUD review (2026-12-10)

- Phone, booster return: the minimal set shows the second stage's numbers over the booster's landing.
- Hakuto-R: the camera loses the lander in its last seconds.
- Launch telemetry: stage names cut in the 76 px column ("Core stag…"); the full name on hover only.

## Release (when 0.9.13 is cut)

- Linux visual baselines (dev engine); `preflight:coverage` and a cold-cache lint; the full e2e on
  desktop, mobile and landscape; version bump, deploy, `validate-prod`, then tag and Release.

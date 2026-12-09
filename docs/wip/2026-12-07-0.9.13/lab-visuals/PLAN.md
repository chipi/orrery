# Lab figures: the build schedule (operator go, 2026-12-07)

The operator approved the changes in [proposals-v2.md](proposals-v2.md) ("I approve changes from the
lab proposal, schedule all of that as well"), including the three data choices in its section 4: our own schematic
continent outlines, maria and crater positions from the IAU gazetteer as numbers we draw from, and
Voyager 2 / Mars 2020 positions computed from JPL Horizons and stored as numbers. Every drawing is
ours; NASA and JPL documents are conventions to learn from, never assets (operator rule, same day).

Each step ships on its own with the house standard of proposals-v2 section 1, a screenshot pass
(phone 393, desktop 1280, de, ar), unit tests for its scene maths, an e2e assertion per figure, and
the full gates. A step does not start until the one before it is green.

| # | Step | Figures | Size | Done when |
|---|---|---|---|---|
| 1 | Fix what is wrong today | assist-staircase, launch-window, porkchop | M | The staircase gains come from the periapsis-limited turn (no 80 km/s headline); launch window and porkchop use the same J2000 positions and agree on the best transfer; the porkchop emits departure C3 and arrival v∞ grids. Golden tests updated with the reason. |
| 2 | Reference cases and the axis kit | all | S | `reference-cases.ts` (Apollo 11, Mars 2020, Artemis I, ISS, Atlas V 541, Voyager 2 once computed), each value with its source key and a test that every key resolves; `figure-axes.ts` gains the y axis, log axis and date axis. |
| 3 | Finish the phase-1 figures | force-diagram, dv-waterfall | S–M | Force diagram: ground reaction, motion strip, Atlas V row. Delta-v: a real floating waterfall with the capacity line, the shortfall drawn, Apollo 11's ledger beside it. |
| 4 | Porkchop, then the curve | porkchop, curve (44 cards) | M + M | Porkchop: departure × arrival dates, C3 and v∞ contours, TOF diagonals, Type I/II line, Mars 2020 check point (C3 14.49 km²/s², R8; drawn only if our model lands near it, with the tolerance and its reason written in the test). Curve: axis kit, reference points per formula, draggable operating point, impossible region named. |
| 5 | The orbit scene | transfer-ellipse, launch-window, cislunar-eci, orbit | L | One shared `orbit-scene.ts` (to-scale radii, J2000 positions, day ticks, time scrub) and a lens inset; the four figures per proposals-v2 2.6–2.8 and 2.12. |
| 6 | The ascent strip chart | ascent-trajectory, guidance-timeline | L | Shared T+ lanes with a label allocator, Apollo 11's eight sourced events, the to-scale inset. |
| 7 | The lit sphere | moon-phase, sky-chart | M–L | Sphere renderer and `selenography.ts` (about 12 maria and 6 craters, each read from the IAU gazetteer and cited); the Venus elongation figure reuses the sphere. |
| 8 | Entry, descent, assists, ground track | entry-corridor, entry-steering, entry-range, descent-guidance, assist-turn, ground-track, FlightMap | L | Per proposals-v2 2.5, 2.10, 2.13, 2.17–2.20; `assist-turn` before the staircase rework is extended; ground track last (our own continent outlines, about 60–100 points each, labelled schematic). |

## Step 1: done 2026-12-07

- **Assist staircase.** The "periapsis-limited turn" fix alone would not have removed the error:
  a Jupiter pass at 1.1 radii still turns v∞ almost 180 degrees, so four flybys still summed to
  about 75 km/s. The real error was a fixed v∞ summed over flybys. The card is now a patched-conic
  tour (`src/lib/physics/mechanics/assist-tour.ts`): leave Earth on the Jupiter leg's v∞ (wired),
  then at Jupiter, Saturn, Uranus and Neptune the approach v∞ comes from the orbit the last flyby
  left, turned by the periapsis-limited angle toward the planet's motion. Defaults (8.8 km/s,
  2 planet radii): gains +10.7, +5.3, +3.3, +2.3 km/s, 20.5 km/s after Neptune; 18.1 km/s after
  Jupiter is just under the 18.5 km/s escape speed there, so the orbit turns unbound at Saturn.
  With Voyager 2's Jupiter closest approach (about 9 radii, R19) the tour ends near
  15 km/s. The figure is converted (FigureFrame, 11 px, log AU axis, solar escape line).
- **Porkchop.** The kernel now emits departure C3 (km²/s²) and arrival v∞ fields
  (`computePorkchopFields`); the card reports the lowest C3 (9.10 km²/s², leave day 299, 314-day
  cruise on the 48 x 40 grid) and the arrival v∞ there. /explore's grid is unchanged. The canvas
  still uses the old 480 x 320 layout until step 4.
- **Launch window vs porkchop.** Not made to "agree": they are different models and both are
  right for theirs. The window card's 259 days is now labelled "Hohmann" (circular orbits), and
  the porkchop narrative says why the real-orbit best differs.
- **Card units.** `km2/s2` joined the unit union; cards print `m/s²` and `km²/s²` instead of the
  raw ASCII.
- **Open from this step:** `escape-verdict` adds the tour's heliocentric speed gain to a from-LEO
  Δv budget (`capacity + assist − required`). Those are different frames; the verdict needs its
  own redesign (it was 80 km/s of the same mix before).

## Steps 2 and 3: done 2026-12-07

- **Reference cases** (`src/lib/physics/reference-cases.ts` + test): Apollo 11 (TLI, LOI-1, TEI,
  TLI C3, parking period, entry speed and angle, landing miss), Mars 2020 (C3, v∞, declination,
  RD-180 and SRB thrust, 203-day cruise), Artemis I entry, ISS, geostationary, Voyager 2 at
  Jupiter, Mare Tranquillitatis. Every value names a ledger source (R3–R19); converted values keep
  the printed number and unit; a test checks each conversion and that no source is unused.
- **Axis kit**: `drawYAxis`, explicit tick lists, log axes (used by the tour). The date axis waits
  for the porkchop (step 4), its first user.
- **Delta-v waterfall**: floating bars on their own running totals, laid on their side so
  translated names fit (wrapped to two lines), the margin drawn as a bracket or the shortfall
  hatched and named. Reach-the-moon's budget carries Apollo 11's TLI and LOI-1 on the same axis
  (`GoalStep.referenceCase`, passed Card → FigureRenderer). Landing checks (soft landing, airbags,
  retro descent) now say m/s: they had printed m/s values labelled km/s.
- **Force diagram**: the TWR card adds the pad's ground reaction (weight − thrust) while thrust is
  below the weight; a motion strip shows the body at 0, 2 … 10 s from rest at ½at² with the
  distance and speed after 10 s; rocket cards show Atlas V 541's liftoff thrust (10.03 MN, ULA
  booklet). No Atlas V weight arrow: its liftoff mass is in no opened source (U7).

## Step 4 (porkchop half): done 2026-12-08

- **Axes and fields.** Departure date across, arrival date up (`porkchop-scene.ts` resamples the
  kernel's departure × flight-time grid onto that lattice); C3 contours at 10, 15, 20, 30, 50
  km²/s², arrival v∞ dashed at 3–6 km/s, flight-time diagonals every 50 days, and the 180°
  transfer-angle line between Type I and Type II (`transferAngleDeg`, new kernel field). Pointing
  at the plot reads out any transfer. Mars windows are framed on one opportunity (6 months of
  departures) instead of 780 days.
- **Window input.** 2026–27 (default) or 2020. In 2020 the model gives C3 13.19 km²/s² on Mars
  2020's flown dates (launch 2020-07-30, landing 2021-02-18) against the flown 14.49 (R8): the
  point is drawn because it is within 2 km²/s². The reason for that tolerance, in the test: the
  model is coplanar and two-body on mean orbits, so it ignores the transfer's out-of-plane
  component and the flown trajectory's own choices, which add departure energy (the launch
  declination does not change C3; science review 2026-12-08); the model should read low, and does. The 2020 window's lowest
  C3 is 11.8 km²/s² (leave 2020-07-18, 228 days).
- **The dark cells along the Type I/II line are real**: C3 runs away near a 180° transfer, where
  the transfer plane is undefined. Kept, as the handbooks show the ridge.
- **Route budget:** /lab JS 110 → 118 KB for steps 1–4's figures and reference table. Before step
  5 adds the orbit scene, figure canvases move behind a dynamic import (FigureRenderer), which
  changes the prerendered /lab HTML and needs its own pass.
- **The curve (28 formulas, 44 cards): done 2026-12-08.** `CurveCanvas.svelte` + pure
  `curve-scene.ts` replace the SVG curve. Axes carry units (big SI values prefixed: kN, MN, t; a
  label's own unit wins: °/day, g, hours), log where the data spans decades (orbital speed and
  signal delay over altitude, engine thrust, booster mass, drag area, solar escape over AU, rocket
  mass, bounce height), counts on whole-number ticks from zero. The operating point is a filled
  marker labelled with its values, draggable along the curve on 19 formulas (`drag.inputKey`; a
  44 px `role="slider"`, arrows step the field, Home/End its bounds; never into a ruled-out band).
  Flown cases (`refs`, each from reference-cases): Apollo 11's TLI, LOI-1 and TEI as Δv rules on
  the rocket equation; Apollo 11 and Artemis I entry angles on entry heating; the ISS inclination
  on launch azimuth. They also sit in the DOM readouts, so a crowded phone plot never hides one.
  Ruled-out bands (`regions`), hatched and named: thrust below weight, below the horizon (Moon and
  planet altitude), r ≥ 2a (vis-viva). The old SVG curve code is gone from FigureRenderer.
- **Not drawn, by choice:** geostationary on the altitude curves (it needs Earth's equatorial
  radius, which no opened source in the ledger gives); the "what if" dashed previous curve of
  proposals v2 2.2 (dragging the x input moves the point along an unchanged curve, so there is no
  previous curve to show).
- **Route budget after the curve:** /lab is 117.9 of 118 KB. Moving the figure canvases behind a
  dynamic import is now the first task of step 5, not an option.
- **Contact-sheet review (2026-12-08, operator: "fix first all of those things").** All 45 cards
  shot at 393 px and reviewed; ten findings, all fixed:
  - Staging: the point now sits on the capacity line at the stage count needed, with the Δv asked
    for as a dashed "Δv needed" level (it plotted the asked Δv off the curve).
  - Engine count and booster count: the curve's range follows the rocket (a dozen engines down to
    one; a third of the core's limit up to ten boosters), not fixed 100 kN–8 MN and 50–3,000 t, so a
    1.84 t rocket no longer sits alone on a flat line.
  - Entry heating: the angle field runs to 90° (Huygens entered Titan near 65°) and the curve past
    the goal's angle; the Earth entries (Apollo 11, Artemis I) are left off the Venus, Titan and
    Jupiter cards (`GoalStep.flownCases: false`).
  - Log axes sample log-spaced (`util/log-space.ts`): orbital and terminal velocity, solar escape,
    signal latency, constellation coverage lose their corners.
  - Below-the-horizon band: at least 14% of the axis when the data touches zero, named inside it.
  - Close Δv rules (Apollo 11 LOI-1 and TEI) each keep a name: stacked in the rules' order, never
    across a far rule (`placeOnRule`).
  - Touchdown bounce: the escape cliff is a hatched "Rebound escapes: no apex" band, so a card set
    past it shows why it has no point; a log length axis across 1 km names each tick (10 m, 1 km).
  - Geostationary altitude subtracts the equatorial radius from R16 (`EQUATORIAL_RADIUS_KM`, Earth
    6,378.1366 km): 35,786 km, was 35,793.

## Step 5: started 2026-12-08

- **Figure canvases on demand (done).** FigureRenderer loads every canvas except the first goal's
  (curve, force diagram, Δv budget) when a card first shows it: /lab JS 115 of 118 KB, lazy 78 of
  85 (raised from 60, the canvases' own bytes; route-budget.json).
- **Shell and /explore back under budget.** The branch already measured shell 223/220 and /explore
  327/325 before this session (the mobile round's RouteGlyph in the nav, the panel lightbox).
  The nav icon drawings now load on demand (ScaleGlyphIconBody) and every panel loads its lightbox
  on first open (PanelLightboxLazy): shell 219, /explore 324. Five surface pages' lazy budgets
  moved up by those same bytes (route-budget.json says which). The lightbox's keys run on the
  capture phase, so one Escape closes it and not the panel under it.
- **Danger colour (operator, 2026-12-08: the dark red read poorly; option B chosen from four on
  a comparison page, for figures and cards).** The Lab's ruled-out and failure role is light orange
  `#ff9a62` (`--color-lab-danger`): figure bands and labels, a failed card's text, border and
  divider, a blocked wire's "no value", the Notebook's delete actions and load errors, the Canvas's
  cycle and error, the Ask transcript's failed cells. The site's Mars identity colour is
  unchanged; so is the replayed-data register's dotted stroke (figure-style `MARS`).
- **Budgets approved** by the operator (2026-12-08): /lab lazy 85 and the five surface pages' lazy
  budgets above.
- **`orbit` (done).** `orbit-scene.ts` (to-scale fit, a rotated lens and its inverse, a lens
  factor a reader can say, 5% log steps, period in min or h) and a new OrbitDiagramCanvas: Earth
  and every ring to scale, Apollo 11's parking orbit (183–186 km, R6) and the ISS (370–460 km,
  R25, new: NASA's ISS reference page) as bands, GPS (20,200 km, R12) and geostationary (35,786
  km: R12's radius above R16's equator) as rings; the low orbits in a ×N lens drawn with "up" away
  from Earth, so they read as level arcs over the limb; the learner's ring drags (a slider, 5%
  steps). Other worlds keep their computed stationary ring. Not done from proposals v2 §2.12: the
  play control with satellites moving at their relative rates, the Kármán line (no source opened
  yet), and speed arrows.
- **`transfer-ellipse` (done).** Both orbits and the half-ellipse to scale (Sun drawn as a glyph,
  declared "orbits to scale; Sun and planets not"; Earth to scale in the geocentric frame), ticks
  at equal times along the flight (hours or days), the target planet hollow at departure and solid
  at arrival with its motion between (Earth→Mars: 44.4° ahead), the burns as tangent arrows named
  with their Δv, and a time slider reading elapsed time, distance and speed (Earth→Mars leaves at
  32.7 km/s, the proposal's number). Kernel: r1/r2, μ, flight time, both Δv and the bodies' names,
  additive. Not done from §2.6: Mars 2020's flown transfer as a dashed ellipse (needs real-date
  positions, not the circular model) and dragging the arrival point.
- **`cislunar-eci` (done).** Earth-centred and to scale: the Moon's orbit, the coast from the
  200 km parking orbit to the Moon's distance with day ticks, the Moon hollow at TLI, a dot a day
  and solid at arrival with the angle it moves (62.5°), LOI's Δv at arrival; a ×200 lens over
  perigee shows the limb, the parking orbit (207 km), the coast leaving it and the TLI arrow. A
  time slider moves the craft and the Moon together: elapsed, distance from Earth, speed and
  distance from the Moon (4 km at arrival: the kernel's coast time comes from the second-to-last
  iteration of its Moon-distance loop, so the craft misses by a few km; left as is). Apollo 11's flown coast beside it as a readout: 3.04 d
  (R5, new in the code: TLI cutoff GET 002:50:03.03 to LOI ignition 075:49:50.37, re-read
  2026-12-08) at Δv 3.18 km/s (R3). The Moon is drawn larger than scale (footer says so). Not
  done from §2.7: the lunar sphere of influence (unsourced), the burn arc and the escape-speed
  margin, the free-return shape.
- **`launch-window` (done).** Two views on one date. Above: the Sun and both orbits to scale as
  the real ellipses, the planets where they are on the date (JPL elements, `bodyHelioXY`, as the
  porkchop uses), the needed lead (circular Hohmann, warm wedge) and the lead now (cool wedge).
  Below: the lead angle 2020–2030 as a sawtooth, the needed angle as a rule, a dot at each crossing
  (a window), Mars 2020's launch period shaded (2020-07-20 to 08-11, R10 re-read 2026-12-08) and
  today. The date slider drives both (default today); readouts: date, lead now, needed lead, next
  window, synodic period, the launch period. Earth→Mars windows: 2020-06-04, 2022-08-27,
  2024-10-24, 2026-12-04, 2029-01-06. The 2020 window falls seven weeks before the real launch
  period because the circular model assumes a 259-day flight; Mars 2020 flew 203 days (said in
  the footer as "the needed angle assumes circular orbits"; a sentence in the card would say it
  better). Kernel: `transfer/phase-timeline.ts` (tested). Not done from §2.8: play/pause, the
  window's width from the porkchop's Δv tolerance (the dots are instants, not widths).
- **Next:** steps 6–8 (step 6 below).

Also scheduled, from section 4 decision 4 of the review page: an audit of how the 25 goal header
illustrations (`static/images/illustrations`, `illustration.ts`) were made, against the "all our own
work" rule. Findings go to the operator before anything is changed.

Still unverified in proposals-v2 (section 6, U1–U12) and to be checked before the number is shown:
Voyager 2 speeds before and after each flyby (from Horizons), the Atlas V 541 liftoff mass, the
other maria and crater coordinates. A figure shows no number that is not yet sourced.

### Operator rule (2026-12-08): the JPL planetary models, nothing invented

"We use JPL planetary models. Use those where required and don't invent something else."

- `HELIO_ORBIT_AU` (every circular-orbit formula: transfer, launch window, synodic period, assist
  tour, the sky formulas) now reads the J2000 semi-major axes of JPL's element table
  (`ephemeris/planets.ts`, Standish) instead of a hand-rounded copy. Earth to Mars: Mars ahead
  44.3° (was 44.4°), departure Δv 2.94 km/s (was 2.95). The assist tour's trace had 1 AU hard-coded
  beside the table's radius; both now use the table.
- The Earth-Moon figure takes the Moon from the app's Moon model (`ephemeris/moon.ts`, Schlyter
  after Brown and Meeus): its last lap and its position during the coast, not a circle at a
  sidereal-month rate. It moves 70° during the 4.75-day coast from 2026-01-01 (near perigee, so
  faster than average; 62.5° before); the reach-the-moon card text said "about 62°" and now says
  70° in all 14 locales.
- Steps 6–8 follow the same rule: planet and Moon positions from these models, never a new table.

## Step 6: done 2026-12-08

- **`ascent-trajectory` and `guidance-timeline` on one strip chart** (`AscentStripCanvas`, geometry
  in `strip-scene.ts`, tested): lanes on a shared T+ axis, event rules with their names in two
  rows (an allocator drops a name with no room; the readouts still give it), a T+ slider driving
  a cursor through every lane. The ascent: altitude and inertial speed lanes, the target orbit's
  altitude and circular speed as rules, the Δv bill as one stacked bar (circular speed, gravity,
  drag, steering), Apollo 11's eight events from R4 (re-read 2026-12-08: space-fixed velocity,
  the integrator's frame) as hollow points; readouts T+, altitude, speed, downrange, pitch,
  dynamic pressure. The guidance: the commanded pitch (the table in warm, the computer in ink),
  the band below the horizon hatched, the lowest pitch named, the handoff as a dashed rule, and
  altitude below; readouts add which of the two steers. Both kernels send the integrator's states
  (additive); `GuidanceTimelineCanvas` is gone, an ascent document without states keeps the old
  sketch. The event "Staging" reads "Stage separation" (the audit kept one translation per label).
- Not done from §2.4/§2.16: the true-geometry inset, the Kármán line (no source opened), the
  rocket glyph rotated to pitch, the "open loop only" switch, the Atlas V 541 events (R8).
- Budget: /lab lazy measures 90 of 90. Steps 7 and 8 will need a raise or a cut (the operator
  decides; options: merge the canvases' shared drawing code, or count a goal's figures instead of
  every figure).

## Step 7: done 2026-12-08

- **`moon-phase` (done).** A lit sphere (`lit-sphere.ts`, tested): orthographic, north up, east
  right, shaded per pixel by the Lambert term from the sub-solar point and turned to the sub-Earth
  point (optical libration), both from the app's Moon model (`moon-observer.ts`). The maria are
  the IAU / USGS gazetteer's own outlines (WKT, largest ring, simplified to at most 48 points) and
  the craters its centres and diameters (`selenography.data.ts`, generated by
  `scripts/data/fetch-selenography.mjs`, each feature with its gazetteer URL; Moon feature IDs,
  since a bare name can resolve to Mars: "Copernicus", "Kepler"). Twelve maria (Mare Frigoris since
  2026-12-09, from the gazetteer's current outline; its legacy record is a placeholder box). Six
  craters, named only near the terminator. Beside the sphere: Sun, Earth and Moon from
  above (not to scale) and the month as a bar with the four phases. Readouts: lit fraction, age,
  Sun–Moon–Earth angle, the next full and new Moon (to the day: from the Moon model, not checked
  against an almanac). A date slider (±30 days) writes the card's date. The old `drawMoon` glyph
  (invented mare ellipses) is gone.
- Not done from §2.11: earthshine, the axis position angle (north is lunar north, up).
- **`sky-chart` (done).** `ElongationCanvas`: Sun, Earth and the planet from above, orbits to
  scale and both planets where they are on the date (JPL elements: `heliocentric`, `orbitPath`);
  the Sun and planet sight lines from Earth with the angle; for an inner planet the tangent sight
  line (the widest swing from today's distances) with its right angle; the phase on the lit sphere
  from the Sun-planet-Earth angle, lit on the Sun's side; readouts: the angle, the lit fraction and
  the next greatest elongation (date to the day, angle; found from the same ephemeris, tested:
  Venus 2026-08-14, 45.9° east; then 2027-01-03, 46.9° west). Date slider ±292 days. The kernel's
  `PLANET_ECCENTRICITY` table (Saturn 0.0565, not JPL's 0.0539) now comes from the JPL elements
  (`eccentricity()`, operator rule). Older documents keep the dome sketch.
- Not done from §2.14: the horizon view at dusk (altitude needs an observer's latitude and time).
- Translations awaiting native review (item 13): ko "저녁별" (the repo's other ko text has
  "개밥바라기"); ja, nl "libration" (no earlier term); ja/ko/ru `lab_fig_sky_title` recast by me so
  `{planet}` appears once and is not declined.

## Step 8: started 2026-12-08

- **JPL GM for every planet (operator rule).** `locationModel` took µ = g·R² from the rounded
  surface gravity (Jupiter 1.213e8 km³/s², 4% light). It now takes JPL's GM (SSD Astrodynamic
  Parameters, DE440, read 2026-12-08) for Mercury to Neptune; Earth and Moon keep their canonical
  values. The giants' values are planet systems (the moons add at most 0.02%). All 11,025 tests
  passed unchanged.
- **`assist-turn` (done).** `FlybyCanvas`. Left, Jupiter's frame to scale: the planet at its
  radius (inside hatched), the hyperbola from r_p, v∞ and µ, and a compass with v∞ before and
  after (equal length) and the turn. Right, the Sun's frame: Jupiter's velocity (circular at its
  JPL semi-major axis, 13.06 km/s), v∞ before and after tip to tail, the craft's velocity before
  and after, and the circle of every possible v∞ with the 2·v∞ ceiling at its far side. The
  kernel computes the turn (it drew a fixed 110°) from a new closest-approach input (default 2
  radii, as the chain card) and the Sun-frame vectors for a Hohmann arrival (v∞ straight back).
  At 6 km/s and 2 radii: turn 148.2°, gain 11.4 km/s under the 12 km/s ceiling. A log slider
  (1.05–100 radii) with Voyager 2's closest approach ticked (570,000 km, R19). The card's
  `boost` output is still the 2·v∞ ceiling (the escape verdict uses it; item 10).
- **`entry-corridor` (done).** `CorridorCanvas`. Left: the ground, the entry interface and
  the model's capture floor, and the kernel's own vacuum conics from one entry point (chosen,
  skip limit, g limit), height exaggerated by a stated factor; a captured path ends on the floor,
  a skipping one leaves through the interface. Right: the limits on an angle axis, hatched beyond
  each, the corridor between or "no ballistic corridor: the limits cross"; on Earth, Apollo 11
  (6.48°, R3) and Artemis I (5.664°, R11) as "flown, with lift". Slider on the angle. Earth at
  11 km/s: skip limit 5.57°, g limit 2.12°, no corridor; Jupiter preset: 8.12° wide.
- **`entry-range` (done).** `RangeCanvas`: a range axis from the entry interface (km, n mi
  ticks), the reachable band (lift down to lift up), the target pin and the landing mark; below,
  on the same scale, peak g of every constant bank and the solved point; a bank dial (0 = lift
  up). Apollo 11's entry ranges, planned 1285 n mi and flown 1500 n mi (R3, re-read 2026-12-08,
  new in the reference cases), marked on the axis for scale with the footer saying it came back
  from the Moon and the model from low orbit. Default: 3,000 km at bank 55.9°, 3.24 g; band
  1,982–3,823 km.
- **`entry-steering` (done).** `SteerCanvas`, three panels on one time scrub: the ballistic and
  lifting corridors on an entry-angle axis with the angle flown and the flown lunar returns'
  angles (Apollo 11 6.48°, R3; Artemis I 5.664°, R11); the path (altitude against downrange,
  height exaggerated, stated) with the capsule and a bank dial; deceleration against time with the
  g limit and Apollo 11's two sensed peaks (6.7 g and 6.1 g, R3, re-read 2026-12-08, new in the
  reference cases). Kernel fix: the simulator's samples stopped at 300 × 0.2 s = 60 s, so the old
  figure drew only the first minute of a 255 s entry; it now samples once a second over the
  whole entry (thinned to at most 300) with time, downrange, g and the bank command.
- **Budget (operator go, 2026-12-08):** /lab 118 → 121 (measured 118.1 after the flyby,
  corridor, range and steering kernels; covers the rest of step 8).
- **`descent-guidance` (done).** `DescentCanvas`: the phase portrait (height against descent
  speed) with the schedule wide and dashed under the path flown, the region where full braking
  cannot stop in time (v > √(2·a·h), a the card's brake cap) hatched, the soft-touchdown box;
  a side view with the lander (our glyph) and a plume as long as the throttle; thrust as a share
  of the model's maximum against time; one time scrub. Kernel fix: samples stopped at 400 × 0.1 s
  = 40 s of a 71 s descent; now every 0.5 s to the ground (thinned to 400) with time and throttle.
- **`ground-track` (done).** `TrackMapCanvas`: an equirectangular world with the land from
  Natural Earth 1:110m (public domain; operator 2026-12-08 chose "Natural Earth numbers" over a
  hand-drawn schematic; `scripts/data/fetch-land.mjs` → `land.data.ts`, 50 landmasses, 1019
  points), three laps of the true spherical track each minute, the northward equator crossings
  dotted and listed with their longitudes, the ±inclination limits, the horizon footprint
  (acos(R/a), 20.3° for the ISS) around the station on a minute scrub. Budget: /lab lazy 75 → 80
  (operator go, measured 78).
- **FlightMap (§2.20), the times only (done).** Every time on the six maps now has a source,
  named in its footer, or none is shown. Wrong values fixed: Apollo powered descent T+101:36 →
  T+102:33 (101:36:14 was descent orbit insertion, R3 line 1484), midcourse T+27:00 → T+26:45
  (R3, 26:44:58); Voyager 2 Uranus L+9 → L+8.4 yr and interstellar L+35 yr (Voyager 1's) → L+41.3
  yr, computed from NASA's mission dates. Invented values replaced: reach-orbit's max-Q T+01:10,
  staging T+02:40, upper burn T+03:00 and insertion T+08:30 now come from Apollo 11's ascent
  (`APOLLO11_ASCENT`, R4: 01:23, 02:42, S-II cutoff 09:08, 11:49; "PEG" dropped, Apollo flew
  IGM); reach-the-moon's coast "T+2.5 d" and LOI "T+3 d" are Apollo 11's 02:50–75:50 and 75:50,
  lunar orbit 80:12 (R3); Mars's deep-space maneuver at 0.8 × the flight time (a chosen fraction)
  now reads "en route". Test: `flight-maps.test.ts`.

## Item 10: the escape verdict, done 2026-12-08

Operator chose "Sun-frame speed at the flyby". `escape-verdict` now takes the rocket's Δv from a
200 km parking orbit, the number of flybys (0–4) and the closest approach. The Oberth relation
gives the departure v∞, and `assistTour` runs the coast and the flybys. The margin is the speed
around the Sun after the last flyby minus the Sun's escape speed there, √(2µ/r). The figure is
the tour staircase in place of the Δv waterfall. With 8.5 km/s and no flyby: v∞ 12.0, 41.8 km/s
against 42.1 (margin −0.34); with 9 km/s it clears alone; with one Jupiter flyby the craft
arrives at 17.7 and leaves at 29.5 (margin +11.1). It fails honestly when it cannot leave Earth
(err-earth) or falls short of the next planet (err-short). leave-the-solar-system presets one
flyby; plan-a-mission presets four. Both no longer wire `boost` / `gainKms` / `requiredKms`.
Strings: 3 new, 5 rewritten (capacity label, in-words, err-insufficient, both verdict
narratives), translator-written.

## Item 11: illustration provenance audit (findings for the operator, nothing changed)

All 25 Lab goal header illustrations (`static/images/lab/goals/`, 3 WebP sizes each) are
AI-generated: Higgsfield `nano_banana_2`, 2026-09-09, operator-approved the same day
(`static/data/lab-illustration-provenance.json`, commit `60e228144dc`). No third-party source is
named anywhere. Open for the operator:

1. Does "all visuals are our own work" cover AI art generated to our brief? The repo already calls
   it "ORRERY-original art, AI-generated to a house brief" (`colophon_lab_note`,
   `original-work.json`).
2. The Notebook header shows no AI disclosure by the image (removed on purpose in `26d9b4b6f6f`,
   2026-09-11); disclosure is on /colophon and the report card's badge only.
3. No prompts, reference sketches (12 were used) or job ids for this batch are kept in the repo.
4. Two stale comments: `src/lib/lab/illustration.ts:11` ("empty until the operator approves") and
   `src/routes/colophon/+page.svelte:475` ("empty at v0.9 ship").

## Item 12: Voyager 2 from JPL Horizons, done 2026-12-08

`scripts/data/fetch-voyager2-flybys.mjs` → `src/lib/physics/voyager2-flybys.data.ts`: Voyager 2
(-32) and each planet as daily heliocentric vectors from Horizons; speed read on the last day
outside the planet's sphere of influence (r·(GM_p/GM_sun)^(2/5), both GMs from Horizons) before
and the first day outside after. Jupiter 10.43 → 19.43 km/s, Saturn 15.63 → 20.32, Uranus 17.90 →
19.69, Neptune 18.87 → 16.69 (slowed: the pass over the pole to Triton). Drawn on the tour
staircase (assist-chain and escape-verdict cards) as diamonds with a "Voyager 2 as flown (JPL
Horizons)" legend.

Atlas V 541: JPL's Mars 2020 press kit, quick facts (R26): "Total mass at launch (including
rocket; Mars 2020 Perseverance mission components; and Ingenuity Mars Helicopter): About 1.17
million pounds (531,000 kilograms)". The rocket force diagram now shows its weight, m·g0 = 5.21
MN, beside the 10 MN thrust (R8).

e2e note: the Ask transcript tests stub `LAB_API_URL` (default the prod API); against `npm run
dev` the app uses `http://localhost:8093`, so run them with `LAB_API_URL=http://localhost:8093`.

## End reviews, 2026-12-08 (operator: science review, then the advisor on Fable 5.1)

**Science review** (science-reviewer, sonnet): fix-then-ship, 0 critical, 4 major, 8 minor, 3 nit.
**Advisor** (Fable 5.1): agreed with the four majors, added the red coverage gate (lines 92.95% <
93%), the dead-key wire, and an escape-verdict sign edge.

Fixed:
- Coverage: `hero-helpers.test.ts`, `figure-roles.test.ts` (hero-canvas helpers, rgbOf,
  fidelityLabel, figureRoles); `npm run test:coverage` EXIT=0, lines 93.07%.
- Grand-tour map: each flyby's line is Voyager 2's Horizons speeds (Neptune "18.9 → 16.7 km/s ·
  slowed"); interstellar at the 2018-11-05 crossing (JPL release), L+41.2 yr; footer names
  Horizons and the sphere-of-influence reading.
- Plan-a-mission map: the verdict line states the Sun-frame margin.
- Apollo 11 peaks: R3 re-read (lines 3196–3214) confirms 6.7 g / 6.1 g "as sensed by the entry
  monitoring system" and 1,285 / 1,500 n mi; the steering footer now says so
  (`lab_fig_apollo_sensed`). SP-4029's 6.56 g is a different published value; not drawn.
- Voyager 2 diamonds: footer says the speeds are read just outside each sphere of influence and
  still carry some of the Sun's pull (`lab_fig_voyager2_soi`). v∞ in/out stored 2026-12-09 (Horizons, energy-corrected at the sphere's edge; Jupiter 7.67 → 7.59 km/s on the flyby figure).
- Verdict narratives say "in the ideal case/tour" and quote Voyager 2's flown speeds.
- Descent label "Too fast to stop, even at the brake limit", wrapped when wide (de at 360 px).
- `notebook.ts`: a wire into an input the formula no longer declares is dropped (old pre-item-10
  links open on the new verdict's own inputs), with a test.
- Ledger header R1–R26; the moons note; the Mars 2020 C3 reason (out-of-plane, not declination).

Not changed, with reason:
- Escape-verdict margin vs `assistTour` energy at the encounter point: not reproduced in 33,600
  cases (6.2–9 km/s, 1–4 flybys, six closest approaches); left as is, no failing test.
- `lab_f_escverd_assist` / `_required` kept: stored Ask answers can hold the old verdict's
  waterfall figure, whose segment labels are those keys.
- Apollo map entry interface `burn: true` and the grand tour's `burn: true` on flybys: the
  map's gold mark is its Δv-event glyph (advisor), kept.

Follow-ups: the lunar orbit, Voyager 2's closest approach and the ISS credit check are done
(next section). v∞ in/out for Voyager 2: done 2026-12-09.

## Problem fixes, 2026-12-08 evening (operator: fix the problems first, then segment by segment)

Seven fixes, then a science review (FIX-THEN-SHIP, 0 critical) and the advisor on Fable 5.1
(ship after gates, no scope creep), then fixes A–H (operator approved). Line numbers and values
in the step logs above are superseded where they disagree with this section.

1. Lambert solved no time of flight in the gap at the minimum-energy ellipse (a = s/2), so the
   Hohmann case failed; fixed (`6f20d6609db`). The Earth-Moon coast now converges (the 4 km miss
   is gone); 196 porkchop cells that read "no solution" now have values.
2. The launch-window footer gives the 2020 model window's 46-day offset and its two causes.
3. Reach-the-Moon map: "orbit 101 × 122 km altitude" (SP-4029), not "circular @ 110 km".
4. Voyager 2's Jupiter closest approach from JPL Horizons (721,375 km from the centre; R27); R19
   (Wikipedia, 570,000 km) retired. Flybys are now in equatorial radii (R16), so the tick reads
   10.1 RJ as NASA's periapse table does; the turn at 6 km/s and 2 radii is 147.9°.
5. Moon phases: the Sun is precessed to date before it meets the of-date Moon; all 25 of 2027's
   full and new Moons within 10 min of USNO (were 32–53 min early). Also moves the /moon globe's
   terminator, AR Moon shading and the /fly cislunar Sun direction (advisor).
6. Entry interface: Earth uses R3's 400,000 ft; other bodies say "(a model setting)".
7. Entry steering flies Apollo 11's 36,194 ft/s (R3); entry range flies the circular speed at the
   interface; the footers name the model settings (6 g hold, the landing computer's start, slope
   and soft line).
- A–H: the window note names both causes; "altitude" on the lunar orbit; lunar-sky comments say
  "of date"; the steering footer adds SP-4029's 6.56 g maximum (R28) beside the entry monitor's
  6.7/6.1 g (R3); Venus's corridor drew nothing (a 90° path was 0/0, NaN) and printed a perigee of
  -4,787 km: the 90° path is now a straight drop and the readout says "below the surface".

Deferred (operator, 2026-12-08): entry heights scaled to each planet's atmosphere, or real probe
entry altitudes with a source, for Venus and Jupiter (the 122 km start and 60 km floor are
labelled model settings there).

## Not done: the running list (for the end)

Kept up to date as steps land; each line says why it is not done. Nothing here is hidden in a
figure: a missing piece is absent, never faked.

**Figure pieces the proposals asked for and the steps did not build**

- orbit (§2.12): play control with satellites at their relative rates; the Kármán line (no
  source opened); speed arrows.
- transfer-ellipse (§2.6): Mars 2020's flown transfer as a dashed ellipse (needs real-date
  positions); dragging the arrival point.
- cislunar-eci (§2.7): the lunar sphere of influence (unsourced); the burn arc and escape-speed
  margin; the free-return shape.
- launch-window (§2.8): play/pause; window width from the porkchop's Δv tolerance.
- ascent / guidance (§2.4, §2.16): the true-geometry inset; the Kármán line; the rocket glyph
  rotated to pitch; the "open loop only" switch; Atlas V 541 events (R8).
- moon-phase (§2.11): earthshine; the axis position angle (north is lunar north, up). The next full and new Moon dates are checked against USNO (2027, within 10 min). Mare Frigoris added 2026-12-09 from the gazetteer's current outline (its legacy record is a placeholder box).
- sky-chart (§2.14): the horizon view at dusk (needs the observer's latitude and time).
- assist-turn (§2.10): the trailing/leading switch. With a Hohmann arrival (v∞ straight back),
  passing on either side gains the same speed, so the switch would teach nothing on these cards;
  it needs an arrival direction the cards do not model. The atmosphere's no-go band (no source
  opened for a Jupiter atmosphere depth); only the inside of the planet is hatched.
- entry-corridor (§2.5): the capsule glyph and heat-shield side; dragging the entry line on the
  left panel (the slider does it). Kernel constants with no source: the capture floor
  `CAPTURE_ALT_KM = 60` (sets the skip limit; labelled "a model setting" on the figure) and the
  entry interface 122 km (R3's 400,000 ft is 121.92 km). µ there is g·R² from the card's inputs,
  not JPL's GM (0.1% on Earth; the presets set g and R for Venus and Jupiter).
- entry-range (§2.19): the target pin is not dragged on the axis (the slider moves it); the
  model's 7.82 km/s return and ballistic coefficient 400 kg/m² are kernel constants with no source
  opened; the "unreachable" state has no screenshot yet.
- entry-steering (§2.18): dragging L/D and the entry angle on the figure (card inputs do it);
  dragging the bank; Artemis I's skip apogee (87.6 km, R11) is not drawn (its downrange is not
  in the source, so it cannot be placed on the path). The model's corridor (4.5–6.0° at L/D 0.3)
  puts Apollo 11's flown 6.48° outside it; the footer says the model is simpler. Kernel constants
  with no source: ballistic coefficient 400 kg/m², the 6 g hold target, 400 m/s hand-off. Peak g
  counts drag only (sensed load is about 4% higher at L/D 0.3; noted in the simulator).
- FlightMap (§2.20): not done: the phone's DOM list of the events under the map, the
  event-to-lesson-step links (tap a number, the step highlights) and the tab-ordered event list.
  Blocked on a decision: the maps' text is English by the Lab hero convention (canvas), and a DOM
  list would put ~100 English strings (event names, physics lines) into 14 locales; translate
  them, or keep the list English? The plan-a-mission map shows "step N" in place of times (no source
  needed). Five map proposals await the operator (artifact NNF2KwN3qSBwJjNRk5tke7).
- ground-track (§2.13): no day/night terminator (the card has no date, so no Sun position);
  no observer pin (the visibility card's location is not wired to this card); no space-fixed
  inset and its "Earth fixed / space fixed" toggle; no UTC readout; no PageUp/Down one-orbit
  keys. The start (lap 1 crossing north at 0°) is a chosen origin, said in the footer. No J2
  nodal drift (said in the footer).
- descent-guidance (§2.17): no Apollo anchor drawn (its 754.9 s powered descent, R5, was mostly
  horizontal from 15 km; this model is vertical from 2.5 km). Kernel constants with no source:
  start height 2.5 km, schedule gain 0.09 /s, terminal 1 m/s, soft line 3 m/s. The repo's
  descent-profile JSON is not used. The phone's side view is a narrow column (works, not pretty).
- escape verdict (item 10): the tour model's best-turn, aligned-planets assumption makes the
  four-flyby speeds high (32 km/s leaving Neptune against Voyager 2's real ~16, which item 12's
  Horizons values would show).

**Open items from the approved schedule**

- Item 11: closed. Operator 2026-12-08: the AI illustrations count as our own work, as is; the
  two stale comments are fixed.
- Item 12: done (Voyager 2 from Horizons, Atlas V 541 mass from JPL).
- Item 13: dropped (operator 2026-12-08: native review is not part of how we work).
- At the end (operator, 2026-12-08), before items 4–7: two separate reviews, in this order:
  first the `science-reviewer` agent over everything this schedule changed (sourced numbers,
  physics, narratives), then the `advisor` agent on Fable 5.1 over the same work and the
  science review's findings.
- Items 4–7: push; Linux visual baselines (dev engine); `preflight:coverage` and a cold-cache
  lint; the full e2e on desktop, mobile and landscape.

**Watch**

- /lab initial bundle 117 of 118 after step 7; how much step 7 added was not measured.
- /lab lazy 73 of 75 under the per-goal rule.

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

Also scheduled, from section 4 decision 4 of the review page: an audit of how the 25 goal header
illustrations (`static/images/illustrations`, `illustration.ts`) were made, against the "all our own
work" rule. Findings go to the operator before anything is changed.

Still unverified in proposals-v2 (section 6, U1–U12) and to be checked before the number is shown:
Voyager 2 speeds before and after each flyby (from Horizons), the Atlas V 541 liftoff mass, the
other maria and crater coordinates. A figure shows no number that is not yet sourced.

# #672: design decisions before the RFC (operator, 2026-12-20)

One Lambert solver in core (Izzo 2015), every caller ported onto it, in two steps: a port with no
behaviour change, proven by a parity replay of the old code against the new, then 3D for the
porkchops. The questions are settled here one at a time; the RFC is written from this note, and
the docs are updated once all the facts are in.

Found on the way: TA.md's Lambert entries are stale (`src/lib/lambert.ts`, a dormant worker,
9 destinations; the code has `src/lib/physics/transfer/lambert.ts` and 22 grids).

## Decided

1. **Shape in core: one solver and one propagator; old names deleted (A).** `lambert(r1, r2, tof,
   mu, { retrograde? })` returns the 3D end velocities and the conic; the Kepler propagator (today's
   `ellipseFrom`, made 3D) gives positions over time; `lambertArc` stays as the one drawing helper
   on top of both. `solveLambert`, `solveLambertPrograde`, `lambertTOF`, `lambertEndVelocities`,
   `lambertLeg`, `lambertLeg3` go, and every caller moves, scripts included.

2. **Step-1 parity: agree to the precision each caller stores or shows; every mismatch listed and
   explained one by one.** Baked grids (22 + Earth→Moon): every cell identical after the 4-decimal
   rounding, same set of failed cells. /fly arcs: the same solved-or-fallback outcome per mission
   leg, sampled positions within 1e-6 AU. Lab/MCP: every output within relative 1e-6. Scripts that
   write committed data: regenerated files identical or within those tolerances. Cells where today's
   solver fails and Izzo solves (faster than a parabola) are listed apart and stay failed until
   question 10. **A larger deviation is accepted where the new result is shown to be better**
   (operator): measured per case, e.g. a smaller miss when the conic is propagated to the arrival
   time, or agreement with an independent reference the old result lacks.

3. **References on /plan: options C and D together** (mockups:
   https://claude.ai/artifact/9JvREbCVRTXUVL3FFPeFLN). A Δv / C3 colour switch on the porkchop
   (C3 is what the published references use; Δv stays the default, it is what /plan budgets
   against the rocket), and a References tab in the side panel listing every source for the
   destination with NASA vs Orrery at the source's own dates; a reference's marker shows on the
   chart only when its row is picked. Sources found so far: NASA Glenn's Earth-to-Mars handbook
   (NASA/TM-2010-216764, 2026–2045, ballistic, 3D, C3 and arrival v∞ per window), JPL's
   Small-Body Mission Design API (small bodies only, a list of missions per object), NASA Ames
   Trajectory Browser (not yet checked). Measured on the way (today's flat solver at NASA's dates):
   2026 Type II C3 −0.6 %, Type I −1.5 %; 2028 Type II −21.4 %, Type I −4.5 %.

4. **/plan accepts an exact-date selection**, off the grid: a reference row, a link from the Lab,
   a URL. Fly then flies those exact dates (the `/fly?dep=&tof=` hand-off already carries days).
   The trip you plan is the trip you fly: /plan's numbers and /fly's arc come from the one solver.
5. **The Lab gets lesson steps in #672**: in "Get to Mars", checking the computed window against
   NASA's, and why the 180° ridge exists (Mars' tilt forces a near-polar transfer; handbook p. 5),
   with 2028 Type II (flat answer 21 % low) as the worked example. The Lab porkchop card reads the
   same reference file as /plan and MCP. New copy in 14 locales: science review applies.

6. **Step-2 acceptance (3D): compare at each reference's own dates, never its minimum's location.**
   NASA Glenn handbook: all 10 Mars windows 2026–2045, every row of its minima tables, C3 and
   arrival v∞ within 3 %, or within the measured ephemeris effect + 1 % where that is larger (the
   ephemeris effect measured once by rerunning with JPL Horizons positions). JPL Small-Body Mission
   Design (Bennu, Ceres, Vesta, Psyche): departure and arrival v∞ within 5 %, each row recording the
   orbit solution it was checked against. Flown direct Mars missions (Mars 2020 + 2–3 sourced from
   launch-provider documents): C3 at the flown dates within 5 %. Not used: gravity-assist missions,
   and the Trajectory Browser until checked. A unit test reads the same reference file the UI shows;
   every miss is explained in the RFC or fixed, never widened.

7. **The 180° ridge is drawn as computed** (no smoothing, no mask). /plan gains the 180° transfer-angle
   line as a thin dashed overlay labelled Type I / Type II (the Lab card's convention,
   `PorkchopCanvas.svelte:258`). "No solution" cells get their own look (a grey hatch), apart from
   the dark red of expensive ones. The explainer and the Lab lesson say one sentence on the ridge.

8. **Lab and MCP: no separate version, no 2D legacy mode.** The change ships in a normal release (the
   MCP server reports the app version, `server/mcp/index.ts:153`). `porkchop` drops
   `lab.assume.coplanar` for a new 3D assumption (14 locales); `interplanetary-transfer` and
   `launch-window` keep "coplanar": their numbers are coplanar Hohmann teaching models (only
   `interplanetary-transfer`'s Mars 2020 cruise figure uses the 3D leg, which moves to the one
   solver). `references` is an added optional field (FigureSpec is additive-only). The CHANGELOG
   gives the size of the change from the step-2 results table; the MCP tool description says 3D
   and lists the references.

9. **Grids: re-bake all 22 in one commit at step 2**, with a before/after summary per grid in the RFC
   (cheapest Δv, its cell, "no solution" count). No data version or cache-busting: nginx serves
   `/data/` with `no-cache` and the service worker fetches the grids network-first and never
   precaches them (`vite.config.ts:26,286`), so the first load after a deploy gets them. Each grid
   file gains `model`/`solver` fields and a corrected `credit`. Native apps get them with their next
   release under the existing checklist. The Earth→Moon grid is re-baked at step 1 and must come out
   identical.

10. **Moon destinations (A): #672 feeds leg 2 the 3D v∞ and keeps its best-case geometry** (arrival
    along the moon's orbit, tangential approximation, `moon-transfer.ts`, ADR-086); the `porkchop`
    result for a moon states that assumption. ADR-086's checks (Europa direct orbit insertion about
    5 km/s, Galileo's Europa flyby v∞ about 6 km/s) must still pass. The moon's orbital plane in
    leg 2 is follow-up #681.

11. **Multi-revolution transfers are not in #672** (operator): follow-up #680. #672's plan format
    reserves a loop count (default 0); single-revolution transfers are unique for given dates.

12. **Earth→Moon grid: onto the shared solver, planar model unchanged** (ADR-085). Every transfer
    there is exactly 180° (departure opposite the Moon), which has no defined plane in 3D, so the
    shared solver takes an optional transfer-plane pole for (anti)parallel endpoints; this grid
    passes ecliptic north, every other caller omits it (`lambertLeg3` already falls back the same
    way). Step 1 reproduces today's grid exactly; the Apollo TLI/LOI checks keep passing. Earth→Moon
    in 3D (the Moon's tilt, the parking orbit, launch time) is follow-up #682.

13. **Speed: the new solver is no slower than today on the same cells**, timed in the step-1 parity
    run on one machine: the Lab card (48×40, Mars: 14.4 ms today in Node) and the build's 22 grids
    (one 112×100 Mars grid: 69.1 ms today) at most +10 %; MCP stays inside its compute-budget test
    (2 s). /plan computes nothing in the browser (it loads baked grids), and the Lambert worker is
    imported by nothing: #672 deletes it (the doc pass removes its mentions from TA.md and the ADR
    index as notes). The /plan loading text "COMPUTING LAMBERT SOLUTIONS" becomes a loading text
    (14 locales).

14. **Cells today's solver cannot solve are shown as computed.** Measured on a 1-in-3 sample per grid:
    Ceres 14 %, Vesta 13 %, Psyche 12 %, Bennu 8 %, Mars 4 %, Saturn 3 %, Jupiter 2 % unsolved today,
    the rest 0 %; nearly all are faster than a parabola (hyperbolic), and `conic-leg` solves every
    one, so Izzo will. Listed apart in step 1, switched on in step 2; the one to three others per
    grid are diagnosed in step 1. Grid files store "no solution" as `null`, not the clamped 28, so
    the grey hatch (decision 7) can tell it from "expensive"; /plan's and the Lab card's readers
    change. The build's failed count and the `credit` text are fixed: today they count every cell at
    or above 28 km/s as failed ("49 %" for Mars), which is wrong.

15. **Copy: a full sweep table in the RFC** of every en-US string in the transfer and porkchop science
    articles, the Lab porkchop and Get to Mars copy, /plan's copy, the porkchop audio episode and the
    grid credits, each "stays true after 3D" or "changes" with its new wording. Found so far: the
    porkchop science articles already describe the 180° ridge (the "bone") that today's flat chart
    lacks; `coplanar-trajectories` stays true and links to the new ridge lesson; `plan_lens_body`'s
    "natural Hohmann window" becomes the cheapest window for these dates; the audio episode has no
    flat-model wording. Every changed or new string passes the science reviewer, then is translated
    into 13 locales through the gateway under the i18n lock, with the en-US source manifest updated.

16. **Step-0 corrections (operator, 2026-12-20).** The handbook's 2035, 2037 and 2039 tables (12 rows)
    are excluded from the acceptance test, the evidence recorded: they match no direct transfer
    between their printed dates (our Earth and Mars match JPL Horizons within 0.01° there), and
    match within about 1 % once both dates move forward together (Type II minima +62 / +80 / +74
    days). The acceptance test uses the other 7 windows (28 rows). The reference values live in the
    kernel's ledger, not a JSON file: `src/lib/physics/porkchop-references.ts` (handbook and flown
    rows, sources R36-R43 in `reference-cases.ts`, Mars 2020 read from the existing case) and the
    generated `porkchop-references.jpl.data.ts`; JPL's raw porkchops are provenance under
    `scripts/data/references/jpl-mdesign/`, never shipped. Credits: every source gets a
    data-sources entry on /credits (with its translations, in the copy step) and /plan a visible
    credit line like /fly's, linking to them.

## Open

None: every question is settled. Next: the RFC, written from this note.

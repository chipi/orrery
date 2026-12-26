# Kernel consolidation (0.9.15): one home for every core calculation

The operator asked (2026-12-24) that core logic live once in the kernel and be reused by every
surface (/plan, /fly, /moon, the sky and AR, the Lab, MCP and lab-api), with no duplicates, and chose
to fix everything the two audits found in this release ("Everything now"). Each step: a test that
pins the same numbers (or shows the bug fixed), then the change.

Audits (2026-12-24, Sonnet reviewers, read-only): the kernel audit (K1–K13) and the flight-computer
audit (C1–C9). The flight computers themselves (ascent guidance, powered descent, entry range
control, the Apollo CMC entry, the capsule-entry harness) are single implementations behind /fly,
/plan's landing, the Lab and MCP; the findings are around them.

## Order

| Step | Finding | What | Status |
|---|---|---|---|
| A1 | K1 | Lab/MCP `launch-azimuth` used acos where sin β = cos i / cos φ (Apollo 11 from Kennedy: 16° instead of ~74°); one azimuth module (`physics/ascent/azimuth.ts`) for it and the Moon chart's `inclinationForAzimuth` | done (with D2's plane change) |
| A2 | K6 | Four Kepler-equation solvers (two M-seeded, can fail above e ≈ 0.8) → `ephemeris/kepler.ts` `eccentricAnomaly` | done |
| B1 | K2, K12, C1, C5, C6 | Constants: `R_EARTH_EQ_KM`, one μ☾ (descent's 4.9048695e12, the kernel's 4902.8, cislunar's 4902.800066), G0, 6371 / 384400 / 1737.4 / AU / μ⊕ literals, the parallel `R_BODY_KM` table | done (μ☾ = JPL's 4902.800066) |
| B2 | K10 | JD / sim-day conversions (`2451544.5`, `2440587.5`, `Date.UTC(2000,0,1)`) → one set of helpers | done |
| C1 | K5 | Two GMST functions (`gmstRad`, `gmstRadians`) and three sub-solar points → one each | done |
| C2 | K4 | The launch scenes' own NOAA Sun (`orbital/launch-sun.ts`) → `skyPosition('sun')` | done |
| C3 | K9 | Five obliquity / ecliptic–equatorial homes (free-return, moon-planes, lunar-sky, fly-helio-rings) → `ephemeris/time.ts`, `horizontal.ts` | done |
| C4 | K11 | Three schematic Moons on /fly's helio and 2D views → phase from the kernel Moon | done (the wall-clock moon animations in /explore and the helio moon systems keep their own motion, period from the kernel) |
| D1 | K7 | Vis-viva and circular speed re-derived (~12 places) → `mechanics/orbits.ts` (plus a heliocentric-AU form) | done |
| D2 | K8 | Plane-change Δv twice (`ascentLossKms`, `geoTransferDv`) → `mechanics/orbits.ts` `planeChangeDv` | done with A1 |
| E1 | K3 | /fly draws a /plan Moon flight's coast as a two-point ellipse; the chart costs a Lambert solution → draw the kernel's conic (`propagateConic` from `geoTransferDv`'s v1) | done |
| F1 | C2 | The Lab `powered-descent` card integrates its own vertical descent around the shared throttle → `integrateDescent` (or a parity test and a stated gap) | done (runs `integrateDescent`) |
| F2 | C3 | Three Moon-landing costs (/plan's Hohmann drop, the Lab `descent-burn`, /fly's flown profile) | done (operator: the integrator everywhere) |
| F3 | C4 | The descent scene re-derives the thrust tilt twice → `thrustTiltRad` on `DescentState` | done |
| F4 | C8 | Two "entry corridor" models under one name (Lab analytic vs kernel flown) | done (operator: the kernel's flown model, full rework) |
| F5 | C7, C9 | Two Earth atmospheres (ascent exponential, descent US 1976); `ascentLossKms` vs `integrateAscent`'s rotation: compare, document or unify | atmosphere done (operator: US 1976 for both; the table gains the standard's layer bases, Shuttle flies the published 109.7 km MECO, Psyche's side boosters throttle at T+20 s); rotation done: the integrator and the /fly director read azimuth.ts's `V_EARTH_EQUATOR_KMS` (they had 465.1 and 0.4651); `ascentLossKms` stays the analytic /plan price beside the flown ascent, both on azimuth.ts; surface gravity done (operator: μ/R² from the kernel, NASA's fact-sheet convention; `PLANET_STATS` derives it, the descent's μ copies point at the same tables) |

Items 1, 2 and 4 of the release list (RFC-046 follow-ups) run beside these: the three launch sites
without a cited range (no primary source found: Sriharikota, Tanegashima, Vostochny), the Apollo
flights' LOI-1 compared (SP-4029), the OPEN.md small items.

Where a step has to choose which of two models is right (F1, F2, F4, F5, the μ☾ value), the choice
goes to the operator first, one question each, with a recommendation.

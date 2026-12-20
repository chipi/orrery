# #681: the moon leg in 3D — design decisions (operator, 2026-12-20)

Leg 2 of a moon trip (`src/lib/moon-transfer.ts`, ADR-086) falls from the host-arrival v∞ to the
moon's orbital radius and takes the moon-relative speed as a scalar difference, so the craft always
arrives along the moon's orbit, in its plane. #672 made the arrival v∞ a 3D vector; this note
settles how leg 2 uses its direction. Sources gathered 2026-12-20 (session scratch `681-sources.md`):
host poles from IAU WGCCRE 2015 (Archinal et al. 2018, via NAIF pck00011.tpc), moon planes from JPL
SSD planetary satellite mean elements (epoch 2000-01-01.5), check values from JPL's 2012 Europa
Study (JPL D-71990), Cassini Titan encounters (AAS 07-257), a Triton study (Brisby & Lyne 2023,
arXiv:2309.15335) and MMX (Ozaki et al. 2018).

First estimate (poles from memory, moon plane = host equator, closed-form lower bound; 200
cheapest cells per trip): the arrival tilts out of the host's equator by a median ~3.5° at
Jupiter, 9° at Saturn, 22° at Mars, adding 0.04–0.43 km/s (median) and up to 2.1 km/s
(Enceladus) to the insertion. Triton not estimated (retrograde, 157° to Neptune's equator).

## Decided

1. **Leg 2 is the exact best case in 3D, solved numerically (B).** Over the approach geometries
   that reach the moon's orbit (aim point, periapsis distance), the lowest moon-relative speed. The
   closed-form node bound (A: v_rel² = v_s² + v_m² − 2 v_s v_m cos β, β the out-of-plane angle) is
   kept as its test: B is never below A.

2. **The moon's phase is free (A):** the arrival is timed to meet the moon wherever along its orbit
   the cheapest crossing is (moon periods are hours to days; the grid's arrival dates are a day or
   more apart). For retrograde Triton that is the crossing where the craft moves Triton's way. The
   result says "arrival timed to meet the moon".

3. **Each moon's own orbit plane from JPL's mean elements (A):** the Laplace-plane pole, the
   inclination and the node, the node precessed to the arrival date (Phobos 2.3 yr, Europa 30 yr,
   Titan 687 yr); Triton from Neptune's IAU pole (with its N-term) plus i 157.3° and its node
   precessing in 299.4 yr. One sourced table in the kernel, ledger-style. To check first: JPL prints
   Phobos's tilt as 0.0° but its pole lies ~1.5° from the IAU Mars pole.

4. **Sourced checks at their own conditions (A), ADR-086's loose bands retired:** (1) the leg-2
   geometry against the Triton study (Neptune v∞ 5.44 km/s → Triton-relative 4.01–7.23 km/s for
   approach angles 0–60°), within 2 %; (2) the Mars-arrival vector against MMX's 2026 window
   (launch 2026-10-07, arrival 2027-09-01: v∞ 3.638 km/s, declination 18.4°), v∞ within 5 %,
   declination within 2° — after confirming which numbers belong to which window (Japanese source);
   (3) Europa direct insertion against JPL's 2012 study (more than 5.5 km/s above the tour case,
   ~7.4 km/s total by sum: flagged as derived, checked as "at least"). Excluded with reasons:
   Cassini's Titan flybys (tour speeds), Galileo's Europa speeds (no source found).

5. **On /plan (A):** JAXA's MMX becomes a reference row on the Phobos chart (Mars-arrival v∞ and
   declination at its dates, marker, Use these dates), JAXA gets a /credits entry and joins the
   Phobos chart's credit line; the Triton and Europa figures stay tests (they have no dates). The
   other moons' empty References text says the last leg takes the best 3D approach to the moon,
   timed to meet it.

**Amended 2026-12-20 (operator: "B falling down to A").** The MMX check failed at the design
paper's dates: our Mars-arrival v∞ 2.48 / 2.65 km/s against MMX's 3.384 / 3.638, the direction more
than 10° off in either frame, with neither pairing of numbers to windows matching. MMX launched on
2026-10-20 (arrival August 2027, JAXA press release 2026-08-20), but no source gives the flown
trajectory's arrival v∞ or declination. So MMX is dropped: no Mars-arrival check beyond #672's
handbook v∞ rows, and no reference row on Phobos (Q5 falls back to text only). The Europa check is a
bound: our best direct insertion is 5.43 km/s (cheapest total 14.34), below JPL's realistic direct
figure (at least ~7.4 km/s by sum, a near-polar 100 km orbit with real constraints).

6. **The readout shows the tilt (A):** the moon split gains a clause, "DEP 6.1 + MOI 1.8 · arrives 9°
   out of Titan's plane"; the explainer one sentence on why the tilt costs.

No RFC (the change is leg 2 and one data table): built against this note, closed by a dated
amendment to ADR-086.

## Build plan

1. Kernel: `ephemeris/moon-planes.ts`, the sourced table (JPL Laplace poles, i, node, node period;
   Neptune's IAU pole for Triton) and the orbit pole at a date. Phobos's flag resolves itself: the
   moon planes come from JPL's own Laplace poles, the IAU host pole is used only for Triton.
2. Kernel: `transfer/moon-arrival.ts`, the best 3D arrival (B) and the node bound (A); tests: in
   plane B equals the old tangential speed, B ≥ A, A against the Triton study.
3. `moon-transfer.ts` on it, with the out-of-plane angle; re-bake the nine moon grids; the MMX and
   Europa checks.
4. /plan: the readout clause, the MMX reference row on Phobos, the empty-state text, the JAXA credit.
5. Copy and 13 locales; ADR-086 amendment; TA.md.

## Open

None.

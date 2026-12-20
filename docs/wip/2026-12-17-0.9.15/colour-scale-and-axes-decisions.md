# /plan: colour range per chart and the axes that hid their optima (operator, 2026-12-20)

Found in #672: on /plan's fixed 3.2–16.2 km/s Δv scale almost no cell of the outer charts is in
colour (Ceres 0.6 %, Saturn 0.1 %, Mercury, Uranus, Neptune and Pluto 0 %), while the moon trips'
ranges ran to ~100 km/s and squeezed their cheap zones; and four charts cut off their own cheapest
transfer at the edge of the flight-time axis.

## Decided

1. **Each chart's colour range runs from its cheapest cell to 13 km/s above it** (A; 13 km/s is
   the width of the old scale). One meaning on every chart: deep blue is this chart's cheapest, dark
   red is 13 km/s more. Measured share of cells in colour: Mercury 15 %, Mars 28 %, Saturn 36 %,
   Pluto 52 %. Mars moves from 3.2–16.2 to 5.6–18.6. The moon trips take the same rule.
2. **The Earth→Moon chart keeps its own narrow range** (its whole spread is 3.94–4.10 km/s), the one
   exception. **The range is baked** into each grid's `dv_color_range` by the build; /plan, the Lab
   and MCP read the field. The copy that says the scale is the same on every chart changes.
3. **The flight-time axes widen to contain each chart's cheapest transfer** (A): Pluto 6,000–22,000 d
   (cheapest about 9,000 d, 23.93 km/s; the chart showed 24.41 at its 12,000-d edge), Bennu 60–450 d
   (about 350 d, 5.80 against 6.13), Psyche 140–720 d (about 580 d, 12.09 against 12.50), Vesta
   100–620 d (about 470 d, 10.26 against 11.05). Grids stay 112 × 100. The old limits came partly
   from the retired solver's convergence (ADR-028), which the one solver does not have.

Not doing: the audio episodes' porkchop errors (operator).

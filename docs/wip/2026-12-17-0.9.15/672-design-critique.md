# #672 design round 1: the independent critique and what was built

Round 1 (the /plan references canvas, 2026-12-20) was approved by the operator ("build like that");
the open calls took the boards' defaults (credit line as drawn, markers on demand, flown missions
listed, the colour scale unchanged). An independent critique (sonnet, read-only, from the rendered
boards) returned 25 findings; this is what the build did with them.

## Applied

- Real tables: one `<table>` per source, a `<tbody>` per transfer with a `<th scope="rowgroup">`
  naming it, `<th scope="row">` per quantity; the picked row has `aria-current`, a left accent bar and
  `aria-pressed` on its button (not colour alone).
- The terms explained: a gloss under the tab says what C3, v∞ and Type I / II mean; each quantity row
  names its unit ("C3 (km²/s²)", "Arrival v∞ (km/s)"); the columns are "Published / Orrery /
  Difference" (not "NASA C3" / "Δ").
- What the comparison means: the closing line says the number checks the calculation at the source's
  dates, not a mission.
- 44 px targets: reference rows, "Use these dates" / "Fly it", "Back to the grid cell"; the colour
  switch is 44 px on touch.
- Exact dates are distinct on the chart (a ring with a cross, never the cell square), their banner
  says why the Δv differs from the cell's and offers "Back to the grid cell".
- A legend on the chart in both views (ramp, range, "blue is cheapest", the hatch when it appears).
- The 180° line: 1.5 px dashed white over a dark halo; the Type chips touch the line and stay inside
  the plot; they stay in every state.
- The callout: two lines, a close button, `role="status"`; the dates live in the panel only.
- Excluded rows say "Not compared" in the row and give the reason in plain words.
- Flown missions: their own heading, "launched <date>", not pickable (no marker: before the chart).
- Numbers in the reader's format, signed, a no-break space before %; numbers and date ranges in
  `dir="ltr"` cells.
- "Use these dates" and "Fly it" are one primary and one secondary action.

## Not applied, and why

- Collapsing the credit line to one "Sources" link (critique 8): the operator asked for a clearly
  visible credit; it wraps instead.
- Faint always-on NASA markers (critique 25.2): the operator's default was markers on demand.
- A per-destination colour scale for Saturn and Jupiter (critique 16): not decided by the operator;
  an open question in OPEN.md.
- Phone sheet snap points (critique 5): the sheet is /plan's existing one; unchanged here.
- Not covered: real screen-reader output and measured contrast were not tested.

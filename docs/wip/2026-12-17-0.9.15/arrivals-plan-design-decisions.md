# /plan arrivals: design round 2 decisions (RFC-044 step 3)

Canvas: https://claude.ai/artifact/7rd4uZKeb8EehzXtLQRMKh, page "Round 2 · Arrivals" (boards A–G),
revised after an independent critique (12 findings applied). Decisions are the operator's, one
question at a time.

## Decided

1. **The readout lists each burn (A)** — name, figure, where, and who makes it (the rocket's upper
   stage or the spacecraft), then the total, launch energy C3 and arrival speed. Replaces the single
   "∆v required". Not chosen: B (one figure, the burns behind "why?").

2. **The rocket check is one table (A)** — every rocket with sourced escape performance: what it
   lifts to the cell's C3, × the payload, ✓ / ✗ / – (unknown, never counted as no). The payload is
   editable, its default a real mission's launch mass per destination and type (Orbit an orbiter,
   Landing a lander; empty where none flew). The chosen rocket: the default mission's if it can,
   else the smallest margin that can; Fly uses it. The vehicle menu, photo, launch site and the
   8–13 km/s budget bar go; the rocket stays one tap away on /fleet. Not chosen: B (keep the menu
   and photo, show the chosen rocket's verdict only).

3. **Too fast to land has its own hatch and readout (A)** — an amber cross-hatch and legend entry,
   distinct in pattern from the grey "no transfer" hatch. A picked cell says the entry speed against
   the fastest flown (with its source), lists what still works on those dates (Fly by, Orbit, each
   with Show), and makes the nearest working landing the primary button. Amber means refused,
   nowhere else. Not chosen: B (one hatch, the reason only in the panel).

4. **When the rockets fall short (A)** — the rockets whose published figures stop below the cell's
   C3 fold into one row that opens; a "How <mission> went" box tells the real road (Juno: Atlas V
   551 at C3 31.1, Earth flyby 2013; Cassini: Venus twice, Earth, Jupiter) with a link to it on /fly.
   Past every curve, an amber refusal comes first and Fly stays as a secondary "Fly it anyway, no
   rocket". Not chosen: B (Fly disabled when no rocket can lift it).

5. **Same burns, two pills (A)** — at Bennu, Phobos and Deimos, Orbit and Landing stay separate
   pills with identical charts; the readout says "Landing here costs what orbiting does: its gravity
   is too weak to need a descent burn." Not chosen: B (one "Rendezvous" pill there).

6. **The phone sheet (A)** — a peek state (dates, the chosen rocket's ✓, total ∆v, Fly) keeps the
   chart in view; open, the burns list with a "?" for the 200 km parking-orbit assumption, C3 and
   arrival speed, then the rocket check folded into one tappable card (chosen rocket, margin,
   counts) that opens the full table and the mass field; Fly at the bottom. Not chosen: B (the full
   table inline, the sheet scrolling).

7. **Default masses: the sourced figures we have, no extra research (B)** — the operator, after first
   choosing A: "overcomplicating it heavily". Primary-sourced defaults stay as they are; where only
   the repo or a secondary source has a figure (Cassini 5,712, MMX 4,480, JUICE 6,070 kg), it is used
   and labelled "secondary source". A destination and type no mission flew (Mercury and Venus
   Landing, Neptune, the moons without their own mission) starts empty with a scale hint, as board
   G. Not chosen: A (check every default against a primary first).

## After the build (2026-12-21)

- The science review (sonnet) corrected the Venus entry record: Venera 8 (1972), about 11.6 km/s,
  above Pioneer Venus's 11.54 (Girija, arXiv 2308.07005); the Venus ceiling is 11.6 and its grids
  are re-baked (1,147 landable cells). Decision 18's rule (the fastest entry on record) stands.
- Wording changed for accuracy: the legend says "Faster than any entry flown" (approved board:
  "Too fast to land"; the review: no heat shield limit was shown, only the record); Titan says
  Huygens is the only entry flown there; the giants' disabled Landing says "no solid surface";
  Bennu/Phobos/Deimos say a descent adds only metres per second; "arrival speed" is "arrival v∞";
  the Titan Landing default says it is the whole Cassini–Huygens stack.
- Route budgets raised for the feature: /plan 50 -> 66 KB (61.2 KB built; 40.0 at the merge base
  bcff8e24803), /lab lazy 87 -> 90 KB (87.x; 86 at the merge base).

8. **/fleet shows the curve's figure (A)** — the advisor's review found rockets.json's
   `payload_to_mars_kg` disagreeing with the curves; the operator chose one source of truth. It
   turned out no page displayed that field (no fleet entry carries it), so it leaves rockets.json,
   the schema and the type, and /fleet gains "Payload to C3 10" from the escape curve (or the
   published case for a single-point rocket: Atlas V 541 "≥ 3,893 kg" at C3 10.78) for the seven
   rockets with published escape performance. Not chosen: B (label the maker's quote).

# #680 design decisions: multi-revolution transfers (2026-12-23)

Issue: [#680](https://github.com/chipi/orrery/issues/680), after #672 (RFC-043, closed by ADR-108).
A transfer that loops the Sun N full times before it arrives: for N loops there are two solutions,
a lower and a higher orbit, so one porkchop cell can hold 1 + 2N transfers. They exist only where
the flight time allows N full loops on the transfer orbit.

Process as #672's: decisions one at a time, with the operator; design rounds approved before code.

## Facts (checked 2026-12-23)

- The kernel's Lambert solver (`src/lib/physics/transfer/lambert.ts`, Izzo 2015) is single
  revolution only: `revs` is reserved and accepts `0`. Izzo's method has the multi-revolution
  branches; they are added to the same solver, whatever /plan shows.
- #672's plan format reserves a loop count, default 0 (`672-design-decisions.md` decision 11;
  RFC-043 §"Out").

## Decisions

| # | Decision |
|---|---|
| 1 | **/plan: pick the loops** (operator, 2026-12-23). The chart stays the single-revolution one by default. A LOOPS chip group (0, 1, 2) with LOWER / HIGHER for 1 and 2 redraws the chart for that family, one picture each, hatched where that family has no transfer. Rejected: one chart of the cheapest of all solutions (the families' seams show as jumps, no family on its own), and both views together (the most chrome on a chart that already has Δv/C3 and references). |

| 2 | **Loops only where they are flown, each family on its own axis** (operator, 2026-12-23). On today's time-of-flight axes only the tops of the Mercury (80–250 d), Venus (80–320 d), Mars (80–520 d) and Bennu (60–450 d) grids reach one loop (a loop needs at least about the transfer orbit's period: 211, 292, 518, 400 d) and none reaches two; Jupiter's needs 5+ years, Pluto's 90+. LOOPS shows for Mercury, Venus, Mars and the near-Earth asteroids; each family's chart runs from its shortest transfer to about one more orbit (Mars 1 loop ~520–1,100 d, 2 loops ~1,000–1,700 d). Rejected: the same axis everywhere (a Mars 1-loop chart would be one row) and every destination (decades-long transfers, 1 + 2N grids for every body). |

## Open (one at a time)

- The plan format and the URL: `dep`, `tof`, the loop count and the branch.
- /fly: drawing the loops; the Lab card and the MCP `porkchop` tool: the same choice.
- References for multi-revolution windows (NASA Glenn covers Type I and II only); a worked example
  (Magellan, Venus 1989, believed Type IV: check a primary source first).
- The grids: baked (1 + 2N per destination and type, for the four) or computed live.

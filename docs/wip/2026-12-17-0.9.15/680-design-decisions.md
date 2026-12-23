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

| 3 | **The loop grids are baked, fetched on pick** (operator, 2026-12-23). As ADR-108 does for every chart: the build bakes each family into its own file (today's grids are 230–270 KB a destination, three mission types at 112 × 100), fetched only when the reader picks LOOPS 1 or 2, so the default /plan load is unchanged. The Lab card and the MCP tool solve the same kernel live, as now. Rejected: solving in the browser on pick (brings back the worker ADR-108 removed). |

| 4 | **The plan carries `loops` and `orbit`** (operator, 2026-12-23). Two optional parameters beside `dest`, `type`, `dep`, `tof`: `loops=1\|2` and `branch=lower\|higher` (named `orbit` until decision 9); absent means 0 loops, so every existing link and plan is unchanged. /plan's URL, the FLY IT hand-over, the Lab card's inputs and the MCP `porkchop` tool use the same two names. Rejected: one `family=1L\|1H\|2L\|2H` code. |
| 8 | **Round 1 approved as drawn** (operator, 2026-12-23; [comps](https://claude.ai/artifact/Mq22SYsCviWS5XXonjj9Rj)). Desktop: LOOPS [0] [1] [2] after ORBIT/LANDING/FLYBY on the selector row, then LOWER / HIGHER (unlabelled) only for 1 and 2 loops. Phone: LOOPS on its own row. Landscape phone (≤ 480 px tall): one select in the chart bar, NO LOOP / 1 LOOP · LOWER / 1 LOOP · HIGHER / 2 LOOPS · LOWER / 2 LOOPS · HIGHER, styled as the destination select (five chips stacked the groups and crushed the chart). The family's own time-of-flight axis, the hatch named "no 1-loop transfer this short", the title naming the family. |
| 2a | **A family's axis: from its shortest transfer to 1.5 transfer-orbit periods beyond it** (2026-12-23, refining decision 2's "about one more orbit", which cut Venus' 1-loop chart at 460 d, its own cheapest cell and Magellan's 463 d). Measured: Mercury 1 loop 180–500 d, 2 loops 300–620; Venus 160–600, 290–730; Mars 360–1,140, 480–1,260; Bennu 160–770, 300–910 (`loops.ts`, `familyTofRange`). |
| 9 | **The branch parameter is `branch`** (operator, 2026-12-23): `type=orbit&orbit=lower` reads as one word twice. `branch=lower\|higher` in the URL, the Lab input, the MCP tool and the kernel (`lambert(..., { revs, branch })`); "lower orbit" stays in prose (the chart title, the /fly row). |
| 10 | **Magellan's row** (operator, 2026-12-23): "Flown loop transfer", Magellan · Type IV, May 4, 1989 → Aug 10, 1990; loops round the Sun: published 1½ (JPL DESCANSO monograph 8 ch. 5; NASA PDS mission catalog), Orrery 1 on the lower orbit, agreeing; C3 and arrival v∞: not published, Orrery's value only (7.19, 4.45). |

| 5 | **/fly flies the loop solution as it is, and the HUD names it** (operator, 2026-12-23). `lambertArc` already samples the solver's own conic over the whole flight time, so a loop solution draws its loops: sampled per loop (64 points each), the craft speeding up at each perihelion, the arrival act on that solution's arrival speed. The TRAJECTORY row says "Heliocentric transfer · 1 loop, lower orbit"; the flight map shows the loops. Rejected: a flight-plan beat at each completed loop. |

| 6 | **Magellan is the loop charts' reference** (operator, 2026-12-23). NASA's PDS Magellan mission catalog: launched 4 May 1989, "placed into a Type IV transfer orbit to Venus", the cruise to 10 August 1990 (463 d); NASA's Magellan guide: "more than 1-1/2 times around the Sun", with "reductions in launch energy and Venus approach speed" against a Type I. A flown-mission row in the Venus References tab, as flown missions are listed today (they launched before the chart's 2026–2030 axis, so they compare at their own dates rather than mark the chart), with its loop count and orbit; the tab says the handbook covers Type I and II only. A test: the solver reproduces Magellan's dates on that chart; the orbit (lower or higher) is what the kernel finds. |

| 7 | **The Lab card and the MCP tool take the same two inputs** (operator, 2026-12-23). The Lab's porkchop card gets LOOPS (0, 1, 2) and ORBIT OF THE LOOPS (`branch`: lower, higher) selects beside its launch-window select, solved live by the same kernel; the MCP `porkchop` tool takes `loops` and `branch` (named `orbit` until decision 9), default 0 loops. A plan opened from the Lab or handed over by MCP keeps them. Rejected: a new Lab step on Magellan's Type IV. |

## Next

1. Done 2026-12-23: the kernel's multi-revolution branches in `lambert.ts` (`revs`, `orbit`:
   lower and higher by semi-major axis). Tests: every solution propagated by the conic lands on
   r2 (10⁻⁸), loops once in the flight time; too short a flight has none. Magellan's dates
   (1989-05-04 → 1990-08-10): no loop needs C3 215.7 km²/s² and 12.2 km/s at Venus; one loop,
   lower orbit, C3 7.2 and 4.5 km/s; higher orbit C3 332. So Magellan flew the lower orbit.
2. Design round 1 on real data from that kernel: the LOOPS chips on /plan (desktop, phone,
   landscape phone), the Venus 1-loop chart with Magellan, the /fly TRAJECTORY row, the Lab card.
   Operator approval before any UI code.
3. An RFC with these decisions, then the build.

## Open (one at a time)

- None of the decisions above; new ones come from the design round.

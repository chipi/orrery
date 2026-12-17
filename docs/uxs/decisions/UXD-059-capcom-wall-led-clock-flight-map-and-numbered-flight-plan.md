# UXD-059 — The CAPCOM wall: an LED clock, a flight map and the numbered flight plan

- **Status**: accepted (built on `tech-debt/0.9.14`; see Verification)
- **Date**: 2026-12-16
- **Decider**: the operator, through plan `docs/wip/2026-12-14-0.9.14/plan-findings-then-capcom.md` §7 and five mock rounds on the flight-map page (https://claude.ai/artifact/H7GZXP2NEk7nJNA23ufyeq). Decisions taken under the operator's "decide and tell me" rule are marked *(decided)*; the operator can overturn any.
- **Supersedes**: [UXS-003](../UXS-003.md) §"CAPCOM panels" (the events ticker, the communications panel, the anomaly monitor)
- **Amends**: [PRD-003](../../prd/PRD-003.md) (see its §amendment 0.9.14)
- **Changes**: `src/lib/components/CapcomWall.svelte` (new, a lazy chunk), `src/lib/fly/capcom.ts` (rewritten), `src/lib/fly/capcom-map.ts` (the marks, in the first load with the plan view), `src/lib/fly/capcom-local-map.ts` and `src/lib/fly/capcom-wall-map.ts` (new, loaded with the wall), `src/lib/fly/fly-2d-draw.ts` (`compact`, `marks`), `src/lib/launches/launch-instant.ts` (`utcMs`), `src/routes/fly/+page.svelte`; 13 keys added and 12 removed in 14 locales.

## Decision

1. **What the wall holds.** An LED clock in a 2×2 grid: MET and UTC; NEXT with the next event's number, and its countdown. No FLIGHT DAY cell (MET carries the day). Under it the flight map, LAST and NEXT side screens (desktop only), and the flight plan: every event of the mission, numbered.
2. **One list, one numbering.** The events are the mission's one list (ADR-107, MET-sorted; a hand-built flight goes through `mergeFlightEvents`); an event's number is its place in that list. The map's marks, the plan's rows, the LED's NEXT and the HUD's NEXT use it. Marks that would overlap fold into one: consecutive numbers as "5–6", others as "1,9" (a launch and a splashdown at Earth).
3. **Clocks.** MET is `hhh:mm` for a film under 10 days and `Dn hh:mm` from 10 days, fixed per mission. T-minus uses U+2212. UTC is the launch instant plus MET; the instant is resolved when the mission is applied (`resolveLaunchContext`, minute or second precision). A flight with no timed launch shows "—", never `departure_date` plus MET. The HUD's NEXT row changes from `T+2d` to the same countdown.
4. **Reachable events.** An event after the film's last MET (Parker's later perihelia) is listed, dimmed and marked "after the film", and is never NEXT. An Earth-orbit film plays on through its deorbit and landing, so all of its events are reached.
5. **When it shows.** Over the cruise and the coast acts only; never over the opening card, the ascent, the descent, the recovery, or a cinematic beat (`wallVisible`). Over the coast act (a full-frame film) it shows on a desktop under the coast HUD's readouts *(decided)*. On a phone the coast keeps two tabs above the scene, HUD and CAP, together on the right as the desktop chips are (operator 2026-12-16); CAP opens the wall over the coast, HUD toggles the coast's readouts. MISSION and PHASE stay hidden in that act.
6. **Layouts.** Desktop: a 320 px column on the right; the LED, map and side screens hold still, the plan scrolls and keeps the next event in view. Phone: the CAP tab (the desktop chip's label, CAP, in every locale; operator 2026-12-16) opens one scrolling sheet: LED, map, plan; the LED sticks to the top. Landscape phone: the LED and the plan side by side, no map *(decided, round 5)*. Plan rows have two lines: number, MET and UTC (the date when the day changes), then the label in full *(decided, round 5)*.
7. **The map.** Sun-centred and Earth-Moon flights draw `drawPlanView` (the 2D view's module) in a compact mode: no names, no scale bar, no stars, no pulse; the numbered marks on the path. Earth orbit, suborbital and L1/L2 flights get a sketch (`drawLocalMap`), labelled "Not to scale". Earth orbit places no events (a flight of many revolutions has no single spot for one). A link to the Lab map that teaches the flight follows the legend where one exists.
8. **Type and motion.** Text at 11 px or more, values 12–13 px; LED labels at 72 % amber, dimmed rows at 58 %; no blink and no pulse. Event labels print as the data writes them, never upper-cased by the wall.
9. **Accessibility.** The map is an image whose name states the trajectory and the next event; the plan is its text alternative. One `role="status"` line changes only when NEXT changes. Clocks are in `<bdi>`; the map is drawn left to right in every locale.
10. **Cadence.** The wall's text reads the page's MET four times a second; the map redraws on that clock, on a resize and on a mission change.
11. **Removed.** The anomaly monitor (`anomalyLevel`, its keys), the communications panel (signal delay and round trip; the HUD keeps the one-way delay), and the newest-first events feed.

## Not built

- ~~A day-precision event prints the launch's clock time~~: built 2026-12-16 with [ADR-107](../../adr/ADR-107.md)'s `time_precision` (the date alone for a day, `≈19:00` for an hour; a pre-launch event prints T−).
- An "after the film" badge has not been seen on a real mission in a screenshot (the two mocked missions have none).

## Verification

Unit: `capcom.test.ts` (clock formats, UTC, reachable rule, numbering and NEXT over every mission file), `capcom-map.test.ts`, `capcom-wall-map.test.ts`, `fly-2d-draw.test.ts` (compact and marks), `launch-instant.test.ts` (`utcMs` without a pad). e2e on desktop-chromium and mobile-chromium: `fly.spec.ts` (the wall over the cruise, plan rows flown, the HUD countdown, narrow layout), `fly-visuals.spec.ts` (numbered rows, map marks, UTC). Dev-server screenshots at 1440x900, 393x852, 360x780 (de), 852x393 and 1440x900 (ar), and the coast act for Vostok 1, Freedom 7 and JWST.

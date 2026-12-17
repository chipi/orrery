# /fly: a mini flight map, connecting /fly and the Lab (next release)

Note for the next release (after 0.9.13), written 2026-12-08. The operator asked to assess whether
the Lab's flight maps could appear during a flight on /fly, and so tie /fly and the Lab together.
Assessment only: nothing is built. Decide scope with the operator before starting.

> **Superseded 2026-12-15** by the CAPCOM wall design (`2026-12-14-0.9.14/OPEN.md`, "Flight map
> and the CAPCOM wall"). Two claims below are stale: the Apollo 11 LOI and MCC-2 times were fixed in
> 0.9.13 (`d37b6ef54fc`: 3.16 d, 1.115 d), and the /fly budget is 405 KB eager in
> `scripts/route-budget.json`, not 395.

## What exists today

- **The Lab flight maps** (`src/lib/lab/flight-maps.ts`, drawn by `FlightMapCanvas.svelte`): six
  whole-mission diagrams at the top of six Lab goals. Numbered event stations with the mission
  clock and a kernel-computed number, a filmstrip of spacecraft configurations, a source footer.
  In 0.9.13 they became message keys in 14 locales (`renderFlightMap`), with an event list under the
  map on phones and "lesson step N" links into the Notebook.
- **/fly** (`src/routes/fly/+page.svelte`, about 7,800 lines): the mission comes from
  `?mission=` (`apollo11`, `voyager-2`, `perseverance`, …). Mission events live in
  `static/data/missions/<dest>/<id>.json` as `flight.events[]` with `met_days`, `type`, `label`,
  `description`. The play bar already draws a journey row of these events
  (`src/lib/fly/journey-markers.ts`, `journeyMarkers()` / `declutterMarkers()`).
- **No links in either direction.** /fly never links to /lab; the Lab mentions /fly in one
  sentence of plain text.

## Which maps have a /fly counterpart

| Lab map | /fly mission | Fit |
| --- | --- | --- |
| Reach the Moon | `apollo11` (Earth to lunar orbit) | Good: same events, same mission |
| Apollo: there and back | `apollo11` (whole flight) | Good: the full round trip |
| Leave the solar system | `voyager-2` | Good: same four flybys and dates |
| Reach orbit | the launch act of any crewed mission | Partial: only the first ~12 minutes |
| Get to Mars | none (generic Hohmann) | `perseverance` flies a real, non-Hohmann trajectory; would need its own map |
| Plan a deep-space mission | none (capstone, generic) | No counterpart |

## The data disagree, and must be reconciled first

The Lab maps cite primary sources; the /fly mission file does not match them. A "you are here"
marker on a map is only honest if both read the same times.

- **LOI:** `apollo11.json` puts lunar orbit insertion at `met_days: 3.13` (75:07 GET). NASA MSC
  Internal Note 70-FM-20 and SP-4029 give 75:49:50, which is 3.159 d. About 43 minutes off.
- **Midcourse correction:** `apollo11.json` puts MCC-2 at `met_days: 1.4` (33:36 GET). The Lab map,
  from 70-FM-20, has 26:45. About 7 hours off.
- The other Apollo 11 events and the Voyager 2 file (`met_days: 688` for Jupiter = 1979-07-09) were
  not checked line by line. Do that before building.
- Fix the /fly data to the sources (a data change with a citation, its own commit), then have both
  the map and /fly read one event table, or test that they agree.

## Ideas, from smallest to largest

1. **Links only (smallest, no new UI).** In the /fly mission panel, a "How this flight works" link to
   the matching Lab goal (`/lab?goal=reach-the-moon` etc.); on the Lab map, a "Fly it" link to
   `/fly?mission=apollo11`. One message key each, 14 locales. Budget cost near zero.
2. **Journey-row cross-reference.** The play bar's event markers already exist. Give the events that
   a Lab map also has a small "Lab" affordance in their tooltip, linking to the lesson step that
   computes that number (the same `step` field the map uses). Ties a moment in the flight to the
   physics behind it.
3. **Mini flight map inset (the operator's idea).** A small overview of the whole mission with a
   live "you are here" dot that moves along the path as the flight clock runs, and the upcoming
   event highlighted. Tapping it opens the full Lab map or the lesson.
4. **Full map overlay on pause.** A button in the HUD opens the full flight map as a panel over the
   paused scene, with the current position marked. Reuses the Lab map almost as is; largest
   payload.

Recommendation: 1 first (cheap, and useful on its own), then 3 for the three good-fit missions.
2 can follow if 3 lands well. 4 duplicates the Lab page.

## What the mini map (idea 3) needs

- **A new compact component.** `FlightMapCanvas` cannot just be shrunk: it is a fixed 960 × 600
  drawing (452 px of map), DPR 2, with text at 8-10.5 px that becomes unreadable at inset size.
  The inset should draw only the path, the bodies, numbered event dots and a moving position dot,
  with no annotation text (the event names belong in the existing journey row and tooltips).
  It can reuse the map's `bodies`, `beziers` and `events` data.
- **A position on the path.** Map each event's mission time to a point on the schematic path (the
  event dots already are those points), then interpolate along the bezier between the two events
  around the current flight time. Schematic, like the map: the footer must say "position
  schematic, not to scale".
- **Placement: follow UXD-050** (the booster-landing inset,
  `docs/uxs/decisions/UXD-050-booster-landing-inset-on-fly.md`): the right band above the play bar,
  at most 280 px wide, 46% of the width on narrow screens, hidden when the band is under 90 px.
  It must not collide with that booster inset (they do not overlap in time on Apollo 11, but check)
  and must hide during the cinematic beats (launch, staging, landing, entry), where the scene owns
  the screen. A toggle in the HUD, off by default on phones.
- **Budget.** `scripts/route-budget.json`: /fly eager 395 KB (measured 388, about 7 KB headroom),
  lazy 200 KB (measured 191, about 9 KB). The inset and its map data must load on demand (as the
  way-home and booster scenes do). A raise needs the operator's go.
- **i18n.** The map texts are message keys already (0.9.13); the inset adds only its toggle label
  and aria text. Reuse `renderFlightMap` for any text.
- **Accessibility.** The inset is decorative next to the journey row; give it `role="img"` with the
  current phase as its label, and keep the journey row as the keyboard path.
- **Tests.** A unit test that the position interpolation is monotonic and hits each event dot at its
  event time; an e2e on desktop, mobile and landscape that the inset shows, hides in a cinematic
  beat, and links to the Lab.

## Open questions for the operator

- Which ideas, and in what order (recommended: 1, then 3)?
- A Mars map that matches Perseverance's real trajectory, or leave /fly Mars without a map?
- Fix the two Apollo 11 /fly event times to the NASA sources (recommended), in this release or the
  next?

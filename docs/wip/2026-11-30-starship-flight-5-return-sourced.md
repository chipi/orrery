# Starship Flight 5: Super Heavy B12's return, sourced (W8 shot 1)

Gathered 2026-11-30 for W8 shot 1 (the tower catch, full frame). Builds on
`2026-11-22-starship-flight-5-sourced.md`, which sourced the landing burn (T+388 s) and the catch (T+412 s).

## Clock

The Wikipedia flight-timeline table reads "+00:00:02 Liftoff", so its clock starts 2 s before
liftoff; every time below is the table time minus 2 s. The data already does this (6:30 → 388,
6:54 → 412).

## Timeline

| Event | Table | Since liftoff | Source |
|---|---|---|---|
| Liftoff | +00:00:02 | 0 s, 07:25 CDT (12:25 UTC) | Wikipedia; Spaceflight Now "lifted off ... at 07:25 am CT" (search snippet) |
| MECO | +00:02:35 | 153 s | Wikipedia "Super Heavy most engines cutoff (MECO)" |
| Hot staging | +00:02:40 | 158 s | Wikipedia |
| Boostback start | +00:02:45 | 163 s | Wikipedia "Super Heavy boostback burn start" |
| Boostback end | +00:03:41 | 219 s | Wikipedia "Super Heavy boostback burn shutdown" |
| Hot-stage jettison | +00:03:43 | 221 s | Wikipedia |
| Supersonic mark | +00:06:08 | 366 s | Wikipedia "Super Heavy is supersonic" |
| Landing burn start | +00:06:30 | 388 s | Wikipedia (already in starship.json) |
| Landing burn end, catch | +00:06:54 | 412 s | Wikipedia "landing burn shutdown and catch" (already in starship.json) |

## No entry burn

The table has no entry-burn row: between the boostback and the landing burn it lists only the
hot-stage jettison and the supersonic mark. Super Heavy falls back on its grid fins after the
boostback. NOT FOUND: a source that says outright "no entry burn"; the table's silence is the evidence.

## The landing burn

| Item | Value | Source | Grade |
|---|---|---|---|
| Altitude at the 13-engine light | about 1 km | "At ~1 km altitude, the 13 center engines started up" (search snippet of NSF / SpaceX text) | snippet, page not read |
| Speed at the brakes | about 1200 km/h | "Super Heavy was doing 1200km/h at 2km when it put on its brakes" (kazoo-chinchilla-marr.squarespace.com, "Starship Flight 5: a quick overview") | blog; its 2 km conflicts with the 1 km above |
| 13 then 3 | 13 lit, the 10 outer cut "soon after" | "Soon after it cut the 10 center engines leaving just 3 Raptors" (thespacebucket.com) | secondary; no time |
| Approach | at an angle, then upright | "descending at an angle and then straightening up as it approached the gantry" (Spaceflight Now, spaceflightnow.com/?p=67550) | read via a summary |
| Last metres | near hover, sideways slide | "slowed to a near hover and did a horizontal slide maneuver" (Wikipedia) | read via a summary |
| Deluge | on for the catch | "the launch mount reactivated its water deluge system" (Wikipedia; its citation not read) | read via a summary |
| Abort path | a water landing in the Gulf unless checks passed | SpaceX text (search snippet); Spaceflight Now | snippet |

Derived (tower-catch-scene.ts): 13 Raptors on a near-empty booster brake at about 10 g (ESTIMATE),
so 333 m/s falls to about 40 m/s in about 3 s over about 550 m; the centre 3 then slow it evenly
over the remaining 21 s, about 420 m. The burn therefore starts about 970 m up, which agrees with
the 1 km snippet and not with the blog's 2 km. NOT FOUND: the offshore distance of the divert, the
lean angles, any telemetry series (no webcast transcription was found; web.archive.org and NSF
were not reachable).

## Light

Sunrise in Brownsville on 13 Oct 2024: 07:28 CDT (timeanddate.com). The catch at about 07:31 CDT came
about 3 minutes after sunrise: a low sun just over the Gulf horizon to the east. Brownsville is
about 35 km from Starbase; sunrise there is within a minute or so (not computed for the pad).

## Not covered

- SpaceX's own Flight 5 page is JS-only and returned nothing; the webcast was not checked;
  NASASpaceflight returned 403. Every time rests on Wikipedia's table, whose own citation was not read.
- One search snippet gives the catch at T+06:56 ("Catch Attempt"); unresolved against 06:54.
- The landing burn's 13-engine then 3-engine split has no times.

## Sources

- https://en.wikipedia.org/wiki/Starship_flight_test_5
- https://spaceflightnow.com/2024/10/13/live-coverage-spacex-to-launch-5th-flight-test-of-starship-from-starbase-in-southern-texas/
- https://www.timeanddate.com/sun/usa/brownsville?month=10&year=2024

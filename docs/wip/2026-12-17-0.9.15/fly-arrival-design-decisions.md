# /fly arrival act: design decisions (RFC-044 step 6)

The operator's decisions for the planet-centred arrival act, one question at a time, 2026-12-21.

## Today (captured 2026-12-21, `2cd43ff0a6c`)

- A /plan planet flight (Mars, Orbit) ends at the planet's centre on the heliocentric map, then
  the wide Sun-centred "MISSION FLIGHT PATH" tableau: no approach, burn or orbit. ORBIT and
  LANDING fly alike (`computePlanApply`).
- A moon trip (Europa) flies Jupiter's arc and ends at Jupiter's centre; the moon is a tinted dot.
- The Moon plan flight has the Earth–Moon scene and a lunar orbit, but is titled LANDING whatever
  `?type` says.
- Real missions: the insertion callout (MOI/JOI…) with the sourced burn at the arc's end; the
  first orbit exists only in prose in `flight.arrival.source`.

## Decisions

| # | Decision |
|---|---|
| 1 | **The act is a cut to a planet-centred scene**, as the descent act is: the planet at true scale, the incoming hyperbola, the burn at periapsis, then the first orbit (or the moon met, or the entry). The flight ends there, not on the Sun-centred tableau; the timeline gets an arrival band. Not a continuous zoom (a new camera and depth system for a 10⁴ scale change), not an inset. |
| 2 | **Wide, close, wide.** The act opens at true scale with the whole approach and first orbit in frame (the planet small and labelled), closes on periapsis for the burn (the planet large, the plume, the Δv counting up), then pulls back to follow the craft round its first orbit once. Time is warped, fast on the long legs and slow at the burn, so the act plays in ~30–45 s at any planet; the HUD shows the real elapsed days. Scale behind it (2026-12-21, /plan's capture rule, v∞ 4 km/s): the sphere of influence is 170 radii at Mars, 674 at Jupiter, 3,499 at Neptune; edge to periapsis 1.6 d at Mars, 100 d at Jupiter; the first orbit 10.8 d at Mars, 148 d at Jupiter. |
| 3 | **A moon trip plays host, then moon.** The host-centred frame first (the planet, the moon's orbit, the incoming hyperbola crossing that orbit where the moon is at that moment, the tilt out of the moon's plane labelled: 0.5° at Europa on the Reach Europa dates, 2028-12-28 and 1,000 days), then a cut to the moon-centred frame for the insertion burn and one turn of the 100 km orbit. The moon is placed to be there at the meeting, as the cost model assumes; a caption says the timing is arranged. |
| 4 | **A /plan landing continues into the descent act with the destination's reference lander at the trip's own entry speed.** The approach ends at the entry interface (an airless body: after the capture); the descent act plays the reference lander's hardware and sequence (Curiosity at Mars, Venera 13 at Venus, Huygens at Titan, Chandrayaan-3 at the Moon) from the trip's computed entry state (Mars on NASA's 2026 dates: 5.64 km/s against Curiosity's flown 5.85). A caption names the lander and says the speed is the trip's. Before building on it: check the descent integrator lands each reference lander across the entry speeds /plan allows (below decision 18's ceilings). |
| 5 | **Landings take their inspiration from the ones /fly already flies** (operator, 2026-12-21: "we already have many landings… aligned with those"). No new lander is invented; each /plan landing plays a flown descent profile and its hardware, and the arrival act matches the descent act's look (director, captions, telemetry). Reference per body: Moon Chandrayaan-3; Mars Curiosity (/plan's default payload); Venus Venera 13; Titan Huygens; Bennu OSIRIS-REx; the airless bodies no lander has reached (Mercury, Io, Europa, Ganymede, Callisto, Enceladus, Triton, Pluto, Ceres, Vesta, Psyche) Chandrayaan-3's powered descent at the body's gravity (NEAR Shoemaker at Eros is the precedent: `LUNAR_POWERED` off the Moon); Phobos and Deimos Hayabusa2's touch-and-go. The caption says which flown lander it is and, where none has landed, that none has. |
| 6 | **A /plan flyby plays the existing flyby montage in the planet scene, then leaves.** Establish, approach, hero at closest approach, depart (the shots `buildArrivalComposition` already directs), at true scale with the hyperbola, the closest-approach distance and speed, no burn. The flight ends as the craft leaves the sphere of influence on its outgoing asymptote. The free return to Earth (`computePlanApply`: `arr_day = dep + 2·tof`) goes: nothing in the plan prices or computes it. |
| 7 | **The film stays in the planet-centred frame while the craft is inside that body's sphere of influence**, and returns to the heliocentric view only when its path leaves it. Juno, Cassini and Galileo stay at their planet after insertion (their in-orbit beats, moon passes and the plunge, play from that frame as they already replace the cruise view); Dawn returns to the Sun's view after Vesta and gets a second arrival act at Ceres; Rosetta stays at the comet. |
| 8 | **The act's HUD matches the descent act's** (decision 5's alignment; recorded without a separate question, open to change): a telemetry panel in `DescentTelemetry`'s form (altitude above the body, speed relative to it, the burn's Δv, time to periapsis, real elapsed days), shot captions in `ShotCaption`'s form, an arrival band on the timeline between cruise and descent, and for /plan flights generated CAPCOM rows (sphere-of-influence entry, periapsis and the burn or closest approach, then orbit reached, entry interface or leaving the sphere). |
| 9 | **Round 3 approved** (operator, 2026-12-21: "looks good"), with the flyby's closest approach at 1.1 planet radii (the capture rule's periapsis), said in the telemetry note. |
| 10 | **Landings align with the catalog missions' landings** (operator: "align with landing we have for specific missions from catalog"): a /plan landing plays the reference mission's descent act exactly as that mission's own film does (look, sequence, HUD); board D's separate hand-off panel goes, the descent act's own captions carry the handover. The entry state stays the trip's (decision 4), read as not overridden. |
| 11 | **Airless landings fly Chandrayaan-3 as built, with honest limits** (operator, 2026-12-22). Its ~3,200 N for 1,752 kg is a thrust-to-weight of 1.13 at the Moon but 0.49 at Mercury and ~1.0 at Io: where the descent integrator says it cannot land, the arrival act ends in orbit with a caption that Chandrayaan-3 could not land there and no lander has. Where it can, the descent act flies it. Not scaled engines, not orbit-only. |
|  | Measured 2026-12-22 (descent integrator, Chandrayaan-3's profile from a 100 × 30 km orbit at each body's speed): lands on Io, Europa, Callisto, Enceladus, Triton, Pluto, Ceres, Vesta and Psyche (1 m/s). Mercury: no, thrust (T/W 0.46, hits at 2.4 km/s). Ganymede: no, propellant: the tank gives 3,015 m/s, the Moon took 2,750 with 1,682 of orbital speed, Ganymede starts at 1,939 under stronger gravity; shallower braking runs dry, steeper crashes (1.9° to 8° and 0° to 1° all fail). The act's caption names the reason. |
| 12 | **A /plan Moon flyby is the free return** (operator, 2026-12-22): TLI alone, the price /plan gives it, swings the craft round the Moon and back to Earth (Apollo 13's path, the cislunar scene's own free return); the pass at the planned TOF, home at twice it. Not a one-way pass. ORBIT goes into /plan's 100 km orbit; LANDING then flies Chandrayaan-3's descent as its own film does. |

## Round 3 comps

Canvas: https://claude.ai/artifact/7rd4uZKeb8EehzXtLQRMKh, page "Round 3 · /fly arrival" (boards A–H).
True-scale paths from the kernel on the boards' dates (Mars Orbit and Landing at NASA's 2026 dates;
Europa at the Reach Europa dates; Jupiter Flyby at its cheapest cell, day 1091.7 + 1,100 d); Juno's
first orbit and JOI are its sourced figures. Open question on board E: the flyby's closest-approach
distance (proposal 1.1 radii). Approved 2026-12-21 (decisions 9, 10).

## Build order (step 6)

| Part | What | Done when |
|---|---|---|
| 6.0 | Kernel: `transfer/arrival-path.ts` (approach, capture, flyby, entry; the act's clock); `propagateConic` far-hyperbola fix | done 2026-12-21, 7b0b84cd5cb |
| 6a | The arrival act for a /plan Orbit flight at a planet: the planet-centred scene (`FlightPhaseScene`, mounted like the descent act), the three shots, the act in the act machine, the ARRIVAL band, the callout, telemetry and captions; `computePlanApply` stops treating ORBIT as LANDING | done 2026-12-22: Mars and Jupiter Orbit fly through; the ARRIVAL band and the wall's rows; production-build e2e on both projects (fly-arrival 8, plan-to-fly and fly-descent 50); /fly 412.61 of 415 KB |
| 6b | Flybys: the montage in the planet scene, the flight ends leaving the SOI (no free return) | done 2026-12-22: Jupiter flyby flies through (157°, no burn, ends leaving the SOI); planet flybys fly one way, flybys without an act keep the free return until 6c; production-build e2e both projects 34 passed |
| 6c | Moon trips: host frame, then the moon frame | done 2026-12-22 for the seven moons with an orbit (Io, Europa, Ganymede, Callisto, Titan, Enceladus, Triton): the host leg to the meeting, then the moon leg with the insertion /plan prices (Europa 5.42 km/s, equal to 1e-9); production-build e2e both projects 36 passed; /fly 413.42 KB. Phobos and Deimos (a rendezvous, no orbit) move to 6d |
| 6d | Landings: entry from the approach into the catalog mission's descent act at the trip's entry state (decisions 4, 5, 10); airless bodies capture, then the reference descent | done 2026-12-22: Mars, Venus and Titan through the entry into Curiosity, Venera 13 and Huygens; the airless bodies into Chandrayaan-3 where it can land (decision 11; Mercury and Ganymede end in orbit, captioned); Bennu, Phobos and Deimos by rendezvous into OSIRIS-REx's or Hayabusa2's touch-and-go; the Moon follows `?type` (decision 12), its landing Chandrayaan-3's descent. 21 strings in 13 locales, graded. Production-build e2e both projects; /fly 415.12 of 416 KB (raised, operator go) |
| 6e | Real missions: planet-centred JPL Horizons vectors (new fetch, `CENTER` the body), the published first orbit otherwise; stay while inside the SOI (decision 7) | Juno, Cassini, MAVEN, Dawn fly through |
| 6f | Copy in 13 locales, science review, docs | gates green |

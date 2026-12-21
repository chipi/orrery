# Arrivals: moon trips, /plan's mission types and /fly's arrival act — design decisions (operator, 2026-12-21)

#681 made the moon leg 3D, on /plan only. This round brings the moon trip to the Lab, MCP and
/fly. Today /fly flies a moon trip as its host planet's arc and names the moon (a dot on a short
ring around the host in the 2D view); nothing shows the moon leg.

## Decided

1. **A new "trip to a moon" formula (A)** in the kernel registry: inputs the moon, departure date
   and flight time (defaulting to the cheapest window); results the departure Δv, the host-arrival
   v∞, the tilt out of the moon's plane, the moon-orbit insertion and the total. Figure: a step
   chart Earth → host → moon orbit with each burn's share. The same calculation as /plan's moon
   cells (`interplanetaryMoonDv`); in MCP it is the `moon-trip` tool.

2. **A new Lab goal, "Reach Europa" (B):** the direct trip's cost (the moon-trip card), the arrival's
   tilt on the same card, then the Δv-margin verdict, which fails honestly (a direct trip needs
   about 14.3 km/s): why Europa Clipper and JUICE fly gravity-assist tours, with links to them on
   /fly. New copy, 13 locales.

3. **/fly draws the moon leg (B):** besides the numbers, the approach past the host and the capture
   at the moon, as a new phase of a moon-trip flight. Visual work: its own design round (designs,
   critique, approval) before code.

4. **The moon leg is a new planet-centred act in /fly's 3D scene (A):** after the cruise the camera
   moves into the host's frame: the host, the moon's orbit to scale, the computed approach
   hyperbola (periapsis, plane), the meeting with the moon and the insertion burn. Built by
   generalising the Earth–Moon (cislunar) machinery, today hard-wired to Earth and the Moon, to any
   body. Supersedes UXD-042's "a moon flight has the host planet's arc, not a multi-leg flight"
   (UXD-042 is amended). Found on the way: /fly has no planet-centred view for any arrival today
   (Juno, Cassini and the Mars orbiters end at the heliocentric arc with a text callout).

5. **Every arrival gets the act (B and C):** the nine moon trips, /plan's planet flights (an
   approach and a capture into a target orbit, by a rule still to decide), and every real mission
   that arrives at a planet (Juno, Cassini, the Mars orbiters, the landers before their descent),
   each with its true approach and capture orbit from a source.

6. **/plan gains an "Orbit" mission type (B)** beside Landing and Flyby: a capture into an orbit of
   the destination, priced and baked like the others, so a planet flight from /plan can end in a
   capture the new /fly act draws. Changes /plan's prices, grids and mission-type chips.

7. **"Orbit" captures into a long elliptical orbit (B):** periapsis low, apoapsis far, as real
   orbiters arrive (Mars Express, MAVEN, Juno); the cheapest capture, priced as a burn at periapsis
   from the computed arrival v∞. One rule for every destination. A small body's "orbit" is a
   rendezvous: matching speed costs about the arrival v∞ itself, and /plan and /fly say so.

8. **The ellipse's numbers (C):** for /plan one geometric rule for all 21 destinations: periapsis
   at 1.1 planet radii, apoapsis at a third of the planet's sphere of influence. The real
   missions' own first orbits (Mars one sol, MESSENGER 12 h, Akatsuki ~10 d, Juno 53 d, Cassini
   ~148 d), each sourced, are shown on /fly for those missions.

9. **Real missions' arrival geometry (A):** JPL Horizons planet-centred vectors through the arrival
   wherever Horizons carries the craft (the approach, the burn epoch, the first orbit as flown;
   Juno's record names "JOI to 53.5-day capture orbit, delta-v = 541.7 m/s"); for the rest, the
   published first orbit (periapsis, apoapsis, inclination, sourced) with the approach computed from
   the mission's own arc. First step: a coverage table over the 49 missions with an insertion burn.

10. **A Flyby costs only the departure (B):** a flyby burns nothing at the planet; the arrival v∞ is
    shown as the speed it passes at. Flyby charts get cheaper and /plan's rocket margins change.

11. **Landing is priced from its parts (A):** airless bodies: the capture burn (Q7) then a descent
    burn from the ellipse's periapsis to the surface; bodies with air (Venus, Mars): direct entry
    from the approach, the departure plus a sourced figure for entry and landing. The lump constants
    (Mercury 8.6, Venus 3.7, Mars 4.1, Ceres 3.9 km/s) go. Research step: the entry and landing
    figures for Mars and Venus.

12. **The departure is a burn from a 200 km parking orbit (A):** sqrt(v∞² + 2µ/r) − v_circular, as
    the Earth→Moon chart already prices TLI. Every chart then measures one thing, the burns after
    leaving Earth orbit. To check: whether /plan's rockets quote their Δv capability from that
    parking orbit.

13. **One kernel formula, "mission Δv" (A)**, supersedes Q1's separate moon-trip formula: for any
    /plan destination (planets, small bodies, moons) and type (Orbit, Landing, Flyby) at given
    dates, each burn and the total, figure the step chart of Q1. /plan's baked cells, its exact-date
    readout, the Lab card ("Reach Europa" included) and the MCP tool all call it.

## Open

The visual design round for /fly's arrival act (designs, independent critique, approval round by
round), then the RFC from these decisions. Research for the RFC: Horizons coverage of the 49
missions with an insertion burn; sourced entry-and-landing figures for Mars and Venus; the basis of
/plan's rockets' Δv capability.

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

14. **A rocket is judged by its payload-versus-C3 curve (A), sourced** (NASA's launch-vehicle
    performance service for the US rockets, user's guides for the rest), for a payload mass: /plan
    checks the cell's C3 against what the rocket delivers; the spacecraft's own burns (capture,
    descent) are shown as spacecraft Δv, not charged to the rocket. The hand-entered
    `delta_v_capability_km_s` (13 rockets, defined only as "from LEO to upper-stage burnout for
    trans-Mars injection", no payload mass, no derivation) goes.

15. **The default payload is a typical real mission's launch mass per destination (A)**, sourced
    from the mission files, named beside the field, editable by the reader.

16. **The colour span is the cheapest cell + 6 km/s (B)**, replacing +13 on the new prices: 22–29 %
    of each chart in colour (Mars, Jupiter, Saturn, Venus measured), as today's Mars chart reads.

17. **Only rockets with sourced escape performance are in /plan's rocket check (A):** SLS Block 1
    (NASA numeric table, NTRS 20200001750), Falcon Heavy (NASA LSP printout, one printed point,
    the rest read from its plot), Atlas V 541 (two flown points), Ariane 6 (one printed escape
    case), H-IIA, Soyuz-Fregat and Long March 3B (user's-manual plots, read to ±2–3 %; the last two
    from older issues). Starship, Long March 5, H3, Proton-M, PSLV-XL and LVM3 publish no escape
    performance found: they stay in /fleet, and /plan says so.

18. **A landing entering faster than any flown entry is no landing (A)** — raised by the advisor's
    review of steps 1–2 (2026-12-21): priced as departure + a fixed figure, the Mars Landing chart
    was the Flyby chart + 0.3, and 89 % of its cells (9,941 of 11,200) entered faster than 7.3 km/s.
    Ceilings, inertial at the entry interface: Mars 7.264 km/s (Pathfinder, Braun et al., AIAA
    97-3663, NTRS 19980030782), Venus 11.54 (the Pioneer Venus probes, NASA NSSDC), Titan ~6 (Huygens,
    ESA). After the re-bake: Mars 1,234 landable cells, Venus 1,068, Titan 4,756; cheapest unchanged
    (3.92, 3.55, 7.34). The cells beyond show as no-transfer; how /plan names the reason (too fast
    to land) is for the design round. Not chosen: B (keep the cells, show the ceiling in the readout),
    C (price a braking burn).

19. **/plan first, then the Lab and MCP, then the /fly arrival act (A)** — the advisor's order:
    the C3 rocket check, the Orbit type, the copy and 13 locales finish /plan; the design round
    splits the same way (/plan boards first, /fly after). Not chosen: B (the RFC's order, one
    design round for both, copy last).

20. **Ceres, Vesta and Psyche are captured like a planet (A)** — the advisor found "orbit = the
    arrival v∞" overstated them by 0.47, 0.33 and 0.15 km/s. GM from NAIF gm_de440 (BODY2000001/04/16:
    62.629, 17.288, 1.590 km³/s²), radii the longest axis in pck00011 (487.3, 289, 139.5 km), the
    sphere of influence from their Horizons a. Cheapest Orbit cells now Ceres 12.47 (was 12.93),
    Vesta 8.58, Psyche 10.50; Landing adds a descent. Bennu stays a rendezvous. Revises decision 7
    for these three. Not chosen: B (keep v∞, say "within 0.5 km/s").

21. **/plan opens on Orbit for every destination (A)** — after decision 18 the default Mars Landing
    chart was mostly hatched (1,234 of 11,200 cells landable). Orbit exists everywhere and is
    nearest NASA's handbook windows. An Orbit pill joins Landing and Flyby (its final look is in the
    round-2 boards). Not chosen: B (keep Landing, Flyby at the giants).

## Research (2026-12-21, session scratch `arrivals/`)

- **Rockets:** `delta_v_capability_km_s` has one definition (`rocket.schema.json:48`) and no source
  or derivation; /plan's "Δv required" was a sum of v∞, so the two never shared a basis.
- **Entry and landing:** atmospheric drag removes >99 % of a Mars lander's energy (Grover, Cichy &
  Desai, NTRS 20080034655, p. 2); MSL's powered flight 85 → 0.75 m/s (Sell et al., NTRS
  20150007794, abstract). No primary propulsive Δv in m/s found for any Mars lander; ~0.3 km/s for
  an MSL-class lander is a derivation (390 kg hydrazine, 298 kg used, Isp ~220 s assumed). Venus
  landers (Venera, Vega) used no propulsion (secondary sources). Arrival v∞ sets entry speed and
  heat-shield mass, not propellant: shown as entry speed.
- **Horizons coverage of the 49 missions with an insertion burn:** 26 full, 3 partial (Tianwen-1,
  Clementine, Artemis II), 20 not (planned: MMX, Psyche, Blue Moon, Artemis 4–5; not carried:
  Viking 1, Mariner 4 and 9, Magellan, Kaguya, Chang'e 4–6, Apollo 11/13/17, Luna 17/24,
  Chandrayaan-1, Hayabusa1). Juno's record names JOI 541.7 m/s; Mangalyaan and Akatsuki give
  first orbits (366 × 80000 km, 400 × 44000 km). Several mission files use the landing date as
  `arrival_date`; Hera's file and its Horizons header disagree (2026-11-28 vs 11-04).
- **New prices, first estimate** (cheapest cells): Mars orbit 4.40 (was 5.85), Jupiter orbit 6.83
  (was 14.64; Juno: C3 ~31 → ~6.3 from LEO + JOI 0.54 ≈ 6.9, the C3 not yet checked), Saturn
  7.88 (was 16.10), Mercury 12.45 (was 18.33). The "cheapest + 13 km/s" colour span needs a
  second look on these compressed charts.

## Open

The visual design round for /fly's arrival act (designs, independent critique, approval round by
round), then the RFC from these decisions. Research for the RFC: Horizons coverage of the 49
missions with an insertion burn; sourced entry-and-landing figures for Mars and Venus; the basis of
/plan's rockets' Δv capability.

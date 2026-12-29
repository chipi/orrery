# 0.9.17: open items

Branch `tech-debt/0.9.17` from main `8908e66ea82`. One PR for the batch, at the end.

## Done (2026-12-28)

- **Timeouts:** free-return and the Galilean gradient get a measured 20 s timeout (operator's go).
- **Item 4, Chang'e 5 and 6:** the entry speed flies in its sourced Earth-fixed frame (Meng 2015) at
  L/D 0.25 (owner's choice; 0.35 was what the Apollo-heritage guidance needed). Pulses 5.35 / 4.10 g
  against 4.984 / 3.973 flown. ADR-113 amendment. The first-pulse band stays at +18 % (a gate).
- **Item 5, the entry peak:** `entryPeakDecel` (phase 0) separates the entry pulse from the
  parachute opening, which the model makes at once. Load limits, the lifting band, the Lab's entry
  cards and flown-peak checks use it; Shenzhou holds 4.00 g. ADR-088 amendment.
- **Apollo CM Earth-orbit entries** (Apollo 7, 9, Skylab 2-4, Apollo-Soyuz) fly the CMC: Apollo 7
  3.37 g, Apollo 9 3.25 g against 3.33 and 3.35, checked within 15 %. ADR-104 amendment.
- **Item 6:** Freedom 7 (31.9°) and Hayabusa 2 (63°) carry derived inclinations; Liberty Bell 7,
  Artemis II and Luna 16/24 still fly without rotation (no heading, track or azimuth found).
- **Item 7, Gemini:** 6.4 m² from TM X-58100's axial-force coefficient (reference area assumed the
  90 in disk). III and XII fly Table I's states and ranges derived from their reports. VIII 5.89 g
  (5.4), XII 5.35 (6.2), both checked within 15 %; VII 5.22 (4.5), III 5.33 (4.3), VI-A 5.18, IV
  8.01 (7.7).
- **Item 8, lunar first pulses:** no defect found. Apollo 11 reads 6.13 g against 6.73; 0.12° of
  entry angle covers it. Nothing changed.
- **Item 9, budgets:** /lab and /plan import their data loaders directly (161.9 -> 153.9 KB,
  77.10 -> 70.07 KB); /fly 429 and /moon 306 for the regrouped chunks (operator's go). Mobile: the
  image credits stream with the images, 92.0 -> 86.4 MB of 92.
- **Items 1-2, Vega:** the pitch table is fitted to VV12's flown states (kit page 8), and P80 and
  Zefiro 23 carry sea-level ratings derived from their nozzles (secondary source). Zefiro 9
  separation 216 km / 7,473 m/s against 213 / 7,397 (214 km / about 7,440 after the cutoff fix
  below, both Earth-relative). First-burn orbit 140 x 371 km; apogee band 300-600 km (owner's
  go).

- **Open items, 2026-12-29:**
  - Vega: VV12's first AVUM burn ended on a near-circular orbit (the kit's cutoff state is circular
    speed), not the 140 km gate. New `injectionOrbit` form with only `perigeeAltM` (342 km) and the
    AVUM refitted 600 -> 650 kg (owner's go): 995 s / 348 km against 997 s / 353 km; the it.todo is a
    timeline row again (±10 s).
  - Crew Dragon: range 2,900 -> 3,000 km on all three (owner's go): 4.29 g against Behnken's "about
    4.2 Gs" (secondary); checked ±15 %.
  - Luna 16/24: the 5-6° came from a 2020 paper on a crewed lunar return. Popov's Russian original
    gives the 350 g "because of the large entry angle"; a ballistic 315-350 g needs 60-90°. The 80°
    fit stands, now with that note.
  - Gemini VII: its 4.5 g is a reconstruction; the crew reported 3.9 g (mission report 4.3.1.3). No
    bank history exists for III or VII. At the reconstruction's 48.8° the model reads 3.98 g but
    lands 228 km long, and the solved peak does not move with L/D, so the over-read is the
    constant bank's shape. Documented, not changed.
  - Proton: ILS PMPG Rev 7 Fig. 2.3.1-1 gives the typical stage states; read as Earth-relative, the
    model is about 300 m/s fast at stage 3 separation, about half of it the guide's heavier payload.
    Recorded in the todo and the launcher sources doc.

- **Advisor review, 2026-12-29** (fable, read-only; 722 tests on the 8 touched files passed), and
  what came of it:
  - Chang'e first-pulse band back from +18 % to 15 % (owner's go; reads +7.3 %).
  - Crew Dragon: the ±15 % check against 4.2 g was a pin (the range was set to meet it); now a
    labelled pin at ±5 %. NASA's timeline (drogues 2:44, mains 2:45, splashdown 2:48 p.m. EDT)
    times only the chute phase, whose altitudes are inputs, so it gives no independent check.
  - /fly's debug readouts and `descent-report` show the entry peak, with the whole-descent peak
    (the canopy's one-step opening) beside it.
  - Vega: CHANGELOG compared the model's inertial 7,385 m/s with the kit's Earth-relative 7,397;
    the model reads about 7,440 Earth-relative (+42). The profile note and test comment updated;
    the cutoff latitude behind the 342 km perigee is not in the kit (at 50 N it would be 348 km).
  - Hayabusa 2's speed frame and the Gemini axial-force coefficient worded as the estimates they
    are; Gemini III's 462 s point dated (after retrofire, 276,605 ft).

- **Second advisor review, 2026-12-29** (fable, read-only; 579 descent and predictor tests passed),
  and what came of it:
  - Reefed stages had taken `frac` of the whole drag area, so a reefed drogue flew with less drag
    than the bare capsule (Gemini VIII sped from 204 to 213 m/s under its drogue): `frac` is now of
    the area the canopy adds. Gemini's drogue phase (6.0 m² under the new 6.4 m² body, my error),
    Chang'e 5/6's and OSIRIS-REx's (canopy areas used as totals, older) are now body plus canopy.
  - Soyuz refitted to the new rule: 0.13 (34 m/s, about 126 kN; 1 % more at finer steps).
  - Apollo splashdowns 1-4 % sooner than before the reefing (Apollo 11 900 s against 929 flown);
    not refitted, the mains already fly TN D-7437's area. Test comments refreshed.
  - Gemini III's check is partly fitted (its L/D picked with the 4.3 g in view; the bank leg moves
    the peak only 4.23-4.60 g): its own labelled test, like Dragon's pin.
  - estimatedFields now carry the fill times, the borrowed stages and Soyuz's fitted stage; Orion's
    reefing ratios are CPAS's drag-area ratios (Ray, NTRS 20170004357), not an assumption.
  - Not changed: Soyuz's heat-shield beat at 2,000 m (an estimate, now long after the main opens).

## Closed as documented (2026-12-29, owner's go)

Each was researched to the end of the sources found; what is left is recorded here and in the
profile's provenance, and the model stays as it is.

- **Vega C** cutoff: no flight's own state data (no VV25 or VV26 kit page like VV12's page 8;
  Arianespace and ESA give only the orbits and separation times), and no P120C or Zefiro 40 nozzle
  data (Bianchi et al., AIAA 2021-3703, behind a 403; Betti et al., EUCASS 2025, abstract only).
  The it.todo stays.
- **Proton/Briz-M:** stage 3's excess, after the payload difference, about 120 m/s unexplained. The
  profile now launches on the derived 63.6° (51.55° parking orbit): stage 3 separates 30 m/s slower
  (7,742 m/s inertial), Briz-M cuts off at 935 s. Stage times match ExoMars's own (RussianSpaceWeb:
  119.7 / 327.2 s; 571 s main-engine cutoff, 581.6 s separation after the verniers), so it is not a
  burn-time error. The stage masses are the guide's own (PMPG Rev 7 Section A: 30,600 / 428,300 kg,
  11,000 / 157,300 kg, 3,500 / 46,562 kg; lift-off about 705 t), so not the cause either; the AIAA
  vehicle guide's different figures (419.4 t, 11.4 t, 3.7 t) are another source's. Unread:
  spaceflight101's ExoMars page (403; its search summary puts insertion at 7.2 km/s near 153 km).
  The it.todo stays.
- **Gemini VII** 16 % over (34 % over the crew's 3.9 g): not the constant bank (the CMC's closed
  loop reads 5.00 g), and TM X-58100 tabulates no roll angles for VII (II, III, V, VIII, X, XI and
  XII it does), so there is no sourced bank to fly. Gemini III got its sourced bank and flight
  L/D (0.11): 4.31 g against 4.3 flown, checked within 15 % (owner's go).
- **Entry headings:** Liberty Bell 7 got one (30.2°, from spacefacts' splashdown point, whose
  distance from LC-5 matches NASA's 262.5 n mi; 11.01 g against 11.1 flown). Artemis II: NASA's
  re-entry log gives the range (3,148 km, already the profile's) but no entry position or heading.
  Luna 16/24: at 60-80° the along-track share of Earth's rotation (under 300 m/s of 11 km/s) moves
  the peak by under 5 %, inside what the fitted angle absorbs.
- **Apollo-Soyuz:** JSC-10607 Table 3-I times entry interface (122 km) to drogues at 937 s (drogues
  deployed by hand, the automatic arming missed); the model takes 742 s on its estimated 1.5° and
  3,725 km. Apollo 7 and 9, on sourced ranges, read 37 and 30 s long. Meeting 937 s needs about
  4,400-4,800 km, and across that window the CMC's peak swings from 2.4 to 4.3 g on small changes,
  so the timing does not settle the 4.18 g; the profile labels it as not validated.

## Open

- **Parachute opening:** Earth capsules done 2026-12-29 (ADR-088 amendment: reefed stages, sourced
  for Apollo, Orion and Soyuz, borrowed for Dragon, Shenzhou, Gemini, Mercury; Skylab's unsourced
  chute areas replaced; a test that every beat has a type, after a note landed in Apollo-Soyuz's
  beats in 3c2fbe6). Mars: Curiosity and Perseverance fill in MSL's 0.635 s; Curiosity's opening
  load 124.8 kN against 153.8 reconstructed, tested within 25 % (owner's go). Vostok and Voskhod
  keep the generic ramp.
- **Mars entry fit** (new, 2026-12-29): the model reaches each chute at the sourced altitude but at
  the wrong dynamic pressure against Way's reconstruction (NTRS 20180006292, Table 1): Curiosity
  669 Pa against 474 (+41 %), Viking 1 516 against 320 (+61 %), Phoenix 772 against 466 (+66 %),
  Spirit and Opportunity 646 against 719-762 (-10 to -16 %), Pathfinder 386 against 588 (-34 %).
  The chute drag areas were fitted to each flight's sourced chute timing to make up for it (Phoenix
  120 m² where Way's 109 m² reference area implies about 65). The cause is the entry fits or the
  Mars atmosphere; with MSL's 0.635 s fill on all landers Phoenix opens at 14.7 g and Mars 3 at
  23.6 g, so they keep the generic ramp until the refit. The seven-lander opening-load test
  (owner's choice) waits for it.
- **Luna 16/24 pages:** two pages (Roscosmos: 315 g, 10,950 m/s; epizodsspace.airbase.ru: 30° from
  vertical) seen only in search summaries: the first answered 403, the second was refused here, and
  their web.archive.org copies were refused too. They close only if the owner pastes their text;
  otherwise the 80° fit stays.
- **Gemini XII** reads 0.863 of its flown 6.2 g against a 0.85 floor, on a derived range: a model
  change elsewhere can flip its check.

## Not run yet

The close-out gates (`npm run close-out`): full e2e on the three projects, coverage, cold lint.

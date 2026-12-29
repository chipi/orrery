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

## Open

- **Vega C** cutoff: no flight's own state data, and no P120C or Zefiro 40 nozzle data (Bianchi et al.,
  AIAA 2021-3703, behind a 403; Betti et al., EUCASS 2025, abstract only).
  Searched again 2026-12-29 for a VV25 or VV26 kit page like VV12's page 8: none found (Arianespace
  and ESA give only the orbits and the separation times).
- **Proton/Briz-M:** stage 3's excess, after the payload difference, about 120 m/s unexplained.
  2026-12-29: the profile had no launch azimuth, so it was credited the full eastward rotation;
  on the derived 63.6° (51.55° parking orbit) stage 3 separates 30 m/s slower (7,742 m/s inertial)
  and the Briz-M cuts off at 935 s. Stage times match ExoMars's own (RussianSpaceWeb: 119.7 /
  327.2 s; 571 s main-engine cutoff, 581.6 s separation after the verniers), so the excess is not
  a burn-time error. Leads, not applied: the stage masses are Wikipedia's (stage 1 428.3 t of
  propellant); the AIAA vehicle guide (403 here, search summary only) gives 419.4 t, and 11.4 t
  and 3.7 t inert for stages 2 and 3 (11.0 and 3.5 in the profile), together roughly 70 m/s;
  spaceflight101's ExoMars page (403, search summary only) puts insertion at 7.2 km/s near
  153 km. Neither read in full.
- **Gemini III** 25 % and **VII** 16 % over (VII 34 % over the crew's 3.9 g). Not the constant
  bank (2026-12-29): on the CMC's closed loop III reads 5.43 g and VII 5.00 g (VIII 5.54, XII 5.37).
  The constant-bank solve's peak does not move with L/D (the range fixes the vertical lift). III
  on its sourced inputs instead, TM X-58100 Table V's flight L/D (0.127 falling to 0.07-0.10 below
  Mach 15) and its sourced bank sequence (45° backup bank from 400,000 ft, then near lift-up,
  transcript and Table V's roll angles): 3.92 g at L/D 0.127 and 4.31 g at 0.11, landing 136 and
  82 km past the derived range. Applied at 0.11 (owner's go, 2026-12-29): reads 4.31 g, checked within 15 % of 4.3. VII has no tabulated
  roll angles in TM X-58100 (II, III, V, VIII, X, XI, XII do).
- **Artemis II, Luna 16/24:** no entry heading (Liberty Bell 7 got one, 2026-12-29: 30.2°, from
  spacefacts' splashdown point, whose distance from LC-5 matches NASA's 262.5 n mi; reads 11.01 g
  against 11.1 flown). For the Luna returns, at 60-80° the along-track share of Earth's rotation
  (under 300 m/s of 11 km/s) moves the peak by under 5 %, inside what the fitted angle absorbs. Two Luna pages (Roscosmos: 315 g,
  10,950 m/s; epizodsspace.airbase.ru: 30° from vertical) seen only in search summaries: the first
  answered 403, the second was refused here.
  Their web.archive.org copies were refused too (WebFetch: "unable to fetch from web.archive.org").
- **Parachute opening:** the canopy opens in one step, so the whole-descent peak is an opening shock
  the real reefed chutes did not give (Dragon 5.64 g at 1.8 km against 4.29 g on entry).
- **Apollo-Soyuz:** JSC-10607 Table 3-I times entry interface (122 km) to drogues at 937 s (drogues
  deployed by hand, the automatic arming missed); the model takes 742 s on its estimated 1.5° and
  3,725 km. Apollo 7 and 9, on sourced ranges, read 37 and 30 s long. Meeting 937 s needs about
  4,400-4,800 km, and across that window the CMC's peak swings from 2.4 to 4.3 g on small changes,
  so the timing does not settle the 4.18 g. No entry range or peak in the report. Kept, and the
  profile labels the peak as not sourced (owner's go, 2026-12-29).
- **Gemini XII** reads 0.863 of its flown 6.2 g against a 0.85 floor, on a derived range.

## Not run yet

The close-out gates (`npm run close-out`): full e2e on the three projects, coverage, cold lint.

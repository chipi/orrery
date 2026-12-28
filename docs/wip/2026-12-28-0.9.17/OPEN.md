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
  separation 216 km / 7,473 m/s against 213 / 7,397. First-burn orbit 140 x 371 km; apogee band
  300-600 km (owner's go).

## Open

- **Vega's AVUM first cutoff** 915 s against VV12's 997 s (it.todo): the AVUM's fitted 600 kg dry
  mass and its thrust set it.
- **Vega C and Proton/Briz-M** cutoffs stay known gaps: no flight's own state data found (VV25, VV21,
  VV22 kits give times only); P120C and Zefiro 40 nozzle data not found (lead: Bianchi et al., AIAA
  2021-3703, behind a 403).
- **Gemini III** reads 25 % over its flown 4.3 g, and VII 16 % over 4.5 g: the model flies one bank,
  the crews flew 45-60° with reversals.
- **Liberty Bell 7, Artemis II, Luna 16/24:** no entry heading found. Luna's fitted 80° entry angle
  was questioned by an unverified search snippet (5-6°); its 351 g peak rests on that fit.
- **Crew Dragon** reads 5.13 g; a preprint (Polaris Dawn, Fram2) says about 4 g, secondary.

## Not run yet

The close-out gates (`npm run close-out`): full e2e on the three projects, coverage, cold lint.

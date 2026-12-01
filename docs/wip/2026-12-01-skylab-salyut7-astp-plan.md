# Skylab, Salyut 7, Apollo–Soyuz: two station pages and two dockings

2026-12-01. The operator asked for these after S23:

- "build skylab and do apollo soyuz docking as part of this mission"
- On the Salyut stations: "choose one only and ideally most famous"

**Picks:**

- **Salyut 7.** The 1985 rescue: Soyuz T-13 docked by hand to a dead, frozen station. It is also
  the station of the 2017 film, and the station Soyuz T-15 flew to from Mir (already in /fly).
- **Skylab 2** for the Skylab docking. It was the repair crew: the parasol, the freed wing, and
  eight failed docking attempts before the probe was rebuilt.

**Template:** the Mir round (`2026-11-27-mir-plan.md`), in the same order: the model, then the
page, the dockings, and the fleet and mission links.

Decisions 19–22 apply: one model per station, merged per module, and the level-of-detail
standard (`2026-11-27-station-lod-standard.md` §4: Skylab is "Go (merge pass)").

## Sources in hand (research 2026-12-01; read = fetched, snippet = search text)

**Apollo–Soyuz.**

- Launches:
  - Soyuz 19 at 12:20:00 UTC (RussianSpaceWeb, read).
  - Apollo at 19:50:01 UTC (RussianSpaceWeb, Orbital Focus).
- Contact at 16:09 UTC (RussianSpaceWeb 16:09:00, Wikipedia 16:09:09). Latches closed at
  "11:12:30" CDT, that is 16:12:30 UTC, "998 kilometres west of Portugal" (Honeysuckle Creek,
  H. Lindsay).
- The orbit was 217 × 231 km (Orbital Focus).
- Apollo was the active craft; Soyuz turned 60° for the final approach (NASA SP-4209 ch. 11).
- The Docking Module: 3.15 m long, 1.4 m across, 2.0 t (Orbital Focus).
- Soyuz 19 was a 7K-TM: solar panels again, and APAS-75 in place of the probe (RussianSpaceWeb).
- Not found yet: the hold points, the closing rate, and the lighting at contact. These are in the
  ASTP Mission Report on NTRS, which has not been read.

**Skylab 2.**

- Launch on 25 May 1973, 13:00 UTC.
- Soft dock at 09:56 UTC on 26 May; the capture latches failed eight times; the probe was partly
  taken apart; hard dock at 15:50 UTC.
- All of this is from Wikipedia only. A NASA primary source is needed: SP-4208 ch. 14 did not
  load.
- **Superseded (read 2026-12-01):** NASA TM X-64816 (MSFC, March 1974, NTRS 19740020204), the
  SL-2 event timeline in GMT, day 145 = 25 May 1973:
  - Liftoff 145:13:00; CSM rendezvous 13:00 to 20:37; stationkeeping 20:39; fly-around 21:03.
  - Soft dock 145:21:15; undocking 145:23:44.
  - Stand-up EVA (Weitz at the jammed wing) 23:52 to 00:25.
  - Unsuccessful docking attempts 146:00:25 to 02:13; hard docking 146:03:52.
  - Wikipedia's "09:56 / 15:50 UTC" is 12 h off. SP-4011 agrees with the report.

**Salyut 7.**

- Size: 16 m long, 4.15 m across at most; arrays 17 m across with 51 m² of panels; three arrays,
  two at the sides and one on top; two ports, the forward one wider (Wikipedia and rdataspace,
  after Portree).
- Section sizes: not found. NASA RP-1357, "Mir Hardware Heritage", is the source to read.
- Soyuz T-13 docked at 08:50 UTC on 8 June 1985 at the forward port (Orbital Focus).
  Wikipedia's "6 June" is the launch date, not the docking.
- Kosmos 1686 (TKS) docked at the forward port on 2 October 1985.
- Soyuz T-15 was at the station from 6 May to 25 June 1986.
- Re-entry on 7 February 1991, over Argentina.

**Skylab.**

- Launched on 14 May 1973. The shield was lost along with one wing; the parasol went up; the
  other wing was freed on 7 June.
- Crews: 28, 59.5 and 84 days.
- About 76.5 t; 25.1 m long; 351.6 m³ (Wikipedia; still to be checked against NASA).

## Order

1. **The Apollo–Soyuz docking.** DONE 2026-12-01 (`888d7f032f9`): times from JSC-10607; the
   coast after it flies the same pair (CSM + Docking Module on Soyuz 19). It goes in a new
   docking target, `soyuz`:
   - the Soyuz 7K-OK model, with its port changed to APAS-75;
   - the chaser is the Apollo CSM with the Docking Module on its nose;
   - the profile is built from the times above;
   - the hold points come from the mission report, or are marked as estimates;
   - the light comes from the Sun computed for 16:09 UTC west of Portugal, as in W8-S21.
2. **Skylab.**
   - The model: the merge pass on `showcase/early-stations.ts` (316 meshes), ports
     (`skylab-axial`), and page hooks.
   - `/skylab`, done like `/mir` (Mir plan B): data, overlays in 14 locales, images with
     provenance, the AR replay, discovery, and tests.
   - The Skylab 2 docking: target `skylab`, Apollo probe and drogue, the eight failed attempts as
     one beat.
3. **Salyut 7.** DONE 2026-12-01.
   - A new model, `salyut7-station.ts`, from RP-1357, dated so it shows Kosmos 1686 and the
     visitors.
   - `/salyut-7`, done like `/mir` (`a651d958122`).
   - The Soyuz T-13 rescue docking (`4da82cc0e21`): the station dead (`adrift`), rolling about
     its long axis (`targetRollDegPerS`, 1 deg/s ESTIMATE), the crew taking over 200 m behind,
     the fly-around to the forward port, the roll matched on the final approach.
   - Soyuz T-15's second docking: the first docking flown mid-coast. The coast stops on the
     docking's day (`coastDockDue`, `src/lib/fly/coast-dock.ts`), the docking scene plays,
     the coast carries on; a scrub past the day skips it. Profile
     `static/data/docking-profiles/coast/soyuz-t-15.json`: the aft port, 16:57:52 UTC on 6 May
     1986 (Wikipedia; RP-1357 and Orbital Focus give the date and port). No source read says how
     the approach was flown, so it is drawn straight in along the aft axis with one 100 m hold,
     all marked as estimates.
4. **Fleet, missions, programmes:** links to the new pages, as in Mir plan E.

**Added by the operator, 2026-12-01:**

- **Skylab 1 as a mission:** the station's own launch, the last Saturn V (14 May 1973), the
  shield torn off at max-Q. "That's how the station came to be, so that's how we close the loop."
- **The Skylab programme reviewed:** linked to /skylab and all four missions (Skylab 1 to 4), so
  it is complete.
- **Salyut 7:** a launch mission (Proton, 19 April 1982) and a Soyuz T-13 mission (the 1985
  rescue), with the programme page reviewed the same way.
- **Soyuz 19 as a mission** (the operator said "Soyuz 17"; the ASTP counterpart was Soyuz 19):
  - Launched from Baikonur on 15 July 1975 at 12:20 UTC.
  - It plays the same docking from the Soviet side: Soyuz 19 the craft followed, Apollo
    arriving, the clock from Soyuz's lift-off (contact 51:49:09, JSC-10607's own GET), and its
    own HUD lines.
- **Soyuz T-15 in /fly:** after its Mir docking and before the descent, the flight to Salyut 7
  and its docking there (6 May 1986) as the next step of the mission.
- **Crew, not payload (approved 2026-12-01, after the Salyut and ASTP work):** "lets not consider
  people a payload, they're always crew ... if mentioned we should name them, fully".
  1. A `crew: [{name, role}]` field on mission records, full names, sourced, for the 59 flown
     crewed missions; roles in the overlays (14 locales).
  2. The mission panel gets a CREW row (full names and roles). PAYLOAD keeps only the hardware, or
     goes when there is none.
  3. Share cards show CREW in place of PAYLOAD for crewed missions, **surnames only** to fit the
     cell (operator: "we can use last names only to save some space").
  4. Fleet: complete the short Shuttle crew lists (STS-51-L and STS-107 have 3 of 7, STS-31 3 of
     5) and full names in `flight_designation`.
  Audit (2026-12-01): 7 missions list only people as payload, 15 mix hardware and people with
  inconsistent name forms, about 37 give a count or nothing (no Apollo crew named, Vostok 1 without
  Gagarin), 4 future missions have no crew assigned.

**Skylab 1 sources (read 2026-12-01):**

- NASA TM X-64816, in GMT on day 134 (14 May 1973):
  - SL-1 lift-off at 134:17:30:00.
  - S-II/SWS separation at 17:39:50 (T+9:50).
  - Payload shroud jettisoned at 17:45:18 (T+15:18).
  - The OWS meteoroid shield failed "shortly after lift-off". The shield's loss tore away one
    OWS wing and kept the other from deploying, and SL-2 was delayed 10 days.
- NSSDCA 1973-027A: Saturn 5, Cape Canaveral, 90,607 kg.
- The NASA Investigation Board ("Report to the Administrator on the Investigation of the Initial
  Flight Anomalies of Skylab 1", NTRS 19930015503): "At approximately 63 seconds into the flight
  of Skylab 1 on May 14, 1973, an anomaly occurred which resulted in the complete loss of the
  meteoroid shield around the orbital workshop."
  - Read from the PDF's OCR text. A search summary had misquoted this as the "loss of the Saturn
    V launch vehicle".
- SA-513 Launch Vehicle Flight Evaluation Report (MSFC; ibiblio lvfea-SA513-Skylab1.pdf):
  - Table 2-2, range time, actual:
    - S-IC CECO at 140.1 s;
    - S-IC/S-II separation at 159.9 s;
    - S-II ignition at about 166 s (OCR unclear);
    - S-II OECO and time base 4 at about 588 s (OCR "58~.2");
    - S-II/SWS separation at 591.1 s;
    - orbit insertion at 599.0 s;
    - payload shroud jettison at 920.4 s.
  - Its text: the S-II burns "approximately 430 seconds inserting the SWS into its circular
    orbit"; the shroud is "nominally 25,640 lbm"; ATM and solar array deployment are nominally at
    998 s and 1492 s.
- Still to source:
  - the SA-513 two-stage stack: S-IC and S-II, with the workshop and its shroud in place of the
    S-IVB and Apollo. /fly needs its own launcher model.

**Skylab 1 mission:** built 2026-12-01, not committed. It waits on the hero image approval
(staged at `/dev/staging`, missions/skylab-1, 5 NASA photos; 03 = MSFC 7040208 proposed as hero).
- /fly launch on a new `saturn-v-skylab` profile and model: the S-IC and S-II, the workshop under
  its shroud. The workshop leaves the S-II with the shroud still on.
- The shield is lost at 63 s, from the `SHED_EVENTS` table (launch-shed-events.ts), shown as
  "SHIELD LOST" in the flight plan, 14 locales.
- Daylight from the 1973-05-14 17:30 GMT launch entry, linked through launches-curation.json.
- The coast runs to Skylab 2's arrival (963,900 s, 172 revs), drawn with the as-found model.
- The programme roster lists Skylab 1 to 4.
- Estimates, marked in the profile: the S-IC propellant, the S-II's average thrust (orbit at
  567 s against the report's 588 s cutoff), the shroud nose shape and the shield pieces.

**Skylab 2 docking:** committed `019ed68dfab`. Times are from NASA TM X-64816.
Skylab is drawn as the crew found it, with no parasol and the wing jammed. The night of failed
latches is one beat, and the fly-around has its own inspection line.

Each step gets its own gates and a checkpoint commit. The /fly lazy budget was raised to 185 on
2026-12-01, which likely covers the docking targets. The new pages get their own budget lines,
each needing the operator's go.

## Not covered by this plan

- **Audio guides** (`guide-skylab`, `guide-salyut-7`). They were left out of the Mir round too.
- **Native-speaker review** of the text in 13 locales.
- **The other Salyuts** (1 to 6) and Skylab 3 and 4: they keep their fleet entries.

# Mir modules, port moves, STS-71: sourced facts for the 3D model, /mir page and docking scene - 2026-11-27

Rule: every value carries the URL actually opened. "NOT FOUND" = no opened source gave it. "ESTIMATE/UNSOURCED" = my inference, reason stated. "(search summary only)" = only the web-search result text, page not opened. WebFetch returns a model summary of the page, so quotes marked (WF) are paraphrase-risk, not verbatim; quotes marked (PDF) were read from the raw PDF with pdftotext (OCR noisy; cleaned only where letters were garbled). Core-module facts (13.13 m, 20,400 kg, 4.15 m, forward/aft port equipment) are in 2026-11-27-w9-soyuz-t15-sourced.md and not repeated. No contact details were sent anywhere; User-Agent "orrery-data-fetch/1.0" on curl.

Tags
- [MHH] NASA RP-1357 Mir Hardware Heritage (Portree 1995, state as of Nov 1994): https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf (PDF)
- [MMC-18] NASA Mir Mission Chronicle (TP-1998-208920), Mir 18 chapter: https://www.nasa.gov/wp-content/uploads/static/history/SP-4225/documentation/mmc/mirmc-mir18.pdf (PDF). Same pattern for -mir19.pdf [MMC-19], -mir20.pdf [MMC-20], -mir21.pdf [MMC-21]. mir22/23/24 returned empty files (not read), so the 1997 collision chapter was NOT read.
- [NASA-71] https://www.nasa.gov/history/SP-4225/sts71/sts-71.htm (fetched with curl, HTML stripped)
- [WP-KR] https://en.wikipedia.org/wiki/Kristall ; [WP-SP] https://en.wikipedia.org/wiki/Spektr ; [WP-PR] https://en.wikipedia.org/wiki/Priroda ; [WP-DM] https://en.wikipedia.org/wiki/Mir_Docking_Module ; [WP-MIR] https://en.wikipedia.org/wiki/Mir (all WF summaries)
- [RSW-KR] https://www.russianspaceweb.com/mir_kristall.html ; [RSW-SP] https://www.russianspaceweb.com/mir_spektr.html (WF; mir_modules.html was 404)
- [RDA-SP] https://rdataspace.github.io/station_mir/mir-tech-spektr.html (WF; the Kvant-1 page guess was 404)
- [COMMONS] Commons search via the MediaWiki API, https://commons.wikimedia.org/w/api.php (query: Atlantis docked Mir Soyuz STS-71), plus https://commons.wikimedia.org/wiki/Category:STS-71 (WF)
- Search summaries only (pages not opened): thisdayinaviation.com/?p=94753 ("29 June 1995, 13:00:16 UTC"); Progress M-34 collision results (en.wikipedia.org/wiki/Progress_M-34, nasa.gov/history/SP-4225/multimedia/progress-collision.htm, 09:18 UTC).

## 0. Frame convention (NASA)

NASA's chronicle names the node ports by Mir axes. Facts, all from the chronicle:
- -X = the forward axial port at the front of the base block (the node's longitudinal port). "Priroda ... April 26 docking of the new module at the -X port at the front of the Mir base block" [MMC-21]. "Soyuz-TM 22 ... automatic docking at the -X docking port" [MMC-20].
- +X = the aft port, on Kvant-1's rear. "[Soyuz-TM 22] docked on February 23 at the +X docking port at the rear of the ..." [MMC-21 line 26, sentence cut off in the PDF].
- Laterals are +Y, -Y, +Z, -Z. "-Y port (lower lateral port of the base block)" [MMC-18]. Figure 5 of [MMC-18] draws +Y at top, -Y at bottom, -Z left, +Z right of the -X/+X axis; sign of handedness (which of +Z/-Z is port or starboard) NOT FOUND.
- The user's brief called the axial port "axial"; NASA's name for it is -X. Wikipedia [WP-KR] says Kristall moved "between the -X node and -Z node", consistent.

## 1. Modules

### 1.1 Kvant-1 (Kvant, 37KE + FSM tug)
| Item | Value | Source / quote |
|---|---|---|
| Launch | 31 Mar 1987 | [WP-MIR] table (WF); [MHH] "launched with Kvant's aft port ... March 31, 1987" for the FSM stack |
| Docking | first attempt missed 5 Apr (Igla lost lock ~200 m out, passed within 10 m); soft dock early 9 Apr; probe would not retract; an EVA removed a foreign object; hard dock completed after the EVA, aft port of the core (+X). FSM undocked 12 Apr | [MHH] "Soft-dock occurred early on April 9", "Kvant then successfully completed docking at a command from the ground", "Kvant FSM undocked from Kvant on April 12" (PDF). Date of the hard dock: [WP-MIR] gives 11 Apr (WF); [MHH] gives the EVA no date in the lines read. One MHH line says the crew entered on 13 Apr |
| Port | core aft port (+X). It carried the core's aft Igla port; Kvant's own rear port then became the aft port with Igla and Kurs | [MHH] "The rear port of Kvant was equipped with both Igla and Kurs. The Igla system is no longer used."; "Progress vehicles now dock with the aft port on Kvant" (PDF) |
| Mass | 11,000 kg module; 20,600 kg launch with FSM (9,600 kg) | [MHH] 3.5.1 (PDF) |
| Length | 5.8 m (module) | [MHH] 3.5.1 "Length 5.8 m" (PDF) |
| Max diameter | 4.15 m | [MHH] 3.5.1 |
| Habitable volume | 40 m3, plus a 20 m3 unpressurized experiment compartment | [MHH] 3.5.1, 3.5.2 |
| Shape | two pressurized compartments + unpressurized experiment compartment; no propulsion, no power system of its own; FGB-derived FSM tug is "a stripped-down FGB ... launched 'tail-up' like the TKS" (shape of the FSM itself NOT given in numbers) | [MHH] 3.5.2, 3.8.1 |
| Arrays | none of its own at launch; relied on core arrays. Delivered a 22 m2 array (2,500 kg of cargo incl. it) for the fixture atop the core's small-diameter section ("third solar array added to the top of the Mir base block", Fig 2-14 caption). Later receives the Kristall arrays: one moved to Kvant 17 May 1995 and connected in the EVA of 22 May 1995 | [MHH] 3.5.2, Fig 2-14; [MMC-18] "solar array ... one having been moved to Kvant on May 17"; "On their May 22 walk of 5 hr, 15 min, Dezhurov and Strekalov successfully connected the solar array to Kvant" (PDF). The other Kristall array: [WP-MIR] "replaced the Kristall panel on Kvant-1 in November 1997" (WF) |
| Sofora | 14.5 m tall girder installed by EVAs 1991-92, topped with the 700 kg VDU thruster unit | [MHH] 3.5.2 "installed the 14.5-m tall Sofora girder, then topped it with the 700-kg VDU thruster unit" (PDF, OCR "Sofora") ; [MHH] "equipped with the Sofora beam in 1991, to which the VDU thruster package was attached in 1992" |
| Rapana truss | NOT FOUND in any opened source (MHH predates it; no later page opened) | none |
| Gyrodynes | six, 990 kg total | [MHH] 3.5.2 |
| Kurs antennas | NOT FOUND (positions). "After docking in 1987, the front port Kvant antenna was folded down" (Igla antenna) | [MHH] 3.5.2 |

### 1.2 Kvant-2 (augmentation module, 77KSD)
| Item | Value | Source / quote |
|---|---|---|
| Launch | 26 Nov 1989 | [MHH] "Kvant 2 was launched on November 26" |
| Docking | to the -X front port 6 Dec 1989 (second attempt, manual after Kurs shut down); Lyappa arm swung it to a lateral port 8 Dec (the transfer took ~1 hr) | [MHH] timeline "docks with Mir's front port on December 6, and is berthed at a lateral port on December 8" (PDF) |
| Lateral port | UNSOURCED directly. Derived: [MHH] says Kristall went to "the lateral port opposite Kvant 2"; [MMC-18] puts Kristall at -Y before 26 May 1995; so Kvant-2 = +Y. ESTIMATE (two-step inference, never stated in one sentence) | [MHH]; [MMC-18] |
| Mass | 19,565 kg launch | [MHH] 3.6.1 |
| Length / diameter | 13.73 m / 4.35 m (the same 13.73 m is printed for Kristall in the same table; possible copy, see Conflicts) | [MHH] 3.6.1 |
| Volume | 61.3 m3 | [MHH] 3.6.1 |
| Sections | three compartments: specialized EVA airlock compartment, central instrument and cargo compartment (can be sealed and depressurised as an airlock extension), instrument/experiment compartment | [MHH] 3.6.2 (PDF) |
| Airlock hatch | "1-m EVA hatch, first Soviet spacecraft hatch designed to open outward"; "The EVA airlock hatch is wider than the docking hatches" (rest of the sentence truncated in OCR) | [MHH] 3.6.2 (PDF) |
| Arrays | solar array "of a design similar to those on the Mir base block"; span 24 m; capacity ~7 kW. Count not stated; two assumed (ESTIMATE) | [MHH] 3.6.1/3.6.2 |
| Other externals | Lyappa arm; ASPG-M Czechoslovak-built stabilized instrument platform on the airlock hull; six gyrodynes + 32 attitude thrusters; Kurs for docking at the front port; 600 kg propellant; 22 m2 of cargo in total not stated here | [MHH] 3.6.2 |

### 1.3 Kristall (technology module, 77KST)
| Item | Value | Source / quote |
|---|---|---|
| Launch | 31 May 1990 | [MHH] 3.7; [WP-KR] "launched May 31, 1990 on a Proton-K" (WF) |
| Docking | -X front port 10 Jun 1990; to the lateral port opposite Kvant-2 on 11 Jun 1990 (MHH's own timeline says "berthed ... the following day") | [MHH] "arrived at Mir's front port on June 10, and was relocated to the lateral port opposite Kvant 2 on June 11" (PDF); [WP-KR] "docked autonomously on June 10, 1990" |
| Lateral port 1990-95 | -Y ("the -Y port (lower lateral port of the base block)") | [MMC-18] |
| Mass | 19,640 kg | [MHH] 3.7.1; [RSW-KR] (WF) |
| Length | 13.73 m [MHH]; 11.9 m [WP-KR], [RSW-KR] (both WF). Conflict, see below | |
| Diameter | 4.35 m | [MHH]; [WP-KR]; [RSW-KR] |
| Habitable volume | 60.8 m3 | [MHH]; [WP-KR] |
| Aft node | node with two APAS-89 ports: "At aft end is a node with two ports, each fitted with APAS-89 androgynous docking apparatus"; the APAS-89 guides point inward ("inward-facing spade-shaped guides"); tested by Soyuz-TM 16 at "the lateral APAS-89 Kristall port in 1993" | [MHH] 3.7.2 (PDF) |
| Arrays | two folding "collapsible" arrays, 500 kg, designed to move to Kvant; span "about 36 m (maximum)"; 70 m2 (each, unclear) per [RSW-KR] (WF). One array moved to Kvant 17 May 1995; the other retracted 22 May 1995 (13 panels) for clearance, ~60% still usable; second panel left partly deployed ([WP-KR] WF) | [MHH] 3.7; [MMC-18] |
| Lyappa | yes | [MHH] 3.6.2 "Kristall, Priroda, and Spektr also carry the Lyappa arm" |

### 1.4 Spektr
| Item | Value | Source / quote |
|---|---|---|
| Launch | 20 May 1995, 03:33 UTC, Proton-K, initial orbit 337 x 221 km | [MMC-18] "launched from Baikonur atop a Proton-K rocket at 3:33 UTC on May 20. The initial orbit was 337 by 221 km" (PDF) |
| Docking | 1 Jun 1995, automatic Kurs, at the -X front port (search summary says 00:56:16 UTC, summary only); then moved by Lyappa to -Y on 2 Jun 1995 | [MMC-18] "docked to the -X port under control of the Kurs system on June 1"; "the module was moved to the -Y port on June 2" (PDF). [WP-SP] 1 Jun (WF) |
| Mass | 19,640 kg | [MMC-18] spec box (also [WP-SP], [RSW-SP], [RDA-SP] WF) |
| Length | 14.4 m total = 5.6 m unpressurized compartment + 8.8 m pressurized compartment (NASA); 9.1 m (WP, RSW, RDA, all WF). See Conflicts | [MMC-18] |
| Max diameter | 4.35 m | [MMC-18] |
| Pressurized volume | 61.9 m3 | [MMC-18] |
| Arrays | four, 132 m2 total, 6.9 kW. "The pair on the pressurized compartment supplies power for the module's own systems; the V-shaped pair on the unpressurized compartment were added to supplement power to the station complex." Design changed from two to four panels. One array failed to unfurl 5 Jun 1995; freed by EVA 14 Jul 1995 (shown "with solar arrays deployed, a configuration finally achieved on July 14, 1995") | [MMC-18] (PDF); [MMC-19] "On July 14 ... Spektr's jammed solar array deployed" |
| Span of the arrays | NOT FOUND | none |
| Lyappa | yes | [MMC-18] |
| 25 Jun 1997 collision | Progress M-34 under TORU manual control hit Spektr; "damaged one of Spektr's solar arrays and punctured the hull"; Progress was approaching Kvant-1 (the aft port, +X). 09:18 UTC (search summary only). Hatch closed with cables cut | [WP-SP] (WF); [RDA-SP] (WF) "Date: June 25, 1997"; the time 09:18 is search-summary only; NASA chronicle chapter NOT read |

### 1.5 Docking Module (SO, STS-74)
| Item | Value | Source / quote |
|---|---|---|
| Launch / arrival | STS-74 launched 12 Nov 1995; Atlantis docked to Mir 15 Nov 1995 01:28 EST (=06:28 UTC, mine); module berthed with the Shuttle arm | [WP-DM] (WF); [MMC-20] "docked with the station at 1:28 a.m. EST on November 15" (PDF) |
| Port | on Kristall's lateral/distal APAS (Kristall's docking node), so the module sits on the end of Kristall | [MMC-20] "eliminating the need to move Kristall to the -X port ... Kristall can remain docked at the radial port"; [WP-DM] |
| Mass | approx. 4,090 kg launch weight [MMC-20]; 6,134 kg [WP-DM] (WF). Conflict | |
| Length / diameter | 4.7 m / 2.2 m | [MMC-20]; [WP-DM] |
| Shape | APAS at each end, "identical androgynous peripheral assembly systems (APASs) at each end"; APAS-1 on Kristall, APAS-2 takes the ODS; two solar-array containers (MCSA, Russian array) on the exterior | [MMC-20] (PDF) |
| Why | 4.7 m length gives extra clearance between Orbiter and Mir arrays; saves Kristall's Lyappa life | [MMC-20] |

### 1.6 Priroda
| Item | Value | Source / quote |
|---|---|---|
| Launch | 23 Apr 1996 from Baikonur on Proton | [MMC-21] "on April 23, Priroda was launched from Baikonur atop an SL-13 Proton" (PDF) |
| Docking | 26 Apr 1996 at the -X front port; moved by Lyappa 27 Apr 1996 to +Z, "directly across from the Kristall module" | [MMC-21] (PDF). [WP-PR] says docked 26 Apr to "+Z" (WF) |
| Mass | 19,700 kg | [MMC-21] spec box; [WP-PR] |
| Length | approx. 12 m [MMC-21]; 9.7 m [WP-PR] (WF). Conflict | |
| Max diameter | 4.35 m | [MMC-21] |
| Volume | 66 m3 pressurized | [MMC-21] |
| Arrays | none: "Priroda was designed to carry a deployable solar array, but ... the array was not included in the launch configuration." Powered by batteries until joined to the station | [MMC-21] (PDF) |
| Sections | "divided lengthwise into three sections" (detail on following lines not read) | [MMC-21] line 313 |
| Lyappa | yes | [MHH] 3.6.2 |

### 1.7 Externals asked for, status
- Strela cranes: used 1995 ("attached it to the Strela boom") [MMC-18]; lengths, mount positions NOT FOUND.
- Kurs antennas (positions per module): NOT FOUND. Only: Kurs at the core's forward port, Igla + Kurs at Kvant's rear port [MHH].
- Rapana, Sofora geometry beyond 14.5 m / 700 kg VDU: NOT FOUND beyond above.
- Cooperative Solar Array (MCSA) installed on Kvant in 1996 during Mir 21 from the Docking Module container [MMC-21 line ~458-475].
- Core arrays: [MHH] says Mir "launched with a fixture on top of its small-diameter pressurized compartment for attachment of an auxiliary solar array" (and "two solar arrays" at launch, third added 1987).

## 2. Port moves (NASA labels)

All from [MMC-18]/[MMC-19]/[MMC-20]/[MMC-21] unless stated.
| Date | Event |
|---|---|
| 19 Feb 1986 | Core launched (see the T-15 file) |
| 15 Mar 1986 | Soyuz T-15 at the core's front port (-X); core alone |
| 5-12 Apr 1987 | Kvant + FSM approaches the core aft port; soft dock 9 Apr, hard dock after an EVA; FSM leaves 12 Apr. Kvant at +X |
| 6 Dec 1989 | Kvant-2 docks at -X [MHH] |
| 8 Dec 1989 | Kvant-2 swung to a lateral port by Lyappa [MHH]; which one is ESTIMATE +Y |
| 10 Jun 1990 | Kristall docks at -X [MHH] |
| 11 Jun 1990 | Kristall to the lateral port opposite Kvant-2 = -Y (per 1995 text) [MHH]; [MMC-18] |
| 17 May 1995 | Kristall array 1 moved to Kvant (EVA) |
| 22 May 1995 | Progress M-27 undocks 23:42 UTC, freeing -X (text says "frees -X port" in heading, "the -Y port was freed" in body: the body sentence is wrong or the label slipped; the heading and the next sentence put Kristall at -X) |
| 26 May 1995 | Kristall -Y to -X ("undocking of Kristall on May 26 from the -Y port ... moved by means of its Lyappa arm to the -X port just vacated by Progress-M 27") |
| 28 May 1995 | EVA: Konus (docking cone) moved -X to -Z |
| 30 May 1995 | Kristall -X to -Z (third attempt, hydraulic fault). The user's brief had this as Kristall to the axial port on 30 May: it was the opposite, Kristall left -X for -Z on 30 May |
| 1 Jun 1995 | Spektr docks at -X |
| 2 Jun 1995 | EVA moves Konus -Z to -Y; Spektr moved -X to -Y by Lyappa |
| 10 Jun 1995 | Kristall -Z to -X (new batteries first), for Atlantis |
| 29 Jun - 4 Jul 1995 | Atlantis docked to Kristall's APAS-89 at -X (STS-71) |
| 17 Jul 1995 | Kristall -X to -Z (90 min), "proper position for the next Atlantis docking, during STS-74" |
| 22 Jul 1995 | Progress M-28 docks at -X |
| 15 Nov 1995 | Docking Module on Kristall (-Z); Kristall now stays |
| 8 Dec 1995 | EVA: Konus moved +Z to -Z "where Priroda would dock" per text: conflicts with Priroda ending at +Z and Kristall at -Z (see Conflicts) |
| 26 Apr 1996 | Priroda docks at -X |
| 27 Apr 1996 | Priroda -X to +Z by Lyappa |

Final layout as reconstructed (NASA labels): -X front (visitors: Soyuz/Progress; Progress M-31 docked there 7 May 1996), +X aft on Kvant (Soyuz/Progress), -Y Spektr, +Z Priroda, -Z Kristall (+Docking Module), +Y Kvant-2 (ESTIMATE, by elimination: five node ports, four others named). [MMC-21] Fig 12 and text "all base block ports occupied" support five used.

## 3. Configuration table on the requested dates

| Date | Core / front -X | Aft +X (Kvant) | Laterals | Notes |
|---|---|---|---|---|
| 1986-03-15 | Soyuz T-15 docks 13:38 UTC (T-15 file) | empty, no Kvant | none | core alone |
| 1987-04-12 | Soyuz-TM 2 at front [MHH heading "Soyuz-TM 2 - Mir - Kvant with FSM"; port assumed -X, ESTIMATE] | Kvant docked (FSM undocks this day) | none | hard dock EVA day uncertain, 11 or 12 Apr |
| 1990-06-10 | Kristall just docked at -X | Kvant; Soyuz-TM 9 (MHH heading "Kristall - Mir - Kvant - Soyuz-TM 9"; which of -X/+X is Soyuz-TM 9 NOT FOUND) | Kvant-2 at +Y (ESTIMATE); Kristall moves to -Y next day | Kristall berthed 11 Jun |
| 1995-06-29 | Kristall at -X with Atlantis docked | Soyuz-TM 21 at Kvant aft (docked 16 Mar 07:45 UTC; briefly undocked 4 Jul) | Spektr -Y, Kvant-2 +Y (ESTIMATE), +Z empty, -Z empty (Konus) | no Progress (M-27 left 22 May, M-28 arrived 22 Jul) |
| 1996-04-26 | Priroda arrives -X (moved to +Z next day) | Soyuz-TM 23 on Kvant aft per MMC-21 heading (aft port ID inferred) | Kristall -Z (+Docking Module), Spektr -Y, Kvant-2 +Y (ESTIMATE) | "complete" = 27 Apr after the Priroda move |
| 1997-06-25 | NOT FOUND (chronicle chapter not read) | Progress M-34 under test at Kvant aft | Spektr -Y (hit), Priroda +Z, Kristall -Z, Kvant-2 +Y (ESTIMATE) | collision 09:18 UTC (search summary) |

## 4. Visiting craft ports
- Soyuz-TM and Progress used the front -X port (Kurs; core front) and the +X aft port on Kvant. [MHH]: "Progress vehicles now dock with the aft port on Kvant"; [MMC-20/21] -X dockings of Soyuz-TM 22, 24 and Progress M-28, M-31, M-32.
- 29 Jun 1995 occupant list: Soyuz-TM 21 on Kvant aft; Atlantis on Kristall at -X; no Progress. Soyuz-TM 20 had left earlier (MMC-18 heading for 16-22 Mar shows two Soyuz briefly).

## 5. STS-71 (Atlantis)
| Item | Value | Source / quote |
|---|---|---|
| Launch | 27 Jun 1995 3:32 p.m. EDT = 19:32 UTC (mine, EDT = UTC-4) | [MMC-18] "launched on June 27 at 3:32 p.m. EDT"; [NASA-71] "June 27, 1995, 3:32 p.m. EDT" |
| Docking | 29 Jun 1995, 13:00 UTC (NASA, minutes); 13:00:16 UTC (search summary only: thisdayinaviation). Contact vs hard-latch time NOT FOUND | [MMC-18] "On June 29 at 13:00 UTC, Gibson guided Atlantis to the docking port on the Kristall module and Harbaugh engaged the docking mechanism" |
| Altitude | 216 nmi (= 400 km, mine) above Lake Baykal | [MMC-18]; [NASA-71] "216 nautical miles above Russia's Lake Baikal region" ; launch page says 170 nmi insertion |
| Approach | R-bar from below; 8 nmi behind (NASA-71) / "At about 8 nmi below the station, Gibson took manual control" (MMC-18; the two wordings differ); refined alignment to 300 ft; station-keeping hold at 250 ft for go from both ground teams; then 0.1 ft/s to 30 ft; "docking off by less than one inch and 0.5 degree"; the 30 ft pause: NASA-71 mentions "until the Shuttle was 30 feet away" and says the crew stationkept during it (separate 30 ft hold duration NOT FOUND). 830 ft hold: NOT FOUND | [NASA-71]; [MMC-18] |
| Jets | low-Z mode; nose and tail jets offset away from Mir; Mir arrays turned edge-on | [MMC-18] |
| Attitude | ODS in the payload bay faces Kristall's port; Orbiter flew approach from below along the R-bar, so the bay faces up toward Mir. That is my inference from "approach from directly below" plus the ODS in the bay, not a quote. Nose direction (velocity vs anti-velocity) NOT FOUND; Mir was oriented so Kristall was "in the correct docking position" | [NASA-71]; [MMC-18] |
| ODS | 15 ft wide, 6.5 ft long, 13.5 ft high, >3,500 lb; APAS (632 lb) built by RSC Energia; three guide petals, 12 structural hooks on base ring, six ball-screw dampers; connects to Kristall's APAS-89; centreline camera shows Kristall's port; flown first on Atlantis (installed 13 Mar 1995) | [MMC-18] ODS box (PDF) |
| Crew exchange | Mir 18 (Dezhurov, Strekalov, Thagard) returned on Atlantis; Mir 19 (Solovyev, Budarin) ascended on Atlantis and took charge 29 Jun | [MMC-18/19] |
| Undocking | 4 Jul 1995. Soyuz-TM 21 (Solovyev, Budarin) undocked to a stationkeeping point and photographed Mir + Atlantis docked; ~15 min later Atlantis undocked (springs); Atlantis flew around Mir; Soyuz redocked early because of an attitude-computer fault. UTC time NOT FOUND | [MMC-19] "cosmic ballet" quote and sequence (PDF) |
| Combined mass | "The docked Mir and Atlantis totaled 220 tons, a record" (units tons, short/metric not stated) | [MMC-18] |
| Landing | 7 Jul 1995 10:54 a.m. EDT (14:54 UTC mine) | [NASA-71] |
| Famous image | photographed by the Mir-19 crew on 4 Jul 1995 from Soyuz TM-21, Atlantis still connected | [COMMONS] description |

## 6. Free-licence imagery (all Public domain per Commons metadata, via API)
| Title | URL | Licence |
|---|---|---|
| Atlantis docked to MIR - GPN-2000-001315.jpg | https://commons.wikimedia.org/wiki/File:Atlantis_docked_to_MIR_-_GPN-2000-001315.jpg | Public domain (NASA) |
| ...(cropped) | https://commons.wikimedia.org/wiki/File:Atlantis_docked_to_MIR_-_GPN-2000-001315_(cropped).jpg | Public domain |
| STS071-744-010/011/018 Full view of the Mir space station | e.g. https://commons.wikimedia.org/wiki/File:STS071-744-010_-_STS-071_-_Full_view_of_the_Mir_space_station_-_DPLA_-_7c6e2300799444220d7b4f58a49b226e.jpg | Public domain |
| Technical rendition of STS-71 docked to Mir.jpg | https://commons.wikimedia.org/wiki/File:Technical_rendition_of_STS-71_docked_to_Mir.jpg | Public domain |
| Earth & Mir (STS-71).jpg | https://commons.wikimedia.org/wiki/File:Earth_%26_Mir_(STS-71).jpg | Public domain |
| Sts-71-patch.png | https://commons.wikimedia.org/wiki/File:Sts-71-patch.png | Public domain |
| TP-1998-208920.pdf (Mir Mission Chronicle) | https://commons.wikimedia.org/wiki/File:TP-1998-208920.pdf | Public domain |
Not searched: Commons pictures of individual modules (Spektr, Priroda, Kristall). Spektr after installation, Mir with Docking Module (STS-74) exist as figures in the chronicle PDFs (Public domain NASA, via the Commons PDF above).

## Conflicts
- Port at 30 May 1995: brief said Kristall moved to the axial port then; NASA chronicle: Kristall went -X to -Z on 30 May, back to -X on 10 Jun for STS-71, then to -Z on 17 Jul.
- Kristall length 13.73 m (MHH) vs 11.9 m (WP, RSW); Spektr 14.4 m (NASA) vs 9.1 m (WP, RSW, RDA); Priroda ~12 m vs 9.7 m; Docking Module 4,090 kg (NASA) vs 6,134 kg (WP). I prefer NASA for Spektr's total, but 9.1 m may be the pressurized hull only; chronicle says pressurized part is 8.8 m. Unresolved.
- MMC-18 22 May heading says Progress M-27 "frees -X port", body says "the -Y port was freed". Heading + the Kristall move that follows fit -X.
- MMC-20 8 Dec 1995: Konus moved "+Z to -Z where Priroda would dock" vs MMC-21 Priroda at +Z, Kristall at -Z. One label is probably swapped; not resolved.
- Kvant-1 hard dock date 11 vs 12 Apr 1987, crew entry 13 Apr; MHH is internally inconsistent in what I read.
- Approach start: NASA-71 "eight nautical miles behind" vs MMC-18 "8 nmi below".

## Not covered
- Soyuz TM-21 undocking/Atlantis undocking UTC times; orbiter nose direction; 830 ft hold; separate soft-capture time; closing speeds beyond 0.1 ft/s and the "<1 in/sec" for STS-74 only.
- Port of Kvant-2 stated directly; which Z sign is port/starboard; Mir orientation (LVLH vs inertial) at STS-71.
- Positions, lengths of Strela cranes, Kurs antennas, Rapana truss; array spans of Spektr, Priroda (none), Kvant-2 count; Kristall array area.
- Configuration at 1997-06-25 apart from Spektr/Progress M-34 (Soyuz TM-24/25 port NOT FOUND); chronicle chapters mir22-24 returned empty.
- Spacefacts, Gunter's Space Page, Zarya not opened; no Russian-language source.

# ISS modules, ports, truss, arrays, robotics, visiting vehicles: sourced facts for a metre-scale, date-aware 3D model - 2026-11-27

Rule: every value carries the source actually opened. "NOT FOUND" = no opened source gave it. "ESTIMATE" = my inference, reason stated. "(PDF)" = read from the raw PDF with pdftotext. "(HTML)" = raw page fetched with curl/node (User-Agent "orrery-data-fetch/1.0") and tag-stripped. "(WF)" = WebFetch model summary of a page, paraphrase risk, treat as unverified. "(search summary)" = only the web-search result text, page not opened. No contact details were sent anywhere; no paid API used. Read-only apart from this file.

## Tags

NASA first:
- [UG15] NASA ISS Utilization Guide 2015 (NP-2015-05-022-JSC), module fact sheets: https://www.nasa.gov/sites/default/files/atoms/files/np-2015-05-022-jsc-iss-guide-2015-update-111015-508c.pdf (PDF). Note: the file is the Utilization Guide, not the Reference Guide, but carries the per-element fact sheets (state as of Aug 2015).
- [RG10] NASA Reference Guide to the ISS, Nov 2010: https://www.nasa.gov/pdf/508318main_ISS_ref_guide_nov2010.pdf (PDF)
- [FF] NASA ISS Facts and Figures: https://www.nasa.gov/international-space-station/space-station-facts-and-figures/ (HTML)
- [AE] NASA ISS Assembly Elements (launch / install dates, current as of the 2026-11 fetch): https://www.nasa.gov/international-space-station/international-space-station-assembly-elements/ (HTML, 465 kB; one table row also read via WF)
- [ITS] NASA Integrated Truss Structure page: https://www.nasa.gov/international-space-station/integrated-truss-structure/ (HTML)
- [SAW] NASA "Solar Arrays on the International Space Station": https://www.nasa.gov/content/solar-arrays-on-the-international-space-station (HTML)
- Shuttle press kits (PDF): [K92] STS-92 https://www.nasa.gov/wp-content/uploads/2023/05/sts-092-press-kit.pdf ; [K97] STS-97 .../sts-097-press-kit.pdf ; [K110] STS-110 .../spk-110-press-kit.pdf ; [K112] STS-112 .../spk-112-press-kit.pdf ; [K113] STS-113 .../spk-sts-113-press-kit.pdf ; [K115] STS-115 .../154433main-sts115-press-kit3.pdf ; [K117] STS-117 .../169469main-sts-117-press-kit-final.pdf ; [K120] STS-120 .../192719main-sts120-presskit.pdf ; [K123] STS-123 .../215905main-sts123-press-kit-b.pdf ; [K124] STS-124 .../228145main-sts124-presskit2.pdf ; [K130] STS-130 .../423514main-sts130-press-kit-2.pdf (all under https://www.nasa.gov/wp-content/uploads/2023/05/). K101 (flight-098-sts-101) downloaded, not used.
- [BEAM-FS] NASA BEAM fact sheet: https://www.nasa.gov/sites/default/files/atoms/files/2016-march-beam-factsheet-508.pdf (PDF)
- NASA ISS blog posts (HTML): [B-0112] .../blogs/spacestation/2025/12/01/space-station-first-all-docking-ports-fully-occupied-8-spacecraft-on-orbit ; [B-CYG-APR26] .../2026/04/13/canadarm2-installs-cygnus-xl-cargo-craft-to-unity-module/ ; [B-CYG-OCT26] .../2026/10/09/cygnus-xl-cargo-spacecraft-released-from-station-by-canadarm2/
- Boeing press releases (HTML): [BO-S1] https://boeing.mediaroom.com/2002-09-24-First-of-Twin-Boeing-built-Trusses-Ready-for-International-Space-Station ; [BO-P1] https://boeing.mediaroom.com/2002-10-28-Boeing-built-P1-Truss-to-Join-Twin-Aboard-International-Space-Station ; [BO-06] https://boeing.mediaroom.com/2006-08-14-Boeing-built-Components-Advance-International-Space-Station-Assembly
Secondary:
- [WP-ITS] https://en.wikipedia.org/wiki/Integrated_Truss_Structure (WF); [WP-HAR] .../Harmony_(ISS_module) (WF); [WP-TRQ] .../Tranquility_(ISS_module) (WF); [WP-ROSA] .../ISS_Roll_Out_Solar_Array (WF)
- [WP-NAU] .../Nauka_(ISS_module) (HTML and WF); [WP-PRI] .../Prichal_(ISS_module) (HTML); [WP-PIRS] .../Pirs_(ISS_module) (HTML); [WP-ZVE] .../Zvezda_(ISS_module) (HTML); [WP-BIS] .../Nanoracks_Bishop_Airlock (HTML)
- Search summaries only: ESA ERA page (esa.int/.../European_Robotic_Arm; the page itself returned 404 to my fetch), NASA SAW/iROSA search results, NASA PMM relocation blog, NASA PMA-3 relocation blog, NASA IDA-3 blog, Soyuz MS-28 / Progress 92-93 / Crew-13 / Starliner CFT search results, Soyuz TM-31 / Progress M1-3 (Wikipedia search result).

## 0. Frame convention

ISS analytical frame (given by the brief): +X forward (velocity), +Y starboard, +Z nadir. So port = -Y, zenith = -Z, aft = -X. NASA text uses forward / aft / port / starboard / zenith / nadir for ports, which map directly.
Existing code frame (src/lib/iss-proxy-model.ts): +X forward, +Y up (zenith), +Z starboard, 1 unit = 12.7 m, Destiny at origin. Mapping: ISS_Y = model_Z, ISS_Z(nadir) = -model_Y, ISS_X = model_X. Handedness check: X fwd, Y up, Z starboard is right-handed (fwd x up = right).

## 1. Russian segment

### 1.1 Zarya (FGB)
| Item | Value | Source / quote |
|---|---|---|
| Launch / first element | 20 Nov 1998, Proton | [UG15] "Launch date November 20, 1998 Proton rocket"; [AE] |
| Length / max diameter | 12.99 m (42.6 ft) / 4.1 m (13.5 ft) | [UG15] "Length 12,990 m (42.6 ft)" (typo m for mm; ft value agrees) "Maximum diameter 4.1 m" |
| Mass | 24,968 kg (55,045 lb), probably with propellant | [UG15]; propellant 3,800 kg listed on same sheet. Existing JSON has 19,130 (see Conflicts) |
| Volume | 71.5 m3 | [UG15] |
| Arrays | 2 wings, span 24.4 m (80 ft), area 28 m2, ~3 kW | [UG15] "Solar array span 24.4 m (80 ft); Array surface area 28 m2"; per-wing 10.67 x 3.35 m (search summary, wikipedia-derived, unverified) |
| Array retraction | Furled 2007 to clear the truss radiator; "inoperable" afterwards. Exact date NOT FOUND | (search summary: space.com "Space Station Primed to Unfold New Radiators", page not opened) |
| Ports | forward: PMA-1 -> Unity (from 4 Dec 1998); aft: Zvezda (from 26 Jul 2000 01:45 UTC); nadir: Rassvet since 18 May 2010 (Soyuz TM-31 used the nadir port briefly 24 Feb to 18 Apr 2001, search summary) | [UG15] sheet lists "Forward Docking Port ... Nadir Docking Port ... Androgynous Peripheral Docking System and Forward Axial Docking Port"; [UG15] MRM1 "mated with the Zarya FGB nadir docking port" |
| Direction | Long axis along X, between PMA-1 (forward) and Zvezda (aft) | [UG15] Unity caption "FGB to the right (aft), US Laboratory to the left (fore)" |

### 1.2 Zvezda (Service Module)
| Item | Value | Source / quote |
|---|---|---|
| Launch / dock | launched 12 Jul 2000 (Proton); NASA installed 25/26 Jul 2000 (docked 26 Jul 2000 01:45 UTC to Zarya aft) | [AE] "Jul 12, 2000 / Jul 25, 2000"; [WP-ZVE] "Docked 26 July 2000, 01:45 UTC (Zarya aft)" |
| Length / diameter | 13.1 m (43 ft) / 4.2 m (13.5 ft) max (WP says 4.35 m) | [UG15] "13.1 m (43 ft); Diameter 4.2 m (13.5 ft)" |
| Arrays | "Wingspan 29.7 m (97.5 ft)" - two wings | [UG15]; [WP-ZVE] "The solar panels extend 29.7 m" (citation needed). Retraction: NOT FOUND (one Zvezda wing pair still produces power per search summary) |
| Mass | 24,604 kg (54,242 lb) | [UG15] "Weight 24,604 kg"; [WP-ZVE] 20,320 kg. Conflict |
| Ports | forward (transfer compartment) to Zarya; aft: Progress/ATV/Soyuz (Soyuz TM-31 docked here 2 Nov 2000; Progress M1-3 docked here 8 Aug 2000 20:12 UTC); nadir: Pirs 17 Sep 2001 to 26 Jul 2021, then Nauka 29 Jul 2021; zenith: Poisk 12 Nov 2009 | [UG15] sheet labels "Zenith Docking Port, Forward FGB Docking Port"; [WP-PIRS] "Docking port Zvezda nadir"; search summary (Wikipedia) for TM-31 and M1-3 aft docking |

### 1.3 Pirs (DC-1), to 2021
| Item | Value | Source / quote |
|---|---|---|
| Launch / dock | launched 14 Sep 2001 on Progress M-SO1 (NASA) / [UG15] says 15 Sep; installed 16 Sep (NASA), docked 17 Sep 2001 01:05 UTC | [AE] "Launched on Sept. 14, 2001. Installed on Sept. 16, 2001"; [UG15] "September 15, 2001"; [WP-PIRS] "Docking date 17 September 2001 01:05 UTC" |
| Port | Zvezda nadir | [WP-PIRS] |
| Length / diameter / mass | 4.9 m (16 ft) / 2.55 m / 3,838 kg (NASA); WP: 4.91 m, 3,580 kg | [UG15] |
| Removal | undocked 26 Jul 2021 (NASA AE text says "detached", exact date in AE not confirmed; WF read it as 23 Jul), deorbited 26 Jul 2021 14:51 UTC | [WP-PIRS] "Reentry 26 July 2021, 14:51 UTC"; [WP-NAU] "Pirs undocking: 26 July 2021, 10:55 UTC" (WF) |
| Ends | nadir port: Soyuz/Progress; zenith port: toward Zvezda; EVA hatch | [UG15] |

### 1.4 Poisk (MRM-2)
| Item | Value | Source |
|---|---|---|
| Launch / install | 10 Nov 2009 (Progress M-MIM2) / 12 Nov 2009 | [UG15] "November 10, 2009"; [AE] "Nov 10 / Nov 12, 2009" |
| Port | Zvezda zenith | [UG15] Poisk sheet; [WP-ZVE] |
| Size | 4.9 m x 2.55 m, 3,795 kg, 14.8 m3 | [UG15]. Existing JSON: 4.04 m, 3,900 kg |
| Its own port | zenith docking system (Soyuz/Progress). Strela boom on the module | [UG15] "The zenith docking system on Poisk provides a port for ... Soyuz and Progress"; "Strela Cargo Boom" label |

### 1.5 Rassvet (MRM-1)
| Item | Value | Source |
|---|---|---|
| Launch / install | 14 May 2010 STS-132 / 18 May 2010 | [AE] "May 14, 2010 / May 18, 2010"; [UG15] |
| Port | Zarya nadir | [UG15] "mated with the Zarya FGB nadir docking port" |
| Size | 6.0 m (19.7 ft) x 2.35 m (7.7 ft), 5,075 kg, 17.4 m3 | [UG15]. Existing JSON: 4 m, 800 kg (wrong) |
| Its own port | nadir docking system: Soyuz MS-28 docked 27 Nov 2025 12:38 UTC | [UG15] "The nadir docking system on Rassvet provides the fourth docking port on the Russian segment"; search summary NASA 2025-11-27 |
| Outfitting | carried the MLM airlock, MLM radiator, Portable Work Post and a spare ERA elbow; moved to Nauka later | [UG15] |

### 1.6 Nauka (MLM) and ERA
| Item | Value | Source |
|---|---|---|
| Launch / dock | 21 Jul 2021 14:58:25 UTC Proton-M; docked 29 Jul 2021 13:29:01 UTC to Zvezda nadir (after Pirs left) | [WP-NAU] (HTML) "Docked 29 July 2021, 13:29:01 UTC (Zvezda nadir)"; [AE] "Launched on July 21, 2021. Installed on July 29, 2021" |
| Size | 13.12 m x 4.25 m, 20,357 kg (WP); NASA: "43-foot long, 23-ton" | [WP-NAU]; [AE]. Existing JSON: 13 m, 20,350 kg (fine) |
| Ports | zenith (active, to Zvezda nadir, so the long axis is along Z); nadir (passive, Prichal from 26 Nov 2021); "modified forward port for the experiment airlock" | [WP-NAU] (HTML and WF) |
| ERA | European Robotic Arm, 11.3 m, 630 kg, two symmetric limbs, launched folded on Nauka. Mounting point on the hull NOT FOUND | search summary of ESA pages (page 404) |
| Radiator | RTOd radiator moved from Rassvet to Nauka, later leaked | [WP-NAU] (WF) |

### 1.7 Prichal
| Item | Value | Source |
|---|---|---|
| Launch / dock | launched 24 Nov 2021 on Progress M-UM; berthed 26 Nov 2021 15:20:06 UTC to Nauka nadir | [AE] "Launched on Nov. 24, 2021. Installed on Nov. 26, 2021"; [WP-PRI] "Berthed 26 November 2021, 15:20:06 UTC (Nauka nadir)" |
| Size | 4.91 m x 3.3 m diameter, 3,890 kg, 19 m3 (WP). Existing JSON: 4 m, 3,560 kg | [WP-PRI] |
| Ports | six: one used to attach to Nauka, "five available docking ports"; Soyuz MS-27 at Prichal on 27 Nov 2025 | [AE]; search summary NASA 2025-11-27 ("Soyuz MS-28 ... Rassvet and Prichal"). Which of the five faces which direction: NOT FOUND |

## 2. US / international modules

| Item | Launch / install | Length x diameter, mass | Port and direction | Source |
|---|---|---|---|---|
| Unity (Node 1) | 4 Dec 1998 STS-88 / mated 6 Dec 1998 | 5.5 m x 4.3 m, 11,895 kg | aft: PMA-1 -> Zarya; forward: Destiny; zenith: Z1 truss (2000); starboard: Quest; port: Harmony (26 Oct to 14 Nov 2007), then Tranquility (12 Feb 2010); nadir: PMA-3 / PMM / Cygnus | [UG15]; [AE]; [K120] |
| Destiny | 7 Feb 2001 STS-98 / 10 Feb 2001 | 8.5 m (9.2 m with CBM) x 4.3 m, 14,515 kg launch | forward of Unity; its forward end: PMA-2 (Feb 2001 to Nov 2007), then Harmony; zenith: S0 truss (2002) on the Lab Cradle Assembly; Canadarm2 grapple fixture | [UG15]; [AE]; [K110] "installed on the Lab Cradle Assembly, a mounting device atop the U.S. laboratory Destiny" |
| Harmony (Node 2) | 23 Oct 2007 STS-120 / berthed 26 Oct 2007 to Unity port; moved 12-14 Nov 2007 | 6.7 m x 4.3 m, 14,787 kg (UG15); K120: 23.6 ft x 14.5 ft, 31,500 lb | six ports: aft = Destiny forward (from 14 Nov 2007); forward: PMA-2 (+IDA-2); zenith: PMA-3 (+IDA-3) after Mar 2017, earlier ELM-PS (Mar to Jun 2008) and PMA-3 (to Feb 2010); nadir: HTV/cargo berthing; starboard: Columbus; port: Kibo | [UG15] Node 2 sheet; [K120]; [WP-HAR] (WF) |
| Tranquility (Node 3) | 8 Feb 2010 STS-130 / berthed 12 Feb 2010 | 6.7 m x 4.3 m, 17,992 kg | long axis along Y (starboard end berthed to Unity port); radial: forward = PMM (since 27 May 2015), aft = BEAM (since 16 Apr 2016), nadir = Cupola (since 15 Feb 2010), zenith = SPDM parking (modified port); outboard (port) end: PMA-3 (Feb 2010 to Mar 2017), then Bishop airlock (Dec 2020) | [UG15] Node 3 sheet "The zenith port has been inhibited and modified to become the parking location for ... SPDM"; [K130]; [WP-TRQ] (WF) table |
| Cupola | 8 Feb 2010 / on Tranquility forward-end (outboard) CBM, moved to nadir CBM on 15 Feb 2010 (FD8) | 1.5 m tall x 3 m diameter, 1,880 kg | Tranquility nadir | [UG15] "Height 1.5 m, Diameter 3 m, Mass 1,880 kg"; [K130] "Relocate the Cupola from Node 3 port CBM and install on Node 3 nadir CBM"; [AE] "Feb 15, 2010". NOTE: K130 calls the first location both "end port" and "Node 3 port CBM", and FD8 text says "forward end of Tranquility". Treat as the outboard-facing end CBM, direction NOT settled by one sentence |
| Columbus | 7 Feb 2008 STS-122 / 11 Feb 2008 | 6.9 m x 4.5 m, 10,300 kg | Harmony starboard | [UG15] "Columbus ... Node 2 ... on the starboard side"; [AE] |
| Kibo JEM-PM | launched 31 May 2008 STS-124 / 3 Jun 2008 | 11.2 m x 4.4 m, 15,900 kg | Harmony port; long axis along Y | [UG15] "Kibo ... on the port side"; [AE] |
| JEM-ELM-PS | 11 Mar 2008 STS-123 / 14 Mar 2008 on Harmony zenith; moved by Canadarm2 to PM zenith ("moved 30 feet") during STS-124 (Jun 2008) | 4.2 m x 4.4 m, 4,200 kg | Harmony zenith -> Kibo PM zenith | [UG15]; [K124] "robotically detached from the top port of Harmony ... reattached to the top port of Kibo"; move day within June 2008 NOT pinned |
| JEM-EF | 15 Jul 2009 STS-127 / 18 Jul 2009 | 5.6 x 5 x 4 m, 4,100 kg | on the PM's outboard end via its own berthing mechanism (ESTIMATE port-end, extends -Y/forward; direction not stated) | [UG15]; [K124] "unique berthing mechanism that connects the EF to the JPM". JEM RMS "fixed at the upper side of the JPM endcone": main arm 9.9 m, small fine arm 1.9 m [UG15] |
| Quest airlock | 12 Jul 2001 STS-104 / 15 Jul 2001 | 5.5 m x 4.0 m, 9,923 kg | Unity starboard (diagram caption "airlock at the bottom (starboard)") | [UG15]; [AE] |
| Leonardo PMM | launched 24 Feb 2011 STS-133 / berthed 1 Mar 2011 to Unity nadir; relocated 27 May 2015 to Tranquility forward | 6.67 m x 4.5 m, 4,428 kg (empty module); NASA blog "11-ton" as flown | Unity nadir (2011-15), Tranquility forward (2015-) | [UG15]; [AE]; search summary NASA blog 2015-05-27 |
| BEAM | launched 8 Apr 2016 CRS-8; berthed 16 Apr 2016; expanded 28 May 2016 | packed 7.09 ft long x 7.75 ft dia; expanded 13.16 ft (4.01 m) x 10.5 ft (3.2 m), 1,360 kg | Tranquility aft | [BEAM-FS] (PDF) "13.16 feet long and 10.5 feet in diameter ... 3,000 pounds (1,360 kg)"; [AE]; "aft" port from [WP-TRQ] (WF). Planned for 2 years, left on |
| Bishop airlock | launched 6 Dec 2020 CRS-21; berthed 19 Dec 2020 | WP: 1.80 m tall pressurised, 2.014 m dia, 3.99 m3, 1,059 kg (these look like the pressure-shell figures, overall envelope NOT FOUND) | Tranquility port (outboard end, the one PMA-3 left) | [WP-BIS] (HTML), [AE] |
| PMA-1 | STS-88 Dec 1998 | 1.86 m (6.1 ft) long, 1.9 m wide end / 1.37 m narrow end, 1,589 kg | Unity aft <-> Zarya forward | [UG15] |
| PMA-2 | STS-88 Dec 1998 | same size, 1,376 kg | Unity forward (1998-2001); parked on Z1 manual berthing mechanism (Oct 2000 to Feb 2001); Destiny forward (2001-12 Nov 2007); Harmony forward (12 Nov 2007-) | [UG15]; [K120] "PMA-2 was temporarily relocated off of Node 1 to Z1 Manual Berthing Mechanism ... then to Destiny's forward endcone" |
| PMA-3 | launched 11 Oct 2000 STS-92 | same size, 1,183 kg | Unity nadir (Oct 2000); 30 Aug 2007 moved to Unity nadir "to make room for the temporary berthing of Harmony" (so it was elsewhere, location between 2001 and Aug 2007 NOT FOUND); on Harmony zenith by Feb 2010 (move date NOT FOUND); to Tranquility port 16-17 Feb 2010 (FD9); to Harmony zenith 26 Mar 2017 | [K120]; [K130] "Relocate PMA-3 from Node 2 Zenith to Node 3 Port"; search summary NASA blog 2017-03-27 "from Node3 Port to Node2 Zenith" |
| IDA-2 | NASA IDA-2 (placed on PMA-2): Aug 2016 | NOT FOUND (dimensions); IDA is ~1 m long, 1.7 m dia ESTIMATE from memory, unsourced | Harmony forward | not opened. IDA-1 was lost on the CRS-7 failure (Jun 2015), memory only |
| IDA-3 | installed 21 Aug 2019 (EVA Hague, Morgan) | NOT FOUND | Harmony zenith (on PMA-3) | search summary NASA blog 2019-08-21 |
| Z1 truss | launched 11 Oct 2000 STS-92 / installed 14 Oct 2000 | 4.6 m x 4.2 m, 8,755 kg (WF) | Unity zenith; carries 4 CMGs, PMA-2 temp berth; P6 sat on top of it Dec 2000 to Oct 2007 | [AE]; [WP-ITS] (WF) "Connected to Unity Node 1 at its zenith port" |

## 3. Port map by era (X forward)

| Date | Unity: aft / fwd / zenith / nadir / port / stbd | Destiny: fwd / zenith | Harmony (from 14 Nov 2007) | Tranquility (from Feb 2010) | Zvezda: aft / nadir / zenith |
|---|---|---|---|---|---|
| 1998-12 | PMA-1 (Zarya) / PMA-2 / empty / empty / empty / empty | - | - | - | - |
| 2000-07-26 | same | - | - | - | Soyuz or Progress / empty / empty |
| 2000-10-14 | + Z1 zenith, PMA-3 nadir (11-14 Oct 2000), PMA-2 parked on Z1 until Feb 2001 | - | - | - | - |
| 2000-12 | P6 mounted on Z1 (zenith of Unity); arrays deployed 2-3 Dec 2000 | - | - | - | - |
| 2001-02-10 | Destiny forward; PMA-2 moves to Destiny forward | PMA-2 | - | - | - |
| 2001-07-15 | Quest starboard | | | | |
| 2001-09-17 | | | | | Pirs nadir |
| 2002-04-11 | | S0 on Destiny zenith | | | |
| 2007-10-26 | Harmony on Unity port | PMA-2 | - | - | - |
| 2007-11-14 | port empty | Harmony aft port on Destiny fwd; PMA-2 moves to Harmony forward 12 Nov | Columbus/Kibo not yet | - | - |
| 2008-02..07 | | | Columbus stbd 11 Feb 2008; ELM-PS zenith 14 Mar 2008; Kibo PM port Jun 2008 | - | - |
| 2009-11-12 | | | | | Poisk zenith |
| 2010-02-12 | Tranquility on Unity port | | | Cupola outboard end, then nadir 15 Feb; PMA-3 from Harmony zenith to Tranquility outboard end | |
| 2010-05-18 | | | | | (Rassvet on Zarya nadir) |
| 2011-03-01 | PMM on Unity nadir | | | | |
| 2015-05-27 | PMM leaves Unity nadir (nadir later used by Cygnus) | | | PMM on Tranquility forward | |
| 2016-04-16 | | | | BEAM aft | |
| 2016-08 | | | IDA-2 on PMA-2 (forward) | | |
| 2017-03-26 | | | PMA-3 on Harmony zenith | Tranquility outboard end empty | |
| 2019-08-21 | | | IDA-3 on PMA-3 | | |
| 2020-12-19 | | | | Bishop airlock on Tranquility outboard end | |
| 2021-07-26/29 | | | | | Pirs leaves; Nauka on nadir 29 Jul |
| 2021-11-26 | | | | | Prichal on Nauka nadir |
| 2026-11 | Cygnus XL left 9 Oct 2026 [B-CYG-OCT26]; later vehicle at Unity nadir NOT FOUND | | forward: Crew-13 Dragon since 1 Oct 2026; zenith: Crew-12 Dragon departed ~Oct 2026; nadir: HTV-X1 (till?) | | |

IDA-2 date: NASA blog not opened; 19 Aug 2016 is from memory only (ESTIMATE). Harmony nadir / Unity nadir "who is there now" for 2026-11 NOT FOUND beyond the 2025-12-01 and 2026-10 blog snippets below.

## 4. Integrated truss (axis along Y; S0 on Destiny zenith, i.e. -Z side)

Order from centre outward each side: S0 | P1 / S1 | P3+P4 / S3+S4 (one launch each) | P5 / S5 (spacer) | P6 / S6. Z1 is a separate piece on Unity zenith.

| Segment | Date launched / installed | Size, mass | Carries | Source |
|---|---|---|---|---|
| S0 | 8 Apr 2002 STS-110 / 11 Apr | 43.3 ft = 13.2 m, 27,830 lb = 12,623 kg; Wikipedia WF 13.4 m, 13,971 kg | centre; Mobile Transporter rails, GPS, MBSUs; sits on Lab Cradle on Destiny | [K110]; [AE]; [WP-ITS] |
| S1 | 7 Oct 2002 STS-112 / 10 Oct | 45 x 15 x 13 ft (13.7 m), 27,717 lb = 12,572 kg; Wikipedia WF 14,124 | 3 HRS radiator panels (each ~75 ft x 11 ft = 22.9 x 3.4 m), CETA cart, TRRJ | [K113] "Dimensions: 45 ft. x 15 ft. x 13 ft. Weight: 27,717 lbs. (S1); 27,506 lbs. (P1)"; [BO-S1] "three radiator panels ... about 75 feet long and about 11 feet wide" |
| P1 | 23 Nov 2002 STS-113 / 26 Nov | same 45 ft; 27,506 lb = 12,477 kg; WP WF 14,003 | 3 HRS radiator panels, CETA cart | [K113]; [BO-P1] "45-foot-long P1"; [AE] |
| P3/P4 | 9 Sep 2006 STS-115 / 12 Sep | 45.3 ft long x 16 ft wide x 15.6 ft high (13.8 x 4.9 x 4.8 m), 34,885 lb = 15,824 kg | P3 holds the Solar Alpha Rotary Joint; P4 holds 2 SAWs (2A, 4A channels), PVR | [K115] "P3/P4 ... 45.3 ft long by 16 feet wide by 15.6 feet high"; [BO-06] "34,885-pound truss"; SARJ position inside the P3/P4 pair: [K115] "The truss also contains ... SARJ ... to position the P4 and P6 solar arrays" |
| P5 | 9 Dec 2006 STS-116 / 11 Dec | 3.37 m x 4.55 m, 1,864 kg (WF only) | "P5 Long Spacer physically separates the P6 solar arrays from the P4 solar arrays" | [AE]; [K120] quote; size [WP-ITS] (WF) |
| S3/S4 | 8 Jun 2007 STS-117 / 11 Jun | 44 ft 9.6 in (13.656 m) x 16 ft 3.4 in (4.965 m) x 15 ft 2.3 in (4.631 m), 35,678 lb = 16,184 kg | SARJ in S3; S4: 2 SAWs (1A, 3A), PVR | [K117] "S3/S4 Specifications" (search summary quoted, text re-found in the PDF) |
| S5 | 8 Aug 2007 STS-118 / 14 Aug | 3.37 m, 1,818 kg (WF) | spacer | [AE]; [WP-ITS] |
| S6 | 15 Mar 2009 STS-119 / 18-19 Mar | size same family as P6; NOT FOUND directly (S6 kit not opened) | 2 SAWs (1B, 3B), PVR | [AE]; [ITS] |
| P6 | launched 30 Nov 2000 STS-97 (NASA table 30 Nov; shuttle lifted off 30 Nov 2000 US time), installed 2 Dec 2000 on top of Z1; relocated to P5 on 30 Oct 2007 (STS-120): demated EVA 2 (FD6), handed to shuttle arm FD7, installed FD8 | 34,994 lb = 15,874 kg; spec "Width 35 ft, Length 240 ft" (= SAW pair tip to tip), "Retracted 16 ft x 35 ft" (= 4.9 x 10.7 m launch envelope, which I take as truss-direction length: ESTIMATE) | arrays 2B, 4B, a PVR 44 x 12 x 7 ft (13.4 x 3.7 x 2.1 m), 7 panels, 14 kW rejection | [K120] "P6 Specifications ... Launched: STS-97 11/30/2000"; "P6 is presently ... attached to ... Z1"; [AE] |

| Whole-truss figure | Value | Source |
|---|---|---|
| Truss length | 310 ft (94 m) | [FF] "Truss Length: 310 feet (94 meters)" |
| Overall station length across arrays | 356 ft (109 m); text variants "108.5 m", "109 m (358 ft) across arrays by 51 m (module length from the forward end of PMA2 to the aft end of the SM)" | [FF]; [ITS] "108.5 meters (356 feet) in length across the extended solar arrays"; [RG10] |
| Array fore-aft span | 239 ft (73 m) "across both longitudinally aligned arrays" | [FF]; [SAW] "wingspan of 240 feet (73 meters)" |
| Pressurized module length | 218 ft (67 m) "along the major axis" (includes docked Progress at Zvezda aft) | [FF] |
| Sum check (my arithmetic) | 13.2 (S0) + 2 x (13.7 P1/S1 + 13.8 P3/P4 + 3.4 P5 + 10.7 P6) = 120 m, vs 94 m NASA, 109 m NASA. Does not close | ESTIMATE; the interfaces overlap or the P6 truss-direction length is shorter than 10.7 m. Use 94 m for the truss, treat segment lengths as +-10 percent |
| Count | 11 segments + Z1: 6 starboard, 5 port, 1 zenith | [ITS] "Starboard 'S' Truss segments: 6; Port 'P' segments: 5; Zenith 'Z' segments: 1" |

Segment centre positions along Y from the centreline (ESTIMATE from the above, cumulative; S0 half = 6.6 m): P1/S1 6.6 to 20.3; P3/P4 / S3/S4 20.3 to 34.1 (SARJ near the middle of this element, ~27 m, ESTIMATE; individual P3 vs P4 length NOT FOUND; SAW pair for P4/S4 at the outboard end ~34 m); P5/S5 34.1 to 37.5; P6/S6 37.5 to ~48 (outboard end, truncated by the 47 m half-length of NASA's 94 m).

## 5. Solar arrays

| Item | Value | Source |
|---|---|---|
| Wings | 8 SAWs, 4 pairs on P4, P6, S4, S6, each pair on its own beta gimbal; P4/S4 pairs rotate with the SARJ; P6/S6 are on P5/S5 so they rotate with the outboard element only via BGA | [UG15] truss labels "Solar Array Alpha Rotary Joint ... Beta Gimbal Assemblies ... Solar Array Wing"; [K115] SARJ rotates "P4 and P6 solar arrays" |
| SAW size | blankets "115 feet long and 38 feet wide" (35.1 x 11.6 m); each wing weighs "more than 2,400 pounds"; two blankets per wing on a central mast; mast 1296 in (32.9 m), 30.4 in square (search summary of an NTRS document, not opened) | [K117] (search-summary quote, verified in the PDF text by grep: "Each wing measures 115 feet by 38 feet"); [SAW] summary |
| Pair span | 240 ft (73 m) tip to tip along X | [SAW]; [K120] "Length: 240 ft" |
| Cells / power | "Each Solar Array Wing (SAW) has 2 blankets of 32,800 solar cells ... maximum of 31 kW at the beginning of its life, degrading to 26 kW after 15 years" | [RG10] |
| Install dates | P6 (2B, 4B): 30 Nov 2000 launch, deployed 3-4 Dec 2000 (first deployment; second wing stuck) and re-deployed on P5 31 Oct to 3 Nov 2007 (tear in 4B, repaired 3 Nov 2007); P4 (4A, 2A): 9-13 Sep 2006; S4 (1A, 3A): 11-14 Jun 2007; S6 (1B, 3B): Mar 2009 | [AE] dates; [K120] "The P6 solar array wings (2B/4B) were deployed ... a tear" (search summary); exact deployment days not pinned |
| SARJ | two, one in P3 and one in S3; "10.5 feet in diameter, over 2,500 pounds, 360 degrees once per ~90 minutes" | [K115]; SARJ size from search summary of NASA text |
| iROSA size | 60 ft x 20 ft (18.3 x 6.1 m), >20 kW each, "shade slightly over half of the length of the existing arrays", mounted at the base of the existing wings | NASA search summaries; [WP-ROSA] (WF) gave 1.6 m width for the unrolled DART demo, discard |
| iROSA install | 2B: 16 Jun 2021; 4B: 25 Jun 2021 (both P6); 3A: 3 Dec 2022 (S4); 4A: 22 Dec 2022 (P4); 1B: 9 Jun 2023 (S6); 1A: 15 Jun 2023 (S4); 2A/3B pair: 29 Oct and 5 Nov 2026 (Expedition 75, Menon, Kutryk) on P4 (2A) and S6 (3B). That is 8 iROSAs, one per wing/channel | [AE] ("Roll-Out Solar Arrays 2B/4B Installed on June 16 and 25, 2021"; "1A/1B June 9 and 15, 2023"; "2A/3B Installed on Oct. 29 and Nov. 5, 2026"); channel-to-truss mapping [WP-ROSA] (WF). NASA gives the 2A/3B launch as "Oct. 13, 2023", which is a typo on the page; real launch date NOT FOUND |
| Channel layout (supports the above) | P6: 2B, 4B (page text "Port-6 truss structure's 2B power channel"); P4: 2A, 4A; S4: 1A, 3A; S6: 1B, 3B | [AE] text + [WP-ROSA] (WF) |
| Russian arrays | Zarya: 2 wings, span 24.4 m, 28 m2 (retracted 2007). Zvezda: 2 wings, 29.7 m span. Zvezda wing area, retraction state: NOT FOUND | [UG15]; see section 1 |

## 6. Radiators

| Item | Value | Source |
|---|---|---|
| Main HRS | six large Heat Rejection Subsystem radiators total (three per side on S1 and P1; each beam carries 3 radiator panels, ~75 ft x 11 ft each = 22.9 x 3.4 m); the beam rotates on a Thermal Radiator Rotary Joint (TRRJ, 3.4 x 4.5 x 5.2 ft, 992 lb) | [UG15] "six large Heat Rejection Subsystem (HRS) radiators"; [BO-S1]; [K112] TRRJ "installed into the S1 and P1 truss segments before launch" |
| Count wording | NASA ITS page: radiators "delivered with the S1, S3, S6 and P1, P3 and P4 trusses": that lists both HRS (S1, P1) and PVR carriers (S3? P3?) loosely; PVRs actually ride on P4, S4, P6, S6 | [ITS]; [UG15] "a single independent PhotoVoltaic Thermal Control System (PVTCS) radiator for each of the four pairs of solar array wings" |
| PVR | 44 x 12 x 7 ft deployed (13.4 x 3.7 x 2.1 m), 1,633 lb, 7 panels, two flow paths, 14 kW | [K120]; [K117] same sentence |
| P6 early radiator | the P6 PVR deployed on Z1 in Dec 2000 (the "radiator panels deployed to support the early ISS") | [RG10] "P6 was mounted on top of Z1 and its solar arrays and radiator panels deployed to support the early ISS" |
| HRS orientation | extends from the truss; stowed folded against the beam, deployed roughly along the truss's -Z/aft side; exact angle NOT FOUND | not in opened text |

## 7. Robotics

| Item | Value | Source |
|---|---|---|
| Canadarm2 (SSRMS) | 17.6 m (57 ft) long, 0.36 m max diameter, 7 degrees of freedom, 1,497 kg; launched 19 Apr 2001 STS-100, installed 21 Apr 2001 (first on Destiny's PDGF) | [UG15]; [AE] "Apr 19 / Apr 21, 2001". Existing JSON: 1807 kg, 17 m |
| Dextre (SPDM) | 3.5 m (11.4 ft) tall, 0.88 m max diameter ("Max diameter .88 m"), 1,662 kg; launched 11 Mar 2008 STS-123, installed 18 Mar 2008; parks on Tranquility zenith port (modified) | [UG15]; [AE]; [UG15] Node 3 sheet |
| Mobile Base System | 5.7 x 4.5 x 2.9 m, 1,450 kg per [UG15] table; launched 5 Jun 2002 STS-111, installed 10 Jun 2002 on the Mobile Transporter; 4 grapple fixtures; rails run along the forward (+X) face of S0, S1 and P1 (STS-110 note: "rails on the truss' forward face") | [UG15] table (column layout noisy, mass cell uncertain); [AE]; [K110] "associated power and data umbilical reels and rails on the truss' forward face to provide a track for the MT". MT: 108 x 103 x 38 in [K110] (search summary) |
| Rail extent | MT worksites 1-8 reach out to P3/S3 area; S6/P6 reachable? NOT FOUND | [K115] worksite No. 4 at S0; "work site No. 8" |
| ERA | 11.3 m, 630 kg, on Nauka, see 1.6 | search summary |
| JEM RMS | main arm 9.9 m, small fine arm 1.9 m on the Kibo PM end cone | [UG15] |

## 8. Visiting-vehicle ports, as of late 2026

All eight ports occupied on 1 Dec 2025: "two SpaceX Dragons, Cygnus XL, JAXA's HTV-X1, two Soyuz, two Progress" [B-0112].
| Vehicle | Port | Source |
|---|---|---|
| Crew Dragon (Crew-13) | Harmony forward, docked 1 Oct 2026 19:05 EDT; the earlier Crew-12 left from Harmony "space-facing" (zenith) | search summary of NASA blog 2026-10-01 / 10-05 |
| Crew Dragon (Demo-2, May 2020) | Harmony forward (IDA-2) | NOT re-checked in an opened source; ESTIMATE |
| Cargo Dragon | Harmony zenith or forward (IDA ports); older Dragon 1: Harmony nadir via Canadarm2 | ESTIMATE, not confirmed in an opened source for 2026 |
| Starliner | Harmony forward, docked 6 Jun 2024 13:34 EDT (CFT, Wilmore and Williams); Starliner-1 (cargo only) planned Dec 2026/Jan 2027, port NOT FOUND | search summary of NASA / Boeing pages |
| Soyuz MS | Rassvet nadir (MS-28, 27 Nov 2025, 12:38 UTC) and Prichal (MS-27); Poisk and Zvezda aft also possible; TM-31 first used Zvezda aft (2 Nov 2000) | search summary NASA 2025-11-27 ("Soyuz MS-28 ... Earth-facing port of the Rassvet module"); search summary Wikipedia for TM-31 |
| Progress MS | Zvezda aft (Progress 93, 13 Sep 2025); Poisk (Progress 92, 5 Jul 2025); also Prichal ports | search summary NASA 2025-09-13 and 2025-07-05 |
| Cygnus XL | Unity nadir (17 Sep 2025 and reinstalled 1 Dec 2025 and Apr 2026; released 9 Oct 2026) | [B-0112]; [B-CYG-APR26]; [B-CYG-OCT26] |
| HTV-X1 | Harmony nadir, berthed 30 Oct 2025 11:10 UTC (captured 29 Oct 15:58 UTC) | search summary JAXA / Wikipedia |
| HTV (H-II) | Harmony nadir | [UG15] Node 2 sheet "On the nadir side, Node 2 provides a berthing port for the HTV" |
| Historic: Soyuz TM-31 (first crew) | Zvezda aft, then Zarya nadir (24 Feb 2001) | search summary; contradicts the existing code (Rassvet) |

## 9. Conflicts between sourced values and the existing code

Files read: src/lib/iss-proxy-model.ts (MODULE_BOXES, PMAS, truss, arrays, radiators, fleet), src/lib/iss-assembly-phases.ts, static/data/iss-modules.json.

1. **Truss length.** Code: S0 1.06, P1/S1 1.08, P3 1.08 + P4 1.08, P5 0.27, P6 1.44, centres to +-4.78, rail 12.2 units = 139 m. Sourced: truss 94 m (NASA), 109 m end to end. Cause: P3/P4 and S3/S4 are single 13.8 m elements and the code counts them as two segments each (Z extent about 1.4x too long). P6/S6 length 1.44 (18.3 m, from Wikipedia WF) also exceeds NASA's 35 ft retracted length.
2. **Z1 truss.** Code: Z1 "bridging Destiny top to S0" at x=0. Sourced: Z1 on Unity zenith (x of Unity, about -0.59 units), S0 on Destiny zenith.
3. **P6 relocation.** Code puts P6 at the outboard end from STS-97 (2000-12-01, id truss-p6). Sourced: P6 stood on Z1 above Unity from 2 Dec 2000 to 30 Oct 2007, then moved to P5. The assembly walker shows P6 arrays in the wrong place for 7 years. Assembly phases also has no P6-move event.
4. **iROSA pairing and dates** (iss-assembly-phases.ts): code says 2A+4A on 2021-06-25, 3A+4B on 2022-12-22, 1A+1B on 2023-06-15. Sourced: 2B+4B on 16 and 25 Jun 2021 (P6), 3A (3 Dec 2022) + 4A (22 Dec 2022), 1B (9 Jun 2023) + 1A (15 Jun 2023), and a fourth pair 2A+3B on 29 Oct and 5 Nov 2026. Code mounts 4 iROSAs, "user-locked" (one per anchor, fwd only) and collapses all of them onto truss-irosa-3. Sourced: 8 iROSAs, one per wing, 6 by mid-2023, 8 since Nov 2026; each 18.3 x 6.1 m. Code iROSA box 0.47 x 1.50 units = 6 x 19 m: size is right.
5. **SAW size.** Code wing 2.68 x 0.95 units = 34.0 x 12.1 m vs NASA 35.1 x 11.6 m. Within 3 percent.
6. **Solar-array anchors.** P6/S6 anchors at +-5.5 (70 m) and P4/S4 at +-3.77 (48 m): with NASA 94 m truss (47 m half) the outboard anchors cannot be at 70 m; P4 BGA about 34 m, P6 about 44 m (ESTIMATE).
7. **HRS radiators.** Code: one radiator per side, 1.8 x 0.85 units (22.9 x 10.8 m), 6 panels in series. Sourced: three panels per beam, each 22.9 x 3.4 m, six in total (3 per side), on S1 and P1. Orientation facing -X is unverified.
8. **BEAM / Bishop.** Code puts BEAM at Tranquility's outboard port end (-Z, z=-0.945) and has no Bishop. Sourced: BEAM on Tranquility aft (-X radial), Bishop on the outboard end, from 19 Dec 2020. BEAM dates 16 Apr 2016 vs JSON 8 Apr 2016 (that is launch).
9. **Leonardo.** Code places Leonardo on Tranquility forward at all dates (no Unity-nadir phase 2011 to May 2015). JSON launch date 2011-02-24 is right; port moved 27 May 2015.
10. **Cupola** is placed under Tranquility (y=-0.236) correct; code ignores its first placement on the outboard end (8-15 Feb 2010). Cupola sheet size: code 0.12 x 0.116 units = 1.5 x 1.5 m radius; NASA 1.5 m tall x 3 m dia. OK.
11. **Missing items.** No ELM-PS (on Kibo zenith since Jun 2008), no JEM-EF, no Z1 PMA-2 parking, no PMA-3 relocations in time (PMAS fixed at present positions; PMA-3 at Harmony zenith = correct for 2017+), no IDA-2/IDA-3, no Mobile Base System separately, no ERA, no Strela, no Bishop.
12. **Module positions along X** (units x 12.7): Zvezda -2.58, Zarya -1.53, PMA-1 -1.0, Unity -0.59, Destiny 0, Harmony +0.66, PMA-2 +1.02 -> station length aft end -3.09 to +1.10 = 4.19 units = 53.2 m vs NASA 51 m (PMA-2 forward end to Zvezda aft end). Fits within 4 percent.
13. **Module sizes in iss-modules.json vs NASA (all corrected to the NASA values on 2026-11-27; BEAM's launch date 8 Apr 2016 is CRS-8's launch and was right):** Zarya 12.6 m (NASA 12.99 m); Zvezda mass 19,105 (NASA 24,604; Wikipedia 20,320); Unity 11,612 (NASA 11,895), launch date given 1998-12-06 (NASA: launched 4 Dec, mated 6 Dec); Tranquility mass 7,998 kg (NASA 17,992 kg - JSON is wrong by 2.2x); Rassvet 4 m, 800 kg (NASA 6.0 m, 5,075 kg); Leonardo 8,200 kg (NASA 4,428 kg); Prichal 4 m, 3,560 kg (WP 4.91 m, 3,890 kg); Poisk 4.04 m (NASA 4.9 m); Pirs launch 2001-09-17 is the docking date (launch 14 Sep); Canadarm2 1,807 kg, 17 m, 2001-04-22 (NASA 1,497 kg, 17.6 m, launch 19 Apr / install 21 Apr); Harmony length 7.2 vs 6.7 m; BEAM launch listed 2016-04-08, mass 1,413 vs 1,360 kg. Poisk launch date 2009-11-10 correct.
14. **Visitor ports in code.** Starliner at "Harmony starboard" (that port is Columbus); sourced: Harmony forward, 6 Jun 2024 (and Crew Dragon uses forward/zenith). Soyuz at Rassvet nadir labeled as the TM-31 first arrival: TM-31 docked Zvezda aft in 2000 (Rassvet did not exist until 2010). Progress at Poisk: Progress M1-3 docked Zvezda aft 8 Aug 2000. Cygnus at Unity nadir: correct for 2025-26, but Orb-D1 (2013) berthed to Harmony nadir (NOT re-checked, memory only). The model has no Pirs (unrendered by design) and no Prichal-docked Soyuz.

## 10. Conflicts inside the sources
- Zarya mass 24,968 kg [UG15] vs 19,130 (JSON; Wikipedia launch mass 19,323 from memory). Probably propellant in the former.
- Zvezda mass 24,604 kg [UG15] vs 20,320 kg [WP-ZVE].
- Pirs launch 14 Sep [AE] vs 15 Sep [UG15]; undock date 23 Jul (WF reading of AE) vs 26 Jul [WP].
- P1/S1 mass 12,477/12,572 kg [K113 pounds converted] vs 14,003/14,124 [WP-ITS WF]. NASA kit preferred.
- 109 m "wingspan" [FF] vs 94 m truss [FF] vs 108.5 m [ITS, RG10]: three labels for different things.
- Cupola first port: "end port", "Node 3 port CBM", "forward end" in the same press kit.
- PMA-3 Aug 2007 "moved to the nadir hatch of Unity" [K120] vs the 2015 Reference text "Unity Nadir port" at launch: the 2001 to 2007 location is unexplained.
- NASA AE iROSA 2A/3B "Launched on Oct. 13, 2023" vs "Installed Oct 29 and Nov 5, 2026": typo.
- Starliner CFT docking date in search summary: 6 Jun 2024 (vs "June 13" in one snippet).

## NOT FOUND (not covered)
- Positions of docking port centres in metres from the Unity or Destiny centreline (CBM gaps, PMA lengths included): only lengths; the chain sum matches NASA's 51 m to about 4 percent.
- P3 vs P4 and S3 vs S4 individual lengths; S6 and P6 truss-direction length; BGA and SARJ positions in metres; SARJ axial position.
- ERA mount point on Nauka and its reach envelope; Strela boom length and positions; Zvezda array area/retraction; exact date of Zarya array retraction.
- IDA-2 date and dimensions, IDA-3 dimensions (IDA-2 date came from memory), Bishop overall envelope, JEM-EF direction, PMA-3 location 2001-2007, date PMA-3 left Harmony zenith for Node 3 beyond "FD9 of STS-130".
- Which Prichal port faces which direction; where Progress 92/93 are docked in Nov 2026 (only 2025 data); whether Starliner-1 has flown or which port; Dragon cargo port for 2026; whether Unity nadir has another Cygnus after Oct 2026.
- Dates of the STS-92/-97 first P6 deployments to the day, S6 (STS-119) install day (AE lists only launch 15 Mar 2009).
- No opened ESA, JAXA, Roscosmos or RussianSpaceWeb page gave data (ESA ERA page was 404, RussianSpaceWeb not opened). JAXA HTV-X1 and Soyuz MS-28 claims come from search summaries.
- Reference Guide 2015 itself (only the 2015 Utilization Guide and the 2010 Reference Guide were opened).

## Science review corrections (2026-11-27)

An independent science review (FIX-THEN-SHIP, three blockers) replaced the NOT FOUND / memory values above; the model and `iss-geometry.ts` carry these:

- PMA-3: Unity nadir from STS-92 (Oct 2000); Unity port from STS-102 (Mar 2001); Unity nadir 30 Aug 2007; Unity port 7 Aug 2009 (ESA, De Winne flies the station's robotic arm); Harmony zenith 25 Jan 2010 (space.com 4295; collectSPACE PMA-3); Tranquility port 16 Feb 2010; Harmony zenith 26 Mar 2017.
- Zarya's arrays: retracted 28-29 Sep 2007 (space.com 4420); the model furls them from 29 Sep 2007.
- Ports on 1 Dec 2025: CRS-33 (Cargo Dragon) on Harmony forward, Crew-11 on Harmony zenith; the page's two Dragons are placed so.
- Starliner CFT undocked 6 Sep 2024, 22:04 UTC (not 7 Sep); Crew-8 relocated to the zenith port on 2 May 2024; Crew-9 docked forward 29 Sep 2024.
- S6 installed 19 Mar 2009; STS-97 launched 30 Nov 2000 (US time); S3/S4 13.7 m (13.656), P3/P4 13.8 m; Cygnus 2013 flew for Orbital Sciences; ELM-PS moved 6 Jun 2008 US time (7 Jun JST); Bishop berthed 18 Dec US / 19 Dec UTC 2020; Progress M1-3 docked to Zvezda, not Zarya.
- Sizes (second check, 2026-11-27): NASA ISS ATCS overview (nasa.gov/wp-content/uploads/2021/02/473486main_iss_atcs_overview.pdf, (PDF)): "The PVR ... when deployed measures 10.24 feet (3.12 meters) by 44.62 feet (13.6 meters)", seven panels; the P6 EEATCS radiators the same size; "Each Radiator ORU measures 76.4 feet (23.3 meters) by 11.2 feet (3.4 meters)", eight panels, three per radiator beam. The model now draws the PVR 13.6 by 3.12 m (was 13.4 by 3.7) and the HRS radiators 23.3 m (was 22.9). Wings: NASA facts page "239 feet across both longitudinally aligned arrays (73 meters)"; 115 by 38 ft per wing (search summary). iROSA 60 by 20 ft (search summary of NASA coverage).
- Still not verified from a primary page: the 51 m PMA-2 to Zvezda length (only a search summary; NASA's facts page gives "Pressurized Module Length: 218 feet ... (67 meters)", measured differently and not resolved).

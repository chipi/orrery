# Gemini entry targets per flight: search of 2026-12-27

A research agent's report for item 8 (owner: research each Gemini flight's landing point before building),
kept as found. Values marked OCR want checking against the page image before use.


Research done 2026-12-27, web only. No repo file touched. Working copies of the PDFs and OCR text are in
`(a local folder, not kept)` (g4, g5, g7, g8, g10, g12, g67, i76789, i76630, sum).
Where a number is marked "image-checked", I rendered the PDF page and read the number off the page image,
not the OCR. Everything else is OCR text, check page image before using.

## Headline findings (read these first)

1. **The documented guidance is not "bank 0 until 1 ft/s2".** In the rolling-reentry logic flown on Gemini VIII, X, XI, XII the
   sequence in the mission reports is: from retrofire to 400,000 ft a 10 deg bank toward the south ("as planned"); from 400K ft to
   "guidance initiate" a fixed backup bank (52 deg G8, 45 deg G10 and G12) toward the south; at 1.0 ft/s2 (0.03 g, density-altitude factor
   about 8.7) the computer starts computing bank commands to null downrange/crossrange; guidance terminates at density-altitude factor
   about 4.0 to 4.6 (80K ft). Gemini VII (constant-bank logic) flew 0 deg bank retrofire to 400K, then the computer commanded 60 deg
   right at 400K. Details in each section. SP-138 describes Gemini II as the flight that rolled continuously from 0.05 g to 80K ft.
2. **Per-flight landing targets and actual landing points exist for all of III (partial), IV, V, VI-A, VII, VIII, X, XII** (table below).
   Gemini IX-A and XI have only SP-138 miss distances (their mission reports were not found online).
3. **Entry-interface states (400,000 ft: time, radius, inertial velocity, flight-path angle, lat/lon, heading, bank command)** are
   tabulated for **VI-A, VII, VIII, X** (image-checked). XII has the retrofire ECI state and lat/lon of retrofire, guidance
   initiation, termination and drogue deploy, but no 400K state table. IV, III: not found.
4. **Gemini III, IV and V did not fly closed-loop guidance as designed** (III: computer shown but lift-to-drag was 35% lower than
   modeled; IV: computer dead, open-loop rolling; V: invalid navigation update, 89 nmi short). Calibrating g or range against
   those three tests the model against off-nominal flights.
5. **Two sources disagree on Gemini VIII's miss**: SP-138 says the computer put it 1.4 nmi from target at drogue deploy; the TRW
   trajectory reconstruction (MSC-G-R-66-4 Supp. 4) puts the reconstructed touchdown about 5.5 nmi crossrange left, 2.7 nmi short; the ship
   pickup was 6.2 nmi left / 5.3 short. Use the planned point from the mission report either way.

## Summary table

| Flight | Planned landing | Actual landing | Miss (nmi) | Peak g (planned / tracking / telemetry) | Guidance mode flown |
|---|---|---|---|---|---|
| III | not found (mission report not online) | not found (mission report); NASA SP-4203 narrative only | 60 (SP-138) | not found | backup-bank plan, lift-to-drag 35% lower than modeled |
| IV | 27 29 N, 73 25 W (Table 4-II); also 27 29 N, 73 21 W (recovery section, preliminary) | 27 44 N, 74 14 W (final) | 44 (SP-138) | 6.8 / 7.7 final / not stated | open-loop zero-lift rolling, computer dead |
| V | 29 43 N, 68 00 W | 29 47 N, 69 45 W (final) | 89-91 short | 4.9 / 6.4 / 7.1 | constant-bank logic, invalid nav update, crew modulated bank |
| VI-A | target 23.61 N, 67.83 W (TRW) | IGS 23.70 N, 67.74 W; ship 23.375 N, 67.875 W | 7.3 (IGS) / 14.3 (ship) | not found | constant-bank logic, crew used range-error display |
| VII | 25 23 N, 70 00 W | 25 25.1 N, 70 06.7 W (Grand Turk radar) | 6.4 short | 4.7 / 4.5 / 4.5 (crew: 3.9) | constant-bank logic, flown manually from range-error needles |
| VIII | 25 15 N, 136 00 E | IGS 25 12 N, 136 05 E; ship pickup 25 22 N, 135 56 E | 1.4 (SP-138); see headline 5 | 5.06 / 5.34 / 5.41 | rolling logic, crew manually flew computer bank commands |
| IX-A | not found | not found | 0.3 (SP-138) | not found | rolling logic, manual |
| X | 26 43 N, 72 00 W | 26 45 N, 71 57 W (ship); IGS 26 42 N, 72 02 W | 3.4 (SP-138) | 6.4 / 6.1 / 5.5 | rolling logic, crew manually flew computer bank commands |
| XI | not found | NASA mission page: 24.25 N, 70.00 W (second-hand) | 2.65 (SP-138) | not found | rolling logic, automatic |
| XII | 24 35 N, 70 00 W (target point 24 33.9 N, 69 56.0 W per recovery section) | 24 35 N, 69 57 W radar; 24 36.4 N, 69 56.2 W ship | 2.6 radar, 3.8 recovery | 6.3 / 6.4 / 6.2 | rolling logic, automatic |

---

## Source documents opened (all fetched with curl this session, text via pdftotext)

- **SP-138**: NASA SP-138 "Gemini Summary Conference", NASA, Feb 1967 (published 1967). Paper 13 "Controlled Reentry". NTRS
  https://ntrs.nasa.gov/api/citations/19680005472/downloads/19680005472.pdf (135 MB, OCR text only; too big to render page images).
  Table 13-I on printed p.163 (PDF page 168), flight text printed pp.163-166 (PDF pp.168-171).
- **G4 report**: Gemini Program Mission Report Gemini IV, MSC-G-R-65-3, NASA MSC, June 1965.
  https://ntrs.nasa.gov/api/citations/19670095754/downloads/19670095754.pdf
- **G5 report**: Gemini Program Mission Report Gemini V, NASA MSC, Aug/Oct 1965 per cover text (report number not read from OCR).
  https://www.ibiblio.org/apollo/Documents/Gemini5MissionReport.pdf
- **G6 IBM recon**: "GT-7/6 Re-entry Mission Reconstruction Report", IBM Federal Systems Division no. 66-554-0040, 15 March 1966, by J. B. MacPherson; bound as Supplemental Report 5 to Gemini Program Mission Report Gemini VI-A (MSC-G-R-66-2), Sept 1967.
  https://www.ibiblio.org/apollo/Documents/Gemini-6-7-PostFlightReports.pdf (IBM report is PDF page 61 region, printed p.2 of that report).
- **G6 TRW**: TRW Note 66 FMT-230 "Gemini 6 Inertial Guidance System Evaluation and Trajectory Reconstruction", 30 June 1966, NAS 9-4810; Supplemental Report 4 to MSC-G-R-66-2.
  https://ibiblio.org/apollo/Documents/19790076789_1979076789.pdf (same as NASA-CR-89226 per the cover stamp).
- **G7 report**: Gemini Program Mission Report Gemini VII, MSC-G-R-66-1, January 1966, changed 12 Oct 1966 (NASA TM X-62892).
  https://www.ibiblio.org/apollo/Documents/Gemini7MissionReport.pdf
- **G8 report**: Gemini Program Mission Report Gemini VIII, MSC-G-R-66-4, MSC, 1966. The nasa.gov URL
  `https://www.nasa.gov/wp-content/uploads/static/history/alsj/43455667-Gemini-Program-Mission-Report-Gemini-Viii.pdf` now returns 404; I read the
  Wayback copy `https://web.archive.org/web/20250202115059if_/https://www.nasa.gov/wp-content/uploads/static/history/alsj/43455667-Gemini-Program-Mission-Report-Gemini-Viii.pdf`.
- **G8 TRW**: TRW Note 66 FMT-224 "Gemini 8 Inertial Guidance System Evaluation and Trajectory Reconstruction", 30 June 1966; Supplemental Report 4 to MSC-G-R-66-4.
  https://www.ibiblio.org/apollo/Documents/19790076630_1979076630.pdf
- **G10 report**: Gemini Program Mission Report Gemini X, MSC-G-R-66-7, August 1966.
  https://ntrs.nasa.gov/api/citations/19750067644/downloads/19750067644.pdf
- **G12 report**: Gemini Program Mission Report Gemini XII, MSC-G-R-67-1, January 1967.
  https://www.ibiblio.org/apollo/Documents/Gemini12MissionReport.pdf

---

## Gemini III (23 Mar 1965)

Mission report (MSC-G-R-65-2) not found online (only its Supplemental Report 5, an air-to-ground transcript). Only SP-138 data.

| Item | Value | Source |
|---|---|---|
| Entry state | not found | |
| Planned landing | not found | |
| Actual landing | not found in a primary source | |
| Miss | 60 nmi from target | SP-138 Table 13-I, printed p.163 (PDF 168), OCR: "III .... 60 ... .8 ... Lift-drag reduction" |
| Peak g | not found | |
| Mode | planned: fly backup bank to null both errors; lift-to-drag fell about 35% so target was at edge of envelope | SP-138 printed p.163 |

Quotes (SP-138 printed pp.163-164, OCR, garbled spacing fixed): "The combined retrofire and preretrofire maneuver resulted in a footprint
shift of 48 nautical miles. The retrofire maneuver accounted for 24.9 nautical miles of this shift." ... "The planned guidance
technique was to fly the backup bank angle, which would simultaneously null the crossrange and downrange errors." ... "Gemini III spacecraft experienced
a decrease of approximately 35 percent in the lift-to-drag ratio, resulting in a loss of approximately 160 nautical miles in the downrange maneuver capability."
... "the spacecraft landed 60 nautical miles from the target. Postflight analysis indicated that if the crew had followed the commands generated by the spacecraft computer
during the entire reentry, a miss distance of approximately 3 nautical miles would have occurred. Navigation accuracy on this mission was 0.8 nautical mile."
The report states a pre-retrofire OAMS maneuver completed 12 min before retrofire gave a vacuum perigee of 45 nmi.

## Gemini IV (3-7 Jun 1965) - rolling zero-lift, computer dead (confirmed)

| Item | Value | Source |
|---|---|---|
| Retrofire | 97:40:02 planned, 97:40:01 actual g.e.t. (OAMS pre-retrofire burn 97:28:02, 2 min 41 s) | MSC-G-R-65-3 Table 4-I, PDF p.91 (OCR) |
| Entry interface state | not found (full lift held to 97:42:52.5 g.e.t. at "approximate altitude of 400 000 feet", then roll rate established) | sect. 5.1.5.2 and 5.1.x, PDF p.134 |
| Planned landing | 27 29 N, 73 25 W (Table 4-II, "Planned") ; 27 29 N, 73 21 W (Table 4-II "Preliminary", and sect. 6.3.1 "planned for 27 29' N., 73 21' W") | Table 4-II printed p.4-14, PDF 92, image-checked; sect. 6.3.1 PDF p.246 OCR |
| Actual landing | 27 44 N, 74 14 W (final); ship reported 27 44 N, 74 14 W | Table 4-II image-checked |
| Miss | 44 nmi (SP-138); report: "50 nautical miles short of the landing point predicted with preliminary solution" | SP-138 Table 13-I; report sect. 4.3.1.4, printed p.4-11/4-12, PDF 89 |
| Peak g | Reentry deceleration 6.8 planned / 7.8 preliminary / 7.7 final | Table 4-II, image-checked |
| Mode | open-loop zero-lift rolling | below |

Quotes: "After the onboard computer was no longer operating, the decision was made to fly a zero lift reentry by rolling the spacecraft at 15 deg/sec instead of
using the closed-loop reentry guidance described in reference 5." (sect. 4.3.1.4, printed p.4-10/4-11, PDF p.88-89). "Closed-loop guidance was not performed, and an open-loop
zero-lift reentry technique was used. After retrofire a full-lift attitude was held until 97:42:52.5 g.e.t. at an approximate altitude of 400 000 feet, at which time a roll rate was established."
(sect. 5.1.5.2.2, PDF p.134). Planned roll rate was 15 deg/s but the roll-rate gyro was off, so roll rate built to 6.5 deg/s then up to about 23 deg/s (SP-138 says
max 60 deg/s) ("the roll rate to build to a maximum of 60 deg/sec" SP-138 printed p.164). Retrofire 1 s early, retrofire pitch attitude 31 deg vs 30 planned, OAMS thrust 4.5% high; each contributed to the
landing dispersion. The report states the reconstructed peak deceleration "agreed within 0.05g of the onboard telemetered deceleration". Blackout 97:44:59 to 97:49:14.
Confirmed: Gemini IV flew a rolling entry because of the computer failure (IGS), not a design choice.

## Gemini V (21-29 Aug 1965) (extra)

| Item | Value | Source |
|---|---|---|
| Planned landing | 29 43 N, 68 00 W | MSC Gemini V report Table 4.3-I, printed p.4-19, PDF 80, image-checked |
| Actual landing | final 29 47 N, 69 45 W (preliminary 29 58 N, 69 39 W) | same |
| Miss | "89 nautical miles short of the predicted landing point"; SP-138: 91 | report sect. 4.3.1.3 PDF p.78; SP-138 |
| Peak g | 4.9 planned (tracking) / 6.5 prelim / 6.4 final (tracking) / 7.1 (telemetry) | same table |
| Mode | constant-bank logic; erroneous computer navigation (range angle error 7.9 deg, 474 nmi), crew modulated lift from range-error display | SP-138 printed p.164 |

## Gemini VI-A (15-16 Dec 1965)

Main report (MSC-G-R-66-2) not found online; I read two of its supplemental reports.

| Item | Value | Source |
|---|---|---|
| Retrofire state (ECI, TRW postflight) | X 11,563,563 ft; Y 18,416,701; Z 2,254,076; Xdot -19,616.15 ft/s; Ydot 10,798.67; Zdot 12,004.50; "t = 12:14:53:24 from zero hour GMT day of Gemini 7 launch" (IGS/RTCC vector: 11,564,700; 18,416,400; 2,253,900; -19,615.2; 10,799.7; 12,004.2) | TRW Note 66 FMT-230, Table 8, printed p.3-1, PDF 35, image-checked. The time string is as printed; it is odd (probably day 12 of December, 14:53:24 GMT, so retrofire GMT date/time to check against the main report). |
| Entry state at 400K, telemetry (T/M) | r 21,307,736 ft; V 24,389.179 ft/s; gamma -1.422 deg; lat 28.822 deg; lon 260.481 deg (east-positive); heading psi 92.242 deg; TE = 92170.375 s. Reconstruction (R/C): 21,307,952; 24,388.816; -1.421; 28.822; 260.479; 92.241 | IBM GT-7/6 Re-entry Reconstruction Report, Tables I-II, printed p.2, image-checked. Table says data "terminates below an altitude of 400,000 feet", so these are the last point before 400K ft. Column headings (r_s, V_E, gamma, phi, theta_E, psi_E) are my reading of the symbols; reference of TE not stated on that page. |
| Planned landing (target) | 23.61 N, 67.83 W | TRW Table 9, printed p.3-2, PDF 36, image-checked |
| Actual landing | IGS 23.70 N, 67.74 W (7.3 nmi from target); ship 23.375 N, 67.875 W (14.3 nmi); TRW argues IGS is probably more correct | same |
| Miss | 7 nmi (SP-138; "No radar below 180 000 ft"); footprint shift 22 nmi (0.6% high retro) | SP-138 Table 13-I and printed p.164 |
| Peak g | not found | |
| Mode | constant-bank logic (SP-138); telemetry lost during reentry (tape recorder failed), so no bank history. | TRW p.3-1 |

## Gemini VII (4-18 Dec 1965) - manual closed-loop on computer displays (confirmed)

| Item | Value | Source |
|---|---|---|
| Retrofire | initiation 329:58:04 g.e.t. planned and actual (footprint shift about 41 nmi from retro 0.54% high) | Table 4.3-III? sequence of events PDF p.~90 (OCR), sect. 5.1.5.1.3 PDF p.139 |
| Entry state at 400K (telemetry / MAC / IBM) | time 330:19:38.36 g.e.t.; radius 21,301,316 / 21,301,460 / 21,002,982 ft (the IBM cell is printed 21 002 982, a misprint, see note below); velocity 24,407.805 ft/s; gamma -1.392 deg; heading 88.1 deg; lat 28.848 deg; lon 256.876 deg E; bank command -60 deg; range to target 1,776.4 nmi; crossrange error 0.634 nmi | Table 5.1.5-VIII, printed p.5-36, PDF 154, image-checked. Velocity cells 24 407.805 / 24 407.134 / 24 407.896. |
| Guidance termination | 330:28:45.48 g.e.t., lat 25.298 N, lon 289.800 E (70.2 W), density-altitude factor 4.59927 | same table |
| Planned landing | 25 23 N, 70 00 W | Table 4.3-I (concluded), printed p.4-22, PDF 100, image-checked |
| Actual landing | final 25 25.1 N, 70 06.7 W (Grand Turk radar); preliminary 25 22 N, 70 00 W (recovery ship) | same |
| Miss | 6.4 nmi short (report sect. 5.1.5.1.3 and 4.3.1.3); reconstruction with computer commands: 2.4 nmi | PDF 140 / 97, image-checked (PDF 140) |
| Peak g | 4.7 planned / 4.5 tracking / 4.5 telemetry; crew reported 3.9 g maximum ("compared to 4.5g obtained with both the simulated reentry trajectory and the real-time telemetry") | Table 4.3-I image-checked; sect. 4.3.1.3 PDF p.97 OCR |
| Mode | constant-bank logic with 0 deg bank retrofire to 400K, "At 330:19:36.22 g.e.t., the computer called for a 60 deg right bank angle"; the crew flew the cross-range and down-range error needles and "reversed bank four or five times", "reentry was accomplished at about 35 deg roll" (crew report; 4 deg c.g. bias, equivalent 39 deg lift vector); simulated reentry used bank/reverse bank 48.8 deg; planned trajectory assumed a 53 deg bank lifting reentry (Math Flow 6) | sect. 5.1.5.1.3, printed p.5-22 (PDF 140, image-checked); sect 4.3.1.3 PDF p.97 |

Note on the radius cell: the image shows IBM column 21 002 982 in both blocks; the 400K-block value cannot be right for a 400K ft entry (would be 3 million ft lower), so treat the IBM column radius at 400K as a misprint in the report and use 21,301,316 ft (telemetry).

## Gemini VIII (16 Mar 1966) - emergency early entry, but computer-guided (not ballistic)

Confirmed: Gemini VIII flew a normal lifting, computer-guided reentry (crew manually flew the computer's bank commands) into secondary area 7-3 on revolution 7. It was an emergency early termination, not a rolling/zero-lift entry.

| Item | Value | Source |
|---|---|---|
| Retrofire | 10:04:47 g.e.t. ("initiated exactly on time"); TRW ECI vector at retrofire: X 10,131,910 ft; Y 19,393,020; Z -338,502; Xdot -19,609.7 ft/s; Ydot 10,461.0; Zdot 12,259.7 (IGS/RTCC vector 10,094,700; 19,407,000; -317,700; -19,638.0; 10,417.8; 12,259.8); time printed "T i m e = 1 2 4 5 m 4 9 s from 0 day of launch" (OCR garble; consistent with 02:45:49 GMT 17 Mar = 10:04:47 g.e.t. after launch 16:41:02 GMT, my derivation, not quoted) | report sect. 1 summary PDF p.35; TRW Supp.4 Table 3-3, PDF 10 region (OCR, check page image) |
| Entry state at 400K (telemetry / MAC / IBM) | time in mode 1643.7 s; radius 21,300,862.0 / 21,302,957.0 / 21,301,040.0 ft; velocity 24,411.87 / 24,410.11 / 24,411.44 ft/s; gamma -1.361 / -1.356 / -1.361 deg; heading 88.56 deg; lon 102.99 deg (east-positive: 1,772 nmi from target at 136 E); lat 28.82 N; range to target 1772.59 nmi; crossrange 7.73 nmi; bank command 0.0 | Table 5.1.5-VIII printed p.5-40, PDF 184, image-checked |
| 400K time | computer commanded 0 deg bank at 10:26:53.239 g.e.t.; guidance initiate (1.0 ft/s2, density-altitude factor 8.0237 OCR) at 10:29:58.5; crew began flying computer bank at 10:31:02.91; guidance termination 10:35:50.392, density-altitude factor 4.609 | sect. 5.1.5.2.3 printed pp.5-24, PDF 168 |
| Guidance termination state | r 20,973,800 ft; V 1,918.38 ft/s; gamma -32.996 deg; lat 25.08 N; lon 136.00 E; range to target 1.39 nmi; bank command -90.0 | Table 5.1.5-VIII |
| Planned landing | 25 15 N, 136 00 E | Table 4.3-I printed p.4-23, PDF 109, image-checked |
| Actual landing | ship pickup 25 22 N, 135 56 E; IGS coordinates in onboard computer 25 12 N, 136 05 E | same |
| Miss | "landing point achieved was less than 7 nautical miles from that planned" (report summary); SP-138 1.4 nmi (computer at drogue); TRW recon: crossrange +5.5 / downrange -2.7 nmi, ship pickup 6.2 left, 5.3 short | report p.1-?, SP-138, TRW Table 3-1 (OCR, TRW p.3-3) |
| Peak g | 5.06 planned (ephemeris) / 5.34 (ephemeris, preliminary and final) / 5.41 telemetry; pilot report "very little lift was available after the peak acceleration of 6g" | Table 4.3-I image-checked; pilot's report sect. 7, PDF p.437 |
| Mode | rolling-reentry logic: 10 deg south bank retro to 400K, backup bank 52 deg left ("toward the south") 400K to guidance initiate; downrange error 90 nmi at guidance initiate vs ground prediction 77 +/- 50; crew then flew computer bank commands (15 deg/s roll rate commanded, achieved 8-12 deg/s) | sect. 5.1.5.2.3 PDF 168; pilot report sect. 7 PDF 437 (OCR) |

Reentry bank angle from onboard charts: 52 deg left (retro velocity increments 292 aft, 0 left/right, 11x down) (OCR sect. 7, PDF p.436-437). Planned trajectory assumed "a 55-degree contour-line bank-angle reentry according to Math Flow 7" (sect. 4.3.1.3, printed p.4-19/4-20, OCR).

## Gemini IX-A (3-6 Jun 1966) (extra)

Mission report (MSC-G-R-66-6) not found. SP-138 only: miss "0.3" in Table 13-I (text: "landed 0.38 nautical mile from the target"; footprint shift 55 nmi from retro 1.06% high and a 2.3 deg pitch error; crew manually flew computer bank commands; navigation accuracy 2.2 nmi). No planned/actual coordinates, no peak g, no entry state.

## Gemini X (18-21 Jul 1966) (extra)

| Item | Value | Source |
|---|---|---|
| Retrofire | 70:10:25 g.e.t. = 20:30:51 G.m.t., on time; true anomaly 240.4 deg; IVI 303 aft, 5 right, 119 down; footprint shift about 14 nmi | MSC-G-R-66-7 sect. 6.1.4 PDF 350 (OCR); sect. 5.1.5.2.5 PDF 172 |
| Retrofire position | lon 177.17 (east), lat -1.91 (Radar/BET and IGS 177.15, -1.90) | Table 5.1.5-XVII(a), printed p.5-53, PDF 197, image-checked; east/west sign convention unlabeled, 400K row uses -101.60 for west |
| Entry state at 400K (telemetry / MAC / IBM) | time in mode 2,634.869 s; radius 21,299,264 / 21,299,916 / 21,300,294 ft; velocity 24,498.9 / 24,498.3 / 24,498.0 ft/s; gamma -1.719 / -1.718 / -1.718 deg; heading 87.34 deg; lon 259.66 / 259.65 / 259.63 E; lat 28.75; range to target 1507.5 nmi; crossrange 1.13 nmi; bank command 0.0 | Table 5.1.5-XVI printed p.5-52, PDF 196, image-checked |
| 400K time | computer commanded 0 deg at 70:32:46.7 g.e.t. (1325.7 s after retrofire); guidance initiate (1.0 ft/s2, density-alt factor 8.73971) at 70:34:55.6; crew started flying computer bank at 70:35:36; termination 70:40:39, density-alt factor 4.625 | sect. 5.1.5.2.5 printed pp.5-28/5-29, PDF 172-173 |
| Planned landing | 26 43 N, 72 00 W | Table 4-V printed p.4-17, PDF 96, image-checked |
| Actual landing | ship (U.S.S. Guadalcanal) 26 45 N, 71 57 W; IGS at drogue deploy 26 42 N, 72 02 W | same |
| Miss | 3.4 nmi (SP-138); IGS 2.3 nmi south-southeast of target at guidance termination, radar about 2.5 nmi north (OCR) | SP-138 Table 13-I, report PDF 173 |
| Peak g | 6.4 planned / 6.1 tracking / 5.5 telemetry | Table 4-V image-checked |
| Mode | rolling logic: 10 deg south bank to 400K; backup 45 deg toward south (ground update; onboard computed 28 deg left bank with reverse at T_R+27:36 vs ground 45 deg left, T_R+27:38) to guidance initiate; crew flew computer-commanded bank, mostly at or near full lift, reversal near 120K ft (90 deg bank to fix 2.25 nmi crossrange error) | sect. 5.1.5.2.5 PDF 172; pilot report PDF 420 (OCR) |

## Gemini XI (12-15 Sep 1966) (extra)

Mission report not found. SP-138: "the first to use the automatic mode ... landed 2.65 nautical miles from the planned target with a navigation accuracy of 4 nautical miles"; rolling-reentry logic. No coordinates, peak g, or entry state from a primary source. Second-hand lead below for the landing coordinates.

## Gemini XII (11-15 Nov 1966) - automatic closed-loop (confirmed)

| Item | Value | Source |
|---|---|---|
| Retrofire | initiation 93:59:58 g.e.t. planned and actual (over Canton Island; velocities 302.4 ft/s aft, 115.3 down per Table); landing 94:34:30 g.e.t. = 19:21:05 G.m.t. 15 Nov 1966, so retrofire about 18:46:33 G.m.t. (my arithmetic, not quoted) | Table 4-I PDF ~86; sect. 6.1.4 PDF 364 (OCR) |
| Retrofire position and ECI state | lon -177.646 (planned), -177.588 (radar BET), lat 5.367 / 5.402 N; ECI at retrofire (BET TRW): X -6,193,335.4 ft; Y 20,609,907; Z 2,042,140.3; Vx -20,768.3 ft/s; Vy -8,223.7; Vz 12,026.7. IGS (RTCC): -6,997,200; 20,608,200; 2,043,600; -20,767.2; -8,228.1; 12,026.4 | Table 5.1.5-VII (a),(b), printed p.5-35, PDF 177, image-checked |
| 400K | "400K feet occurred at 20 minutes 14 seconds after retrofire, six seconds later than predicted"; computer commanded 0 deg bank at 94:20:12 g.e.t. | sect. 6.1.4 PDF p.364; sect. 5.1.5.2.3 PDF 156 (OCR) |
| Entry state at 400K | not tabulated (no table 5.1.5-VIII-type comparison found) | |
| Guidance initiate | 1.0 ft/s2 = 0.03 g at 94:22:50 g.e.t. (density-altitude factor 8.73289), lon -87.319 planned / -87.704 radar, lat 28.069 / 28.118 | PDF 156; Table 5.1.5-VII |
| Guidance termination | 94:28:24 g.e.t., density-altitude factor 4.025; lon -70.050 planned / -70.023 radar / -70.009 IGS; lat 24.598 / 24.621 / 24.579; at termination IGS position 0.54 nmi SE of planned point; radar 70 01.4 W, 24 37.3 N | PDF 156; Table 5.1.5-VII |
| Drogue deploy | lon -70.000 planned, -69.952 radar; lat 24.583, 24.591 | Table 5.1.5-VII |
| Planned landing | 24 35 N, 70 00 W (area 60-1A); recovery ship positioned at 24 33.9 N, 69 56.0 W "near the selected target point" | Table 4.3-I printed p.4-21, PDF 97, image-checked; sect. 6.3, PDF 364 |
| Actual landing | radar best estimate 24 35 N, 69 57 W; ship determination 24 37 N, 69 56 W; "landing occurred at 19:21:05 G.m.t. ... at 24 degrees 36.4 minutes north latitude and 69 degrees 56.2 minutes west longitude, 3.8 nautical miles from the target point"; retrieval at 24 35.2 N, 69 56.2 W | same |
| Miss | 2.6 nmi (radar), 3.8 nmi (recovery); "total miss distance of 5.4 nautical miles" was the final RTCC predicted point vs planned in real time; at final telemetry loss errors 2.9 nmi downrange, 1.6 nmi crossrange left | PDF 353 |
| Peak g | planned 6.3 (tracking); actual 6.4 (tracking) / 6.2 (telemetry) | Table 4.3-I image-checked |
| Mode | automatic. Sequence verbatim: "From retrofire to an altitude of 400K feet, a 10-degree bank angle toward the south was flown as planned. At 94:20:12 g.e.t., the computer commanded a zero-degree bank angle. ... From 400K feet until guidance initiate, the backup angle of 45 degrees toward the south was flown as planned. At 94:22:50 g.e.t., the spacecraft acceleration passed through a level of 1.0 ft/sec2 or 0.03g ... and the computer began to calculate the bank-angle commands." Control system held commanded bank within 2 deg automatically. Footprint shift from retrofire 22.2 nmi. | sect. 5.1.5.2.3 printed p.5-14/5-15, PDF 156 |

---

## Second-hand leads (not used as values)

- NASA SP-4203 "On the Shoulders of Titans", ch.10 (NASA History): Gemini 3 "showed that she would miss her planned landing point by more than 69 kilometers" and landed "about 84 kilometers short". https://www.nasa.gov/wp-content/uploads/static/history/SP-4203/ch10-5.htm (read via curl). Differs from SP-138's 60 nmi (111 km).
- KSC history page for Gemini 3 (per search snippet only, not opened for the number): 111.1 km (60 nmi) short. https://science.ksc.nasa.gov/history/gemini/gemini-3/gemini-3.html
- NASA Gemini VIII mission page (search snippet): splashdown 25.22 N, 136.00 E, 2 km from target; ALSJ page https://www.nasa.gov/wp-content/uploads/static/history/alsj/alsj-GeminiVIII.html (not opened). Does not match the report's 25 22 N, 135 56 E ship pickup and 1.4/5.5 nmi figures exactly.
- NASA Gemini XI page (search snippet only): 24.25 N, 70.00 W, 4.9 km from target (about 2.65 nmi, consistent with SP-138).
- NASA SP-4002 "Gemini Program flight summary data" (american-spacecraft.org/documents/sp-4002/appendix-1.html), cites MSC-G-R-66-5 (Gemini Program Flight Summary Report); table columns garbled in extract, not read.
- Scribd copy of Gemini VI-A mission report (342 pp., Jan 1966): https://es.scribd.com/document/43455242/Gemini-Program-Mission-Report-Gemini-Vi-A-Jan-1966 and Gemini IV on Scribd; not opened. This is the likely place the VI-A main report text with the actual peak g and retrofire time lives.
- Astronautix, Wikipedia Gemini 3 / 12 / spacefacts: give misses for Gemini 3 of 84-97 km; cite no primary page.

## Searched, nothing found

- Gemini III Program Mission Report MSC-G-R-65-2 (main volume): not on NTRS (queries "Gemini III mission report", "MSC-G-R-65-2", "GT-3 Gemini 3 mission report"), not at ibiblio (404 for Gemini3MissionReport.pdf), JSC history portal has only the air-to-ground transcript supplement. Therefore no G3 planned/actual coordinates, retrofire state, or peak g.
- Gemini VI-A main report MSC-G-R-66-2: not on NTRS; ibiblio 404 for Gemini6MissionReport.pdf. Got two supplements only. No peak g, no retrofire time in GET, no planned bank.
- Gemini IX-A (MSC-G-R-66-6) and XI (MSC-G-R-66-8) mission reports: not on NTRS; ibiblio 404 for Gemini9/Gemini11 names; no state or coordinates beyond SP-138.
- Gemini IV 400K state table: none in the mission report (no reconstruction after the computer died).
- Gemini XII 400K state table: not in the report (only retrofire state and event positions).
- Gemini IV peak-g planned figure is the preflight rolling-reentry plan only; I did not find the planned g for a lifting entry.
- NTRS queries "Gemini VIII mission report", "Gemini IX-A mission report", "Gemini XI ... MSC-G-R-66-8": zero hits. G8 PDF at nasa.gov now 404; recovered through Wayback.
- Gemini Program Mission Planning Report (Working Paper 5019, NTRS 19730073399): opened, contains only generic objectives, no per-flight landing targets.

## Caveats

- All OCR values not marked "image-checked" are OCR only. In particular: G4 sect. 6.3.1 "73 21 W" planned point (OCR), G8 TRW Table 3-3 retrofire vector and TRW Table 3-1 miss values (OCR), G7 retrofire GET (OCR of sequence-of-events table, matches text 329:58:04), G12 Table 4-I retrofire row, G10 pilot-report bank values, SP-138 pages (OCR only).
- Longitude sign conventions in the IGS/trajectory tables are mixed (east-positive 0-360 in G6/G7/G10/G8-400K rows; signed degrees, west negative in G12 table and G10 table (a)). I inferred east from range-to-target and the known site, not from a column label.
- The SP-138 landing "miss" numbers are the mission report's best estimates at the time; the later TRW reconstructions differ (G6A 7.3 vs 14.3 ship; G8 1.4 vs about 6 nmi).

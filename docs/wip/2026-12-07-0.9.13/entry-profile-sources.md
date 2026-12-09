# Entry-profile drafts: sources

Every row is a number as written in the draft JSON. "estimated" rows are in that draft's `estimatedFields`.
Probe: US Standard Atmosphere 1976 kernel (expandDescentProfile + integrateDescent), 2026-12-09.
PDF page = page of the PDF file opened (not the report's own page number).

## apollo10 (template: apollo12-splashdown / apollo14-splashdown, flotation upright)

| field | value | source | quoted text |
|---|---|---|---|
| entryState.velocityMs | 11069 (36,314 ft/s) | Apollo 10 Mission Report MSC-00126, https://apollojournals.org/alsj/a410/A10_MissionReport.pdf, PDF p.54 Table 7.6-VII | "Space-fixed velocity, ft/sec 36 314" |
| entryState.flightPathAngleDeg | 6.54 | same, same table; SP-4029 table | "Space-fixed flight-path angle, deg -6.54"; SP-4029 "Flight Path Angle -6.54". (CMC onboard value in Postflight Analysis p.11 is -6.56.) |
| entryState.altitudeM | 122000 | same table | "Entry interface (400 000 feet altitude)" (121,920 m, rounded as in the templates) |
| entryMassKg | 5505 (12,137 lb) | same report, PDF p.306 Table A-I (image checked) | "Entry interface 12 137" lb. The Postflight Analysis flew 12121.5 lb (PDF p.17 section 5, "pre-entry estimated value") |
| liftToDragRatio | 0.305 | NASA SP-4029 Entry/Splashdown/Recovery table, https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_18-40_Entry_Splashdown_and_Recovery.htm | "Lift To Drag Ratio ... 0.305" (Apollo 10 column). Secondary compilation, no postflight reconstruction opened for L/D |
| targetDownrangeKm | 2398 (1,295 n mi) | SP-4029, same table | "Range (n mi) ... 1,295". Postflight Analysis (https://apollojournals.org/afj/ap10fj/pdf/19730064165_a10mr-supp10-entry-postflight-analysis.pdf, PDF p.11) gives "relative range of 1292.9 nautical miles" (2,394 km). Not in estimatedFields, as for apollo8 (SOURCED_RANGE) |
| landingSite | lat -15.03, lon -164.65 | Mission Report, PDF p.54 Table 7.6-VII "Recovery ship report 15.03 S / 164.65 W"; PDF p.82 | "recovery forces estimated the landing point to be 164 degrees 39 minutes west longitude and 15 degrees 2 minutes south latitude, or 2.5 miles from the target". (SP-4029 and Postflight p.15 give -15.07 / -164.65, the onboard/BET point.) |
| flotation | upright, holdS 12 only | Mission Report PDF p.82; SP-4029 "Flotation Attitude Upright" | "The command module remained in the stable I ( apex up ) flotation attitude after landing" |
| entryCdA 17.7 | estimated (template apollo12-splashdown; BC 313.5 from Apollo 8 report) | | |
| params.chuteDeployAltM 7300, terminalHandoffAltM 3000, parachuteCdA 24.2, terminalCdA 1154, beats.apex_cover_jettison 7500 | estimated (template apollo12-splashdown) | | |
| flown comparison values (not inputs) | peak 6.78 g (Mission Report) / 6.762 g at 81 s (Postflight p.12); duration 868.5 s | SP-4029; Postflight | "The maximum load factor, 6.762g's, occurred 81 seconds after entry" |

## apollo13 (template: apollo12-splashdown / apollo14-splashdown, flotation upright)

| field | value | source | quoted text |
|---|---|---|---|
| entryState.velocityMs | 11037 (36,210.6 ft/s) | NASA SP-4029 table, Apollo 13 column | "Velocity (ft/sec) ... 36,210.6". Apollo 13 Mission Report MSC-02680, https://ntrs.nasa.gov/api/citations/19710003598/downloads/19710003598.pdf PDF p.20 Table 4-III(b): "36 210.9" (final MCC state) |
| entryState.flightPathAngleDeg | 6.27 | SP-4029 | "Flight Path Angle ... -6.269". Mission Report Table 4-III(b) PDF p.20 (image read): third MCC -6.24, fourth MCC -6.26. The report text PDF p.19 says "to minus 6.52 degrees": disagrees with its own table; not used |
| entryMassKg | 5607 (12,361.4 lb) | Mission Report PDF p.143 Table A-I (image checked) | "Entry 12 361.4" lb |
| liftToDragRatio | 0.291 | SP-4029 | "Lift To Drag Ratio ... 0.291" (secondary) |
| targetDownrangeKm | 2315 (1,250 n mi) | SP-4029 | "Range (n mi) ... 1,250" (secondary; no Apollo 13 postflight analysis opened) |
| landingSite | lat -21.64, lon -165.36 | Mission Report PDF p.21 section 4 | "Landing occurred at 142:54:41 in the Pacific Ocean at 21 degrees 38.4 minutes south latitude and 165 degrees 21.7 minutes west longitude, which was about 1 mile from the target point." (PDF p.82 gives the CM position 21 deg 38 min 24 s S, 165 deg 21 min 42 s W) |
| flotation | upright, holdS 12 only | Mission Report PDF p.72 section 8.10; SP-4029 | "the spacecraft remained in the stable I flotation attitude after parachute release" |
| flown comparison values (not inputs) | peak 5.56 g (SP-4029); "The first acceleration peak reached approximately 5g" (Mission Report PDF p.72); duration 835.3 s | | |
| entryCdA, chute altitudes/areas, apex cover | estimated (template apollo12-splashdown) | | |

## artemis2 (no Orion template; Apollo class shape with Orion numbers where NASA gives them)

| field | value | source | quoted text |
|---|---|---|---|
| targetDownrangeKm | 3148 (1,956 statute mi) | NASA re-entry live updates, https://www.nasa.gov/blogs/missions/2026/04/10/artemis-ii-flight-day-10-re-entry-live-updates/ | "At 7:53 p.m. EDT, The Orion spacecraft reached Earth's atmosphere 400,000 feet above the planet's surface, traveling 35 times the speed of sound and about 1,956 statute miles from the splashdown site." Not estimated (NASA's own entry-to-splashdown distance); caveat: stated as distance to the site, the model's range is along the guided path |
| entryState.altitudeM | 122000 | same | "400,000 feet" |
| entryState.velocityMs | 10668 (23,864 mph) | NASA Flight Day 9 blog, https://www.nasa.gov/blogs/missions/2026/04/09/artemis-ii-flight-day-9-crew-prepares-to-come-home/ | "Orion will reach its maximum velocity — approximately 23,864 mph — just before entry interface." A pre-flight plan figure; SpacePolicyOnline (secondary, NASA briefing) gives 34,965 ft/s (10,657 m/s). NASA gives no entry-interface speed in m/s |
| entryState.flightPathAngleDeg | 5.64 | estimated | Not found for Artemis II. Fitted so the guided entry reads NASA's planned "up to 3.9 Gs" (FD10 blog) at the sourced range: 5.6 deg gives 3.70 g, 5.7 deg 4.21 g. A 5.4 deg entry cannot reach 3,148 km. (Artemis I's EI target angle is not in any document opened.) |
| params.chuteDeployAltM | 7132 (23,400 ft) | NASA live updates | "At 23,400 feet, the drogue parachutes on Orion deployed ... 479 feet per second" |
| params.terminalHandoffAltM | 1646 (5,400 ft) | NASA live updates | "At 5,400 feet, Orion's drogue parachutes were cut and the three main parachutes deployed" |
| entryMassKg | 9299 | estimated | Orion by the Numbers, https://www.nasa.gov/wp-content/uploads/2026/01/orion-by-the-numbers-2026b.pdf: "NOMINAL LANDED MASS 20,500 lbs / 9,299 kg" (liftoff 10,387 kg). No entry mass published; the landed mass is a proxy |
| entryCdA | 28.9 | estimated | 19.63 m2 (5 m diameter, same document: "DIAMETER 16.5 ft / 5 m") x 1.47 (the Apollo CM's 17.7 / 12.0 ratio). No Orion Cd found |
| liftToDragRatio | 0.3 | estimated | NASA Orion Flight Performance Design Trades, https://ntrs.nasa.gov/api/citations/20100026472/downloads/20100026472.pdf PDF p.8: "The mean lift-to-drag ratio minus three times the standard deviation of the lift-to-drag ratio shall be greater than or equal to 0.23" (a requirement, not the nominal). No nominal Orion L/D found in a document opened; 0.3 is the Apollo value |
| params.parachuteCdA 47, terminalCdA 2228 | estimated | | Orion's 2 x 23 ft drogues and 3 x 116 ft mains (press kit https://www.nasa.gov/artemis-ii-press-kit/: "Two drogue parachutes, each 23 feet in diameter"; "The 116-foot-wide main parachutes") scaled by the Apollo chutes' drag-area-per-canopy-area ratios (0.61, 0.76). Gives a 8 m/s final speed (NASA: 20 mph) |
| beats.apex_cover_jettison 10973 | estimated | press kit | "Forward bay cover deploys at an altitude of less than 36,000 feet" (an upper bound) |
| landingSite | lat 27.35, lon -118.10 | **NOT SOURCED for Artemis II. Placeholder, declared estimated** | Only the Artemis I flown point was found: AAS 24-174, https://ntrs.nasa.gov/api/citations/20240000024/downloads/AAS_24_174_Orion_Artemis_I_Entry_Performance.pdf PDF p.11 Table 4, "Splashdown 2 0 27.34852 -118.10181". The mission JSON (static/data/missions/moon/artemis2.json) has no coordinates, only "splashed down in the Pacific off San Diego". No NASA page opened gave Artemis II coordinates. Needs a decision |
| flown comparison values (not inputs) | planned peak 3.9 g (NASA FD10: "up to 3.9 Gs in the planned entry profile"); entry 7:53 p.m. to splashdown 8:07 p.m. EDT (about 840 s); heat shield page: "shortening the maximum downrange distance"; splashdown "only 0.59 miles from the predicted landing site" (https://www.nasa.gov/missions/artemis/artemis-2/rigorous-analysis-confirms-nasas-artemis-ii-heat-shield-performance/); "just 2.9 miles from the targeted landing site" (the first assessment, nasa.gov "NASA on Track for Future Missions with Initial Artemis II Assessments") | | |

## shenzhou-5 (template: shenzhou-1)

| field | value | source | quoted text |
|---|---|---|---|
| landingSite | lat 42.2433, lon 111.4933 | Spacefacts, https://spacefacts.de/mission/english/shenzhou-5.htm | "Landing site: 42°14'36" N, 111°29'36" E"; "Landing time: 22:22:48 UTC" (15.10.2003); "157 km north of Hohhot in central Inner Mongolia". The mission JSON has no coordinates. NSSDCA page (nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2003-045A) returned an error page, not opened |
| entryState (7820 m/s, 1.594 deg), entryCdA 7.33, params (7000 / 3000 / 216 / 811), beats | estimated (template shenzhou-1) | | flightPathAngleDeg, entryCdA, beats are in estimatedFields as in the template |
| entryMassKg 3240 | estimated (template shenzhou-1; no Shenzhou 5 reentry-module mass opened; the mission JSON credit says no CMSE page gives a mass) | | |
| liftToDragRatio 0.2 | as the template (docs/reference/capsule-entry-aerodynamics.md: Shenzhou RV >=0.20); not in estimatedFields, as the repo guard requires for non-MSL-class capsules | | |
| targetDownrangeKm 3000 | estimated (template shenzhou-1) | | |

## soyuz-t-13 (template: soyuz-t-15)

| field | value | source | quoted text |
|---|---|---|---|
| landingSite | lat 49, lon 70 | Weebau, https://weebau.com/flights/soyuzt13.htm | "Landing location 49°N, 70°E" (whole degrees; declared estimated as for soyuz-t-15). Spacefacts, https://spacefacts.de/mission/english/soyuz-t13.htm: "Landing site: 220 km NE of Dzheskasgan", "Landing time: 09:51:58 UTC" (26.09.1985). The mission JSON text: "about 220 km north-east of Dzhezkazgan (Spacefacts; 200 km in Orbital Focus)", no coordinates. My own check: 220 km north-east of Dzhezkazgan (about 47.8 N, 67.8 E, from memory) is about 49.2 N, 69.9 E |
| entryState, entryMassKg 2900, entryCdA 5.44, L/D 0.3, params, beats, targetDownrangeKm 3000 | estimated (template soyuz-t-15) | | Soyuz T-13's own entry figures not found |

## Not sourced (all missions)

- Apollo 10 / 13: entryCdA, chute altitudes and areas, apex-cover altitude (template values). Apollo 10 L/D and range, Apollo 13 L/D and range: SP-4029 compilation only (secondary).
- Artemis II: flight-path angle, L/D, entry mass, Cd, chute areas, landing coordinates, flown peak g, entry-interface speed in m/s.
- Shenzhou 5, Soyuz T-13: entry angle, mass, Cd, chute areas, L/D, range, peak g; Soyuz T-13 landing to the whole degree.

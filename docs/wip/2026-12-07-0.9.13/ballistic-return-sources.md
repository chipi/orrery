# Ballistic entry sources: five Earth-return sample capsules

Tags: SOURCED = I read the number on a page/PDF text; SECONDARY = read, but from a review or a non-primary page; SNIPPET = appears only in a web-search result summary, page not opened by me (treat as unverified); NOT FOUND.
PDFs were converted with pdftotext locally; quotes are from that text. Local copies: scratchpad/bs/.

## 1. OSIRIS-REx SRC (24 Sep 2023, UTTR)

Primary: Francis, Johnson, Queen, Williams, "OSIRIS-REx SRC EDL" (AIAA SciTech 2024 paper), NTRS 20240000629.
URL: https://ntrs.nasa.gov/api/citations/20240000629/downloads/OREX_EDL_paper_011124_afternoon.pdf (WebFetch could not parse the binary; I extracted text from the downloaded PDF).

- Entry interface: SOURCED as radius, not altitude. "the SRC crosses entry interface (6503.142 km radius) with an inertial flight path angle of -8.2 deg +/-0.08 deg." Altitude is not stated in the text I read (6503.142 minus the Earth radius the authors use would be needed; not stated, so not filled).
- Inertial entry speed: SOURCED as a ceiling only. "the mission design was constrained to find approach trajectories with velocities < 12.4 km/sec. This velocity is slightly lower than that used by Stardust (12.8 km/sec)". No as-flown value in this paper (a search snippet said 12.38 km/s from another NTRS paper, not opened).
- Flight-path angle: SOURCED, -8.2 deg +/-0.08 deg (quote above).
- Mass: SOURCED. "The SRC was designed for a maximum entry mass of 55 kg, which included a collected sample of up to 2 kg. The as-built empty SRC was weighed at 49.64 kg, and the best estimate of the sample mass is 250 +/-101 g". Note: 55 kg vs "45.8 kg" for Stardust.
- Shape/diameter: SOURCED for shape: "the same 60 deg half-angle forebody, it has the same maximum diameter" as Stardust; PICA heatshield, SLA-561V backshell. Diameter number not in this paper (0.81 m appears only in a search snippet; the Kumar/Silber review table, below, also gives 0.81 m, SECONDARY).
- Ballistic coefficient: NOT FOUND.
- Peak deceleration: SOURCED as a prediction only. "the SRC was expected to experience a deceleration of approximately 40 g's". Reconstructed timeline gives times only: peak heating 14:42:47.854 UTC, peak deceleration 14:42:56.000 UTC (EI at 14:41:54.000). No as-flown g value read.
- Peak heating (value): NOT FOUND (only requirement "inherited from Stardust (build-to-print)"; timing above).
- Parachutes: SOURCED. "a 0.8 m diameter Disk-Gap-Band (DGB) for the drogue, and a 7.3 m diameter triconic canopy for the main." Nominal drogue mortar fire at about Mach 1.5 ("time was selected to correspond to approximately Mach 1.5"), 14 s after the g-switch trigger; main at ~363 s after trigger, or pressure transducer "tuned to a pressure corresponding to 10000 ft Mean Sea Level (MSL)". As flown (drogue failed to deploy on time): main deploy "chute deploy altitude of 2699 m MSL considering the 1299 m touchdown site altitude" (reconstruction). Drogue mortar fire 14:47:24.358 UTC actual vs 14:44:06.5 predicted.
- Landing coordinates: SOURCED. "The final landing location was measured as 40.3719 N, -113.24 W by the recovery team."
- Landing time: SOURCED. Table: "Touchdown 14:52:09.100" UTC (24 Sep 2023; SRC release "10:41:55 UTC ... September 24, 2023").
- Ballistic/guidance: SOURCED, passive and spin-stabilised. "The probe is passive and there is no attitude control. The spin rate provides gyroscopic stability" (13 rpm nominal, 13.27 rpm actual). Design is "a near copy of the SRC successfully flown on the Stardust mission". The word "ballistic" is not used in the text I read, but no lift or guidance is described. Not covered: whether the OREX simulations assume zero trim angle of attack (the paper mentions angle-of-attack sensitivity, up to ~22 deg total AoA at drogue deploy in the late-drogue replay).

## 2. Hayabusa (1) SRC (13 Jun 2010, Woomera)

Primary: Cassell et al., "Hayabusa Re-entry: Trajectory Analysis and Observation Mission Design" (AIAA), NTRS 20110015027.
URL: https://ntrs.nasa.gov/api/citations/20110015027/downloads/20110015027.pdf (text extracted from downloaded PDF).

- Entry state (Table 2, OD100611_v2 used for flight planning): "Time (UTC) 13:51:11.47; Altitude 201.9223 km; Latitude (geodetic) -27.3614; Longitude 126.3783; Velocity (inertial) 12.0350 km/s; Flight Path Angle (inertial) -12.3545 deg; Heading (inertial) 112.0557 deg". Final tracking update: 202.0308 km, 12.0348 km/s, -12.3501 deg. SOURCED. Note this is the state at ~200 km, not a defined entry interface of 120/125 km. Abstract: "entered at a super-orbital velocity of 12.04 km/sec (inertial)".
- Heating timing: "peak heating was expected to occur near 57 km altitude"; "visible ... around 100 km". Peak heating value: NOT FOUND (Fig. 3 plots flux vs altitude; no number in text). A secondary peer-reviewed paper (CEAS Space J. 17(1) 55-69, Takasawa et al., doi 10.1007/s12567-024-00551-1, https://eprints.lib.hokudai.ac.jp/repo/huscap/all/94732/CEAS%20Space%20J%2017-1_%2055%20-%2069.pdf) states for a "Hayabusa capsule" reference case: "Initial velocity, km/s 11.8; Initial altitude 200; Flight-path angle -12.7; Diameter 0.4; Mass, kg 16.3; Drag coefficient 1.147" and "The maximum heat flux of the Hayabusa capsule was 14.6 MW/m2" and "maximum impact acceleration ... 48g for the Hayabusa capsule". SECONDARY, and it does not say whether "Hayabusa" means SRC 1 or 2 (11.8 km/s and -12.7 deg do not match the NASA entry state above). Treat as a modelling case, not as flight data.
- Mass: SECONDARY. Atmosphere 2023, 14 review (MDPI), Table 1, https://arxiv.org/pdf/2310.01629 : "Mass [kg] ... Hayabusa 1: 18; Hayabusa 2: 16", "Diameter [m] 0.4", "Entry speed [km/s] 12.2", "Entry angle [deg] 12". Conflicts with 12.04 km/s above. Also the CEAS paper gives 16.3 kg. Do not mix.
- Shape: NASA paper: "the SRC is a blunted, 45 deg sphere cone" (SOURCED). Diameter 0.4 m: review table and snippet only (SECONDARY).
- Ballistic coefficient: NOT FOUND (CEAS paper implies from m, CD, A but gives no value; I did not compute).
- Peak deceleration: only the 48 g modelled value above (SECONDARY, no-parachute reference case).
- Parachute: main deploy assumed at M = 0.8 in the NASA analysis: "calculate the Hayabusa SRC trajectories from ~200 km to main parachute deployment (M=0.8)" (SOURCED, assumption for analysis). JAXA page (search snippet only, not opened): "At an altitude of about 10 km, the front and rear heat shields are separated, and a parachute ... is deployed" from https://global.jaxa.jp/article/special/hayabusareturn/kawaguchi01_e.html: SNIPPET. Parachute type: NOT FOUND.
- Landing coordinates: SECONDARY, review Table 1: "30.955° S, 136.532° E" (identical cell for Hayabusa 1 and 2; WRC). Suspicious for this reason; not independently confirmed.
- Landing time: SECONDARY. Review: "re-entry of the SRC occurred on 13 June 2010 at 13:51 UTC (23:21 local)"; Table 1 landing time 14:12 UTC. NASA table entry time 13:51:11.47 UTC matches the first.
- Ballistic/spin: NOT CONFIRMED by anything I read. The only spin remark is a search snippet (spaceflightnow, "reaction wheel to spin up the capsule"), page not opened.

## 3. Hayabusa2 SRC (5/6 Dec 2020, Woomera)

Sources opened: JAXA topic page, Atmosphere 2023 review, arXiv 2505.16072 (text from curl download), JESA abstract. I did not find a primary document with the entry state in the budget.

- Entry speed / angle: SECONDARY. arXiv 2505.16072 (Hayabusa2 seismic study): "The SRC re-entered the atmosphere at approximately a 12° angle. It started its bright flight (luminous phase) at 73 km altitude at an entry velocity of 11 km/s. The bright flight lasted approximately 26.5 seconds, and covered 232 km, ending at an altitude of 41 km with a speed of 5 km/s." Here 73 km is the start of luminous flight, not an entry interface. JAXA topic page: "re-enters the Earth's atmosphere at a speed of 12 km/s" (https://www.hayabusa2.jaxa.jp/en/topics/20201204_ts3). Review table: 12 km/s, 12 deg, 16 kg, 0.4 m. A search snippet (Hokkaido/IAC paper, not opened) says "initial reentry velocity and flight path angle were 11.65 km/s and 12.7°" and "maximum deceleration ... approximately 50 G": SNIPPET only; I could not open its source (candidates: https://eprints.lib.hokudai.ac.jp/repo/huscap/all/71226/aper_hvrc.pdf, JESA 1_16).
- Luminous path: SECONDARY. Review: "Its luminous path lasted 53 s, starting at an altitude of 103 km (17:28:38 UTC), and ending at 39 km (17:29:31 UTC)". Conflicts with the 73 km / 26.5 s above (different instruments/definitions).
- Mass: SECONDARY: 16 kg (review table; arXiv 2505.16072 snippet).
- Diameter/shape: 0.4 m (review table, SECONDARY). Shape not read for Hayabusa2.
- Ballistic coefficient: NOT FOUND. Peak deceleration, peak heating: NOT FOUND in anything opened (JAXA page: "temperatures of about 3000°C", SOURCED but surface temperature, not flux).
- Parachute: SOURCED (JAXA): "At an altitude of about 10km, the front and rear heat shields are separated. A parachute attached to the main body...is deployed". Type NOT FOUND. A snippet gave "11-7 km" release range: unverified.
- Landing coordinates: NOT FOUND for Hayabusa2 (review table repeats the Hayabusa1 value; do not use). Snippet only: "approximately 31 degrees south and 136 degrees east".
- Landing time: SECONDARY/SNIPPET. arXiv 2505.16072: "re-entered Earth's atmosphere on December 5, 2020, at 17:28:54 UTC". DLR (snippet, not opened): landed between 18:47 and 18:57 CET on 5 Dec; review table says 05:30 UTC landing time on 5 Dec (inconsistent with 17:28 UTC entry; ignore).
- Ballistic/spin: NOT CONFIRMED by pages read. arXiv 2505.16072 uses "ballistic" only for the shock-source geometry, not for a design statement.

## 4. Luna 16 return capsule (24 Sep 1970)

Primary-ish: NASA TM-77654, Popov, "Descent Vehicles" (translation of a 1985 Znaniye booklet), NTRS 19850019621. URL: https://ntrs.nasa.gov/api/citations/19850019621/downloads/19850019621.pdf (text from downloaded PDF). A Soviet popular-science source in translation, not a flight report: use as good-credibility secondary.
Quotes (this section covers Luna 16, 20 and 24 together):
- Shape/diameter: "Descent vehicles for the Luna 16, 20, and 24 unmanned space craft ... were 0.5-m diameter spheres." and "hermetically sealed metal sphere whose outer surface had a heat-shielding covering ... greatest at the front (to 35 mm)". SOURCED.
- Ballistic, unguided: "Descent in the atmosphere took place along a ballistic trajectory." and "The rocket's flight path to Earth followed ballistic trajectory, which did not require nor stipulate correction". "the descent vehicle, acted on by the oncoming air current, turned front side to the direction of travel, and the damping device reliably held it in this position." So passive aerodynamic orientation, no lift, no guidance. SOURCED.
- Entry speed: "Entry into the terrestrial atmosphere was completed at more than 11 km/sec." SOURCED (a lower bound only; no EI altitude).
- Peak deceleration: "As a consequence of the high atmosphere entry angle, the descent vehicle experienced g-forces of 350 g's, and its heat shield was exposed to a temperature of more than 10,000 K." SOURCED (as stated; very high compared with other capsules, I did not check it).
- Parachutes: "When an altitude of 14.5 km was reached, the descent vehicle's velocity decreased to 300 m/sec. At this point, upon command from the g-force sensor, the parachute compartment hatch was jettisoned and the deceleration parachute was released ... At an altitude of 11 km, on a signal from a barometric sensor, the deceleration parachute detached, and the main parachute was released." SOURCED. Two-stage (deceleration/drogue then main).
- Entry flight-path angle: NOT FOUND (only "high atmosphere entry angle"). Entry interface altitude: NOT FOUND. Ballistic coefficient: NOT FOUND. Peak heating flux: NOT FOUND (only temperature above).
- Mass: SECONDARY/SNIPPET. NSSDCA (opened via web.archive.org copy of https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1970-072A; direct fetch returns an error page): "The sample return cabin was 50 cm in diameter and had a mass of 39 kg." A search snippet said 34 kg (NASA history doc, not opened). Conflict; not resolved.
- Landing site: SECONDARY. NSSDCA: "The Luna 16 re-entry capsule returned directly to Earth without any mid-course corrections, made a ballistic entry into the Earth's atmosphere on 24 September and deployed parachutes. The capsule landed approximately 80 km SE of the city of Dzhezkazgan in Kazakhstan at 03:26 UT." Coordinates: NOT FOUND. Time: NSSDCA says 03:26 UT; a search snippet attributed 05:26 UT to a NASA history page (not opened). Unresolved; Orbital Focus (secondary, https://www.orbitalfocus.uk/Diaries/Luna/Luna16.php) lists entry/parachute/touchdown steps without times in the text I extracted.
- Search-snippet only (secondary, unopened): entry at 05:10, parachute at 05:14 (earlyspace blog/Orbital Focus summary).

## 5. Luna 24 return capsule (Aug 1976)

- Design: same family as Luna 16/20 (TM-77654 above covers "Luna 16, 20, and 24" as 0.5 m spheres on a ballistic trajectory). No Luna 24-specific entry data found; the numbers in section 4 are stated for the family, not measured for Luna 24. Mark as family-level SOURCED.
- Landing: SECONDARY, NSSDCA via web.archive.org, https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1976-081A : "The capsule was launched from the Moon at 5:25 UT on 19 August and landed at 5:55 UT on 22 August in western Siberia, about 200 km southeast of the town of Surgut". Coordinates: NOT FOUND.
- Mass/diameter: SECONDARY, same NSSDCA text: "The sample return cabin was 50 cm in diameter and had a mass of 39 kg." (identical sentence on the Luna 16 page, so it is a series-level description, not Luna 24-specific.)
- Entry speed, angle, EI altitude, peak g, heating, BC, parachute altitudes for Luna 24 specifically: NOT FOUND.

## Cross-checks and cautions
- Secondary review table (Atmosphere 2023, 14, https://arxiv.org/pdf/2310.01629) has apparent copy errors: OSIRIS-REx coordinates (40.365 N, -113.521 E) duplicate Stardust and differ from the NASA 40.3719 N, -113.24 W; Hayabusa 2 coordinates equal Hayabusa 1. Do not use its coordinates or landing times without a primary check.
- Two Hayabusa1 entry speeds exist: 12.035 km/s (NASA inertial, at 202 km, sourced) vs 12.2 km/s (review table, secondary).
- OREX entry interface is given as radius 6503.142 km. Converting to altitude requires the authors' Earth radius, which the text does not give.
- Not covered: NSSDCA Luna 16 page time (03:26 vs 05:26 UT) unresolved; JAXA Hayabusa/Hayabusa2 primary reports (JAXA repository PDFs, PASJ papers by Nishikawa/Fujita) not opened; Stardust-based OREX ballistic coefficient and the Stardust paper (Desai et al.) not opened; Soviet-era primary sources for Luna entry angle not located. Roughly 27 fetches/searches used.

# L2 cruise missions for /fly: JWST, Euclid, Gaia (research, 2026-11-28)

Scope: sourced facts for adding JWST (2021), Euclid (2023) and Gaia (2013) beside Roman. Read-only research; no repo files edited. All fetches used `User-Agent: orrery-data-fetch/1.0`. "Not found" means I searched and did not find a published number.

Conventions: times are UTC unless stated. "H0" in Ariane kits is main-stage (Vulcain) ignition, liftoff is H0 + 7.3 s (see JWST section).

Source shorthand (full URLs in each table):

- NASA = science.nasa.gov / images.nasa.gov / ntrs.nasa.gov
- ESA = esa.int / sci.esa.int / cosmos.esa.int
- Kit = launch kit (Arianespace / ArianeGroup)

Repo licence allowlist (from `scripts/license-allowlist.ts`, `LICENSE_ALLOWLIST`; anything else needs an entry in `static/data/license-waivers.json`): LO-2.0, GSI-JP, COPERNICUS-S2, PD-NASA, PD-USGov, PD-Russia, PD-Old, PD-trivial, Facts-only, PD-self, CC0, Unsplash-License, GODL-India, CC-BY-1.0, CC-BY-2.0, CC-BY-2.1-JP, CC-BY-SA-2.0-DE, CC-BY-SA-2.0-FR, CC-BY-2.5, CC-BY-3.0, CC-BY-3.0-IGO, CC-BY-4.0, CC-BY-NC-SA-4.0, BSD-3-Clause, CC-BY-4.0-IGO, CC-BY-Murray-Lab, CNSA-EDU, ISRO-EDU, LROC-EDU, JAXA-OPEN, SpaceIL-EDU, BJJ-attribution, fair-use-cover, CC-BY-SA-1.0, CC-BY-SA-2.0, CC-BY-SA-2.5, CC-BY-SA-3.0, CC-BY-SA-3.0-IGO, CC-BY-SA-4.0, CC-BY-SA-4.0-IGO, Orrery-Original, Orrery-Render. Already used in `image-provenance.json`: PD-NASA (3098), CC-BY-SA-3.0-IGO (217), CC-BY-4.0, CC-BY-SA-4.0, etc. **"ESA Standard Licence" is NOT on the allowlist** (see Images).

---

## 1. JWST (Webb), launched 2021-12-25

### Facts

| Item | Value | Source |
|---|---|---|
| Liftoff | 2021-12-25 12:20:00 UTC (09:20 local, 7:20 a.m. EST); launch window 12:20-12:52 UTC, launched at opening | Arianespace/ArianeGroup kit (below); NASA MCC paper (Petersen et al., AAS preprint) https://ntrs.nasa.gov/api/citations/20220010207/downloads/MCC%20Paper.pdf ; NASA https://science.nasa.gov/mission/webb/launch/ |
| Launcher | Arianespace Ariane 5 (ECA), flight VA256. Wikipedia infobox says "ECA+" and serial 5113; ArianeGroup kit lists an "ESC-D" upper stage, NSF names "ESC-A". Sources disagree on the upper-stage label; I did not find an Arianespace page that settles it. | https://en.wikipedia.org/wiki/Ariane_flight_VA256 ; kit https://destination-orbite.net/documentations/VA256-launchkit-FR.pdf (mirror of the ArianeGroup DDP-VA256; the original https://ariane.group/wp-content/uploads/2021/12/DDP-VA256-EN.pdf now returns "Gone") ; https://www.nasaspaceflight.com/2021/12/ariane-5-webb-launch/ |
| Pad | ELA-3, Guiana Space Centre, Kourou | NASA https://science.nasa.gov/mission/webb/launch/ |
| Launch mass | ESA/NASA blog: "about 13,700 lbs (6200 kg)". Wikipedia: 6,500 kg. Kit: "performance demanded of the launcher ... maximum 6,173 kg" (a launcher requirement, not the spacecraft mass). Sources disagree; the ESA-authored NASA blog is the best-sourced figure. | https://science.nasa.gov/blogs/webb/2021/12/27/more-details-on-webbs-launch ; kit above |
| Ascent, from liftoff (ESA, NASA blog) | boosters (EAP) jettisoned 2 min 14 s; fairing jettisoned 3 min 19 s; separation about 27 min | https://science.nasa.gov/blogs/webb/2021/12/27/more-details-on-webbs-launch |
| Ascent, H0 = Vulcain ignition (kit) | EAP jettison +02:21; fairing +03:26; EPC (main stage) shutdown/separation +08:47; injection (upper-stage cutoff) +24:53; Webb separation +27:07. NSF reports the same set: boosters T+2:22, fairing T+3:26, EPC out T+8:47, SRBs ignited T+7.01 s. Difference to ESA's numbers is the 7.3 s between H0 and liftoff (kit says thrust 13,000 kN "au décollage (à H0 + 7.3 sec)"). | kit above; NSF above |
| Upper stage | One continuous cryogenic burn (HM7B) from about +8:47 to +24:53, i.e. about 16 min 6 s (derived from the kit times; ESA-derived summaries say 16 min). No parking orbit: direct injection to the L2 transfer. Nominal mission length liftoff to separation 27 min 11 s. | kit above |
| Separation altitude | about 870 mi (1,400 km) | NASA release https://science.nasa.gov/missions/webb/nasas-webb-telescope-launches-to-see-first-galaxies-distant-worlds/ |
| Solar array | began unfolding about 30 min after launch; confirmed power-positive | same NASA release; https://science.nasa.gov/blogs/webb/2021/12/25/the-first-mid-course-correction-burn/ |
| MCC-1a | start 2021-12-26 00:50 UTC (7:50 p.m. EST 25 Dec), launch + 12.5 h; planned burn 3,894.728 s; NASA blog "65 minutes"; delta-v planned 20.202 m/s, reconstructed 20.033 m/s | NASA MCC paper above; https://science.nasa.gov/blogs/webb/2021/12/25/the-first-mid-course-correction-burn/ |
| MCC-1b | start 2021-12-28 00:20 UTC (launch + 2.5 d); planned burn 567.240 s (NASA blog: 9 min 27 s); 2.780 m/s planned, 2.773 reconstructed | NASA MCC paper; https://science.nasa.gov/blogs/webb/2021/12/27/webbs-second-mid-course-correction-burn (blog title found in search; text not re-read) |
| MCC-2 = L2 orbit insertion | 2022-01-24 19:00 UTC (2 p.m. EST), launch + 30 d (planned launch + 29 d, moved a day to avoid a Sunday); planned 296.648 s, NASA "297 seconds"; 1.468 m/s planned (NASA: 1.6 m/s, 3.6 mph); no separate insertion burn exists, MCC-2 is it | NASA MCC paper; https://science.nasa.gov/blogs/webb/2022/01/24/orbital-insertion-burn-a-success-webb-arrives-at-l2/ |
| Pre-launch MCC totals | nominal total 24.253 m/s; launch was +0.08 sigma on apogee (slightly under-energy by design) | NASA MCC paper |
| Deployments (EST, from NASA blog posts) | 26 Dec: gimbaled antenna assembly release began just after 10 a.m. EST. 28 Dec: forward pallet complete about 1:21 p.m., aft pallet about 7:27 p.m. 29 Dec: deployable tower assembly 9:45 a.m.-4:24 p.m. 30 Dec: sunshield covers released, done about 12:27 p.m. 31 Dec: first (port) mid-boom 1:30-4:49 p.m.; second (starboard) mid-boom 6:31-about 10:13 p.m. 4 Jan 2022: fifth and final sunshield layer fully tensioned at about 11:59 a.m. (sunshield deployment complete). 5 Jan: secondary mirror deployment 9:52 a.m. start, locked and confirmed about 12:23 p.m. 6 Jan: aft instrument radiator deployed about 8:48 a.m. 7 Jan: port primary-mirror wing 8:36 a.m.-2:11 p.m. 8 Jan: starboard wing latched 1:17 p.m., "completed all of its large-scale deployments". | https://science.nasa.gov/blogs/webb/2021/12/28/aft-sunshield-pallet-deployed/ ; .../2021/12/29/webbs-deployable-tower-assembly-extends-in-space/ ; .../2021/12/30/webb-team-releases-sunshield-covers/ ; .../2021/12/31/first-of-two-sunshield-mid-booms-deploys/ ; .../2021/12/31/with-webbs-mid-booms-extended-sunshield-takes-shape/ ; .../2022/01/04/webb-team-tensions-fifth-layer-sunshield-fully-deployed/ ; .../2022/01/05/secondary-mirror-deployment-confirmed/ ; .../2022/01/06/webbs-specialized-heat-radiator-deployed-successfully/ ; .../2022/01/07/first-of-two-primary-mirror-wings-unfolds/ ; .../2022/01/08/primary-mirror-wings-deployed-all-major-deployments-complete/ (all under https://science.nasa.gov/blogs/webb/) ; 26 Dec: https://science.nasa.gov/blogs/webb/2021/12/26/ |
| Orbit | Halo orbit around Sun-Earth L2, about 1.5 million km from Earth; distance from L2 varies 250,000 to 832,000 km; period about 6 months; max excursion out of the ecliptic 520,000 km; max Earth distance 1.8 million km; NASA: orbit "larger in size than the Moon's orbit around Earth"; "roughly 30 days" transit, 3 days to the Moon's distance | STScI https://jwst-docs.stsci.edu/jwst-observatory-characteristics/jwst-orbit ; NASA https://science.nasa.gov/mission/webb/orbit/ ; https://science.nasa.gov/blogs/webb/2022/01/21/webbs-journey-to-l2-is-nearly-complete/ |
| Superlative | NASA: "The world's largest and most complex space science observatory will now begin six months of commissioning in space." (NASA release, 25 Dec 2021). Wikipedia phrases it "the largest telescope in space"; use the NASA wording. | https://science.nasa.gov/missions/webb/nasas-webb-telescope-launches-to-see-first-galaxies-distant-worlds/ |

### What the /fly launch model would get wrong

- No parking orbit and no second ignition: Ariane 5 ECA upper stage burns once, about 16 min, straight to the transfer trajectory. Two source time bases exist (liftoff vs H0); pick liftoff and subtract 7 s from the kit.
- Intentional under-burn: the launcher does not reach L2; Webb needs MCC-1a (65 min) to finish the job. Three burns, only the first is large (about 20 m/s); MCC-1b and MCC-2 are about 2.8 and 1.5 m/s.
- MCC-2 on 24 Jan (launch + 30 d) is the "insertion"; no retro burn.
- Ariane SRB separation (about 2:14 after liftoff) and EPC cutoff (about 8:40 after liftoff) are not Falcon-shaped; there is no recovery.
- Existing `ariane-5.json` ("Ariane 5 ECA", ELA-3, ESC-A) already matches pad and variant; only `payloadSeparationDelayByMissionS` and `byMission` entries are missing (separation about 1,620-1,627 s from liftoff).

### Gaps

- Exact liftoff second beyond 12:20:00 is from the kit/MCC paper ("12:20 UTC"); sub-second not found.
- Spacecraft launch mass: three conflicting figures, no NASA fact-sheet number found.
- MCC-1a/1b burn start/end per UTC from NASA's own log: only the start times above (EST/UTC) and planned durations found; reconstructed actual duration for MCC-2 not found beyond "297 seconds".
- Primary Arianespace English kit not retrievable (original URL gone); I used a mirror of the French kit. Verify against Arianespace's own site before citing as "Arianespace".

---

## 2. Euclid, launched 2023-07-01

### Facts

| Item | Value | Source |
|---|---|---|
| Liftoff | 2023-07-01 15:12 UTC (11:12 a.m. EDT, 17:12 CEST). Seconds not found. | ESA https://www.esa.int/Science_Exploration/Space_Science/Euclid/How_to_follow_the_Euclid_launch_live ; ESA press release https://www.esa.int/Newsroom/Press_Releases/ESA_s_Euclid_lifts_off_on_quest_to_unravel_the_cosmic_mystery_of_dark_matter_and_dark_energy |
| Launcher / pad | SpaceX Falcon 9 (Block 5), Space Launch Complex 40, Cape Canaveral Space Force Station | https://www.nasaspaceflight.com/2023/07/euclid-launch/ ; Laureijs et al. SPIE 13092 130920M https://cosmos.esa.int/documents/10647/11799482/Laureijs_2024_SPIE130920M.pdf ("launch complex 40") |
| Booster | B1080, second flight (first was Axiom-2, 21 May 2023, from 39A). Landed (not expended) on the droneship "A Shortfall of Gravitas", about 691 km downrange. Touchdown time: "just eight minutes" (Space.com) after liftoff; exact T+ not found. Second sources only (NSF, Americaspace, Space.com); I did not find a SpaceX primary page. | https://www.nasaspaceflight.com/2023/07/euclid-launch/ ; https://www.americaspace.com/2023/07/01/spacex-launches-euclid-to-probe-the-dark-universe/ ; https://www.space.com/space-rocket-launches-euclid-dark-universe-telescope |
| Fairing | new fairing halves (clean-room treated); jettison 42 s into the second stage's first burn; planned recovery by the ship "Doug" about 820 km downrange | NSF above |
| Launch mass | 1,988.1 kg total launch mass incl. 210.7 kg propellant and 70 kg adapter/clamp band (Table 2). "about 2 tonnes" in ESA general text; some outlets quote 1,921 kg (different accounting; not primary). | Euclid Collaboration, Euclid I overview, A&A, https://arxiv.org/pdf/2405.13491 |
| Ascent (NSF) | MECO T+2:37; stage separation 3 s later; second-stage ignition 8 s after separation, burn 5 min 15 s to a parking orbit; coast about 9 min; second burn 78 s into the L2 transfer trajectory; spacecraft separation about 22.5 min after the end of that burn. Derived: SECO-1 about T+8:03, burn 2 about T+17:00-18:20. | NSF above |
| Separation | 15:53 UTC (17:53 CEST), about T+41 min (Space.com: "about 41 minutes after liftoff"). Signal acquired 17:57 CEST (15:57 UTC) via New Norcia. | ESA live page above; Space.com above |
| TCM1 | 3 July 2023 (launch + 2 d per ESA "Day 2"; paper says "one day into the mission"): delta-v 2.14 m/s to remove launcher dispersion. Burn time of day and duration not found. | ESA https://www.esa.int/Science_Exploration/Space_Science/Euclid/Follow_Euclid_s_first_months_in_space ; arXiv 2405.13491 section 3.2 |
| TCM2 / TCM3 | Three planned; only two executed. One on day 7 was skipped (SPIE paper calls it TCM2); the executed second one was about three weeks after launch, 0.19 m/s (the arXiv overview calls it "the second TCM"). Naming disagrees; date and duration not found. | Laureijs SPIE paper; arXiv 2405.13491 |
| Orbit insertion | None. Euclid travelled on a stable manifold, "which did not require an orbit-injection manoeuvre". ESA marks "arrived at its destination orbit" on 28 July 2023 (about 4 weeks after launch, 1.5 million km). | arXiv 2405.13491 section 3.2; ESA first-months page above (entry "19-28 July. Euclid focused and at destination orbit"); ESA video "Webb and Gaia welcome Euclid to L2" https://www.esa.int/ESA_Multimedia/Videos/2023/07/Webb_and_Gaia_welcome_Euclid_to_L2 |
| Orbit | Large-amplitude quasi-periodic halo orbit around Sun-Earth L2; period about half a year; max Sun-spacecraft-Earth angle 35 deg; ESA operations: "the radius of Euclid's orbit varies from about 400 000 km at its closest to the centre, and up to 800 000 km at its furthest"; Earth-L2 1.5 million km (about four times the Moon's distance); station-keeping every 28 days. | arXiv 2405.13491; https://www.esa.int/Enabling_Support/Operations/Euclid_s_large_halo_around_indefinitely_small_point |
| Cruise events | 4-8 July de-icing; 11-12 July VIS wake-up; 15-18 July first light; 12 July seen from CFHT at 920,000 km; telescope focused by 28 July | ESA first-months page above |
| Defensible first / superlative | "Euclid is the first ESA science mission making use of 26 GHz K-band communications for the downlink of science data from the second Sun-Earth Lagrange orbit" (Laureijs et al.; also "the first ESA satellite using ... CFDP"). Also "ESA's fifth mission at Lagrange point 2" (ESA operations page). Survey claim, ESA/JPL: "Euclid will create a cosmic map that covers almost a third of the sky" (JPL, as returned by fetch tool, not re-read verbatim). | Laureijs SPIE paper; ESA halo page; https://www.jpl.nasa.gov/news/esas-euclid-mission-launches-to-explore-dark-universe/ (403 to curl; read via fetch tool) |

### What the /fly launch model would get wrong

- Falcon 9 second stage does a parking-orbit burn (5:15), a 9-min coast and a second burn (78 s) to the L2 transfer; Euclid separates about 41 min after liftoff, long after the burns. A single-burn upper stage would be wrong.
- Booster lands on a droneship (not RTLS) at roughly T+8:20-8:40; the existing `falcon-9.json` has droneship landing data for DART/Inspiration4 that can be the template. Needs `recoveryByMission.euclid` with `siteNames: ["A Shortfall of Gravitas"]`, `timeClass: "approx"`.
- No orbit-insertion burn at L2: do not draw an insertion; the orbit is entered on a stable manifold. Only TCM1 (day 2) and one small TCM about 3 weeks out.
- Payload is 1,988 kg, far under Falcon 9's usual payload; `byMission.euclid.payloadKg` required (existing byMission pattern: spherex 758).
- Transit about 28 days vs Roman's 100 days and JWST's 30 days.

### Gaps

- Liftoff seconds; SpaceX primary webcast page; booster touchdown T+; TCM burn times/durations; exact second TCM date; exact "arrival" instant (ESA gives a 19-28 July range and a video dated 28 July).
- JPL page returned HTTP 403 to curl; the "third of the sky" quote came through the fetch tool summary and should be rechecked by hand.

---

## 3. Gaia, launched 2013-12-19

### Facts

| Item | Value | Source |
|---|---|---|
| Liftoff | 2013-12-19 09:12:19.6 UTC (Arianespace kit: "9:12:19 am UTC"; paper: 09:12:19.6) | Arianespace/Starsem kit VS06 https://sky-brokers.com/wp-content/uploads/2025/07/ArianespaceStarsem-Launchkit-VS06-ESA-Gaia.pdf (mirror of arianespace.com kit); Gaia Collaboration 2016 A&A 595 A1 https://arxiv.org/pdf/1609.04153 section 4.1 |
| Launcher / pad | Soyuz-STB/Fregat-MT, flight VS06 (sixth Soyuz launch from Kourou), Soyuz Launch Complex ELS, Sinnamary, French Guiana. Note: the Soyuz-STB (digital control) is not the same as the Soyuz-FG profile in the repo. | Kit above; ESA https://sci.esa.int/web/gaia/40149-launch-vehicle ; https://sci.esa.int/web/gaia/-/53529-gaia-liftoff-timeline |
| Launch mass | Satellite 2,034 kg at liftoff (kit); total payload on the launcher 2,105 kg (incl. adapter). ESA fact sheet: 2030 kg (710 payload + 920 service module + 400 propellant). | kit above; https://www.esa.int/Science_Exploration/Space_Science/Gaia/Gaia_factsheet |
| Flight sequence (kit, H0 = liftoff, actual-flight plan) | Ignition -17 s; liftoff 0; booster jettison +1:58; fairing +3:40; main-stage (core) separation +4:48; third-stage separation +4:54; boat-tail separation +9:23; Fregat 1st burn +10:23 for 2 min 16 s, shutdown +12:39; ballistic coast slightly under 9 min; Fregat 2nd burn +21:25 for 15 min 34 s, shutdown +36:59; second ballistic phase 5 min; Gaia separation +41:59 (nominal mission length 41 min 59 s); Fregat third burn at +58:20 to a graveyard orbit. Parking orbit about 175 km, 14.98 deg (ESA PR 44-2013 also says 175 km). | kit above; ESA PR https://www.esa.int/Science_Exploration/Space_Science/Gaia/Liftoff_for_ESA_s_billion-star_surveyor |
| Source disagreement | ESA's pre-launch outline (https://sci.esa.int/web/gaia/-/53529-gaia-liftoff-timeline) lists "First stage separation +2 min, fairing +4 min, 2nd stage +5 min, Fregat first burn about 76 s, coast about 9 min, second burn 15 min 34 s, Gaia separation 42:00". That is a rounded plan with a first-burn length (76 s) that conflicts with the kit's 2 min 16 s; use the kit. ESA PR says "second firing of the Fregat 11 minutes later" (about +21 min, consistent with the kit). | as listed |
| Target orbit at injection | apogee 952,022 km, perigee 6,722 km, inclination 14.98 deg (kit; units as printed, perigee probably a radius) | kit |
| Sunshield | Autonomous: after separation Gaia pointed at the Sun and started deploying the 10.5 m sunshield and releasing the launch bipods; ESA PR: "deployed in a 10-minute automatic sequence, completed around 88 minutes after launch" (about 10:40 UTC). | arXiv 1609.04153 section 4.1; ESA PR above |
| Day-2 manoeuvre | 2013-12-20: orbit manoeuvre of 23.5 m/s (turn-and-burn) to remove launcher dispersion. Pre-launch ESA plan was "about 27 hours after liftoff ... around 30 minutes" (a plan, not a result; actual burn start/duration not found). | arXiv 1609.04153; https://www.esa.int/Enabling_Support/Operations/Mission_control_ready_for_Gaia_launch |
| L2 insertion | Transfer 26 days. Insertion burn split in two: 7 January 2014 (night; ESA news 8 Jan: "Last night, a critical manoeuvre boosted Gaia into its ... orbit"; "almost two-hour firing") and 14 January 2014 (about 15:30 GMT small burn); total delta-v 166.3 m/s. ESA operations page earlier quoted "8 January" as the planned injection date; actual 7 Jan. Exact start time and burn length of the 7 Jan burn not found beyond "almost two hours". | arXiv 1609.04153; https://www.esa.int/Science_Exploration/Space_Science/Gaia/Gaia_enters_its_operational_orbit ; https://www.esa.int/Enabling_Support/Operations/The_experts_behind_Gaia_s_arrival_at_nothingness ; https://www.esa.int/Enabling_Support/Operations/Gaia_operations |
| Orbit (sizes disagree by definition) | Lissajous orbit around Sun-Earth L2, about 1.5 million km from Earth, period about 180 days. ESA 2014: "263 000 x 707 000 x 370 000 km". Gaia Collaboration 2016: amplitudes "120 000 km x 340 000 km and 180 000 km (in and perpendicular to the ecliptic plane)". ESA retrospective page: "typically 200 000 x 200 000 x 90 000 km". The ESA 2014 numbers are about twice the 2016 amplitudes (full extent vs amplitude); label which you use. | ESA operational-orbit page above; arXiv 1609.04153 section 5.1; https://www.esa.int/Science_Exploration/Space_Science/Gaia/Journey_to_orbit |
| Superlative | ESA fact sheet: "creating the largest and most precise 3D map of the Milky Way". At launch, ESA PR 44-2013: "Gaia is destined to create the most accurate map yet of the Milky Way." | fact sheet and PR URLs above |

### What the /fly launch model would get wrong

- Fregat burns twice with coasts: parking-orbit burn (2:16, +10:23 to +12:39), about 9 min coast, long second burn (15:34, +21:25 to +36:59), 5 min coast, then separation at +41:59. A single-burn upper stage would put separation about 20 min too early.
- Soyuz-STB/Fregat-MT from ELS (Kourou, 5.2 deg N) is not the repo's Soyuz-FG/Fregat at Baikonur (`soyuz-fg-fregat.json`, Site 31/6). Pad, azimuth, and the four-booster jettison time (+1:58) need a new profile; the existing file's Fregat timing was built around Mars Express (second burn about 1 h 32 min).
- No recovery; Fregat later does a third burn to a graveyard orbit (+58:20), after Gaia is gone.
- L2 insertion is two burns (7 and 14 Jan), the first about two hours; not one burn at arrival. Total 166.3 m/s dwarfs JWST/Euclid corrections. Day-2 burn 23.5 m/s.
- The sunshield is the only deployment (finished about 88 min after launch), unlike JWST's multi-day sequence.
- Transfer is 26 days to the first insertion burn, 26-ish days from launch (19 Dec to 7 Jan is 19 days; the paper's "26 days" counts to 14 Jan, so state both).

### Gaps

- Actual start time and duration of the 20 Dec and 7 Jan burns; ESOC burn logs not found.
- Original arianespace.com kit not re-fetched (mirror used).
- The kit's targeted orbit "perigee 6,722 km" is ambiguous (altitude vs radius).

---

## 4. Images

Selection rule: NASA public domain first (allowlist `PD-NASA`), then CC-licensed Commons files that are on the allowlist. Direct URLs are for the full-size file.

### JWST (all NASA, public domain, `PD-NASA`)

| # | Page | Direct image | Credit | Licence |
|---|---|---|---|---|
| 1 | https://images.nasa.gov/details/NHQ202112250011 (Ariane 5 launches Webb, 25 Dec 2021, ELA-3) | https://images-assets.nasa.gov/image/NHQ202112250011/NHQ202112250011~orig.jpg (HTTP 200, 2.7 MB) | NASA/Bill Ingalls | NASA media, public domain |
| 2 | https://images.nasa.gov/details/NHQ202112250006 (launch) | https://images-assets.nasa.gov/image/NHQ202112250006/NHQ202112250006~orig.jpg (HTTP 200, 1.6 MB) | NASA/Chris Gunn | NASA media, public domain |
| 3 | https://images.nasa.gov/details/GSFC_20171208_Archive_e000964 (sunshield layers unfolded in the Northrop Grumman test, Redondo Beach; a spacecraft photo, not a launch photo) | https://images-assets.nasa.gov/image/GSFC_20171208_Archive_e000964/GSFC_20171208_Archive_e000964~orig.jpg (not size-checked) | NASA (GSFC archive; the exact credit line was not read, check the details page; Northrop Grumman built the test article) | NASA media, public domain (verify that the credit line is not a third party) |

Other launch frames from the same set: NHQ202112250022 (Gunn; orig 12 MB), plus roll-out/prelaunch NHQ202112230012/-20 (Ingalls). NASA's own Webb launch-day Flickr frames are also on Commons as Public domain.

### Euclid

| # | Page | Direct image | Credit | Licence |
|---|---|---|---|---|
| 1 | https://photojournal.jpl.nasa.gov/catalog/PIA25783 (Euclid being secured to the Falcon 9 adapter, 23 June 2023; real-hardware photo) | https://images-assets.nasa.gov/image/PIA25783/PIA25783~orig.jpg (also Commons https://commons.wikimedia.org/wiki/File:Euclid_Spacecraft_in_Cleanroom_(PIA25783).jpg, tagged "Public domain") | Photojournal credit line reads "ESA" (images.nasa.gov secondary creator "ESA") | **Unclear.** Hosted by NASA/JPL and tagged public domain on Commons, but the photographer credit is ESA, so the PD-NASA tag may not hold. Treat as ESA content until confirmed. |
| 2 | https://www.esa.int/ESA_Multimedia/Images/2023/07/Euclid_liftoff (liftoff) | page's og:image thumbnail only: https://media.esa.int/legacy/web/images/esa_multimedia/images/2023/07/euclid_liftoff/24963629-4-eng-GB/266446/image-thumb__266446__social_share/Euclid_liftoff.37bddced.jpg (full-size link not extracted) | SpaceX | "ESA Standard Licence": educational, editorial or informational use only; commercial use excluded; third-party (SpaceX) owned. **Not on the repo allowlist**, would need a waiver. |
| 3 | https://www.esa.int/ESA_Multimedia/Images/2023/07/Euclid_on_launch_pad | thumbnail https://media.esa.int/legacy/web/images/esa_multimedia/images/2023/07/euclid_on_launch_pad/24966392-1-eng-GB/266574/image-thumb__266574__social_share/Euclid_on_launch_pad.d70f69bf.jpg | ESA - S. Corvaja | ESA Standard Licence (same caveat) |

Allowlist-clean alternatives (ESA files uploaded to Commons as CC BY-SA 3.0 IGO, `CC-BY-SA-3.0-IGO`), all artist's impressions / renders, so they need the "artist's concept" caption rule from AGENTS.md: Euclid spacecraft ESA24912474 (https://upload.wikimedia.org/wikipedia/commons/b/b7/Euclid_spacecraft_ESA24912474.jpg), "Euclid on its way to L2" ESA24898498, "Euclid's sunny side" ESA24912429 (https://upload.wikimedia.org/wikipedia/commons/1/13/Euclid%E2%80%99s_sunny_side_ESA24912429.jpg), "Euclid ESA376594" (https://upload.wikimedia.org/wikipedia/commons/a/a0/Euclid_ESA376594.jpg). Credit: "European Space Agency". I found no CC-licensed photograph of the Euclid launch on Commons (searches for "Euclid Falcon 9 launch", categories "Euclid (spacecraft)"; about 46 files, all renders, graphics or the PIA25783 photo). SpaceX's own Flickr images (often CC0) were not checked.

### Gaia

| # | Page | Direct image | Credit | Licence |
|---|---|---|---|---|
| 1 | https://www.esa.int/ESA_Multimedia/Images/2013/12/Gaia_liftoff5 (Soyuz VS06 liftoff, 19 Dec 2013) | thumbnail https://media.esa.int/legacy/web/images/esa_multimedia/images/2013/12/gaia_liftoff5/13462262-2-eng-GB/157303/image-thumb__157303__social_share/Gaia_liftoff.2df768ff.jpg | ESA - S. Corvaja, 2013 | ESA Standard Licence (editorial/educational/informational only). **Not on the allowlist**; waiver needed. |
| 2 | https://commons.wikimedia.org/wiki/File:Gaia_spacecraft.jpeg (artist's impression) | https://upload.wikimedia.org/wikipedia/commons/4/49/Gaia_spacecraft.jpeg (818 x 697) | European Space Agency | CC BY-SA 3.0 IGO (`CC-BY-SA-3.0-IGO`, allowed). Concept art. Larger render: https://upload.wikimedia.org/wikipedia/commons/f/fd/Gaia_observes_the_Milky_Way_ESA24305955.jpeg (3508 x 2480, same licence) |
| 3 | https://commons.wikimedia.org/wiki/File:VST_Snaps_Gaia_en_Route_to_a_Billion_Stars.jpg (ESO survey telescope picture of Gaia on its way to L2; a real photo of the spacecraft in flight, a faint streak) | https://upload.wikimedia.org/wikipedia/commons/f/fa/VST_Snaps_Gaia_en_Route_to_a_Billion_Stars.jpg (1880 x 1019) | ESO (potw1407a) | CC BY 4.0 (`CC-BY-4.0`, allowed) |

Also found: "GAIA (14050944939).jpg" (CC BY 2.0, DLR German Aerospace Center; subject not read, likely an exhibit model), Gaia ground-segment model photos by ESA_events (CC BY-SA 2.0) and a Bourget 2013 model (CC BY-SA 3.0). I found no allowlist-clean photograph of the Gaia launch or of the flight spacecraft.

### Licence summary

- NASA: public domain, allowlist `PD-NASA`. Safe for all three JWST images.
- ESA, as of the current esa.int terms (https://www.esa.int/terms-and-conditions/terms-and-conditions-for-images-and-videos): images are for "education, editorial and/or information purposes only. All other uses (e.g. commercial ones) are excluded"; "Some images or videos ... are licensed under Creative Commons (CC BY-SA 3.0 IGO)". The launch photos checked (Euclid_liftoff, Euclid_on_launch_pad, Gaia_liftoff5) display "ESA Standard Licence", not a CC licence; third-party credit (SpaceX) shown on the Euclid liftoff pages. These are not free content and not on the repo allowlist.
- ESA graphics that were uploaded to Commons as CC BY-SA 3.0 IGO remain CC (share-alike, attribution).
- I did not find an "all rights reserved" statement for Arianespace/CNES launch photos; they were not examined (ESA pages carry the ESA Standard Licence terms above, and the Arianespace/CNES photo terms were not checked).

---

## 5. Cross-mission summary (for the data files)

| | JWST | Euclid | Gaia |
|---|---|---|---|
| Liftoff UTC | 2021-12-25 12:20:00 | 2023-07-01 15:12 (seconds not found) | 2013-12-19 09:12:19.6 |
| Vehicle | Ariane 5 ECA, VA256, ELA-3 | Falcon 9 Block 5 (B1080-2), SLC-40 | Soyuz-STB/Fregat-MT, VS06, ELS |
| Separation (T+) | about 27 min (kit +27:07 from H0) | about 41 min (15:53 UTC) | 41:59 |
| Upper-stage burns | 1 (about 16 min) | 2 (5:15, coast about 9 min, 78 s) | 2 plus a third later (2:16, coast about 9 min, 15:34) |
| Recovery | none | booster landed on ASOG, about T+8.5 min | none |
| Cruise burns | MCC-1a 26 Dec 00:50 (about 65 min), MCC-1b 28 Dec 00:20 (567 s), MCC-2 24 Jan 19:00 (297 s) | TCM1 3 Jul (2.14 m/s), TCM about 21 Jul (0.19 m/s); no insertion | 20 Dec (23.5 m/s), insertion 7 Jan (about 2 h) and 14 Jan; 166.3 m/s total |
| L2 arrival | 2022-01-24 (day 30) | 2023-07-28 (ESA, day 27) | 2014-01-07/14 (day 19/26) |
| Orbit | halo, 250,000-832,000 km from L2, about 6 months | halo, 400,000-800,000 km radius, about 6 months | Lissajous, 263,000 x 707,000 x 370,000 km (ESA) or 120,000 x 340,000 x 180,000 km amplitudes (paper), 180 days |
| Superlative | "world's largest and most complex space science observatory" (NASA) | "first ESA science mission ... 26 GHz K-band ... from the second Sun-Earth Lagrange orbit" (SPIE paper) | "largest and most precise 3D map of the Milky Way" (ESA fact sheet) |

## 6. Not covered by this research

- No SpaceX primary source for the Euclid booster (B1080, ASOG, landing time); Spaceflight Now's page is JavaScript-rendered and returned no text.
- No check of translation, i18n, or how the repo's existing `launch-profiles/*.json` schema would need to be extended for a three-burn Fregat or the two-burn Falcon 9 second stage; only the profile names, launch sites and `byMission` / `payloadSeparationDelayByMissionS` keys were looked at.
- Wikipedia was used only as a pointer or second source; no number above depends on it alone, except the JWST serial 5113 and "ECA+" label.
- No visual inspection of any image was performed; sizes and licences come from API metadata and page text.
- Euclid, Gaia and JWST data-quality and "good/approx" labels for the repo's `timeClass` were not assigned.

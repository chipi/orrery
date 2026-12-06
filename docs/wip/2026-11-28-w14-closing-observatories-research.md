# Closing W14: Spektr-RG, Hitomi, XMM-Newton, Planck + Herschel (research, 2026-11-28)

Scope: sourced flight facts for the four observatories in "Closing W14" of `2026-11-28-w14-observatory-flights-plan.md`, same format as `2026-11-28-l2-missions-research.md`. Read-only research; no repo files edited. Fetches went through the WebFetch tool (a summarising model, so quotes below are as returned by it; verify any number you will hard-code against the linked page) plus a few direct HTTP requests with `User-Agent: orrery-data-fetch/1.0`. "Not found" means I searched and did not find a published number. About 40 searches/fetches were used.

Conventions: times are UTC unless stated. JST = UTC+9, MSK = UTC+3, CET = UTC+1, CEST = UTC+2. "H0" in Ariane material is Vulcain ignition; liftoff is H0 + 7.3 s (see Planck/Herschel).

Licence allowlist: see section 1 of the L2 research file (`scripts/license-allowlist.ts`). ESA Standard Licence is not on it; CC-BY-SA-3.0-IGO, CC-BY-4.0, CC-BY-2.0, CC-BY-3.0, CC-BY-SA-4.0, PD-NASA are.

---

## 1. Spektr-RG (SRG: eROSITA + ART-XC), launched 2019-07-13

### Facts

| Item | Value | Source |
|---|---|---|
| Liftoff | 2019-07-13 15:30:56.955 MSK = **12:30:56.955 UTC** (planned 15:30:57 MSK) | RussianSpaceWeb https://russianspaceweb.com/spektr-rg-launch-attempt2.html ; ILS "3:30:57 p.m. Moscow time" https://www.ilslaunch.com/proton-with-spektr-rg-observatory-successfully-launched-from-baikonur/ ; Predehl et al. (A&A) via https://ar5iv.labs.arxiv.org/html/2104.13267 "15:30:57 Moscow time". DLR gives 14:31 CEST (= 12:31 UTC, rounded) https://www.dlr.de/en/images/2019/3/proton-launcher-carrying-srg-and-erosita |
| Launcher / pad | Proton-M with Blok DM-03 upper stage (not Briz-M), Baikonur Site 81 (pad 24). Scrubbed 21 Jun 2019 (upper-stage battery) and 12 Jul (insulation), flew 13 Jul | RussianSpaceWeb pages above; ILS above; DLR page above |
| Proton stages (from liftoff) | stage I cutoff/separation 123.7 s; stage II cutoff/separation 330.7-331.4 s; stage III main-engine cutoff 571.8 s; steering-engine cutoff/separation 583.7 s. Fairing jettison time: not found | RussianSpaceWeb attempt2 page |
| DM-03 burns | burn 1 at T+15:44, 3 min 11 s, +695.93 m/s; burn 2 at T+1:37:00, 9 min 27 s, +3,957.32 m/s; spacecraft separation "13 minutes after the completion of the second maneuver" (about T+1:59:30). Separation "at 5:30 pm Moscow time" = 14:30 UTC, "two hours later" | RussianSpaceWeb attempt2 page; ILS page |
| DM-03 after separation | Satellitetoday/ILS-derived text (search result, not re-read on the primary page): about 1.16 h after separation DM-03 manoeuvred to a safe orbit, two firings of 300 s and 260 s | https://satellitetoday.com/launch/2019/07/15/russia-successfully-launches-space-telescope (search snippet only) |
| Launch mass | Navigator platform total 2,712 kg, science payload 1,170 kg (paper). RussianSpaceWeb: 2,704 kg "based on actual measurements at the launch site", max projected 2,747 kg; science payload 1,210 kg; its older launch-page text says about 2,900 kg. Sources disagree; the A&A paper is the best-sourced | https://ar5iv.labs.arxiv.org/html/2104.13267 ; https://russianspaceweb.com/spektr-rg-launch-attempt2.html ; https://russianspaceweb.com/spektr_rg.html |
| Transfer | about 100 days to L2 ("day 100") | arXiv 2104.13267 (A&A 656, A132); ILS "100-day flight" |
| Correction 1 | 2019-07-22 (launch + 10 d): 15.98 kg propellant, delta-v 13.59 m/s | arXiv 2104.13267 |
| Correction 2 | 2019-08-06 (launch + 25 d): 4.09 kg, 3.49 m/s. Two impulses 4 h apart, 14:30 and 18:35 UTC | arXiv 2104.13267 ; ruaviation.com (search snippet) https://www.ruaviation.com/news/2019/8/7/13940/ (page itself did not load) |
| Correction 3 = L2 insertion | 2019-10-21; "ground control inserted the spacecraft into orbit around L2". Burn time and delta-v: not found | RussianSpaceWeb https://russianspaceweb.com/spektr_rg.html ; search snippet of A&A abstract https://www.aanda.org/10.1051/0004-6361/202141179 |
| Orbit | Halo orbit about Sun-Earth L2, about 1.5 million km from Earth, period about 6 months. Size, two sources: (a) A&A abstract (search snippet): major semi-axis about 750,000 km in the ecliptic plane and about 400,000 km perpendicular; (b) ar5iv text of the same paper (fetch-tool summary): max distance from L2 in the ecliptic about 920,000 km, about 700,000 km and 550,000 km toward the north and south ecliptic poles. **Conflict, not resolved**; read the paper's section on the orbit by hand | https://www.aanda.org/10.1051/0004-6361/202141179 ; https://ar5iv.labs.arxiv.org/html/2104.13267 |
| Science start | survey began 2019-12-13 (eROSITA) | https://arxiv.org/abs/2010.03477 |
| Rocket fates | Not published on any page I read. Proton stages fall in Kazakhstan drop zones and DM-03 is expendable; not confirmed from a source | not found |

### What the /fly launch model would get wrong

- DM-03 burns twice (3:11 at T+15:44, 9:27 at T+1:37:00) with a coast of about 1 h 20 min between burn 1 and burn 2, then separation about 13 min after burn 2 (about T+2 h). Plan says `proton-m-briz-m` is approximate: the flight used DM-03.
- Two small TCMs (13.6 and 3.5 m/s) and then a third at arrival on day 100 (21 Oct); insertion delta-v is not published.
- Halo size is disputed between the two published readings above.

---

## 2. Hitomi (ASTRO-H), launched 2016-02-17, lost 2016-03-26

### Facts

| Item | Value | Source |
|---|---|---|
| Liftoff | 2016-02-17 17:45 JST = **08:45 UTC** (seconds not in what I read) | JAXA https://global.jaxa.jp/press/2016/02/20160217_h2af30.html ; ESA https://sci.esa.int/web/hitomi/-/57421-liftoff-for-astro-h-now-in-orbit-as-hitomi ("08:45 GMT") |
| Launcher / pad | H-IIA flight 30 (F30), Yoshinobu Launch Complex, Tanegashima Space Center. Configuration (202 vs 204) not read | JAXA release above |
| Separation | about 14 min 15 s after liftoff | JAXA release above; ESA page above |
| Flight sequence | Fairing, first-stage cutoff, second-stage burns: not found. The MHI live-commentary PDF https://www.mhi.com/products/space/pdf/h2a_f30.pdf (countdown only) and the JAXA "Flight Sequence (Quick Estimation)" PDF linked from the JAXA release were not read in full | not found |
| Launch mass | 2.7 t ("Total weight 2.7 t") | JAXA report slides https://global.jaxa.jp/projects/sat/astro_h/files/topics_20160524.pdf (spec table: circular orbit, about 575 km, inclination 31.0 deg, period about 96 min, 2.7 t) |
| Orbit after separation | apogee 576.5 km (planned 575.0), perigee 574.4 km (planned 574.0), inclination 31.0 deg, period 96.2 min | JAXA launch-result figures as quoted in a search summary of https://www.isas.jaxa.jp/en/topics/000558.html (page itself not re-read; verify) |
| Attitude anomaly start | estimated about 04:10 JST on 26 Mar = **19:10 UTC on 25 Mar**. Cause per JAXA: after the end of an attitude manoeuvre (planned end 03:22 JST), the IRU bias-rate estimate stayed at an erroneous 21.7 deg/h, the reaction wheels spun the satellite up, the attitude control later led to a thruster misfire sequence that accelerated rotation | JAXA investigation slides https://global.jaxa.jp/projects/sat/astro_h/files/topics_20160524.pdf (slides 3.2, 4.2) |
| Ground contacts during anomaly | Maspalomas 05:49-06:02 JST, 07:31-07:44 JST, Mingenew 09:52-10:04 JST: satellite already in anomaly | same slides |
| Breakup | estimated about 10:42 JST (+/- 11 min) on 26 Mar = **01:42 UTC on 26 Mar**; both solar array paddles (and the extensible optical bench) likely broke off at their bases from rotation loads | same slides |
| Loss of signal | no radio signal from the scheduled start of operations at 16:40 JST on 26 Mar = 07:40 UTC | JAXA press release https://global.jaxa.jp/press/2016/03/20160327_hitomi.html |
| Tracking | JSpOC reported Hitomi separated into 5 pieces on 26 Mar (a later count of ten is on Wikipedia only) | JAXA slides; https://en.wikipedia.org/wiki/Hitomi_(satellite) (Wikipedia, last resort) |
| End of mission | 28 Apr 2016: JAXA ceased recovery. Two separated objects reentered on 20 and 24 Apr (JAXA estimate) | JAXA slides; press release https://global.jaxa.jp/press/2016/04/20160428_hitomi.html (search result, not re-read) |
| Rocket fates | Not found for F30 stages | not found |

### What the /fly launch model would get wrong

- The loss is not at liftoff: the failure came 37 days after launch, so the orbit view runs about 37 days, with the anomaly at 25 Mar 19:10 UTC and breakup 26 Mar 01:42 UTC (about 6.5 h later), not at the "loss of signal" time (07:40 UTC), which is after the breakup.
- Orbit is circular, 575 km, 31 deg (low-inclination from Tanegashima).

---

## 3. XMM-Newton, launched 1999-12-10

### Facts

| Item | Value | Source |
|---|---|---|
| Liftoff | 1999-12-10 14:32 UTC (15:32 CET). Seconds not found | ESA https://sci.esa.int/web/xmm-newton/-/38447-10-december-launch ; https://sci.esa.int/web/xmm-newton/-/13134-ariane-flight-504-soars-into-the-sky ("14:32 UTC") |
| Launcher / pad | Ariane 5 (G), flight 504 (V119), Kourou. The pad name (ELA-3) was not on the pages I read; task text says ELA-3, not verified here | ESA pages above |
| Flight sequence | Booster separation, fairing jettison, end of main-stage burn: **times not found**. ESA's "Ariane 504 launch table" page (https://sci.esa.int/web/xmm-newton/-/13100-ariane-504-launch-table) holds only an image caption in text form | not found |
| Separation | 29 min 10 s after liftoff at 826 km altitude (search-result summary of ESA text; the fetched ESA text says "twenty-nine minutes after liftoff"). One search summary said "31 minutes", not corroborated | https://sci.esa.int/web/xmm-newton/-/38447-10-december-launch |
| Injection orbit | perigee 825.6 km, apogee 113,946 km; "injected to within 1.5 km of its target" | ESA 38447 page above |
| Launch mass | not found on the pages read (hydrazine load 530 kg, of which 276 kg used in the first-orbit burns) | https://spaceflightnow.com/ariane/v119/991215xmmorbit.html |
| Orbit raising | "Three perigee boosts (the first in two parts)" raise perigee to the nominal 7,000 km. 11 Dec 1999: first-orbit burns of 53 min and 98 min (perigee to about 4,900 km); the second thruster firing photographed 11 Dec 15:22 CET; longest burn delta-v 87 m/s; a 40-min burn on the second orbit; a 55-min final manoeuvre. Final apogee trim 16 Dec 1999 11:30 UT. **Conflict:** one ESA page gives that last burn as 92 s, the Spaceflight Now/ESA text says 55 min. Exact dates of the second-orbit burns: not found | https://sci.esa.int/web/xmm-newton/-/13159-xmm-into-operational-orbit ; https://spaceflightnow.com/ariane/v119/991215xmmorbit.html ; https://sci.esa.int/web/xmm-newton/-/13175-xmm-reaches-its-final-orbit |
| Operational orbit | about 7,000 km perigee and 114,000 km apogee (altitudes), inclination about 40 deg, period about 48 h | search summary of ESA https://www.esa.int/Science_Exploration/Space_Science/XMM-Newton_factsheet and https://sci.esa.int/web/xmm-newton/-/38447-10-december-launch ; inclination "40 degrees" only from the search summary, verify |
| Rocket fates | Not found | not found |

### What the /fly launch model would get wrong

- Ariane 5G (not the repo's ECA profile): upper stage EPS L5, one burn to a transfer-type ellipse, separation about 29 min 10 s, perigee 826 km: so no L2-style direct injection and no operational perigee yet.
- Orbit raising is spacecraft-driven: the first perigee burns on 11 Dec, the last trim 16 Dec, so the ellipse changes during the first week (826 -> 4,900 -> 7,000 km perigee; apogee about 114,000 km throughout).

---

## 4. Planck and Herschel, launched together 2009-05-14

### Facts

| Item | Value | Source |
|---|---|---|
| H0 (Vulcain ignition) | **13:12:00 UTC** (15:12:00 CEST). ESA's timeline labels this "Liftoff" but its offsets equal Spaceflight Now's H0 offsets, so it is H0; real liftoff = H0 + 7.3 s = 13:12:07.3 UTC. ESA press page: "at 13:12 UTC (15:12 CEST)" | https://www.esa.int/Science_Exploration/Space_Science/Herschel_and_Planck/Herschel_and_Planck_launch_timeline ; https://spaceflightnow.com/ariane/v188/timeline.html ; https://www.esa.int/Enabling_Support/Operations/ESA_en_route_to_the_origins_of_the_Universe |
| Launcher / pad | Ariane 5 ECA, flight 188 (V188), Kourou ELA-3 (pad name from ESA/Arianespace norm; the timeline pages say "Europe's Spaceport"). ESA's Herschel operations page prints "13:12 CEST", which is a typo for UTC | https://www.esa.int/Enabling_Support/Operations/Herschel |
| Sequence (CEST on ESA timeline, H0-based; UTC = CEST - 2 h) | boosters jettisoned 15:14:18 (H0+2:18, about 42 mi); fairing 15:16:02 (SFN: H0+4:03, about 50 s later than usual to protect Herschel; 1 s difference between sources); main-stage cutoff 15:20:55 (H0+8:55, 133 mi, 15,730 mph); stage separation 15:21:01 per SFN (H0+9:01); upper-stage ignition 15:21:05 (H0+9:05); upper-stage cutoff ESA 15:36:40 (H0+24:40) vs SFN H0+24:49 (**9 s conflict**); Herschel separation 15:37:58 (H0+25:58); Sylda 5 separation 15:39:24 (H0+27:24); Planck separation 15:40:29 (H0+28:29). In UTC: Herschel 13:37:58, Planck 13:40:29 | ESA timeline above ; SFN timeline above |
| Single upper-stage burn | yes: ignition H0+9:05 to cutoff about H0+24:40-24:49 (about 15.5 min), then two separations; Planck is released after the stage is reoriented and spun up | ESA timeline; https://www.esa.int/Science_Exploration/Space_Science/Planck/Launch_and_early_operations |
| Separation altitude | about 1,100 km (Herschel), about 1,700 km (Planck), over the east coast of Africa | ESA timeline above |
| Injection orbit | SFN, in miles: 168 mi x 741,682 mi (about 270 km x 1.19 million km), inclination 6 deg. Arianespace kit not read, so treat as second-hand | SFN timeline |
| Masses | stack about 5.7 t, about 11 m x 4.5 m. Herschel 3,400 kg (launch mass; ESA ops page). **Planck mass: not found** (ESA Planck factsheet URL returned 404; do not hard-code a number from memory) | https://www.esa.int/Science_Exploration/Space_Science/Herschel_and_Planck/Herschel_and_Planck_launch_timeline ; https://www.esa.int/Enabling_Support/Operations/Herschel |
| Herschel cruise | L+1 d (15 May 2009): perigee-velocity correction / launch-dispersion trajectory correction, 8.7 m/s; a fine correction planned about L+12 d; "no insertion manoeuvre is needed"; about 60 days to the operational orbit (mid-July 2009). ESA's navigation page says a single TCM was performed, 15 May. Whether the L+12 d correction happened: not found | https://www.esa.int/Enabling_Support/Operations/Herschel ; https://sci.esa.int/web/herschel/-/34699-orbit-navigation ; https://www.esa.int/Science_Exploration/Space_Science/Herschel/Journey |
| Herschel orbit | **Conflict on label and size:** ESA "Journey" and launch timeline: quasi-halo about L2 with average amplitude 800,000 km. ESA orbit/navigation page: Lissajous, average amplitude about 700,000 km, about +/-500,000 km out of the ecliptic, period about 178 days, Earth distance 1.2-1.8 million km, station-keeping about monthly. Use "large halo-like (Lissajous) orbit" and label the size by source | https://www.esa.int/Science_Exploration/Space_Science/Herschel/Journey ; https://sci.esa.int/web/herschel/-/34699-orbit-navigation |
| Planck cruise | manoeuvre 1 right after separation; manoeuvre at about L+30 h (15 May); mid-course manoeuvre starting 5 Jun 2009 (scheduled 19:00 CEST), thruster firing of about 46 h, total change of speed 155 m/s (search-snippet reading of ESA; verify); "touch-up" burn 17 Jun 2009 evening, about 3 h, planned 5-10 m/s; **insertion into the L2 orbit 2 Jul 2009** (scheduled 19:00 CEST = 17:00 UTC; delta-v not found). Planck has no dedicated engine, it uses thrusters | https://www.esa.int/Enabling_Support/Operations/Planck_satellite_manoeuvre_aims_at_L2_arrival ; https://esa.int/Enabling_Support/Operations/Planck_touch-up_manoeuvre_complete ; https://www.esa.int/Science_Exploration/Space_Science/Planck/Launch_and_early_operations |
| Planck orbit | Lissajous orbit about L2 with average amplitude about 400,000 km; L2 1.5 million km from Earth | https://www.esa.int/Science_Exploration/Space_Science/Herschel_and_Planck/Herschel_and_Planck_launch_timeline ; https://www.esa.int/Enabling_Support/Operations/Planck_satellite_manoeuvre_aims_at_L2_arrival |
| First signal | 15:49:00 CEST for both (about 36 min after launch) | ESA timeline ; ESA Planck early-ops page |
| Rocket fates | Not found; Sylda 5 and EPS/ESC-A are expendable, not stated in sources read | not found |

### What the /fly launch model would get wrong

- One launch, two payloads, separate separations 2 min 31 s apart (Herschel at H0+25:58, Planck at H0+28:29), different altitudes and slightly different departure; Herschel arrives about mid-July (day about 60), Planck's big burns run to 2 Jul (day 49).
- The 5 Jun Planck burn (about 46 h, 155 m/s) is not a short impulse; do not draw it as a point burn.
- ESA's "liftoff 15:12:00" is H0, not liftoff; the first-signal and sequence times shift by 7.3 s if you use real liftoff.

---

## 5. Images

Selection rule as before: NASA PD, then CC-licensed Commons files on the allowlist. I have not viewed any image; licence strings come from the Commons API (`extmetadata`), so verify the file page before use.

### Spektr-RG

| # | File page | Credit | Licence | Subject |
|---|---|---|---|---|
| 1 | https://commons.wikimedia.org/wiki/File:Spektr-RG_payloads.png | DLR German Aerospace Center | CC BY 2.0 | render of SRG with eROSITA and ART-XC (concept art) |
| 2 | https://commons.wikimedia.org/wiki/File:SPEKTR_RG.png | DLR | CC BY 3.0 de (allowlist has CC-BY-3.0 only; check) | Spektr-RG telescope render |
| 3 | https://commons.wikimedia.org/wiki/File:MAKS_Airshow_2013_(Ramenskoye_Airport,_Russia)_(525-09).jpg | Vitaly V. Kuzmin | CC BY-SA 4.0 | model of the spacecraft at MAKS 2013 (a model photo, not flight hardware) |

Launch photo candidates: DLR "Proton launcher carrying SRG and eROSITA" https://www.dlr.de/en/images/2019/3/proton-launcher-carrying-srg-and-erosita (licence not read); none found on Commons.

### Hitomi

| # | File page | Credit | Licence | Subject |
|---|---|---|---|---|
| 1 | https://commons.wikimedia.org/wiki/File:ASTRO-H_%27HITOMI%27.jpg | JAXA/ISAS | CC BY 4.0 | the spacecraft at the press unveiling in Tsukuba (a real-hardware photo) |
| 2 | https://commons.wikimedia.org/wiki/File:Astro-H_schema_(en).png | NASA | Public domain | labelled schematic |
| 3 | https://commons.wikimedia.org/wiki/File:Hitomi.png | NASA | Public domain | Hitomi illustration |

Other: "PerA Chandra+SXS.jpg" and "Per A spectra comparison.png" (NASA PD, science result). No launch photo of H-IIA F30 found on Commons (JAXA terms not checked, so JAXA launch photos are unused).

### XMM-Newton

| # | File page | Credit | Licence | Subject |
|---|---|---|---|---|
| 1 | https://commons.wikimedia.org/wiki/File:Artist_rendering_of_the_XMM-Newton_telescope_against_Earth.jpg | ESA/XMM-Newton | CC BY-SA 3.0 IGO | artist's rendering over Earth |
| 2 | https://commons.wikimedia.org/wiki/File:XMM-Newton_spacecraft_animations_(SVS20399_-_XMM_Beauty_Still).jpg | NASA SVS (NASA/ESA) | Public domain | rendered flyby still |
| 3 | https://commons.wikimedia.org/wiki/File:Happy_Birthday_XMM-Newton_ESA504605.jpg | ESA | CC BY-SA 3.0 IGO | 25th-anniversary visual |

All three are renders (caption rule applies). Launch photos: ESA pages exist (e.g. https://www.esa.int/ESA_Multimedia/Images/2002/02/Ariane_504_launch) but I did not read their licence line; ESA's default would be the ESA Standard Licence (not on the allowlist). No CC launch photo found on Commons. A mock-up photo (CC0-like "Public domain", Kucharek) https://commons.wikimedia.org/wiki/File:XMM-Newton_Mock-up_in_Darmstadt.jpg exists.

### Planck and Herschel

| # | File page | Credit | Licence | Subject |
|---|---|---|---|---|
| 1 | https://commons.wikimedia.org/wiki/File:Planck_Spacecraft_(Artist_Concept)_(PIA13953).tiff | ESA/NASA/JPL-Caltech | Public domain (as tagged on Commons; ESA credit means check) | Planck artist's concept |
| 2 | https://commons.wikimedia.org/wiki/File:Herschel_Space_Observatory.jpg | NASA | Public domain | Herschel artist's impression |
| 3 | https://commons.wikimedia.org/wiki/File:Herschel_Space_Observatory_at_ESTEC.JPG | Apoc2400 | CC BY-SA 3.0 | Herschel flight-model photo in the ESTEC test hall |

Also: Planck full-scale model photos by Mike Peel (CC BY-SA 4.0), e.g. https://commons.wikimedia.org/wiki/File:Model_of_the_Planck_Satellite.jpg. Launch photos exist on ESA (https://www.esa.int/ESA_Multimedia/Images/2009/05/Ariane_5_with_Herschel_and_Planck, https://www.esa.int/ESA_Multimedia/Images/2017/05/Ariane_5_V188) but licence not read; none found on Commons.

### Licence note

ESA launch photographs seen in the previous research carried the ESA Standard Licence (editorial/educational use only, not on the allowlist); I assumed the same for the ESA launch pages above and did not check each. NASA images on Commons were taken as PD from the API field.

---

## 6. Cross-mission summary

| | Spektr-RG | Hitomi | XMM-Newton | Planck + Herschel |
|---|---|---|---|---|
| Liftoff UTC | 2019-07-13 12:30:56.955 | 2016-02-17 08:45 (seconds not found) | 1999-12-10 14:32 (seconds not found) | 2009-05-14 13:12:07.3 (H0 13:12:00) |
| Vehicle / pad | Proton-M + DM-03, Baikonur Site 81 | H-IIA F30, Tanegashima | Ariane 5G (flight 504), Kourou | Ariane 5 ECA (V188), Kourou |
| Separation (T+) | about 2 h 0 min | 14:15 | 29:10 (826 km) | Herschel H0+25:58, Planck H0+28:29 |
| Upper-stage burns | 2 (3:11 at T+15:44; 9:27 at T+1:37:00) | not found | not found | 1 (about 15.5 min) |
| Mass | 2,712 kg (paper) | 2.7 t | not found | stack 5.7 t; Herschel 3,400 kg; Planck not found |
| Orbit | halo round L2, about 6 months | 575 km, 31 deg, 96 min | 7,000 x 114,000 km, about 40 deg, about 48 h | Herschel quasi-halo 700,000-800,000 km; Planck Lissajous 400,000 km |
| Burns | 22 Jul 13.59 m/s; 6 Aug 3.49 m/s; 21 Oct insertion | none; lost 25-26 Mar | 11 Dec (53 + 98 min), 2nd orbit 40 min, 16 Dec trim | Herschel 15 May 8.7 m/s; Planck 15 May, 5 Jun (155 m/s), 17 Jun, 2 Jul insertion |
| Arrival / end | 2019-10-21 (day 100) | anomaly 25 Mar 19:10; breakup 26 Mar 01:42 | operational orbit 16 Dec 1999 | Planck 2 Jul 2009; Herschel mid-Jul 2009 (about 60 d) |

## 7. Not published / not found (mark approximate)

- SRG: fairing jettison time; third-correction (insertion) time and delta-v; unified halo size (two readings above); DM-03 post-separation burn times (snippet only); Proton stage fall-zone confirmation.
- Hitomi: H-IIA F30 flight sequence times (fairing, stage cutoffs), second-stage burns; liftoff seconds; launcher stage fates.
- XMM-Newton: flight sequence times for Ariane 504 (boosters, fairing, main-stage cutoff, EPS burn), launch mass, pad name on a fetched page, dates and delta-vs of the second-orbit burns, the last burn's duration (92 s vs 55 min).
- Planck/Herschel: Planck launch mass; Planck 2 Jul insertion delta-v and time; Herschel exact arrival date (mid-July) and whether the L+12 d correction ran; Arianespace kit (not read), so injection orbit is second-hand; 9 s conflict at upper-stage cutoff.
- All four: rocket-stage fates and recovery, not stated on the pages read (expendable launchers; treated as no recovery, not sourced).

## 8. Not covered by this research

- No Arianespace/Starsem/JAXA primary launch kit was read for any of the four (only agency and press pages, and the JAXA investigation slides); the Arianespace V188 and Ariane 504 kits and JAXA's F30 "Flight Sequence" PDF remain unread.
- No image was inspected; licences are Commons API strings. ESA launch-photo licences were not checked.
- Several figures come from search-result summaries rather than a page I read in full (marked "search snippet" / "verify"): SRG A&A orbit semi-axes, SRG DM-03 post-separation burns, Hitomi orbit figures, XMM orbit inclination, Planck 155 m/s and 46 h.
- Wikipedia was used only for the JSpOC piece count and image licence checking, never as the sole source of a flight number.
- No check of how `launch-profiles/*.json` would need extending (DM-03, Ariane 5G, dual-payload separation); no `timeClass` labels assigned.

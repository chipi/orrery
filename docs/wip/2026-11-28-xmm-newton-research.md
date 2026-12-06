# XMM-Newton: sourced facts for /fly (research, 2026-11-28)

Read-only research. Fetches: WebFetch (a summarising model, so quoted strings are as returned; re-check any number you hard-code) and curl with `User-Agent: orrery-data-fetch/1.0` (the ESA fact sheet text, the SpaceNews press page and the HEASARC handbook were read raw). Overlaps section 3 of `2026-11-28-w14-closing-observatories-research.md`; this file adds the launch mass, the extension status and Commons licences. Times are UTC (GMT = UTC in 1999).

## 1. Launch

- Date and time: 10 December 1999, 14:32 UTC. Seconds NOT FOUND.
  - ESA: "lift off precisely as scheduled, at 14:32 GMT (15:32 CET)" https://sci.esa.int/web/xmm-newton/-/38447-10-december-launch
  - Arianespace press page (before launch): "The launch window opens at 15:32 CET (14:32 GMT; 11:32 Kourou time) and closes at 16:02 CET (15:02 GMT)". https://spacenews.com/launch-of-esas-xmm-telescope-on-ariane-504/ (the page's own timeline lists "Ho= 15:32 CET/ 14:32 GMT").
  - ESA fact sheet: "Launch date: 10-Dec-1999 14:32 UT" https://sci.esa.int/xmm-newton/47370-fact-sheet
- Vehicle: Ariane 5, flight 504, "the 4th Ariane 5 flight (Ariane 504)" (SpaceNews press page above). ESA: "very first commercial launch" of Ariane 5 https://www.esa.int/Newsroom/Press_Releases/Europe_s_latest_space_telescope_is_off_to_a_good_start. The variant "5G" is NOT stated on the pages I read; it comes from Wikipedia ("Ariane 5G No. 504" per a search summary) and the earlier research file.
- Pad: Guiana Space Centre, ELA-3. Only source: Wikipedia infobox, "Guiana Space Centre ELA-3", citing ESA BR-250 and Gunter's Space Page (https://en.wikipedia.org/wiki/XMM-Newton). ESA pages say only "Kourou". Not confirmed on a primary page.

## 2. Separation and injection orbit

- Separation: "Twenty-nine minutes after liftoff, the satellite was released into space with an exceptional accuracy." (ESA 38447 page). The earlier file records 29 min 10 s at 826 km from a search summary; I could not re-source the "10 s" from a fetched page. Treat T+29 min as sourced, 29:10 as unverified.
- First telemetry: "Some twenty seconds after XMM's release, its first telemetry was received by the ESOC Mission Control Centre in Darmstadt" (same page).
- Injection orbit: "injected to within 1.5 km of its target, on an orbit with a perigee of 825.6 km and an apogee of 113 946 km" (same page).
- ESA press release 10 Dec 1999: "114,000 kilometers at apogee with a 850-kilometer perigee" (rounded). Inclination at injection: NOT FOUND as a separate number (operational orbit is about 40 deg, section 4).

## 3. Launch mass (critical)

- ESA fact sheet (Science & Technology): "Launch mass: 3800 kg" and, in the spacecraft text, "The satellite, which had a launch mass of 3.8 tonnes". https://sci.esa.int/xmm-newton/47370-fact-sheet (read raw with curl).
- ESA Space Science fact sheet: "Mass: 3.8 tonnes (each X-ray mirror module has a mass of 500 kilograms)". https://www.esa.int/Science_Exploration/Space_Science/XMM-Newton/XMM-Newton_factsheet
- Precise value: 3,764 kg appears only in Wikipedia ("At launch it weighed 3,764 kg"), citing ESA BR-250 "ESA Achievements" 3rd ed., p. 206-209, Wilson 2005. I could NOT open BR-250 (the URL http://www.esa.int/esapub/br/br250/br250.pdf returned 404 on https). So 3,764 kg is second-hand; the ESA-published figure I verified is 3,800 kg (3.8 t).
- ESA press release 1999 says "3.9-tonne observatory" (a different rounding, pre-launch/launch figure).
- Not found: the Arianespace flight 504 press kit or launch report with a launch-mass line; the users handbook pages read (orbit.html, structure.html) have no mass.
- Propellant context: 530 kg hydrazine in total, "276kg were used on the first orbit burns" (https://sci.esa.int/web/xmm-newton/-/13159-xmm-into-operational-orbit).

## 4. Perigee-raising burns and operational orbit

- Number: "Three perigee boosts (the first in two parts) are required to raise XMM's perigee to the nominal 7000 km of its operational orbit." (ESA 13159, above).
- Durations: "53 and 98 minutes on the first orbit, 40 minutes on the second orbit, 55 minutes for the final manoeuvre"; "87 m/sec on the longest burn".
- Dates: "By Thursday 16 December, after fine tuning the apogee on orbit 4, the spacecraft will have been placed in its operational orbit." (written before the event). The first-orbit burns were on 11 Dec 1999 (earlier file). Exact dates of the second-orbit burns: NOT FOUND.
- Conflict: https://sci.esa.int/web/xmm-newton/-/13175-xmm-reaches-its-final-orbit says "this last one will last only 92 seconds" (the 16 Dec fine apogee trim, written in the future tense). 13159 says 55 min for the "final manoeuvre". These are probably two different burns (the 55 min one before the 92 s trim); this is my reading, not stated by ESA.
- Operational orbit (ESA fact sheet): "48-hour elliptical orbit around the Earth, inclined at 40 degrees. The orbit takes it from 7 000 to 114 000 km altitude." https://www.esa.int/Science_Exploration/Space_Science/XMM-Newton/XMM-Newton_factsheet
- Orbit today (it changed): ESA S&T fact sheet: "The orbital parameters evolve as the mission progresses. As an example, the perigee altitude has varied between 6000 km and 22 000 km, while the apogee altitude has varied between 99 000 km and 115 000 km." HEASARC users handbook: "apogee of about 115,000 km and a perigee of ca. 6000 km" https://heasarc.gsfc.nasa.gov/docs/xmm/uhb/orbit.html. Wikipedia infobox (an epoch, not ESA): perigee 5,662.7 km, apogee 112,877.6 km, inclination 67.13 deg, period 2789.9 min. The 67 deg inclination disagrees with ESA's "40 degrees"; the ESA text describes the launch design, the infobox a later epoch. Not verified by me; treat as NOT CONFIRMED.

## 5. Early-mission events

- First light: 19 January 2000, X-ray telescope with EPIC-pn, pointed at 30 Doradus (LMC): "First light was received by the X-ray telescope equipped with the EPIC-pn camera on 19 January 2000 when it was pointed towards the 30 Doradus region in the Large Magellanic Cloud" https://ar5iv.labs.arxiv.org/html/astro-ph/0109375 (Lumb et al., A&A 2002 preprint). Optical Monitor first light 11 Jan 2000 (search summary of an XMM-OM paper; Wikipedia says 5 Jan 2000, a conflict, unresolved).
- First images announced 2 Feb 2000: "The XMM telescopes are focusing perfectly, and the EPIC cameras, Optical Monitor and RGS spectrometers are working exactly as expected." https://www.esa.int/Newsroom/Press_Releases/ESA_s_X-ray_space_observatory_XMM_takes_first_pictures (ESA press release PR 07-2000; images taken 19-24/25 Jan, two extragalactic fields).
- Routine science: the paper above says the performance-verification phase ran until July 2000, then GTO and first Guest Observer (AO-1) observations began. A search summary said routine operations "starting in June"; unverified.
- One-line claim, ESA words (1999): "Compared with NASA's Chandra X-ray telescope launched earlier this year, XMM is at least 5 times more sensitive." and "the biggest and most innovative scientific spacecraft developed by ESA so far." (https://www.esa.int/Newsroom/Press_Releases/Europe_s_latest_space_telescope_is_off_to_a_good_start; fetched text, check wording before quoting). ESA fact sheet: "XMM-Newton is the biggest science satellite ever built in Europe."
- Science headline (ESA, 2007): "XMM-Newton has made the first and only direct probing of the central regions near a black hole, by sampling the presence of iron and the variability of its spectral fingerprints." https://www.esa.int/Science_Exploration/Space_Science/Integral/Extension_of_ESA_s_Integral_and_XMM-Newton_missions_approved (2007 wording; dated).

## 6. Partners, name, status

- Partners: "XMM-Newton is an ESA science mission with instruments and contributions directly funded by ESA Member States and NASA". Prime contractor Dornier Satellitensysteme (Daimler Chrysler Aerospace), "an industrial consortium involving 46 companies". Both from the ESA factsheet URL in section 4.
- Name: "X-ray Multi-Mirror Mission", which "also honours Sir Isaac Newton, the English physicist and mathematician (1642-1727)" (same page).
- Status: operating (ESA fact sheet: "Mission phase: Operational").
- Latest extension I could source: SPC of 7 March 2023, Antwerp: operations to December 2026, indicative extension to the end of 2029 (search-result summary of the ESA Director's Desk and the ESA factsheet: "Currently, operations are approved up to December 2026, with the possibility of extensions... remaining lifetime goes well into the 2030s"). The Director's Desk page https://sci.esa.int/web/director-desk/-/45685-mission-extensions-approved-for-science-missions as fetched returned the 2009 notice, not the 2023 one. A 2025-26 confirmation of the 2027-2029 period: NOT FOUND (searched; today is 2026-11-28, so one may exist).

## 7. Wikimedia Commons candidates (metadata via the Commons API, extmetadata)

No real hardware, test-hall or Ariane 504 launch photograph by ESA exists on Commons (searches for Ariane 504, XMM ESTEC, integration: nothing). ESA's own launch photos (e.g. https://www.esa.int/ESA_Multimedia/Images/2002/02/Ariane_504_on_the_launch_pad) were not licence-checked. Photographs of copies of the spacecraft:

1. `File:XMM-Newton Mock-up in Darmstadt.jpg`. Author: Kucharek (2004-09-18, own panorama). Licence: "Public domain". Full-size mock-up at ESOC, Darmstadt (3283x1533). Photograph of a mock-up, not the flight unit.
2. `File:XMM-Newton at Cite de l'espace 1.jpg` (also 2, 3, 4). Author: Mike Peel (www.mikepeel.net), 2007-09-09. Licence: "CC BY-SA 4.0". Replica of XMM-Newton at the Cité de l'Espace, Toulouse (3888x2592). Photograph of a replica.
3. `File:Artist rendering of the XMM-Newton telescope against Earth.jpg`. Artist: "ESA/XMM-Newton". Licence: "CC BY-SA 3.0 igo". Artist's rendering of the observatory over Earth (4125x3050). A render, not a photograph.
4. `File:Happy Birthday XMM-Newton ESA504605.jpg`. Author: "European Space Agency". Licence: "CC BY-SA 3.0 igo". Visual composition for the 25th anniversary of launch (9933x5587); description mentions the Ariane 5 launch from Kourou.
5. Science: `File:XMM-Newton discovers galactic ‘chimneys’ ESA418450.jpg`. Author: "European Space Agency". Licence: "CC BY-SA 3.0 igo". An artist's impression of two chimneys funnelling hot gas at the Milky Way's centre (2391x1520); an illustration, not an X-ray image. Real X-ray science options: `File:PIA21418 - The Rapid Burster.jpg` (artist "ESA/ATG medialab", Public domain as tagged, a NASA/JPL-catalogued illustration, so ESA credit means check); `File:Fairall 9 XMM-Newton.png` (CC0, 693x588, low resolution).

Licence caution: "CC BY-SA 3.0 igo" is what the Commons page says for the ESA files; repo allowlist (see the earlier file) lists CC-BY-SA-3.0-IGO, CC-BY-SA-4.0 and PD.

## Not found / uncertain

- Liftoff to the second (only 14:32 UTC; "H0" sits at 14:32 per the press page).
- Pad ELA-3 from a primary source (Wikipedia only). "Ariane 5G" naming (not on ESA pages read).
- Separation 29 min 10 s (only "twenty-nine minutes" verified) and any flight sequence times.
- Launch mass 3,764 kg from a primary source (ESA BR-250 not opened); ESA publishes 3.8 t / 3800 kg. Arianespace flight 504 press kit or launch report: not located.
- Injection inclination as a separate number; today's inclination (ESA 40 deg vs the Wikipedia epoch 67 deg).
- Dates of the second-orbit burns; whether the 55 min and 92 s manoeuvres are distinct (my reading only).
- Optical Monitor first light (11 Jan vs 5 Jan 2000); routine-science start (June vs July 2000).
- Any ESA confirmation of operations beyond December 2026 (indicative to end of 2029 per the 2023 SPC).
- A hardware or launch photograph of the flight spacecraft on Commons under an allowlisted licence.

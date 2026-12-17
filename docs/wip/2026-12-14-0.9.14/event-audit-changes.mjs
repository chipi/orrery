// Event audit, 2026-12-15: corrections to the locale-overlay events of the Earth missions, from four
// science-reviewer passes (the sources each row names were opened by the reviewer or by me; W =
// Wikipedia, SF = spacefacts.de, used where primary pages returned errors, as the reviews state).
// MET changes apply to every locale (the 14 overlays carry identical event lists); text changes
// apply to en-US and go to the other locales through scripts/retranslate-fields.mjs.
// Applied by scripts in the session scratchpad; kept here as the audit trail.

const W = (p) => `https://en.wikipedia.org/wiki/${p}`;
const SF = (p) => `https://spacefacts.de/mission/english/${p}.htm`;

/** [mission, old met, new met, source] */
export const MET = [
  ['apollo-soyuz', 3.8, 3.8168, 'https://www.nasa.gov/missions/apollo-soyuz/the-apollo-soyuz-mission (final undock 15:26:12 GMT 19 Jul)'],
  ['apollo7', 0.1, 0.007254, 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_07a_Summary.htm (insertion GET 00:10:26.76)'],
  ['apollo7', 1.2, 2.9882, 'SP-4029 Apollo 7 summary (first live TV GET 71:43)'],
  ['apollo7', 10.8, 10.8396, 'SP-4029 Apollo 7 summary (duration 10d 20h 09m 03s)'],
  ['apollo9', 4.2, 3.8608, 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_09a_Summary.htm (undock GET 92:39:36)'],
  ['apollo9', 4.5, 3.041, 'SP-4029 Apollo 9 summary (EVA GET 72:59:02); the first 4.5 row is the EVA'],
  ['apollo9', 4.5, 4.1267, 'SP-4029 Apollo 9 summary (redock GET 99:02:26); the second 4.5 row'],
  ['apollo9', 5, 4.2241, 'SP-4029 Apollo 9 summary (ascent stage jettison GET 101:22:45)'],
  ['apollo9', 10.04, 10.0006, 'SP-4029 Apollo 9 summary (splashdown 17:00:54 UTC)'],
  ['aurora-7', 0.0001, 0.00353, `${W('Mercury-Atlas_7')} (SECO T+305 s)`],
  ['faith-7', 0.0001, 0.00347, `${W('Mercury-Atlas_9')} (insertion about 5 min)`],
  ['friendship-7', 0.0001, 0.003704, `${W('Mercury-Atlas_6')} (insertion T+5 min 20 s)`],
  ['friendship-7', 0.005, 0.052, `${W('Mercury-Atlas_6')} (first orbital sunrise, about T+1 h 15 min)`],
  ['gemini12', 0.5, 0.8118, 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1966-104A (standup EVA GET 19:29)'],
  ['gemini12', 4, 3.9406, 'NSSDCA 1966-104A (duration 3d 22h 34m 31s)'],
  ['gemini4', 0.13, 0.1826, 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1965-043A (EVA 19:39 UTC, GET 4h23m)'],
  ['gemini4', 4, 4.0807, 'NSSDCA 1965-043A (duration 97h 56m 12s)'],
  ['gemini6a', 0.001, 0, 'launch is MET 0 (NSSDCA 1965-104A)'],
  ['gemini6a', 1, 1.0774, 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1965-104A (duration 1d 1h 51m 24s)'],
  ['gemini7', 14, 13.7743, `${W('Gemini_7')} + NSSDCA 1965-100A (landing 14:05:04 UTC 18 Dec)`],
  ['gemini8', 0.28, 0.273, `${W('Gemini_8')} (docking about 6 h 33 min)`],
  ['gemini8', 0.3, 0.292, 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1966-020A (tumble about 27 min after docking)'],
  ['gemini8', 0.44, 0.4454, `${W('Gemini_8')} (splashdown 03:22:28 UTC)`],
  ['liberty-bell-7', 0.0035, 0.00366, 'https://www.nasa.gov/history/40thmerc7/MR-4.html (apogee T+5:16)'],
  ['liberty-bell-7', 13880, 13878, `${W('Liberty_Bell_7')} (raised 1999-07-20; time of day unknown)`],
  ['polaris-dawn', 3, 2.0598, `${W('Polaris_Dawn')} (hatch open 10:50 UTC 12 Sep)`],
  ['polaris-dawn', 4.93, 4.9257, `${W('Polaris_Dawn')} (splashdown 07:36:54 UTC)`],
  ['shenzhou-1', 0.001, 0.006944, 'https://www.spacedaily.com/news/china-99n.html (separated and in orbit 10 min after liftoff)'],
  ['shenzhou-1', 0.875, 0.8465, `${W('Shenzhou_1')} (reentry command 18:49 UTC 20 Nov)`],
  ['sigma-7', 0.0001, 0.00368, 'https://www.nasa.gov/history/60-years-ago-astronaut-schirra-orbits-the-earth-six-times-aboard-sigma-7 (SECO 00:05:18)'],
  ['skylab-2', 0.33, 1.1181, `${W('Skylab_2')} (hard dock 15:50 UTC 26 May; SF gives 21:56, sources conflict)`],
  ['skylab-2', 14, 13.0938, `${W('Skylab_2')} + ${SF('skylab-2')} (EVA 7 Jun 15:15 UTC)`],
  ['skylab-2', 28.04, 28.0346, `${W('Skylab_2')} (splashdown 13:49:48 UTC)`],
  ['skylab-3', 9, 9.2633, `${W('Skylab_3')} (EVA 6 Aug 17:30 UTC)`],
  ['skylab-3', 59.46, 59.4646, `${W('Skylab_3')} (splashdown 22:19:51 UTC)`],
  ['soyuz-1', 1.1, 1.1166, `${W('Soyuz_1')} (impact 03:22:52 UTC 24 Apr)`],
  ['soyuz-11', 23.77, 23.7443, `${W('Soyuz_11')} (module separation about 22:47 UTC 29 Jun)`],
  ['sputnik1', 0.001, 0.00342, 'https://russianspaceweb.com/sputnik_mission.html (stage II cutoff 295.4 s, separation 314.5 s)'],
  ['sputnik1', 21, 22, `${W('Sputnik_1')} (batteries ran out 26 Oct 1957)`],
  ['otv-1', 224, 224.39, 'https://spaceflightnow.com/news/n1012/03x37landing/ (landing 09:16 UTC 3 Dec 2010)'],
  ['otv-6', 908, 908.88, `${W('Boeing_X-37')} (908 d 21 h; landing 12 Nov 2022)`],
  ['voskhod-1', 1.01, 1.0118, `${W('Voskhod_1')} + ${SF('voskhod-1')} (landing 07:47:04 UTC)`],
  ['voskhod-2', 0.001, 0.0061, 'https://www.russianspaceweb.com/voskhod2-launch.html (stage III separation L+527 s)'],
  ['voskhod-2', 1.05, 1.085, `${W('Voskhod_2')} + ${SF('voskhod-2')} (landing 09:02:17 UTC 19 Mar)`],
  ['vostok-1', 0.0001, 0.006944, 'https://esa.int/About_Us/ESA_history/50_years_of_humans_in_space/The_flight_of_Vostok_1 (insertion 06:17 UTC)'],
  ['vostok-1', 0.063, 0.054167, 'ESA Vostok 1 page + SF + W (retrofire 07:25 UTC)'],
  ['vostok-1', 0.071, 0.075, 'ESA Vostok 1 page + W (ejection 07:55 UTC)'],
  ['vostok-2', 1.04, 1.0542, `${W('Vostok_2')} (landing 07:18 UTC 7 Aug)`],
  ['vostok-3', 3.98, 3.9319, `${SF('vostok-3')} + ${W('Vostok_3')} (landing 06:52 UTC 15 Aug)`],
  ['vostok-4', 2.99, 2.956, `${W('Vostok_4')} + ${SF('vostok-4')} (landing 06:59 UTC 15 Aug)`],
  ['vostok-5', 2, 1.8964, `${W('Vostok_5')} + ${SF('vostok-6')} (Vostok 6 launch 09:29:52 UTC 16 Jun)`],
  // Found by the placeholder rule after the four batches (not one of the 51 reviewed):
  ['chandra', 0.0001, 0.000058, `${W('STS-93')} (electrical short about 5 s after liftoff)`],
];

/** Rows removed in every locale: [mission, met, why]. */
export const DROP = [
  ['vostok-4', 0.001, 'INTER-CRAFT VOICE at 86 s: no source gives a time (first orbit only); W, russianspaceweb'],
];

/** en-US wording: [mission, met after MET changes, { label?, note? }, source]. */
export const TEXT = [
  ['apollo-soyuz', 3.8168, { note: 'Final undock 1975-07-19 15:26 UTC. Soyuz 19 lands 1975-07-21 in Kazakhstan.' }, 'NASA Apollo-Soyuz mission page'],
  ['apollo7', 0.007254, { note: 'Insertion 10 min 27 s after liftoff into a 228 × 282 km Earth orbit, inclination 31.6°. Eight SPS burns over 11 days validate the engine that will perform LOI and TEI at the Moon.' }, 'SP-4029; NSSDCA 1968-089A (228 × 282 km)'],
  ['apollo9', 0, { note: 'Saturn V (AS-504) from Kennedy Space Center LC-39A 1969-03-03 16:00 UTC: the fourth Saturn V flight and the first crewed launch carrying a lunar module.' }, 'SA-504 was the fourth Saturn V'],
  ['apollo9', 3.8608, { note: 'McDivitt and Schweickart undock Spider and fly up to 183 km from Gumdrop over six hours: the first crewed flight of a lunar module.' }, 'SP-4029 Apollo 9 summary'],
  ['apollo-1', 25, { note: 'Apollo crewed flights halted for 20 months. Mission renamed Apollo 1 in posthumous honour.' }, `${W('Apollo_1')} (twenty months)`],
  ['aurora-7', 0.205, { note: 'Atlantic Ocean about 400 km past the target.' }, `${W('Mercury-Atlas_7')}; recovery ship and timing details unverified, removed`],
  ['friendship-7', 0.052, { note: 'At his first orbital sunrise Glenn reports luminous "fireflies" outside the window, later traced to frost particles shed by the spacecraft.' }, 'NSSDCA 1962-003A'],
  ['gemini12', 3.9406, { note: 'Atlantic splashdown after 3 days 22 hours / 59 orbits: the last Gemini.' }, 'NSSDCA 1966-104A'],
  ['gemini6a', 1.0774, { note: 'Atlantic splashdown after 1 d 1 h 51 min / 16 orbits.' }, 'NSSDCA 1965-104A'],
  ['gemini7', 13.7743, { note: 'Atlantic splashdown after 13 days 18 hours / 206 orbits.' }, `${W('Gemini_7')}`],
  ['liberty-bell-7', 0.00366, { note: 'Apogee 190 km about 5 minutes after liftoff; about 5 min of weightlessness.' }, 'NASA MR-4 40th-anniversary page'],
  ['liberty-bell-7', 0.0108, { note: 'Atlantic Ocean 486 km downrange. The hatch blew early (the cause is still disputed); the capsule flooded and sank. Grissom escaped and was recovered by USS Randolph.' }, `${W('Liberty_Bell_7')}`],
  ['polaris-dawn', 0.5, { note: 'Raised orbit to a 1,408 km apogee: the highest Earth orbit ever flown by a crew, above Gemini 11 in 1966.' }, `${W('Polaris_Dawn')}`],
  ['shenzhou-1', 0.8465, { note: 'Service-module retro-fire, commanded from the tracking ship Yuan Wang 3 off Namibia.' }, `${W('Shenzhou_1')}`],
  ['skylab-4', 42, { note: 'Disputed rest-day stand-down (crew and NASA later said no formal strike occurred).' }, 'the "permanent NASA reforms" clause had no source'],
  ['spectrum-flight-2', 0.0833, { note: 'About two hours after liftoff the six CubeSats are deployed at about 500 km (Isar, via Space.com); the "Let It Go" experiment stays on the stage.' }, 'https://www.esa.int/Enabling_Support/Space_Transportation/Boost/Isar_Aerospace_achieves_first_launch_to_orbit_from_continental_Europe (six CubeSats)'],
  ['sputnik1', 22, { note: 'Silver-zinc batteries depleted 1957-10-26; the carriers go quiet after 326 orbits.' }, `${W('Sputnik_1')}`],
  ['sts-1', 2.2645, { note: 'Runway 23 at Edwards Air Force Base on 1981-04-14, 10:20:57 PST, after 36 orbits.' }, `${W('STS-1')}`],
  ['sts-51-l', 0, { note: 'Challenger lifts off from Pad 39B at 11:38:00 EST (16:38:00 UTC) on 1986-01-28.' }, 'https://www.nasa.gov/history/rogersrep/v1ch3.htm'],
  ['voskhod-1', 1.0118, { note: 'Soft-landing retro-rocket touchdown in Kazakhstan, 1964-10-13 07:47 UTC.' }, 'bearing from Kostanay conflicts between W and SF; removed'],
  ['voskhod-2', 1.085, { label: 'LANDING', note: 'Automatic landing system fails; Belyayev manually pilots the descent. Hard landing in Perm Oblast snow about 386 km off target, 1965-03-19 09:02 UTC.' }, `${W('Voskhod_2')} + ${SF('voskhod-2')}`],
  ['vostok-1', 0.006944, { note: 'Single orbit at 181 × 327 km, 65° inclination.' }, `${SF('vostok-1')} + ${W('Vostok_1')}`],
];

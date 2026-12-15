// Event audit, round 2 (2026-12-15): the claims round 1 left unverified (plan §8.3-8.4), checked
// by a science-reviewer pass. Each row carries its source. Applied by the session's scratch
// script; this file is the trail. Wording changes are en-US, retranslated into the 13 locales.

const SF = (m) => `spacefacts.de https://spacefacts.de/mission/english/${m}.htm`;
const OF = 'Orbital Focus https://www.orbitalfocus.uk/Diaries/Vostok/Vostok.php';
const RSW = (p) => `RussianSpaceWeb https://www.russianspaceweb.com/${p}.html`;
const BOARD = 'Apollo 204 Review Board https://www.nasa.gov/wp-content/uploads/static/history/Apollo204/chro.html';

/** [mission, old met, new met, source] in every locale; rows re-sorted by met afterwards. */
export const MET = [
  ['vostok-2', 0.8, 0.3958, `${OF} (rest period from 15:30 UTC, awakened 23:37) + ${RSW('vostok2')} (scheduled sleep 18:30-02:00 Moscow time)`],
  ['apollo-1', 1e-7, 0.00017, `${BOARD} (first fire report 23:31:04.7 GMT; cabin ruptured ~15 s later, data ended 23:31:22.4)`],
];

/** [mission, met, label, note, type, source], inserted in every locale. */
export const ADD = [
  ['gemini12', 0.1764, 'AGENA DOCKING', 'Lovell docks with the Agena target 4 h 14 min after launch, at 01:00 UTC on 12 November 1966.', 'nominal', 'NASA SP-4002 https://www.nasa.gov/history/SP-4002/p3b.htm + spacefacts.de (docking 01:00:03 UTC)'],
  ['vostok-5', 1.9035, 'CLOSEST APPROACH', 'About 09:40 UTC on 16 June 1963 Vostok 6 passes about 5 km from Vostok 5, an estimate by eye.', 'info', OF],
  ['vostok-6', 0.007, 'CLOSEST APPROACH', 'Ten minutes after launch Vostok 6 passes about 5 km from Vostok 5, an estimate by eye.', 'info', OF],
];

/** [mission, field path, old fragment, new fragment, source] in en-US. */
export const TEXT = [
  ['vostok-3', 'description', '1962-08-11 08:24 UTC', '1962-08-11 08:30 UTC', `${SF('vostok-3')} (08:30:00 UTC) + ${OF} + ${RSW('vostok3')}; the landing MET 3.9319 d only fits 08:30`],
  ['vostok-3', 'events.0.note', '1962-08-11 08:24 UTC', '1962-08-11 08:30 UTC', 'as above'],
  ['voskhod-2', 'description', '~390 km off-target', 'about 386 km off target', `${SF('voskhod-2')} (386 km)`],
  ['voskhod-2', 'description', 'the crew survived two nights in the forest among wolves until', 'the crew spent two nights in the snowbound forest until', 'wolves and -30 °C unsourced; two nights, 20 and 21 March per Wikipedia and spacefacts'],
  ['voskhod-2', 'events.4.note', 'Crew survived 2 nights in -30°C wolf-inhabited forest until', 'Crew spent 2 nights in the snowbound forest until', 'as above'],
  ['apollo-1', 'events.2.note', 'Apollo crewed flights halted for 20 months. Mission renamed Apollo 1 in posthumous honour.', 'The planned launch date passes. Crewed Apollo flights resume only with Apollo 7 in October 1968, 20 months after the fire.', 'the row sits at 21 Feb 1967, the planned launch (description); the renaming date is unsourced'],
  ...[['otv-1', 287], ['otv-2', 340], ['otv-3', 360], ['otv-4', 325], ['otv-6', 400]].map(([m, km]) => [
    m, 'events.1.note', `Apogee ~${km} km; classified`, `Apogee about ${km} km by amateur tracking (not published); classified`,
    'X-37B orbits are not published by the US Space Force; the figures come from amateur tracking',
  ]),
  ['otv-5', 'events.1.note', 'Apogee ~360 km, 54.5° inclination;', 'Apogee about 360 km, 54.5° inclination, by amateur tracking (not published);', 'as above'],
  ['otv-7', 'events.1.note', 'Apogee HEO ~38,800 km × ~320 km (first highly-elliptical OTV flight); classified payload operations.', 'A highly elliptical orbit, about 38,800 km × 320 km by amateur tracking (not published), the first for an OTV; classified payload operations.', 'perigee 323 km, apogee 38,838 km, 59.1° (tracking, via Wikipedia); The Aviationist 2024-10-10'],
  ['otv-7', 'description', 'The HEO trajectory took the OTV to roughly the GEO belt altitude at apogee.', 'Its apogee, about 38,800 km by amateur tracking, lay some 3,000 km above the geostationary belt.', 'GEO 35,786 km'],
  ['otv-7', 'description', 'Aerobraking manoeuvres in October 2024 lowered its orbit before the March 2025 de-orbit (USSF released a public update on the manoeuvres, a deliberate transparency departure from earlier classified flights).', 'In October 2024 it began aerobraking to lower its orbit before the March 2025 de-orbit; the US Space Force announced the manoeuvres, a departure from earlier classified flights.', 'USSF "X-37B begins novel space maneuver" 2024-10-10 https://www.ussf-cfc.spaceforce.mil/News/Article-Display/Article/3936106/ (announces the start, not the end)'],
  ['buran-1k1', 'description', 'under a storm warning of fog and wind gusting to 20 m/s', 'under a storm warning', 'Wikipedia gives a 61.2 km/h (17 m/s) crosswind; 20 m/s unsourced'],
  ['buran-1k1', 'description', 'left the spent core 115 km up and lit', 'left the spent core and lit', 'buran.fr gives ~150 km at 06:08 Moscow time; the 115 km figure conflicts'],
  ['buran-1k1', 'description', 'about 250 by 260 km', 'about 250 by 255 km', 'skyrocket.de 247 × 255/256 km, 51.62° https://space.skyrocket.de/doc_sdat/buran-ok.htm'],
  ['buran-1k1', 'description', 'and it stopped after a roll of about 1.6 km, a few metres from the centre line', 'and it stopped a few metres from the centre line', '1.6 km roll unsourced (buran.fr: a 42 s rollout); Wikipedia: within 3 m of the line'],
  ['buran-1k1', 'events.1.note', 'Eight minutes after liftoff, 115 km up, Buran leaves the spent core.', 'Eight minutes after liftoff Buran leaves the spent core.', 'as above (115 km)'],
  ['buran-1k1', 'events.2.note', 'about 250 by 260 km', 'about 250 by 255 km', 'as above (skyrocket.de)'],
  ['buran-1k1', 'events.3.note', 'a 158 s firing slows it by 162 m/s.', 'the deorbit firing.', '158 s and 162 m/s unsourced'],
];

/** Launch entries added to static/data/launches-historic/2020-2026.json. */
export const LAUNCHES = [
  ['mmx', '2026-10-19T19:41:03Z', 'second', 'H3 flight 10, Yoshinobu LC, Tanegashima', 'JAXA https://global.jaxa.jp/press/2026/08/20260820-1_e.html (04:41:03 JST 20 Oct)'],
  ['roman', '2026-08-30T11:26:00Z', 'minute', 'Falcon Heavy, KSC LC-39A', 'NASA https://science.nasa.gov/blogs/roman/2026/08/30/nasas-roman-space-telescope-launch-updates/ (7:26 a.m. EDT)'],
];

/** Checked, left as they are (correct or no better source): aurora-7 orbit and times (spacefacts);
 *  gemini12 EVA total and splashdown; vostok-3/4 approach ~6.5 km at MET 0.98 (Orbital Focus,
 *  spacefacts); voskhod-2 landing 09:02 and EVA 08:34; buran launch and landing times.
 *  Unverified, kept until per-event precision (plan §8.1): vostok-2 EARTH PHOTOS time (0.5 d),
 *  voskhod-2 RESCUE hour (date sourced), apollo-1 "29 psi", voskhod-1 Khrushchev call (no event). */
export const KEPT = true;

/**
 * Tier-1 Earth-orbit coast descriptors (RFC-034 §13). The middle act of a
 * crewed-capsule flight: after ascent, the capsule COASTS in low Earth orbit —
 * looping the planet for anywhere from a single revolution (Vostok 1) to 206
 * (Gemini 7) — before the deorbit burn hands off to the re-entry descent.
 *
 * The `fly-leo-coast-scene` renders `min(revolutions, LOOP_CAP)` representative
 * loops while the HUD counters carry the real `revolutions` + `coastDurationS`
 * (the hybrid rule). Suborbital hops (Mercury-Redstone) set `suborbital: true`
 * and render a single ballistic arc, no closed loop.
 *
 * A small TS registry for the MVP; migrates to per-mission JSON alongside the
 * launch/descent profiles when the full ~31-mission set lands.
 */

import type { L2OrbitKind, OrbitSize } from './l2-transfer';

export interface EarthOrbitCoast {
  missionId: string;
  /** Capsule family id → capsule-models builder (e.g. 'mercury'). */
  capsuleId: string;
  apogeeKm: number;
  perigeeKm: number;
  inclinationDeg: number;
  /** Real revolutions flown (carried by the HUD "REV n / N" counter). */
  revolutions: number;
  /** Real on-orbit seconds (carried by the HUD MET/date clock). */
  coastDurationS: number;
  /** Suborbital ballistic hop — a single arc, no orbital loop. */
  suborbital?: boolean;
  /** A long suborbital arc's span over the Earth (deg): the coast draws it along the curve. Starship
   *  Flight 5 coasted 2376 s at ~7.7 km/s, about 18,000 km, so ~165°. Absent = the short hop. */
  arcDeg?: number;
  /**
   * A winged orbiter (the Space Shuttle): the craft is the /fleet showcase model
   * (`flyCraftInOrbit`), not a capsule builder, the payload stays in the bay on the way up and the
   * landing is a runway. `capsuleId` is then only a label ('orbiter'), never a builder id.
   */
  winged?: boolean;
  /**
   * An uncrewed satellite left in orbit (SPHEREx, W14): the craft is the /fleet showcase model,
   * carried in the fairing like any satellite (not exposed like a capsule), and the flight ends in
   * orbit (no descent and no runway). `capsuleId` is then only a label ('satellite').
   */
  satellite?: boolean;
  /**
   * The satellite broke up in orbit (Hitomi, W14): the coast ends at the breakup, and the HUD counts
   * down to it where a craft that comes home counts down to its deorbit burn.
   */
  breakup?: boolean;
  /**
   * A cruise out to the Sun–Earth L2 point instead of a loop round the Earth (Roman, W14): the coast
   * act shows the Earth-centred transfer view (`L2TransferScene`), not the low orbit. The apogee
   * is then the Earth–L2 distance and `revolutions` 0; the HUD draws neither.
   */
  l2?: L2Transfer;
}

export interface L2Transfer {
  /** The Sun–Earth point flown to: L2 (default), beyond the Earth, or L1, towards the Sun. */
  point?: 'L1' | 'L2';
  /** Earth to the point, km: about 1.5 million. */
  distanceKm: number;
  /** Liftoff, ISO UTC: places the Moon where it was on each day of the cruise. */
  launchUtc: string;
  /** Mid-course correction burns, days after launch; with `departDays`, the burns up to it raise
   *  the apogee. */
  burnsDays: number[];
  /** The craft raised its own apogee from a low orbit and left the Earth on this day (LISA
   *  Pathfinder): the path starts then. */
  departDays?: number;
  /** Only the burns' dates are published, not their times: the HUD shows whole days, "~". */
  burnsApprox?: boolean;
  /** The halo-orbit insertion has not happened yet: the view says "planned". */
  insertionPlanned?: boolean;
  /** The loop round L2: a halo (default) or a Lissajous orbit. */
  orbit?: L2OrbitKind;
  /** The loop's published semi-axes, km; without them the schematic halo size is drawn. */
  orbitKm?: OrbitSize;
}

const COASTS: Record<string, EarthOrbitCoast> = {
  'friendship-7': {
    missionId: 'friendship-7',
    capsuleId: 'mercury',
    apogeeKm: 265,
    perigeeKm: 159,
    inclinationDeg: 32.5,
    revolutions: 3,
    coastDurationS: 17280, // ~4 h 48 m on orbit
  },
  'vostok-1': {
    missionId: 'vostok-1',
    capsuleId: 'vostok',
    apogeeKm: 327,
    perigeeKm: 169,
    inclinationDeg: 64.95,
    revolutions: 1, // Gagarin — a single orbit
    coastDurationS: 6480, // 108 min
  },
  apollo7: {
    missionId: 'apollo7',
    capsuleId: 'apollo-cm',
    apogeeKm: 301,
    perigeeKm: 227,
    inclinationDeg: 31.6,
    revolutions: 163, // ~11 days — the marathon end of the hybrid rule
    coastDurationS: 933000,
  },
  'aurora-7': {
    missionId: 'aurora-7',
    capsuleId: 'mercury',
    apogeeKm: 260,
    perigeeKm: 158,
    inclinationDeg: 32.5,
    revolutions: 3,
    coastDurationS: 17280,
  },
  'sigma-7': {
    missionId: 'sigma-7',
    capsuleId: 'mercury',
    apogeeKm: 283,
    perigeeKm: 160,
    inclinationDeg: 32.5,
    revolutions: 6,
    coastDurationS: 32400,
  },
  'faith-7': {
    missionId: 'faith-7',
    capsuleId: 'mercury',
    apogeeKm: 267,
    perigeeKm: 161,
    inclinationDeg: 32.5,
    revolutions: 22,
    coastDurationS: 122400,
  },
  // Starship Flight 5 (0.9.11 F3): Ship 30 on a suborbital trajectory, about -15 x 212 km x
  // 26.2 deg (McDowell, JSR 838), from SECO to re-entry (8:25 and 48:01 after liftoff, SpaceX's
  // timeline).
  'starship-flight-5': {
    missionId: 'starship-flight-5',
    capsuleId: 'starship',
    apogeeKm: 212,
    perigeeKm: -15,
    inclinationDeg: 26.2,
    revolutions: 0,
    coastDurationS: 2376,
    arcDeg: 165,
    suborbital: true,
  },
  'freedom-7': {
    missionId: 'freedom-7',
    capsuleId: 'mercury',
    apogeeKm: 187,
    perigeeKm: 187,
    inclinationDeg: 0,
    revolutions: 0,
    coastDurationS: 900,
    suborbital: true,
  },
  'liberty-bell-7': {
    missionId: 'liberty-bell-7',
    capsuleId: 'mercury',
    apogeeKm: 190,
    perigeeKm: 190,
    inclinationDeg: 0,
    revolutions: 0,
    coastDurationS: 900,
    suborbital: true,
  },
  gemini3: {
    missionId: 'gemini3',
    capsuleId: 'gemini',
    apogeeKm: 224,
    perigeeKm: 161,
    inclinationDeg: 32.6,
    revolutions: 3,
    coastDurationS: 17280,
  },
  gemini4: {
    missionId: 'gemini4',
    capsuleId: 'gemini',
    apogeeKm: 282,
    perigeeKm: 162,
    inclinationDeg: 32.5,
    revolutions: 62,
    coastDurationS: 345600,
  },
  gemini6a: {
    missionId: 'gemini6a',
    capsuleId: 'gemini',
    apogeeKm: 311,
    perigeeKm: 283,
    inclinationDeg: 28.9,
    revolutions: 16,
    coastDurationS: 92160,
  },
  gemini7: {
    missionId: 'gemini7',
    capsuleId: 'gemini',
    apogeeKm: 328,
    perigeeKm: 300,
    inclinationDeg: 28.9,
    revolutions: 206,
    coastDurationS: 1190000,
  },
  gemini8: {
    missionId: 'gemini8',
    capsuleId: 'gemini',
    apogeeKm: 272,
    perigeeKm: 160,
    inclinationDeg: 28.9,
    revolutions: 7,
    coastDurationS: 40320,
  },
  gemini12: {
    missionId: 'gemini12',
    capsuleId: 'gemini',
    apogeeKm: 270,
    perigeeKm: 160,
    inclinationDeg: 28.8,
    revolutions: 59,
    coastDurationS: 330000,
  },
  'vostok-2': {
    missionId: 'vostok-2',
    capsuleId: 'vostok',
    apogeeKm: 244,
    perigeeKm: 178,
    inclinationDeg: 64.9,
    revolutions: 17,
    coastDurationS: 90600,
  },
  'vostok-3': {
    missionId: 'vostok-3',
    capsuleId: 'vostok',
    apogeeKm: 251,
    perigeeKm: 183,
    inclinationDeg: 64.98,
    revolutions: 64,
    coastDurationS: 345600,
  },
  'vostok-4': {
    missionId: 'vostok-4',
    capsuleId: 'vostok',
    apogeeKm: 254,
    perigeeKm: 180,
    inclinationDeg: 65,
    revolutions: 48,
    coastDurationS: 259200,
  },
  'vostok-5': {
    missionId: 'vostok-5',
    capsuleId: 'vostok',
    apogeeKm: 222,
    perigeeKm: 175,
    inclinationDeg: 65,
    revolutions: 81,
    coastDurationS: 432000,
  },
  'vostok-6': {
    missionId: 'vostok-6',
    capsuleId: 'vostok',
    apogeeKm: 231,
    perigeeKm: 176,
    inclinationDeg: 65.1,
    revolutions: 48,
    coastDurationS: 259200,
  },
  'voskhod-1': {
    missionId: 'voskhod-1',
    capsuleId: 'voskhod',
    apogeeKm: 336,
    perigeeKm: 178,
    inclinationDeg: 64.7,
    revolutions: 16,
    coastDurationS: 86400,
  },
  'voskhod-2': {
    missionId: 'voskhod-2',
    capsuleId: 'voskhod',
    apogeeKm: 475,
    perigeeKm: 167,
    inclinationDeg: 64.8,
    revolutions: 17,
    coastDurationS: 90000,
  },
  apollo9: {
    missionId: 'apollo9',
    capsuleId: 'apollo-cm',
    apogeeKm: 229,
    perigeeKm: 189,
    inclinationDeg: 33.8,
    revolutions: 151,
    coastDurationS: 907200,
  },
  'apollo-soyuz': {
    missionId: 'apollo-soyuz',
    capsuleId: 'apollo-cm',
    apogeeKm: 222,
    perigeeKm: 217,
    inclinationDeg: 51.8,
    revolutions: 148,
    coastDurationS: 783000,
  },
  'skylab-1': {
    // The station's own launch (NASA TM X-64816, GMT): lift-off 134:17:30:00, 14 May 1973, into
    // a 435 km circular orbit at 50 degrees; uncrewed and left in orbit. The coast runs to the
    // first crew's arrival, Skylab 2's soft dock at 145:21:15 (11 d 3 h 45 min). Revolutions: that
    // time at the two-body period at 435 km, about 93.1 min.
    missionId: 'skylab-1',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 435,
    perigeeKm: 435,
    inclinationDeg: 50,
    revolutions: 172,
    coastDurationS: 963900,
  },
  'salyut-7': {
    // The station's own launch (Wikipedia; Orbital Focus): lift-off 19 April 1982 19:45:00 UTC
    // into 213 x 261 km at 51.6 degrees, raised by its own engines to 346 x 347 km by 5 May;
    // uncrewed. The coast runs to the first crew's arrival, Soyuz T-5's docking on 14 May at
    // 11:35:59 UTC (Spacefacts), drawn at the 343 x 346 km of that day (Orbital Focus).
    // Revolutions: that time at the two-body period at 344.5 km, about 91.3 min.
    missionId: 'salyut-7',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 346,
    perigeeKm: 343,
    inclinationDeg: 51.6,
    revolutions: 389,
    coastDurationS: 2130659,
  },
  'skylab-2': {
    missionId: 'skylab-2',
    capsuleId: 'apollo-cm',
    apogeeKm: 434,
    perigeeKm: 428,
    inclinationDeg: 50,
    revolutions: 404,
    coastDurationS: 2422000,
  },
  'skylab-3': {
    missionId: 'skylab-3',
    capsuleId: 'apollo-cm',
    apogeeKm: 440,
    perigeeKm: 425,
    inclinationDeg: 50,
    revolutions: 858,
    coastDurationS: 5138000,
  },
  'skylab-4': {
    missionId: 'skylab-4',
    capsuleId: 'apollo-cm',
    apogeeKm: 437,
    perigeeKm: 422,
    inclinationDeg: 50,
    revolutions: 1214,
    coastDurationS: 7262000,
  },
  'soyuz-1': {
    missionId: 'soyuz-1',
    capsuleId: 'soyuz',
    apogeeKm: 223,
    perigeeKm: 197,
    inclinationDeg: 51.7,
    revolutions: 18,
    coastDurationS: 96000,
  },
  // Soyuz T-13 (Dzhanibekov and Savinykh, 1985): launch 6 Jun 06:39:52 UTC to landing 26 Sep
  // 09:51:58 UTC (Wikipedia). Salyut 7's 356 x 359 km at 51.6 deg at the docking (Orbital Focus).
  // Revolutions derived: the coast over the Kepler period at 357.5 km (5,502 s).
  'soyuz-t-13': {
    missionId: 'soyuz-t-13',
    capsuleId: 'soyuz',
    apogeeKm: 359,
    perigeeKm: 356,
    inclinationDeg: 51.6,
    revolutions: 1761,
    coastDurationS: 9688326,
  },
  // Soyuz T-15 (Kizim and Solovyov, 1986): launch 13 Mar 12:33:08.879 UTC to landing 16 Jul
  // 12:34:05 UTC (Spacefacts). Mir's 332 x 339 km at 51.6 deg at the first docking (Orbital Focus;
  // NASA RP-1357); the flight to Salyut 7 and back is not drawn apart, only the docking there
  // (docking-profiles/coast/soyuz-t-15.json, mid-coast). Revolutions derived: the coast over the Kepler period at 335.5 km (5,475 s).
  'soyuz-t-15': {
    missionId: 'soyuz-t-15',
    capsuleId: 'soyuz',
    apogeeKm: 339,
    perigeeKm: 332,
    inclinationDeg: 51.6,
    revolutions: 1973,
    coastDurationS: 10800056,
  },
  // Soyuz TM-31 (Expedition 1's ride, 2000): launch 31 Oct 07:52:47.241 UTC to the Soyuz's own
  // landing on 6 May 2001 05:41:28 UTC (Spacefacts; it brought the TM-32 visitors home, the
  // Expedition 1 crew came back on STS-102). The station's 379 x 388 km at 51.6 deg at the docking
  // (Orbital Focus), drawn at 384 km. Revolutions derived: the coast over the Kepler period at
  // 384 km (5,534 s).
  'soyuz-tm-31': {
    missionId: 'soyuz-tm-31',
    capsuleId: 'soyuz',
    apogeeKm: 388,
    perigeeKm: 379,
    inclinationDeg: 51.6,
    revolutions: 2918,
    coastDurationS: 16148921,
  },
  'soyuz-19': {
    // NASA JSC-10607 (GMT): lift-off 196:12:20:00; insertion 221.5 x 186.3 km at 0.90 rad; the
    // assembly orbit 223.0 x 222.2 km after the circularization at 24:23:35; landing 202:10:50:54,
    // 142:30:54 after lift-off. Revolutions: that time at the two-body period at 222 km, ~89 min.
    missionId: 'soyuz-19',
    capsuleId: 'soyuz',
    apogeeKm: 223,
    perigeeKm: 222,
    inclinationDeg: 51.6,
    revolutions: 96,
    coastDurationS: 513054,
  },
  'soyuz-11': {
    missionId: 'soyuz-11',
    capsuleId: 'soyuz',
    apogeeKm: 217,
    perigeeKm: 185,
    inclinationDeg: 51.6,
    revolutions: 383,
    coastDurationS: 2053000,
  },
  inspiration4: {
    missionId: 'inspiration4',
    capsuleId: 'dragon',
    apogeeKm: 585,
    perigeeKm: 575,
    inclinationDeg: 51.6,
    revolutions: 47,
    coastDurationS: 250000,
  },
  'crew-dragon-demo-2': {
    // Demo-2 at the ISS: 421 km at the docking (NASA blog, 262 mi), 51.6 deg; launch to splashdown,
    // 30 May 19:22:45 to 2 Aug 2020 18:48 UTC; 1,024 orbits (NASA splashdown release). The apogee/perigee split is
    // an estimate.
    missionId: 'crew-dragon-demo-2',
    capsuleId: 'dragon',
    apogeeKm: 423,
    perigeeKm: 418,
    inclinationDeg: 51.6,
    revolutions: 1024,
    coastDurationS: 5527515,
  },
  'polaris-dawn': {
    missionId: 'polaris-dawn',
    capsuleId: 'dragon',
    apogeeKm: 1400,
    perigeeKm: 190,
    inclinationDeg: 51.7,
    revolutions: 75,
    coastDurationS: 432000,
  },
  'shenzhou-1': {
    missionId: 'shenzhou-1',
    capsuleId: 'shenzhou',
    apogeeKm: 315,
    perigeeKm: 195,
    inclinationDeg: 42.6,
    revolutions: 14,
    coastDurationS: 86400,
  },
  // Space Shuttle flights: after the climb the orbiter coasts in Earth orbit (no cislunar or
  // heliocentric arc). The landing is the winged return (W12): a runway scene driven by
  // static/data/winged-profiles/<id>.json, played as the descent act after the coast.
  'sts-1': {
    // The mission record: a 166 nautical mile (307 km) orbit inclined 40.3 degrees, 54 h 20 min
    // 53 s and 37 revolutions (about 88 min each).
    missionId: 'sts-1',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 307,
    perigeeKm: 307,
    inclinationDeg: 40.3,
    revolutions: 37,
    coastDurationS: 195000,
  },
  // Buran 1K1 (W12): buran.ru's flight timeline: after the second ODU burn (06:46:48 Moscow time)
  // 263 x 251 km (its other figure 256 x 252) at 51.64 degrees, 89.45 min a revolution; two
  // revolutions; liftoff 06:00:01.25 to touchdown 09:24:42, 12,281 s.
  'buran-1k1': {
    missionId: 'buran-1k1',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 263,
    perigeeKm: 251,
    inclinationDeg: 51.64,
    revolutions: 2,
    coastDurationS: 12281,
  },
  // The Shuttle-launched observatories (W10): after the deploy the orbiter coasts on to its
  // runway. From the post-flight mission reports: the orbit, 28.45 degrees, and the flight length
  // from liftoff to main-gear touchdown; revolutions are derived (seconds / the Kepler period of
  // the mean altitude), STS-93's agreeing with its deorbit "on orbit 79".
  hubble: {
    // STS-31: a 330 nmi (611 km) circular orbit; 5 d 1 h 16 min 5 s.
    missionId: 'hubble',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 611,
    perigeeKm: 611,
    inclinationDeg: 28.45,
    revolutions: 75,
    coastDurationS: 436565,
  },
  'compton-gro': {
    // STS-37: a 243 nmi (450 km) circular orbit (the planned one); 5 d 23 h 32 min 45 s.
    missionId: 'compton-gro',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 450,
    perigeeKm: 450,
    inclinationDeg: 28.45,
    revolutions: 92,
    coastDurationS: 516765,
  },
  chandra: {
    // STS-93: 153 x 163 nmi (283 x 302 km) after OMS-3; 4 d 22 h 49 min 36 s.
    missionId: 'chandra',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 302,
    perigeeKm: 283,
    inclinationDeg: 28.45,
    revolutions: 79,
    coastDurationS: 427776,
  },
  'sts-71': {
    // STS-71 (Atlantis to Mir, 1995), from the mission report (NSTS-08298): 218 x 208 nmi
    // (404 x 385 km) after the TI burn, the orbit Atlantis docked in, 51.6 degrees; 9 d 19 h 22 min
    // 17 s from liftoff to main-gear touchdown. 153 revolutions (NASA's STS-71 mission summary).
    missionId: 'sts-71',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 404,
    perigeeKm: 385,
    inclinationDeg: 51.6,
    revolutions: 153,
    coastDurationS: 847337,
  },
  // Shenzhou 5 (Yang Liwei, 2003), from CMSE's mission summary (cmse.gov.cn, 2008-09-17): 14
  // orbits, inclination 42.4 degrees, a 199 x 348 km insertion ellipse made circular at 343 km on
  // the fifth orbit (drawn as the 343 km circle it flew most of the flight on), and "21小时23分"
  // of flight. No re-entry descent profile exists for it, so the act holds at the end of the coast.
  'shenzhou-5': {
    missionId: 'shenzhou-5',
    capsuleId: 'shenzhou',
    apogeeKm: 343,
    perigeeKm: 343,
    inclinationDeg: 42.4,
    revolutions: 14,
    coastDurationS: 76980,
  },
  // Shenzhou 12 (the first crew to Tiangong, 2021): launch 17 Jun 01:22:31 to landing 17 Sep
  // 05:34:09 UTC, 1,454 orbits, 41.4 deg (Wikipedia). Drawn on the station's orbit at the docking,
  // "a near-circular docking orbit about 390 km high" (CMSA's Ji Qiming, 16 June 2021, Beijing News:
  // bjnews.com.cn/detail/162380724014370.html); Wikipedia's infobox gives 330 x 340 km, which does
  // not agree and is not used.
  'shenzhou-12': {
    missionId: 'shenzhou-12',
    capsuleId: 'shenzhou',
    apogeeKm: 390,
    perigeeKm: 390,
    inclinationDeg: 41.4,
    revolutions: 1454,
    coastDurationS: 7963898,
  },
  // STS-107 has no Fly (the operator, 2026-11-15; its record is flightless like STS-51-L's): no
  // descriptor, and the launch is not offered.
  //
  // X-37B Orbital Test Vehicle flights (a winged spaceplane, landing on a runway): the coast is the
  // record's days on orbit (`transit_days`). The orbit is classified at launch; the figures are the
  // tracked orbits on the English Wikipedia satellite pages (USA-212, USA-226, USA-240, USA-261,
  // USA-277, USA-299, USSF-52): plain figures, not a primary source (backlog row S25). The record
  // itself gives only OTV-5's 54.5 degrees and OTV-7's "highly elliptical, to about the GEO belt
  // at apogee". Revolutions are derived: coast seconds / the Kepler period of the mean altitude.
  'otv-1': {
    missionId: 'otv-1',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 287,
    perigeeKm: 279,
    inclinationDeg: 40,
    revolutions: 3599,
    coastDurationS: 19440000, // 225 days
  },
  'otv-2': {
    missionId: 'otv-2',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 289.3,
    perigeeKm: 278.5,
    inclinationDeg: 41.9,
    revolutions: 7500,
    coastDurationS: 40521600, // 469 days
  },
  'otv-3': {
    missionId: 'otv-3',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 333,
    perigeeKm: 320,
    inclinationDeg: 43.5,
    revolutions: 10691,
    coastDurationS: 58320000, // 675 days
  },
  'otv-4': {
    missionId: 'otv-4',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 325,
    perigeeKm: 312,
    inclinationDeg: 43.5,
    revolutions: 11393,
    coastDurationS: 62035200, // 718 days
  },
  'otv-5': {
    missionId: 'otv-5',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 356,
    perigeeKm: 355,
    inclinationDeg: 54.5,
    revolutions: 12275,
    coastDurationS: 67392000, // 780 days
  },
  'otv-6': {
    missionId: 'otv-6',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 404,
    perigeeKm: 388,
    inclinationDeg: 44.6,
    revolutions: 14177,
    coastDurationS: 78537600, // 909 days
  },
  'otv-7': {
    // Highly elliptical (USSF-52): 323 x 38,838 km at 59.1 degrees, about 11.6 h per orbit; the
    // October 2024 aerobraking lowered it, so the revolution count is approximate.
    missionId: 'otv-7',
    capsuleId: 'orbiter',
    winged: true,
    apogeeKm: 38838,
    perigeeKm: 323,
    inclinationDeg: 59.1,
    revolutions: 901,
    coastDurationS: 37497600, // 434 days
  },
  sputnik1: {
    // 215 x 939 km, 65.1 deg, 96.2 min (the record's orbit-insert event). The coast runs to the
    // transmitters going silent on 1957-10-26, day 21, after about 315 orbits (the record); the
    // decay to re-entry on 1958-01-04 lowered the orbit, so a fixed ellipse is not drawn past it.
    missionId: 'sputnik1',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 939,
    perigeeKm: 215,
    inclinationDeg: 65.1,
    revolutions: 315,
    coastDurationS: 1814400, // 21 days
  },
  spherex: {
    // About 650 km, polar and Sun-synchronous, about 98 min (JPL press kit). The inclination is
    // derived from the Sun-synchronous condition at 650 km (97.99 deg, period 97.7 min); the coast
    // runs from launch (2025-03-12 03:10 UTC) to the first all-sky map's news, 2025-12-18
    // (281 days at 14.73 orbits a day; JPL rounds it to about 14.5).
    missionId: 'spherex',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 650,
    perigeeKm: 650,
    inclinationDeg: 97.99,
    revolutions: 4139,
    coastDurationS: 24267000, // 280.87 days
  },
  // The three Vega satellites (2026-12-03) are drawn like SPHEREx, from the altitude each record
  // cites. Their inclinations and revolution counts are derived (Sun-synchronous condition, J2, at
  // that altitude), not published; Aeolus uses the 96.7 deg of the Arianespace VV12 launch kit (Wikipedia: 97.0).
  aeolus: {
    // Vega VV12, 2018-08-22 21:20 UTC, about 320 km (ESA). The coast runs to the assisted reentry
    // on 2023-07-28 at about 18:40 UTC (ESA reentry map); the revolutions use the 320 km period
    // (90.9 min) for the whole flight, though the last weeks were flown lower.
    missionId: 'aeolus',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 320,
    perigeeKm: 320,
    inclinationDeg: 96.7,
    revolutions: 28520,
    coastDurationS: 155596900, // 1800.89 days
  },
  'sentinel-1c': {
    // Vega C VV25, 2024-12-05 21:20 UTC, 693 km (ESA). The coast runs to the first images, 57 h
    // after liftoff (Copernicus); 98.16 deg is the Sun-synchronous inclination at 693 km.
    missionId: 'sentinel-1c',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 693,
    perigeeKm: 693,
    inclinationDeg: 98.16,
    revolutions: 35,
    coastDurationS: 205200, // 57 h
  },
  biomass: {
    // Vega C VV26, 2025-04-29 09:15 UTC, about 666 km, 98 deg (CNES). The coast runs to the first
    // images on 2025-06-23 (ESA); 98.05 deg is the Sun-synchronous inclination at 666 km.
    missionId: 'biomass',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 666,
    perigeeKm: 666,
    inclinationDeg: 98.05,
    revolutions: 802,
    coastDurationS: 4718700, // 54.61 days
  },
  'spectrum-flight-2': {
    // Spectrum flight 2, 2026-09-05 22:12 CEST from Andøya: SECO-1 onto 180 x 500 km, then a
    // circularisation burn at about 500 km (Isar mission updates; Space.com); the six payloads
    // were deployed about two hours after liftoff, where the coast ends. 97.4 deg is the
    // Sun-synchronous inclination at 500 km.
    missionId: 'spectrum-flight-2',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 500,
    perigeeKm: 500,
    inclinationDeg: 97.4,
    revolutions: 1,
    coastDurationS: 7200,
  },
  hitomi: {
    // H-IIA F30 from Tanegashima on 2016-02-17 at 17:45 JST (08:45 UTC), released about 14 min 15 s
    // after liftoff (JAXA release). Circular, about 575 km, 31.0 deg, about 96 min (JAXA, Hitomi
    // experience report, 24 May 2016, slide 9). The attitude anomaly began about 04:10 JST on 26
    // March (slide 22); JAXA's final report of 8 June 2016 puts the objects' separation at about
    // 10:37 JST (slide 30): 01:37 UTC on 26 March, where the coast ends. Revolutions: 37 d 16 h
    // 52 min at the two-body period at 575 km, about 96.2 min.
    missionId: 'hitomi',
    capsuleId: 'satellite',
    satellite: true,
    breakup: true,
    apogeeKm: 575,
    perigeeKm: 575,
    inclinationDeg: 31,
    revolutions: 565,
    coastDurationS: 3257520, // 37 d 16 h 52 min
  },
  'xmm-newton': {
    // Ariane 504 from Kourou on 1999-12-10 at 14:32 UTC, released twenty-nine minutes later at
    // 826 km into 825.6 x 113,946 km (ESA, A faultless launch). Four perigee burns lifted it to the
    // working orbit by 16 December: 7,000 x 114,000 km, 40 deg, 48 h (ESA fact sheet), the orbit
    // the coast flies throughout (it has drifted since). The coast ends on 19 January 2000, when the
    // EPIC cameras began their first views (ESA PR 07-2000).
    // Revolutions: about 3 while the perigee was raised (44.5 h at injection), then about 17 at 48 h.
    missionId: 'xmm-newton',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 114000,
    perigeeKm: 7000,
    inclinationDeg: 40,
    revolutions: 20,
    coastDurationS: 3456000, // 40 days
  },
  roman: {
    // Falcon Heavy from LC-39A on 2026-08-30 11:26 UTC, released at T+31:31 on a direct transfer to
    // Sun–Earth L2, about 1.5 million km out (NASA Roman launch page). Orbit insertion "approximately
    // 100 days after launch, or about early December" (NASA Roman blog, 2026-09-14): planned, not
    // flown, as of 2026-11-28. The first mid-course correction began 2026-08-31 16:02 UTC (NASA
    // blog); the second, "later this month" (September), has no published date, so it is not drawn.
    missionId: 'roman',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 1500000,
    perigeeKm: 1500000,
    inclinationDeg: 28.6, // LC-39A's latitude; the transfer's plane is not published and not drawn
    revolutions: 0,
    coastDurationS: 8640000, // 100 days
    l2: {
      distanceKm: 1500000,
      launchUtc: '2026-08-30T11:26:00Z',
      burnsDays: [1.19],
      insertionPlanned: true,
    },
  },
  jwst: {
    // Ariane 5 ECA (VA256) from ELA-3 on 2021-12-25 12:20 UTC, released about 27 min after liftoff
    // (NASA Webb blog, 27 Dec 2021). The launcher under-burns on purpose; three corrections
    // finish the job (Petersen et al., NASA MCC paper, NTRS 20220010207): MCC-1a from 2021-12-26
    // 00:50 UTC (12.5 h), MCC-1b from 2021-12-28 00:20 UTC (2.5 d), and MCC-2 on 2022-01-24 19:00
    // UTC, which is the L2 insertion (no separate burn). The halo: 250,000 to 832,000 km from L2,
    // up to 520,000 km out of the ecliptic (STScI JWST orbit page); the semi-axes drawn are a
    // schematic reading of those ranges.
    missionId: 'jwst',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 1500000,
    perigeeKm: 1500000,
    inclinationDeg: 5.2, // Kourou's latitude; the transfer's plane is not drawn
    revolutions: 0,
    coastDurationS: 2616000, // 30 d 6 h 40 min, to MCC-2
    l2: {
      distanceKm: 1500000,
      launchUtc: '2021-12-25T12:20:00Z',
      burnsDays: [0.5208, 2.5, 30.2778],
      orbitKm: { y: 800000, z: 520000 },
    },
  },
  euclid: {
    // Falcon 9 from SLC-40 on 2023-07-01 15:12 UTC, released at 15:53 UTC (ESA). No insertion
    // burn: Euclid rode a stable manifold into its halo (Euclid Collaboration, "Euclid I", A&A,
    // arXiv 2405.13491 §3.2); ESA counts it "at destination orbit" in the window 19-28 July,
    // drawn at 28 July 00:00 UTC (a convention). Two corrections flew: TCM1 "one day into the
    // mission" (ESA's entry of 2 July, 2.14 m/s) and 0.19 m/s three weeks after launch; neither
    // time is published, so both are whole days. Halo radius about 400,000 to 800,000 km (ESA
    // operations, "Euclid's large halo"); the semi-axes drawn are a schematic reading of it.
    missionId: 'euclid',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 1500000,
    perigeeKm: 1500000,
    inclinationDeg: 28.6, // Cape Canaveral's latitude; the transfer's plane is not drawn
    revolutions: 0,
    coastDurationS: 2278080, // 26.37 days, to 28 July 00:00 UTC
    l2: {
      distanceKm: 1500000,
      launchUtc: '2023-07-01T15:12:00Z',
      burnsDays: [1, 21],
      burnsApprox: true,
      orbitKm: { y: 800000, z: 400000 },
    },
  },
  gaia: {
    // Soyuz-STB/Fregat-MT (VS06) from the ELS pad at Kourou on 2013-12-19 09:12:19 UTC, released
    // at T+41:59 (Arianespace VS06 launch kit). Corrections: 23.5 m/s on 20 December, then the
    // insertion split in two, an almost two-hour burn on the night of 7 January and a small one
    // on 14 January about 15:30 UTC, 166.3 m/s in all (Gaia Collaboration 2016, A&A 595 A1 §4.1;
    // ESA, "The experts behind Gaia's arrival at nothingness"); the 20 December and 7 January
    // burns' times are not published. A Lissajous orbit,
    // amplitudes about 340,000 km in the ecliptic and 180,000 km out of it (Gaia Collaboration
    // 2016 §5.1). Retired in 2025.
    missionId: 'gaia',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 1500000,
    perigeeKm: 1500000,
    inclinationDeg: 5.2, // Kourou's latitude; the transfer's plane is not drawn
    revolutions: 0,
    coastDurationS: 2269080, // 26.26 days, to 14 January 15:30 UTC
    l2: {
      distanceKm: 1500000,
      launchUtc: '2013-12-19T09:12:19Z',
      burnsDays: [1, 19.5, 26.26],
      burnsApprox: true,
      orbit: 'lissajous',
      orbitKm: { y: 340000, z: 180000 },
    },
  },
  'spektr-rg': {
    // Spektr-RG (W14): Proton-M / Blok DM-03 from Baikonur LC-81/24 on 13 July 2019 at 15:30:57
    // Moscow time, 12:30:57 UTC; released at 17:30 Moscow time, about two hours after liftoff
    // (RussianSpaceWeb; ILS). Two corrections, 22 July (13.59 m/s) and 6 August (3.49 m/s); a
    // third, planned for about day 40, was "not needed"; in the nominal orbit near L2 on day 100
    // (Predehl et al. 2021, A&A 656 A132, table 2), 21 October (RussianSpaceWeb). No insertion
    // burn is published. The burns' times are not on an opened page, so both are whole days. The
    // orbit's design limits reach about 920,000 km from L2 in the ecliptic and about 700,000 km
    // north and 550,000 km south of it (same paper; its abstract gives about 750,000 by 400,000
    // km): drawn with semi-axes of 920,000 km and 625,000 km (the mean), a schematic reading.
    missionId: 'spektr-rg',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 1500000,
    perigeeKm: 1500000,
    inclinationDeg: 51.5, // Baikonur's usual inclination; the transfer's plane is not drawn
    revolutions: 0,
    coastDurationS: 8640000, // 100 days, to 21 October
    l2: {
      distanceKm: 1500000,
      launchUtc: '2019-07-13T12:30:57Z',
      burnsDays: [9, 24],
      burnsApprox: true,
      orbitKm: { y: 920000, z: 625000 },
    },
  },
  'lisa-pathfinder': {
    // LISA Pathfinder (2026-12-03): Vega VV06 from Kourou on 3 December 2015 at 04:04 UTC into
    // 200 x 1,540 km at about 6.5 deg (ESA). Its own propulsion module then raised the apogee
    // six times (ESA Rocket Science blog): ARM1 on the morning of 7 December (no time published,
    // drawn at 05:00), ARM2 7 December 17:21, ARM3 8 December 07:31, ARM4 planned 8 December 21:02,
    // ARM5 planned 9 December 23:55, and ARM6, the burn that left the Earth, 12 December 05:18 UTC
    // (06:18 CET). Corrections: 13 December (+7 m/s, no time) and 20 January 2016 (one of two
    // planned; no time). At L1 on 22 January 2016, the propulsion module separated at 11:30 GMT
    // (ESA Operations), which ends the coast. ESA's fact sheet calls the operational orbit a
    // Lissajous orbit (the operations page says halo) of about 500,000 x 800,000 km; which
    // semi-axis lies in the ecliptic is not stated, so the larger is drawn there, a reading.
    missionId: 'lisa-pathfinder',
    capsuleId: 'satellite',
    satellite: true,
    apogeeKm: 1500000,
    perigeeKm: 1500000,
    inclinationDeg: 6.5,
    revolutions: 0,
    coastDurationS: 4346760, // 50 d 7 h 26 min, to 22 January 2016 11:30 UTC
    l2: {
      point: 'L1',
      distanceKm: 1500000,
      launchUtc: '2015-12-03T04:04:00Z',
      burnsDays: [4.04, 4.55, 5.14, 5.71, 6.83, 9.05, 10, 48],
      burnsApprox: true,
      departDays: 9.05,
      orbit: 'lissajous',
      orbitKm: { y: 400000, z: 250000 },
    },
  },
};

/** The mean orbit altitude used to draw the ring; a suborbital arc peaks at its apogee (Flight 5's
 *  perigee is below the surface, so the mean would draw it at half its 212 km). */
export function coastAltitudeKm(c: EarthOrbitCoast): number {
  return c.suborbital ? c.apogeeKm : (c.apogeeKm + c.perigeeKm) / 2;
}

export function hasEarthOrbitCoast(missionId: string | undefined | null): boolean {
  return missionId != null && missionId in COASTS;
}

export function getEarthOrbitCoast(missionId: string | undefined | null): EarthOrbitCoast | null {
  return missionId != null ? (COASTS[missionId] ?? null) : null;
}

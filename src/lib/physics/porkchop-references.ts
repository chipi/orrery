/**
 * Published Earth-departure transfers to compare the porkchops with, and to credit (RFC-043 §5.2):
 * NASA Glenn's Earth-to-Mars handbook (its minima tables), JPL's Small-Body Mission Design porkchops
 * (generated, `porkchop-references.jpl.data.ts`) and flown direct Mars missions. /plan, the Lab, MCP
 * and the acceptance test read this one list. Values as the source prints them; a row the evidence
 * shows is not a direct prograde single-revolution transfer between its dates stays listed, with
 * `excluded` saying why, and is left out of the comparison.
 */
import { geoTransferDv } from './transfer/lambert-geocentric';
import { DEFAULT_MOON_SITE, MOON_SITES, type MoonSiteId } from './transfer/moon-launch-sites';
import { FT_PER_S_TO_KM_PER_S, REFERENCE_CASES, type RefSourceId } from './reference-cases';
import { SIM_DAY_EPOCH_MS } from './util/constants';
import { JPL_MISSION_DESIGN_ROWS } from './porkchop-references.jpl.data';
import { vInfPair } from './transfer/lambert-grid';
import { NO_LOOPS, type LoopBranch, type LoopFamily } from './transfer/loops';
import { DESTINATIONS, type DestinationId } from './transfer/lambert-grid.constants';

export interface PorkchopReference {
  destination: string;
  source: RefSourceId;
  kind: 'published-optimum' | 'tool-optimum' | 'flown' | 'lunar-flown';
  /** Launch opportunity as the source names it (handbook: the year; JPL: the launch year). */
  window: string;
  /** What the source minimised for this row; absent for a flown mission. */
  optimizes?: 'c3' | 'vinf-arr';
  /** Type I (transfer angle under 180°) or II (over); III and IV the same after one full loop round
   *  the Sun (RFC-045), as the source labels it. */
  transferType?: 'I' | 'II' | 'III' | 'IV';
  /** A loop transfer (RFC-045): full loops round the Sun before the arrival, and which of the two
   *  orbits Orrery solves at its dates. */
  loops?: 1 | 2;
  branch?: LoopBranch;
  /** Times round the Sun as the source gives them (Magellan: one and a half). */
  publishedLoops?: number;
  /** Launch and arrival, ISO dates (UTC). */
  dep: string;
  arr: string;
  /** Launch energy, km²/s²; absent where the source publishes none (Magellan). */
  c3?: number;
  vInfDepKms?: number;
  vInfArrKms?: number;
  /** Where in the source: table and page, or the API query and orbit solution. */
  where: string;
  /** Mission name for a flown row (names stay in English). */
  mission?: string;
  /** Where a flown row's launch or arrival date comes from, when not from `source`. */
  dateSource?: RefSourceId;
  note?: string;
  /** Why the row is left out of the comparison, with the evidence. */
  excluded?: string;
  /** A flown Earth→Moon transfer (RFC-046): its launch site, and its burns as the source gives
   *  them (km/s), compared with the cell from that site at its dates. `dep`/`arr` carry the time
   *  (the TLI cutoff, the LOI ignition): a Moon transfer is days long. */
  site?: MoonSiteId;
  tliKms?: number;
  loiKms?: number;
}

// Apollo 11 (RFC-046 decision 6): the TLI at S-IVB second-burn cutoff, GET 002:50:03 from the
// 13:32:00 UTC launch, to LOI-1 ignition, GET 075:49:50 (R5); its burns R3's (10,441 and 2,918 ft/s).
const apollo11 = REFERENCE_CASES.apollo11.values;
const lunarFlown: PorkchopReference[] = [
  {
    destination: 'moon',
    source: 'R3',
    kind: 'lunar-flown',
    window: '1969',
    mission: 'Apollo 11',
    site: 'kennedy',
    dep: '1969-07-16T16:22:03Z',
    arr: '1969-07-19T17:21:50Z',
    dateSource: 'R5',
    tliKms: apollo11.tliDv.value,
    loiKms: apollo11.loi1Dv.value,
    where:
      'The Apollo 11 Adventure (R3): TLI 10,441 ft/s, LOI-1 2,918 ft/s; GET of TLI cutoff and LOI-1 ignition from SP-4029 (R5)',
    note: 'LOI-1 put Apollo 11 into a 60 × 170 nmi ellipse; Orrery inserts into a circular 100 km orbit.',
  },
  // The other Apollo flights that orbited the Moon (Apollo 13 did not): SP-4029's Timeline gives
  // the translunar injection and LOI ignition (GMT), its Lunar Orbit Phase the LOI cutoff's velocity
  // change (R52). Their TLI is not compared: SP-4029 prints the S-IVB's change of speed (Apollo 11:
  // 10,008 ft/s), not the burn's Δv that R3 gives for Apollo 11 (10,441).
  ...(
    [
      ['Apollo 8', '1968', '1968-12-21T15:47:05Z', '1968-12-24T09:59:20Z', 2997, '08'],
      ['Apollo 10', '1969', '1969-05-18T19:28:20Z', '1969-05-21T20:44:54Z', 2982.4, '10'],
      ['Apollo 12', '1969', '1969-11-14T19:15:13Z', '1969-11-18T03:47:23Z', 2889.5, '12'],
      ['Apollo 14', '1971', '1971-01-31T23:37:35Z', '1971-02-04T06:59:42Z', 3022.4, '14'],
      ['Apollo 15', '1971', '1971-07-26T16:30:03Z', '1971-07-29T20:05:46Z', 3000.1, '15'],
      ['Apollo 16', '1972', '1972-04-16T20:33:28Z', '1972-04-19T20:22:27Z', 2802, '16'],
      ['Apollo 17', '1972', '1972-12-07T08:51:37Z', '1972-12-10T19:47:22Z', 2988, '17'],
    ] as const
  ).map(([mission, window, dep, arr, loiFtS, n]): PorkchopReference => ({
    destination: 'moon',
    source: 'R52',
    kind: 'lunar-flown',
    window,
    mission,
    site: 'kennedy',
    dep,
    arr,
    loiKms: loiFtS * FT_PER_S_TO_KM_PER_S,
    where: `SP-4029 Apollo_${n}i_Timeline (TLI, LOI ignition) and Apollo_${n}g_Lunar_Orbit_Phase (LOI cutoff, ${loiFtS.toLocaleString('en-US')} ft/s)`,
  })),
];

const days2000 = (d: number): string =>
  new Date(SIM_DAY_EPOCH_MS + d * 86_400_000).toISOString().slice(0, 10);

// The 2035, 2037 and 2039 tables do not match a direct transfer between their printed dates, with
// positions checked against JPL Horizons (within 0.01° on those dates); each row matches within
// about 1 % once both dates move forward together (Type II minima: +62, +80, +74 days). Checked
// 2026-12-20 (RFC-043 §4.2).
const HANDBOOK_DATES =
  'the table does not match a direct transfer between its printed dates; it matches within about 1 % with both dates moved forward together (Type II minima +62 / +80 / +74 days for 2035 / 2037 / 2039), consistent with a date offset in this table (checked 2026-12-20)';

// [window, table, page, type, optimizes, departure, arrival, C3, RA°, Dec°, arrival v∞]
type HandbookRow = [
  string,
  number,
  number,
  'I' | 'II',
  'c3' | 'vinf-arr',
  string,
  string,
  number,
  number,
  number,
  number,
];
const HANDBOOK: HandbookRow[] = [
  ['2026', 2, 12, 'I', 'c3', '2026-11-14', '2027-08-09', 11.11, 120, 28.28, 2.915],
  ['2026', 2, 12, 'II', 'c3', '2026-10-31', '2027-08-19', 9.144, 130.7, 23.16, 2.729],
  ['2026', 2, 12, 'I', 'vinf-arr', '2026-11-14', '2027-08-09', 11.11, 120, 28.28, 2.915],
  ['2026', 2, 12, 'II', 'vinf-arr', '2026-11-06', '2027-09-08', 9.646, 130, 32.8, 2.565],
  ['2028', 3, 19, 'I', 'c3', '2028-12-10', '2029-07-20', 9.048, 158.9, 1.581, 4.892],
  ['2028', 3, 19, 'II', 'c3', '2028-12-02', '2029-10-16', 8.928, 185.1, 29.34, 3.261],
  ['2028', 3, 19, 'I', 'vinf-arr', '2029-01-17', '2029-09-02', 24.12, 140.9, 1.581, 3.593],
  ['2028', 3, 19, 'II', 'vinf-arr', '2028-11-20', '2029-09-18', 9.315, 182.8, 25.51, 2.966],
  ['2031', 4, 26, 'I', 'c3', '2031-01-28', '2031-08-06', 9.0, 193.8, -34.2, 5.541],
  ['2031', 4, 26, 'II', 'c3', '2031-02-23', '2032-01-09', 8.237, 252.9, 1.015, 5.53],
  ['2031', 4, 26, 'I', 'vinf-arr', '2031-03-01', '2031-09-27', 17.89, 177.7, -25.3, 3.777],
  ['2031', 4, 26, 'II', 'vinf-arr', '2030-12-13', '2031-09-25', 12.48, 225.9, 8.543, 3.445],
  ['2033', 5, 33, 'I', 'c3', '2033-04-06', '2033-10-01', 8.412, 271, -54.9, 3.956],
  ['2033', 5, 33, 'II', 'c3', '2033-04-28', '2034-01-27', 7.781, 311.4, -11.2, 4.377],
  ['2033', 5, 33, 'I', 'vinf-arr', '2033-04-20', '2033-11-06', 9.266, 267.1, -53.2, 3.311],
  ['2033', 5, 33, 'II', 'vinf-arr', '2033-01-26', '2033-10-17', 17.78, 278.3, -2.53, 3.831],
  ['2035', 6, 40, 'I', 'c3', '2035-04-21', '2035-11-03', 10.19, 0.5033, 6.135, 2.692],
  ['2035', 6, 40, 'II', 'c3', '2035-06-12', '2036-07-28', 17.52, 54.36, 2.953, 4.063],
  ['2035', 6, 40, 'I', 'vinf-arr', '2035-05-07', '2035-11-23', 11.8, 351.3, 6.892, 2.6],
  ['2035', 6, 40, 'II', 'vinf-arr', '2035-03-12', '2035-11-07', 19.33, 17.9, -13.5, 2.697],
  ['2037', 7, 47, 'I', 'c3', '2037-06-02', '2037-12-17', 17.07, 43.45, 39.79, 3.344],
  ['2037', 7, 47, 'II', 'c3', '2037-06-18', '2038-07-19', 14.84, 74.97, 13.59, 3.356],
  ['2037', 7, 47, 'I', 'vinf-arr', '2037-06-30', '2038-02-19', 28.33, 26.54, 32.34, 2.334],
  ['2037', 7, 47, 'II', 'vinf-arr', '2037-04-13', '2038-02-07', 31.13, 66.88, 1.891, 2.422],
  ['2039', 8, 54, 'I', 'c3', '2039-07-19', '2040-02-16', 18.65, 82.89, 49.48, 4.03],
  ['2039', 8, 54, 'II', 'c3', '2039-07-15', '2040-07-09', 12.17, 94.37, 18.66, 2.701],
  ['2039', 8, 54, 'I', 'vinf-arr', '2039-08-12', '2040-05-04', 29.07, 63.6, 40.89, 2.361],
  ['2039', 8, 54, 'II', 'vinf-arr', '2039-06-11', '2040-05-10', 19.29, 101.7, 10.12, 2.384],
  ['2041', 9, 61, 'I', 'c3', '2041-10-31', '2042-06-20', 14.86, 119.6, 46.18, 4.016],
  ['2041', 9, 61, 'II', 'c3', '2041-10-19', '2042-08-31', 9.818, 119.9, 21.71, 2.49],
  ['2041', 9, 61, 'I', 'vinf-arr', '2041-11-12', '2042-08-31', 15.84, 104.2, 39.59, 2.489],
  ['2041', 9, 61, 'II', 'vinf-arr', '2041-10-21', '2042-09-04', 9.819, 119.1, 23.5, 2.483],
  ['2043', 10, 68, 'I', 'c3', '2043-11-23', '2044-07-20', 9.032, 149.1, 6.097, 4.263],
  ['2043', 10, 68, 'II', 'c3', '2043-11-15', '2044-09-16', 8.969, 163.8, 31.18, 2.793],
  ['2043', 10, 68, 'I', 'vinf-arr', '2043-12-31', '2044-08-29', 22.88, 163.8, 31.18, 3.386],
  ['2043', 10, 68, 'II', 'vinf-arr', '2043-11-13', '2044-09-14', 9.006, 164.3, 29.53, 2.793],
  ['2045', 11, 75, 'I', 'c3', '2046-01-08', '2046-07-27', 9.061, 178.8, -22.0, 5.512],
  ['2045', 11, 75, 'II', 'c3', '2046-01-22', '2046-12-18', 8.587, 227.6, 11.17, 5.119],
  ['2045', 11, 75, 'I', 'vinf-arr', '2046-02-11', '2046-09-17', 20.71, 161.5, -14.4, 3.767],
  ['2045', 11, 75, 'II', 'vinf-arr', '2045-12-03', '2046-09-21', 10.84, 209.6, 15.49, 3.256],
];

const handbook: PorkchopReference[] = HANDBOOK.map(
  ([window, table, page, transferType, optimizes, dep, arr, c3, , , vInfArrKms]) => ({
    destination: 'mars',
    source: 'R36',
    kind: 'published-optimum',
    window,
    optimizes,
    transferType,
    dep,
    arr,
    c3,
    vInfArrKms,
    where: `Table ${table}, p. ${page}`,
    ...(['2035', '2037', '2039'].includes(window) ? { excluded: HANDBOOK_DATES } : {}),
  }),
);

const M2020 = REFERENCE_CASES.mars2020.values;
const flown: PorkchopReference[] = [
  {
    destination: 'mars',
    source: 'R8',
    kind: 'flown',
    mission: 'Mars 2020',
    window: '2020',
    dep: days2000(M2020.launchDay.value),
    arr: days2000(M2020.landingDay.value),
    c3: M2020.launchC3.value,
    where: 'launch C3 and date: ULA booklet; landing: JPL press kit',
    dateSource: 'R10',
  },
  {
    destination: 'mars',
    source: 'R37',
    kind: 'flown',
    mission: 'Mars Science Laboratory',
    window: '2011',
    transferType: 'I',
    dep: '2011-11-25',
    arr: '2012-08-06',
    c3: 10.78,
    where: 'Flight Profile, p. 9; landing 2012-08-06 05:17:57 UTC',
    dateSource: 'R41',
    note: 'The booklet gives the trajectory for the first launch day, 25 Nov 2011; MSL launched a day later, 26 Nov 15:02 UTC.',
  },
  {
    destination: 'mars',
    source: 'R38',
    kind: 'flown',
    mission: 'MAVEN',
    window: '2013',
    transferType: 'II',
    dep: '2013-11-18',
    arr: '2014-09-22',
    c3: 12.2,
    where:
      'Hyperbolic Departure, p. 8 ("Approximate Values"); orbit insertion 21 Sep 2014 21:50 EDT',
    dateSource: 'R42',
    note: 'Launched 18 Nov 2013, the first day of its launch period.',
  },
  {
    destination: 'mars',
    source: 'R39',
    kind: 'flown',
    mission: 'InSight',
    window: '2018',
    dep: '2018-05-05',
    arr: '2018-11-26',
    c3: 8.19,
    where: 'Flight Profile ("All Values Approximate"); dates: press kit p. 14',
    dateSource: 'R40',
    note: 'The booklet gives no date for its C3; taken as the first launch day, 5 May 2018.',
  },
  {
    destination: 'venus',
    source: 'R44',
    kind: 'flown',
    mission: 'Magellan',
    window: '1989',
    transferType: 'IV',
    loops: 1,
    branch: 'lower',
    publishedLoops: 1.5,
    dep: '1989-05-04',
    arr: '1990-08-10',
    where:
      'mission catalog: launched 4 May 1989, "placed into a Type IV transfer orbit to Venus", cruise to 10 August 1990; DESCANSO 8 §5.1, p. 214: "one-and-a-half times around the Sun"',
    dateSource: 'R45',
    note: "Neither source gives its launch energy or arrival speed (JPL's 1990 Venus Explorer's Guide gives speeds 13 hours out and at orbit insertion, inside Venus' pull, not the speed far from it): Orrery solves them at its dates, on the lower of the two 1-loop orbits (the higher needs C3 above 300).",
  },
];

// Bennu 2027, lowest arrival v∞: JPL's v∞ 5.67 / 6.15 km/s; a prograde single-revolution transfer
// between those dates needs about 38 km/s at each end (3D Lambert, checked 2026-12-20). JPL's tool
// does not document which transfer it found there.
const JPL_UNMATCHED: Record<string, string> = {
  'bennu|2027|vinf-arr':
    'no prograde single-revolution transfer between these dates matches (it needs about 38 km/s at each end, JPL gives 5.67 / 6.15); the documentation does not say which transfer JPL found (checked 2026-12-20)',
};

const jpl: PorkchopReference[] = JPL_MISSION_DESIGN_ROWS.map((r) => {
  const excluded = JPL_UNMATCHED[`${r.destination}|${r.window}|${r.optimizes}`];
  return {
    destination: r.destination,
    source: 'R43',
    kind: 'tool-optimum',
    window: r.window,
    optimizes: r.optimizes,
    dep: r.dep,
    arr: r.arr,
    c3: r.c3,
    vInfDepKms: r.vInfDepKms,
    vInfArrKms: r.vInfArrKms,
    where: `mode M, SBDB orbit ${r.orbitId}, 10-day steps, fetched ${r.fetched}`,
    ...(excluded ? { excluded } : {}),
  };
});

export const PORKCHOP_REFERENCES: readonly PorkchopReference[] = [
  ...handbook,
  ...flown,
  ...jpl,
  ...lunarFlown,
];

/** The references for one destination, every row (excluded ones carry `excluded`). */
export function porkchopReferences(destination: string): PorkchopReference[] {
  return PORKCHOP_REFERENCES.filter((r) => r.destination === destination);
}

/** What a comparison checks: launch energy C3 (km²/s²) or the speed at either end (v∞, km/s). */
export type ComparedQuantity = 'c3' | 'vinf-dep' | 'vinf-arr' | 'tli' | 'loi';

export interface Compared {
  quantity: ComparedQuantity;
  theirs: number;
  ours: number;
  /** ours ÷ theirs − 1, in percent. */
  deltaPct: number;
}

/** A reference beside the kernel's own 3D transfer at its dates: what /plan's References tab, the
 *  Lab's porkchop card and MCP's `references` field show. */
export interface ReferenceComparison {
  /** Stable: source, launch and arrival dates. */
  key: string;
  ref: PorkchopReference;
  /** What the source minimised; a handbook transfer that is both a window's lowest C3 and its
   *  lowest arrival v∞ is one row with both. Empty for a flown mission. */
  optimizes: ('c3' | 'vinf-arr')[];
  /** Days from the grid epoch (2026-01-01), and the time of flight in days. */
  depDay: number;
  tofDays: number;
  /** Inside the given departure and time-of-flight ranges. */
  onChart: boolean;
  /** Empty when the row is excluded (`ref.excluded`) or the kernel finds no transfer. */
  compared: Compared[];
  /** The kernel's values the source publishes none of (Magellan's C3 and arrival v∞). */
  oursOnly: { quantity: ComparedQuantity; ours: number }[];
}

const gridDay = (iso: string) =>
  (Date.parse(iso.length > 10 ? iso : `${iso}T00:00:00Z`) - Date.UTC(2026, 0, 1)) / 86_400_000;

const QUANTITIES: Record<PorkchopReference['kind'], ComparedQuantity[]> = {
  'published-optimum': ['c3', 'vinf-arr'],
  'tool-optimum': ['vinf-dep', 'vinf-arr'],
  flown: ['c3'],
  'lunar-flown': ['tli', 'loi'],
};

const theirs = (r: PorkchopReference, q: ComparedQuantity) =>
  q === 'c3'
    ? r.c3
    : q === 'vinf-dep'
      ? r.vInfDepKms
      : q === 'vinf-arr'
        ? r.vInfArrKms
        : q === 'tli'
          ? r.tliKms
          : r.loiKms;

/** Every reference for a destination beside the kernel's transfer at its dates, rows with the same
 *  source and dates merged, sorted by launch window with Type II before Type I. `onChart` says which
 *  fall inside `depRange` (grid days) and `tofRange` (days) on a chart of `chartFamily`. Small bodies and Pluto need the Horizons
 *  orbits loaded first. Empty for a destination that is not a heliocentric Lambert body. */
export function compareReferences(
  destination: string,
  depRange: [number, number],
  tofRange: [number, number],
  chartFamily: LoopFamily = NO_LOOPS,
  site: MoonSiteId = DEFAULT_MOON_SITE,
): ReferenceComparison[] {
  if (destination === 'moon') return compareLunar(depRange, tofRange, site);
  const body = DESTINATIONS[destination as DestinationId];
  if (!body) return [];
  const merged = new Map<string, ReferenceComparison>();
  for (const ref of porkchopReferences(destination)) {
    const key = `${ref.source}|${ref.dep}|${ref.arr}`;
    const seen = merged.get(key);
    if (seen) {
      if (ref.optimizes && !seen.optimizes.includes(ref.optimizes))
        seen.optimizes.push(ref.optimizes);
      continue;
    }
    const depDay = gridDay(ref.dep);
    const tofDays = gridDay(ref.arr) - depDay;
    const family = ref.loops ? { loops: ref.loops, branch: ref.branch ?? 'lower' } : NO_LOOPS;
    const v = ref.excluded ? null : vInfPair(depDay, depDay + tofDays, body, family);
    const ours = v && { c3: v.dep * v.dep, 'vinf-dep': v.dep, 'vinf-arr': v.arr };
    const compared: Compared[] = [];
    if (ours)
      for (const quantity of QUANTITIES[ref.kind]) {
        const t = theirs(ref, quantity);
        if (t === undefined) continue;
        compared.push({
          quantity,
          theirs: t,
          ours: (ours as Record<string, number>)[quantity],
          deltaPct: ((ours as Record<string, number>)[quantity] / t - 1) * 100,
        });
      }
    const oursOnly =
      ours && ref.c3 === undefined
        ? (['c3', 'vinf-arr'] as const).map((quantity) => ({ quantity, ours: ours[quantity] }))
        : [];
    merged.set(key, {
      key,
      ref,
      oursOnly,
      optimizes: ref.optimizes ? [ref.optimizes] : [],
      depDay,
      tofDays,
      // On the chart of its own family only: a Type II row never marks a loop chart (RFC-045).
      onChart:
        family.loops === chartFamily.loops &&
        (family.loops === 0 || family.branch === chartFamily.branch) &&
        depDay >= depRange[0] &&
        depDay <= depRange[1] &&
        tofDays >= tofRange[0] &&
        tofDays <= tofRange[1],
      compared,
    });
  }
  const typeRank = (r: ReferenceComparison) => (r.ref.transferType === 'I' ? 1 : 0);
  return [...merged.values()].sort(
    (a, b) =>
      a.ref.window.localeCompare(b.ref.window) || typeRank(a) - typeRank(b) || a.depDay - b.depDay,
  );
}

/** The Moon chart's flown transfers from `site` (RFC-046): each compared with the cell from that site
 *  at its own dates, TLI and LOI. A row from another site is not this chart's. */
function compareLunar(
  depRange: [number, number],
  tofRange: [number, number],
  site: MoonSiteId,
): ReferenceComparison[] {
  return porkchopReferences('moon')
    .filter((ref) => ref.site === site)
    .map((ref) => {
      const depDay = gridDay(ref.dep);
      const tofDays = gridDay(ref.arr) - depDay;
      const t = geoTransferDv(depDay, tofDays, MOON_SITES[site]);
      const ours = { tli: t.tli, loi: t.loi };
      const compared: Compared[] = [];
      if (t.feasible)
        for (const quantity of QUANTITIES[ref.kind]) {
          const theirsV = theirs(ref, quantity);
          if (theirsV === undefined) continue;
          const o = ours[quantity as 'tli' | 'loi'];
          compared.push({ quantity, theirs: theirsV, ours: o, deltaPct: (o / theirsV - 1) * 100 });
        }
      return {
        key: `${ref.source}|${ref.dep}|${ref.arr}`,
        ref,
        optimizes: [],
        depDay,
        tofDays,
        onChart:
          depDay >= depRange[0] &&
          depDay <= depRange[1] &&
          tofDays >= tofRange[0] &&
          tofDays <= tofRange[1],
        compared,
        oursOnly: [],
      };
    });
}

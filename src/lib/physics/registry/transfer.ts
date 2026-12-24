/** Transfer formulas: interplanetary Lambert transfer, launch window, porkchop grid, cislunar transfer. */
import type { FormulaDef, FormulaResult, Vec2, Quantity, ResultReference } from '../spec';
import { compareReferences } from '../porkchop-references';
import { hasHorizonsOrbit, horizonsOrbitsLoaded } from '../ephemeris/horizons-orbits';
import { hohmannTransfer } from '../mechanics/orbits';
import { helioModel, synodicPeriodS } from '../util/heliocentric';
import {
  computePorkchopFields,
  loopDepRange,
  loopTofRange,
  typeBoundary,
  vInfPair,
} from '../transfer/lambert-grid';
import { hasLoops, parseFamily } from '../transfer/loops';
import { DESTINATIONS } from '../transfer/lambert-grid.constants';
import { REFERENCE_CASES } from '../reference-cases';
import type { DestinationId } from '../transfer/lambert-grid.constants';
import { geoTransferDv } from '../transfer/lambert-geocentric';
import {
  DEFAULT_MOON_SITE,
  MOON_SITES,
  MOON_SITE_IDS,
  parseMoonSite,
} from '../transfer/moon-launch-sites';
import { phaseTimeline } from '../transfer/phase-timeline';
import { lambert, propagateConic } from '../transfer/lambert';
import { solveFreeReturn, type FreeReturnSolve } from '../transfer/free-return';
import { bodyPosition } from '../ephemeris/bodies';
import { EPOCH_JD, moonEclipticXYKm, R_LEO } from '../transfer/lambert-geocentric-grid.constants';
import {
  AU_TO_KM,
  MOON_ORBIT_RADIUS_KM,
  MU_SUN_AU3_D2,
  MU_SUN_KM3_S2,
  MU_EARTH_KM3_S2,
  MU_MOON_KM3_S2,
  R_EARTH_KM,
  R_MOON_KM,
  JD_UNIX_EPOCH,
} from '../util/constants';

/** Planets on a tabulated heliocentric orbit — the interplanetary transfer set (M4). */
const HELIO_PLANET_IDS = [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
] as const;

/**
 * Interplanetary Hohmann transfer (M4 "get to Mars") — the SAME two-burn transfer as
 * M2, one frame out: everything orbits the Sun. Reuses `hohmannTransfer(r1, r2, µ)`
 * with the Sun's µ + the planets' heliocentric orbit radii (the kernel's frame-
 * independence is the point). Δv is HELIOCENTRIC — from the departure planet's solar
 * orbit, NOT from its surface (that's the launch + escape, earlier rungs).
 */
// Mars 2020 between its launch and landing days: Earth and Mars from JPL's elements, Lambert for
// the 203-day path between them, in km, turned so Earth sits on +x as in the figure.
function mars2020Cruise() {
  const M = REFERENCE_CASES.mars2020.values;
  const t0 = M.launchDay.value;
  const days = M.landingDay.value - t0;
  const r1 = bodyPosition('earth', t0);
  const s = lambert(r1, bodyPosition('mars', t0 + days), days, MU_SUN_AU3_D2);
  if (!s) return undefined;
  const leg = propagateConic(r1, s.v1, MU_SUN_AU3_D2);
  const turn = -Math.atan2(r1.y, r1.x);
  const c = Math.cos(turn);
  const sn = Math.sin(turn);
  const points: Vec2[] = [];
  for (let i = 0; i <= 64; i += 1) {
    const p = leg((days * i) / 64);
    points.push({ x: (p.x * c - p.y * sn) * AU_TO_KM, y: (p.x * sn + p.y * c) * AU_TO_KM });
  }
  return {
    labelKey: REFERENCE_CASES.mars2020.labelKey,
    days,
    points,
    sources: [M.launchDay.source, M.landingDay.source],
  };
}

export const interplanetaryTransfer: FormulaDef<{ depart: string; arrive: string }> = {
  id: 'interplanetary-transfer',
  titleKey: 'lab.f.interplanetary.title',
  inWordsKey: 'lab.f.interplanetary.in-words',
  citationKey: 'transfers/patched-conics',
  alsoScience: [
    'propulsion/dv-budget',
    'transfers/hohmann-transfer',
    'transfers/coplanar-trajectories',
  ],
  learnMore: {
    url: 'https://en.wikipedia.org/wiki/Interplanetary_Transport_Network',
    source: 'wikipedia',
  },
  domain: 'transfer',
  tier: 9,
  prereqs: ['hohmann-transfer'],
  latex: '\\Delta v = \\Delta v_1 + \\Delta v_2',
  inputs: [
    {
      key: 'depart',
      labelKey: 'lab.f.interplanetary.depart',
      units: '',
      kind: 'body',
      default: 'earth',
      bodyIds: [...HELIO_PLANET_IDS],
    },
    {
      key: 'arrive',
      labelKey: 'lab.f.interplanetary.arrive',
      units: '',
      kind: 'body',
      default: 'mars',
      bodyIds: [...HELIO_PLANET_IDS],
    },
  ],
  outputs: [
    { key: 'dv1', labelKey: 'lab.f.interplanetary.dv1', units: 'km/s' },
    { key: 'dv2', labelKey: 'lab.f.interplanetary.dv2', units: 'km/s' },
    { key: 'total', labelKey: 'lab.f.interplanetary.total', units: 'km/s' },
    { key: 'tof', labelKey: 'lab.f.interplanetary.tof', units: 'day' },
  ],
  compute: ({ depart, arrive }) => {
    const d = helioModel(depart);
    const a = helioModel(arrive);
    if (!d || !a) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.interplanetary.err-planet' },
        assumptions: ['lab.assume.coplanar'],
      } satisfies FormulaResult;
    }
    if (depart === arrive) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.interplanetary.err-same' },
        assumptions: ['lab.assume.coplanar'],
      } satisfies FormulaResult;
    }
    const h = hohmannTransfer(d.orbitRadiusKm, a.orbitRadiusKm, MU_SUN_KM3_S2);
    const aTr = h.aTransferKm;
    const rp = Math.min(d.orbitRadiusKm, a.orbitRadiusKm);
    const ra = Math.max(d.orbitRadiusKm, a.orbitRadiusKm);
    const e = (ra - rp) / (ra + rp);
    const scale = 1 / ra;
    const arc: Vec2[] = [];
    for (let i = 0; i <= 48; i++) {
      const th = (Math.PI * i) / 48;
      const r = (aTr * (1 - e * e)) / (1 + e * Math.cos(th));
      arc.push({ x: r * Math.cos(th) * scale, y: r * Math.sin(th) * scale });
    }
    return {
      values: {
        dv1: { value: h.dv1Kms, units: 'km/s' },
        dv2: { value: h.dv2Kms, units: 'km/s' },
        total: { value: h.totalKms, units: 'km/s' },
        tof: { value: h.tofS / 86400, units: 'day' },
      },
      status: { ok: true },
      assumptions: [
        'lab.assume.coplanar',
        'lab.assume.circular-orbits',
        'lab.assume.from-planet-orbit',
      ],
      figure: {
        kind: 'transfer-ellipse',
        frame: 'heliocentric',
        provenance: { fidelity: 'computed', module: 'util/heliocentric' },
        assumptions: ['lab.assume.coplanar', 'lab.assume.circular-orbits'],
        bodies: [{ labelKey: 'lab.body.sun', at: { x: 0, y: 0 } }],
        arc,
        r1Km: d.orbitRadiusKm,
        r2Km: a.orbitRadiusKm,
        muKm3s2: MU_SUN_KM3_S2,
        tofDays: h.tofS / 86400,
        dv1Kms: h.dv1Kms,
        dv2Kms: h.dv2Kms,
        primaryLabelKey: 'lab.body.sun',
        departLabelKey: `lab.body.${depart}`,
        arriveLabelKey: `lab.body.${arrive}`,
        flown: depart === 'earth' && arrive === 'mars' ? mars2020Cruise() : undefined,
        // Role-based burn labels (departure = the planet you leave, arrival = the target),
        // correct for an inward transfer (e.g. Earth→Venus) too (review M2 MINOR-2).
        marks: [
          {
            at: { x: (d.orbitRadiusKm <= a.orbitRadiusKm ? rp : -ra) * scale, y: 0 },
            labelKey: 'lab.mark.burn-depart',
            kind: 'point',
          },
          {
            at: { x: (d.orbitRadiusKm <= a.orbitRadiusKm ? -ra : rp) * scale, y: 0 },
            labelKey: 'lab.mark.burn-arrive',
            kind: 'point',
          },
        ],
      },
    } satisfies FormulaResult;
  },
};

/**
 * Launch window — the synodic period, how often two planets realign for a transfer.
 * 1/S = |1/T₁ − 1/T₂|. Earth↔Mars ≈ 780 days (~26 months) — the ~2-year wait.
 */
/** 2020-01-01 in days from 2000-01-01: the launch-window timeline's first day. */
const TIMELINE_START_DAY = 7305;

export const launchWindow: FormulaDef<{ depart: string; arrive: string }> = {
  id: 'launch-window',
  titleKey: 'lab.f.synodic.title',
  inWordsKey: 'lab.f.synodic.in-words',
  citationKey: 'porkchop/what-is-a-porkchop',
  alsoScience: ['orbits/synodic-period', 'scales-time/sidereal-synodic'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Launch_window', source: 'wikipedia' },
  domain: 'transfer',
  tier: 9,
  prereqs: [],
  latex: '\\dfrac{1}{S} = \\left|\\dfrac{1}{T_1} - \\dfrac{1}{T_2}\\right|',
  inputs: [
    {
      key: 'depart',
      labelKey: 'lab.f.synodic.depart',
      units: '',
      kind: 'body',
      default: 'earth',
      bodyIds: [...HELIO_PLANET_IDS],
    },
    {
      key: 'arrive',
      labelKey: 'lab.f.synodic.arrive',
      units: '',
      kind: 'body',
      default: 'mars',
      bodyIds: [...HELIO_PLANET_IDS],
    },
  ],
  outputs: [{ key: 'synodic', labelKey: 'lab.f.synodic.period', units: 'day' }],
  compute: ({ depart, arrive }) => {
    const d = helioModel(depart);
    const a = helioModel(arrive);
    if (!d || !a || depart === arrive) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: {
          ok: false,
          reasonKey:
            depart === arrive ? 'lab.f.interplanetary.err-same' : 'lab.f.interplanetary.err-planet',
        },
        assumptions: ['lab.assume.circular-orbits'],
      } satisfies FormulaResult;
    }
    const synodicDays = synodicPeriodS(d.orbitalPeriodS, a.orbitalPeriodS) / 86400;
    // Relative semi-major axes from the periods (Kepler III: a ∝ T^(2/3)); the ratio is all the
    // geometry needs. The required lead angle is the classic Hohmann phasing: the target must be
    // ahead by 180° minus how far it travels during the transfer half-ellipse.
    const T1 = d.orbitalPeriodS;
    const T2 = a.orbitalPeriodS;
    const a1 = Math.cbrt(T1 * T1);
    const a2 = Math.cbrt(T2 * T2);
    const at = (a1 + a2) / 2;
    const departInner = a1 <= a2;
    const aOuter = Math.max(a1, a2);
    const aInner = Math.min(a1, a2);
    const transferS = 0.5 * (aInner === a1 ? T1 : T2) * Math.pow(at / aInner, 1.5);
    const transferDays = transferS / 86400;
    const requiredPhaseDeg = 180 - 360 * (transferS / T2);
    const outerDrawR = 120;
    const innerDrawR = 120 * (aInner / aOuter);
    return {
      values: { synodic: { value: synodicDays, units: 'day' } },
      status: { ok: true },
      assumptions: ['lab.assume.circular-orbits', 'lab.assume.coplanar'],
      figure: {
        kind: 'launch-window',
        provenance: { fidelity: 'computed', module: 'transfer/orbital' },
        assumptions: ['lab.assume.circular-orbits', 'lab.assume.coplanar'],
        innerDrawR,
        outerDrawR,
        departInner,
        requiredPhaseDeg,
        synodicDays,
        transferDays,
        departLabelKey: `lab.body.${depart}`,
        arriveLabelKey: `lab.body.${arrive}`,
        // 2020-01-01 to 2030 at least: Mars 2020, today and the next window; two of any pair's
        timeline: phaseTimeline(
          depart,
          arrive,
          requiredPhaseDeg,
          TIMELINE_START_DAY,
          Math.max(3653, 2.5 * synodicDays),
          [T1 / 86400, T2 / 86400],
        ),
        reference:
          depart === 'earth' && arrive === 'mars'
            ? {
                labelKey: REFERENCE_CASES.mars2020.labelKey,
                fromDay: REFERENCE_CASES.mars2020.values.launchPeriodOpen.value,
                toDay: REFERENCE_CASES.mars2020.values.launchPeriodClose.value,
                flownDays: REFERENCE_CASES.mars2020.values.cruiseDays.value,
                sources: ['R10', 'R8'],
              }
            : undefined,
      },
    } satisfies FormulaResult;
  },
};

/** Days from the grid epoch (2026-01-01) to an ISO date. */
const gridDay = (iso: string): number => (Date.parse(iso) - Date.parse('2026-01-01')) / 86_400_000;

/** The four small bodies JPL's Small-Body Mission Design covers (their /plan references): two
 *  launch years a window, on /plan's flight-time ranges. Their orbits are JPL Horizons snapshots,
 *  loaded by the caller (the Lab page, the MCP server). */
const SMALL_BODY_TOF: Record<string, [number, number]> = {
  ceres: [120, 480],
  vesta: [100, 620],
  psyche: [140, 720],
  bennu: [60, 450],
};
function SMALL_BODY_WINDOWS(from: string, to: string) {
  return Object.fromEntries(
    Object.entries(SMALL_BODY_TOF).map(([id, tof]) => [
      id,
      { dep: [gridDay(from), gridDay(to)] as [number, number], tof },
    ]),
  );
}

/** Per-destination porkchop windows (grid days from 2026-01-01): the departure span and the
 *  time-of-flight band that frame one window. Mars is framed tight on each opportunity, as the
 *  mission-design handbooks plot it; Venus and Jupiter keep about one synodic period. The 2020
 *  set is the opportunity Mars 2020 flew (launched 2020-07-30, landed 2021-02-18). */
const PORKCHOP_WINDOWS: Record<
  '2026' | '2028' | '2020',
  Record<string, { dep: [number, number]; tof: [number, number] }>
> = {
  '2026': {
    venus: { dep: [0, 584], tof: [80, 300] },
    mars: { dep: [gridDay('2026-08-01'), gridDay('2027-02-01')], tof: [120, 400] },
    jupiter: { dep: [0, 400], tof: [700, 1400] },
    ...SMALL_BODY_WINDOWS('2026-01-01', '2027-12-31'),
  },
  // The window NASA Glenn's handbook works through (its cheapest launch a Type II, 2028-12-02).
  '2028': {
    venus: { dep: [gridDay('2028-01-01'), gridDay('2029-08-07')], tof: [80, 300] },
    mars: { dep: [gridDay('2028-09-15'), gridDay('2029-03-15')], tof: [120, 400] },
    jupiter: { dep: [gridDay('2028-01-01'), gridDay('2029-02-04')], tof: [700, 1400] },
    ...SMALL_BODY_WINDOWS('2028-01-01', '2029-12-31'),
  },
  '2020': {
    venus: { dep: [gridDay('2020-01-01'), gridDay('2021-08-07')], tof: [80, 300] },
    mars: { dep: [gridDay('2020-05-01'), gridDay('2020-11-01')], tof: [120, 400] },
    jupiter: { dep: [gridDay('2020-01-01'), gridDay('2021-02-04')], tof: [700, 1400] },
    ...SMALL_BODY_WINDOWS('2020-01-01', '2021-12-31'),
  },
};

const PORKCHOP_DEST_IDS = [
  'venus',
  'mars',
  'jupiter',
  'ceres',
  'vesta',
  'psyche',
  'bennu',
] as const;

/**
 * Porkchop plot (mission-design launch-window optimizer) — the chart every interplanetary
 * mission is planned from. It runs the kernel's REAL Lambert solver (`computePorkchopFields`,
 * the same one that drives /explore) over a grid of departure dates × times-of-flight, solving
 * the two-body boundary-value problem for each cell, and contours the launch energy C3 =
 * v∞,dep² with the arrival v∞ and the transfer angle (Type I / II) alongside. The valleys are the
 * launch windows; the lowest cell is the lowest-energy date and duration to leave. In the 2020
 * Mars window the figure marks the flown Mars 2020 launch (C3 14.49 km²/s², ULA booklet) when the
 * model's C3 there is within 2 km²/s² of it: the model's check against a real mission.
 */
// The departure days on which a launcher giving Mars 2020's launch energy (C3 14.49 km²/s², R8)
// reaches Mars on some flight time: each column's lowest C3 over the flight times, the run of
// columns under the limit around the window's best column, its edges interpolated between columns.
function c3Window(depDays: number[], c3: number[][], best: number) {
  const m = REFERENCE_CASES.mars2020;
  const limit = m.values.launchC3.value;
  const col = depDays.map((_, i) =>
    c3.reduce((lo, row) => (Number.isFinite(row[i]) && row[i] < lo ? row[i] : lo), Infinity),
  );
  if (!(col[best] <= limit)) return undefined;
  let i0 = best;
  while (i0 > 0 && col[i0 - 1] <= limit) i0 -= 1;
  let i1 = best;
  while (i1 < col.length - 1 && col[i1 + 1] <= limit) i1 += 1;
  const edge = (inside: number, outside: number): number => {
    const a = col[inside];
    const b = col[outside];
    const f = Number.isFinite(b) && b !== a ? (limit - a) / (b - a) : 0;
    return depDays[inside] + f * (depDays[outside] - depDays[inside]);
  };
  return {
    c3: limit,
    labelKey: m.labelKey,
    source: m.values.launchC3.source,
    fromDay: i0 > 0 ? edge(i0, i0 - 1) : depDays[0],
    toDay: i1 < col.length - 1 ? edge(i1, i1 + 1) : depDays[col.length - 1],
    clipped: i0 === 0 || i1 === col.length - 1,
  };
}

export const porkchop: FormulaDef<{
  destination: string;
  window: string;
  loops: string;
  branch: string;
}> = {
  id: 'porkchop',
  titleKey: 'lab.f.porkchop.title',
  inWordsKey: 'lab.f.porkchop.in-words',
  toolNoteKey: 'lab.f.porkchop.tool-note',
  citationKey: 'porkchop/what-is-a-porkchop',
  alsoScience: ['transfers/lambert-problem', 'porkchop/dv-heatmap', 'porkchop/contour-reading'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Porkchop_plot', source: 'wikipedia' },
  domain: 'transfer',
  tier: 8,
  prereqs: ['interplanetary-transfer', 'launch-window'],
  latex: 'C_3(t_{\\text{dep}}, t_{\\text{of}}) = \\lVert \\vec v_1 - \\vec v_\\oplus \\rVert^2',
  inputs: [
    {
      key: 'destination',
      labelKey: 'lab.f.porkchop.destination',
      units: '',
      kind: 'enum',
      default: 'mars',
      enumValues: PORKCHOP_DEST_IDS.map((d) => ({ value: d, labelKey: `lab.body.${d}` })),
    },
    {
      key: 'window',
      labelKey: 'lab.f.porkchop.window',
      units: '',
      kind: 'enum',
      default: '2026',
      enumValues: [
        { value: '2026', labelKey: 'lab.f.porkchop.window-2026' },
        { value: '2028', labelKey: 'lab.f.porkchop.window-2028' },
        { value: '2020', labelKey: 'lab.f.porkchop.window-2020' },
      ],
    },
    // Loops round the Sun first (RFC-045), as /plan's: Mercury, Venus, Mars, the near-Earth
    // asteroids. The family's own time-of-flight axis replaces the window's.
    {
      key: 'loops',
      labelKey: 'lab.f.porkchop.loops',
      units: '',
      kind: 'enum',
      default: '0',
      enumValues: [
        { value: '0', labelKey: 'lab.f.porkchop.loops-0' },
        { value: '1', labelKey: 'lab.f.porkchop.loops-1' },
        { value: '2', labelKey: 'lab.f.porkchop.loops-2' },
      ],
    },
    {
      key: 'branch',
      labelKey: 'lab.f.porkchop.branch',
      units: '',
      kind: 'enum',
      default: 'lower',
      enumValues: [
        { value: 'lower', labelKey: 'lab.f.porkchop.branch-lower' },
        { value: 'higher', labelKey: 'lab.f.porkchop.branch-higher' },
      ],
    },
  ],
  outputs: [
    { key: 'minC3', labelKey: 'lab.f.porkchop.minc3', units: 'km2/s2' },
    { key: 'bestDepartureDay', labelKey: 'lab.f.porkchop.bestdep', units: 'day' },
    { key: 'bestTofDay', labelKey: 'lab.f.porkchop.besttof', units: 'day' },
    { key: 'arrVInfKms', labelKey: 'lab.f.porkchop.arrvinf', units: 'km/s' },
  ],
  compute: ({ destination, window, loops, branch }) => {
    const set = PORKCHOP_WINDOWS[window === '2020' || window === '2028' ? window : '2026'];
    const win = set[destination] ?? set.mars;
    const family = parseFamily(loops, branch);
    if (family.loops > 0 && !hasLoops(destination))
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.porkchop.err-no-loops' },
        assumptions: ['lab.assume.lambert-two-body'],
      } satisfies FormulaResult;
    if (
      destination in SMALL_BODY_TOF &&
      !(horizonsOrbitsLoaded() && hasHorizonsOrbit(destination))
    ) {
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.porkchop.err-orbits' },
        assumptions: ['lab.assume.lambert-two-body'],
      } satisfies FormulaResult;
    }
    const body = DESTINATIONS[destination as DestinationId];
    const dep = family.loops > 0 ? loopDepRange(body, win.dep) : win.dep;
    const tof = family.loops > 0 ? loopTofRange(body, family, dep) : win.tof;
    if (!tof)
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.porkchop.err-no-window' },
        assumptions: ['lab.assume.lambert-two-body'],
      } satisfies FormulaResult;
    const res = computePorkchopFields({
      depRange: dep,
      arrRange: tof,
      steps: [48, 40],
      destinationId: destination as DestinationId,
      family,
    });
    // The lowest-energy feasible cell: the best date and duration to leave.
    let min = Infinity;
    let mi = 0;
    let mj = 0;
    res.c3.forEach((row, j) =>
      row.forEach((c3, i) => {
        if (c3 < min) {
          min = c3;
          mi = i;
          mj = j;
        }
      }),
    );
    if (!Number.isFinite(min)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.porkchop.err-no-window' },
        assumptions: ['lab.assume.lambert-two-body'],
      } satisfies FormulaResult;
    }
    // Mars 2020 (R8, R10): drawn only where the model agrees with the flown C3.
    let refPoint: { depDay: number; tofDay: number; c3: number; labelKey: string } | undefined;
    if (destination === 'mars' && window === '2020' && family.loops === 0) {
      const m = REFERENCE_CASES.mars2020;
      const depDay = gridDay(m.date);
      const tofDay = m.values.cruiseDays.value;
      const v = vInfPair(depDay, depDay + tofDay, DESTINATIONS.mars);
      if (v && Math.abs(v.dep * v.dep - m.values.launchC3.value) <= 2)
        refPoint = { depDay, tofDay, c3: m.values.launchC3.value, labelKey: m.labelKey };
    }
    // The published transfers in this window, each beside the kernel's at its dates (RFC-043),
    // on the chart of their own family (RFC-045).
    const references: ResultReference[] = compareReferences(destination, dep, tof, family)
      .filter((r) => r.onChart && !r.ref.excluded)
      .map((r) => ({
        source: r.ref.source,
        kind: r.ref.kind,
        window: r.ref.window,
        ...(r.ref.mission ? { mission: r.ref.mission } : {}),
        ...(r.ref.transferType ? { transferType: r.ref.transferType } : {}),
        optimizes: r.optimizes,
        dep: r.ref.dep,
        arr: r.ref.arr,
        depDay: r.depDay,
        tofDay: r.tofDays,
        compared: r.compared,
      }));
    return {
      ...(references.length ? { references } : {}),
      values: {
        minC3: { value: min, units: 'km2/s2' },
        bestDepartureDay: { value: res.depDays[mi], units: 'day' },
        bestTofDay: { value: res.tofDays[mj], units: 'day' },
        arrVInfKms: { value: res.vInfArr[mj][mi], units: 'km/s' },
      },
      status: { ok: true },
      assumptions: [
        'lab.assume.lambert-two-body',
        'lab.assume.three-d',
        'lab.assume.patched-conic',
      ],
      figure: {
        kind: 'porkchop',
        provenance: { fidelity: 'computed', module: 'transfer/lambert-grid' },
        assumptions: ['lab.assume.lambert-two-body', 'lab.assume.three-d'],
        depDays: res.depDays,
        tofDays: res.tofDays,
        grid: res.c3,
        vInfArrGrid: res.vInfArr,
        angleGrid: res.angleDeg,
        typeLine: typeBoundary(DESTINATIONS[destination as DestinationId], dep, tof),
        ...(family.loops > 0 ? { loops: family.loops as 1 | 2, branch: family.branch } : {}),
        epochIso: '2026-01-01',
        refPoint,
        destination,
        // Flown missions are already the refPoint; the figure marks the published optima.
        ...(references.some((r) => r.kind !== 'flown')
          ? { references: references.filter((r) => r.kind !== 'flown') }
          : {}),
        window:
          destination === 'mars' && family.loops === 0
            ? c3Window(res.depDays, res.c3, mi)
            : undefined,
        units: 'km2/s2',
      },
    } satisfies FormulaResult;
  },
};

/**
 * Cislunar transfer (Earth→Moon, ECI frame) — how you actually get to the Moon, drawn in the
 * Earth-centred-inertial frame. The minimum-energy trans-lunar coast is a Hohmann half-ellipse
 * from a ~200 km LEO parking orbit (perigee) out to the Moon's distance (apogee): semi-major
 * a = (r_LEO + r_Moon)/2, time of flight t = π√(a³/µ⊕) ≈ 5 days. The TLI (trans-lunar injection)
 * and LOI (lunar-orbit insertion) Δv are the kernel's REAL geocentric-Lambert patched-conic
 * values (`geoTransferDv`). The Moon moves ~62° along its orbit during the coast, so you aim
 * where it WILL be — the lead the figure shows. Surfaces the geocentric-Lambert kernel the Lab
 * had never exposed.
 */
/** The free return's perilune height (km): a model setting, not a flown value. */
const FREE_RETURN_PERILUNE_KM = 250;
/** Apollo 11's injection: launch 13:32:00 G.m.t. on 1969-07-16 (R30), S-IVB 2nd burn cutoff GET
 *  002:50:03.03 (R5). */
const APOLLO11_TLI_JD =
  Date.UTC(1969, 6, 16, 13, 32, 0) / 86_400_000 + JD_UNIX_EPOCH + 10_203.03 / 86_400;
/** A solve takes 0.4-2.6 s (measured; an inclined plane can need four tries), so each flight is
 *  solved once per page session. */
const freeReturnMemo = new Map<string, FreeReturnSolve>();
const FREE_RETURNS = ['free-return', 'free-return-kennedy', 'free-return-apollo11'];

export const cislunarTransfer: FormulaDef<{
  trajectory: string;
  departIso: string;
  /** the minimum-energy transfer's only; parseMoonSite defaults it */
  site?: string;
}> = {
  id: 'cislunar-transfer',
  titleKey: 'lab.f.cislunar.title',
  inWordsKey: 'lab.f.cislunar.in-words',
  citationKey: 'orbits/cislunar-orbits',
  alsoScience: [
    'transfers/hohmann-transfer',
    'transfers/patched-conics',
    'transfers/lambert-problem',
    'mission-phases/trans-x-injection',
    'mission-phases/orbit-insertion',
  ],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Trans-lunar_injection', source: 'wikipedia' },
  domain: 'transfer',
  tier: 5,
  prereqs: ['hohmann-transfer'],
  latex: 'a = \\tfrac12(r_{LEO}+r_{Moon}),\\quad t_{of} = \\pi\\sqrt{a^3/\\mu_\\oplus}',
  inputs: [
    {
      key: 'trajectory',
      labelKey: 'lab.f.cislunar.trajectory',
      units: '',
      kind: 'enum',
      default: 'min-energy',
      enumValues: [
        { value: 'min-energy', labelKey: 'lab.f.cislunar.min-energy' },
        { value: 'free-return', labelKey: 'lab.f.cislunar.free-return' },
        { value: 'free-return-kennedy', labelKey: 'lab.f.cislunar.free-return-kennedy' },
        { value: 'free-return-apollo11', labelKey: 'lab.f.cislunar.free-return-apollo11' },
      ],
    },
    {
      key: 'departIso',
      labelKey: 'lab.f.cislunar.depart-date',
      units: '',
      kind: 'date',
      default: '2026-01-01',
    },
    // The minimum-energy transfer's launch site (RFC-046 decision 8): the Moon chart's cell from
    // it. The free returns keep Apollo's plane.
    {
      key: 'site',
      labelKey: 'lab.f.cislunar.site',
      units: '',
      kind: 'enum',
      default: DEFAULT_MOON_SITE,
      enumValues: MOON_SITE_IDS.map((id) => ({ value: id, labelKey: `lab.f.cislunar.site-${id}` })),
      showWhen: { key: 'trajectory', values: ['min-energy'] },
    },
  ],
  outputs: [
    { key: 'tliKms', labelKey: 'lab.f.cislunar.tli', units: 'km/s' },
    { key: 'loiKms', labelKey: 'lab.f.cislunar.loi', units: 'km/s' },
    { key: 'tofDays', labelKey: 'lab.f.cislunar.tof', units: 'day' },
  ],
  compute: ({ trajectory, departIso, site }) => {
    const rLeo = R_LEO; // the geo-Lambert module's LEO parking radius (6578 km) — same one geoTransferDv uses
    // Self-consistent Hohmann TOF + Moon distance: the arrival distance depends on the flight
    // time (elliptical lunar orbit), and the flight time depends on the distance. Iterate to
    // convergence against the SAME ephemeris geoTransferDv solves against, so the drawn ellipse's
    // apogee, the TOF, and the reported Δv are one transfer (review A1). Iterate until they agree:
    // a fixed four passes left the time from the previous distance, a ~20 s (~4 km) miss.
    // The departure day on the grids' clock (days from 2026-01-01): the date input moves the
    // minimum-energy transfer as it does the free returns.
    const departDay =
      (Date.parse(`${departIso}T00:00:00Z`) - Date.UTC(2026, 0, 1)) / 86_400_000 || 0;
    const halfPeriodDays = (rMoon: number): number => {
      const a = (rLeo + rMoon) / 2;
      return (Math.PI * Math.sqrt((a * a * a) / MU_EARTH_KM3_S2)) / 86400;
    };
    let moonDist = MOON_ORBIT_RADIUS_KM;
    for (let i = 0; i < 50; i += 1) {
      const r2 = moonEclipticXYKm(EPOCH_JD + departDay + halfPeriodDays(moonDist));
      const next = Math.hypot(r2[0], r2[1]);
      const done = Math.abs(next - moonDist) < 1e-3;
      moonDist = next;
      if (done) break;
    }
    const tofDays = halfPeriodDays(moonDist);
    const apollo = REFERENCE_CASES.apollo11.values;
    if (FREE_RETURNS.includes(trajectory)) {
      // Round the far side and home with no burn: flown in 3D against the Moon model and the Sun
      // from the departure date, the return aimed at Apollo 11's entry interface and entry angle
      // (R3). Apollo 11's own flight leaves from its parking orbit (R6, R34) on its date (R30,
      // R5) and aims at its desired pericynthion (R30); "from Kennedy" uses the same inclination.
      const a11 = trajectory === 'free-return-apollo11';
      const departMs = Date.parse(`${departIso}T00:00:00Z`);
      const injectionJd = a11 ? APOLLO11_TLI_JD : departMs / 86_400_000 + JD_UNIX_EPOCH;
      const parkingRadiusKm = a11
        ? R_EARTH_KM + (apollo.parkingApogee.value + apollo.parkingPerigee.value) / 2
        : rLeo;
      const periluneAltKm = a11 ? apollo.desiredPericynthion.value : FREE_RETURN_PERILUNE_KM;
      const parkingInclinationDeg =
        trajectory === 'free-return' ? undefined : apollo.parkingInclination.value;
      const memoKey = `${trajectory}|${a11 ? '' : departIso}`;
      const fr = Number.isFinite(injectionJd)
        ? (freeReturnMemo.get(memoKey) ??
          freeReturnMemo
            .set(
              memoKey,
              solveFreeReturn({
                parkingRadiusKm,
                injectionJd,
                periluneAltKm,
                entryInterfaceAltKm: apollo.entryInterfaceAlt.value,
                entryAngleDeg: apollo.entryAngle.value,
                parkingInclinationDeg,
                // the flown TLI cutoff to LOI ignition (R5)
                planeAimDays: a11 ? apollo.translunarCoast.value : undefined,
              }),
            )
            .get(memoKey)!)
        : null;
      if (!fr?.ok) {
        const values: Record<string, Quantity> = {};
        return {
          values,
          status: { ok: false, reasonKey: 'lab.f.cislunar.err-free-return' },
          assumptions: ['lab.assume.moon-model-flight'],
        } satisfies FormulaResult;
      }
      // no insertion burn: a free return never stops at the Moon
      const values: Record<string, Quantity> = {
        tliKms: { value: fr.injectionDvKms, units: 'km/s' },
        tofDays: { value: fr.periluneDays, units: 'day' },
      };
      return {
        values,
        status: { ok: true },
        assumptions: ['lab.assume.moon-model-flight'],
        figure: {
          kind: 'free-return',
          provenance: { fidelity: 'computed', module: 'transfer/free-return' },
          assumptions: ['lab.assume.moon-model-flight'],
          injectionIso: new Date((injectionJd - JD_UNIX_EPOCH) * 86_400_000).toISOString(),
          apollo11Flight: a11,
          parkingInclinationDeg,
          earthRadiusKm: R_EARTH_KM,
          moonRadiusKm: R_MOON_KM,
          moonDistanceKm: fr.moonDistanceKm,
          parkingRadiusKm,
          periluneAltKm: fr.periluneAltKm,
          entryInterfaceAltKm: apollo.entryInterfaceAlt.value,
          entryAngleDeg: fr.entryAngleDeg,
          injectionDvKms: fr.injectionDvKms,
          periluneDays: fr.periluneDays,
          entryDays: fr.entryDays,
          inertial: fr.inertial,
          rotating: fr.rotating,
          moonPath: fr.moonPath,
          moonAtStart: fr.moonAtStart,
          maxOutOfPlaneKm: fr.maxOutOfPlaneKm,
          reference: {
            labelKey: REFERENCE_CASES.apollo11.labelKey,
            coastDays: apollo.translunarCoast.value,
            tliKms: apollo.tliDv.value,
            sources: a11
              ? ['R5', 'R3', 'R30', 'R34', 'R6']
              : parkingInclinationDeg === undefined
                ? ['R5', 'R3']
                : ['R5', 'R3', 'R34'],
          },
        },
      } satisfies FormulaResult;
    }
    const gt = geoTransferDv(departDay, tofDays, MOON_SITES[parseMoonSite(site)]);
    if (!gt.feasible) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.porkchop.err-no-window' },
        assumptions: ['lab.assume.patched-conic'],
      } satisfies FormulaResult;
    }
    // The Moon from the app's Moon model (`ephemeris/moon.ts`), not a uniform circle: one lap
    // back from the meeting point, turned so the meeting point lies on −x (the transfer's apogee).
    const angleAt = (d: number): number => {
      const [x, y] = moonEclipticXYKm(EPOCH_JD + departDay + d);
      return Math.atan2(y, x);
    };
    const arrAng = angleAt(tofDays);
    const turn = Math.PI - arrAng;
    const moonTrack: { tDays: number; x: number; y: number }[] = [];
    let swept = 0;
    let prevAng = arrAng;
    for (let d = tofDays; swept < 2 * Math.PI; d -= 0.25) {
      const [x, y] = moonEclipticXYKm(EPOCH_JD + departDay + d);
      const a = Math.atan2(y, x);
      swept += (((prevAng - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      prevAng = a;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      moonTrack.unshift({ tDays: d, x: x * c - y * s, y: x * s + y * c });
    }
    const moonTravelDeg =
      ((((arrAng - angleAt(0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) * (180 / Math.PI);
    return {
      values: {
        tliKms: { value: gt.tli, units: 'km/s' },
        loiKms: { value: gt.loi, units: 'km/s' },
        tofDays: { value: tofDays, units: 'day' },
      },
      status: { ok: true },
      assumptions: [
        'lab.assume.patched-conic-insertion',
        'lab.assume.hohmann-translunar',
        'lab.assume.moon-launch-site',
      ],
      figure: {
        kind: 'cislunar-eci',
        provenance: { fidelity: 'computed', module: 'transfer/lambert-geocentric' },
        assumptions: ['lab.assume.patched-conic-insertion', 'lab.assume.hohmann-translunar'],
        earthRadiusKm: R_EARTH_KM,
        leoRadiusKm: rLeo,
        moonDistanceKm: moonDist,
        moonTravelDeg,
        tofDays,
        tliKms: gt.tli,
        loiKms: gt.loi,
        muKm3s2: MU_EARTH_KM3_S2,
        moonRadiusKm: R_MOON_KM,
        moonTrack,
        moonSoiKm: moonDist * (MU_MOON_KM3_S2 / MU_EARTH_KM3_S2) ** 0.4,
        reference: {
          labelKey: REFERENCE_CASES.apollo11.labelKey,
          coastDays: REFERENCE_CASES.apollo11.values.translunarCoast.value,
          tliKms: REFERENCE_CASES.apollo11.values.tliDv.value,
          tliBurnS: REFERENCE_CASES.apollo11.values.tliBurn.value,
          sources: ['R5', 'R3'],
        },
      },
    } satisfies FormulaResult;
  },
};

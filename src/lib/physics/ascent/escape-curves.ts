/**
 * What a rocket can send away from Earth: payload mass against launch energy C3 (km²/s²), from each
 * rocket's published escape performance (RFC-044 decisions 14, 15, 17). /plan's rocket check reads
 * it; the Lab and MCP will (step 5).
 *
 * One mass basis for every row: the separated spacecraft, the payload adapter on the rocket's side
 * (NASA LSP's convention). SLS's table is "usable payload system mass", spacecraft plus a ~0.4 t
 * adapter, so its adapter is taken off. The user's manuals (H-IIA, Soyuz, Long March 3B) are read
 * as separated mass; they do not all say so.
 *
 * Between points the mass is interpolated linearly in log space: payload falls roughly
 * exponentially with C3 and is concave in log space, so the chord sits under the curve (checked:
 * SLS at C3 25 gives 18.01 t against the table's 18.00; Falcon Heavy 9,101 kg against the plot's
 * 9,100). Below a curve's first point a rocket lifts at least that point's mass; past its last point
 * nothing is published. A single flown or published point is a lower bound at or below its C3.
 *
 * Not modelled: the departure declination a launch site can reach (Falcon Heavy's ±28.5° from the
 * Cape; Mars 2020 flew at 35°), kick stages, and each manual's reserves and fairing variants beyond
 * the one named.
 */

export type MassBound = 'exact' | 'atLeast';

export interface EscapeLift {
  /** Separated spacecraft mass the rocket can send to this C3, kg. */
  kg: number;
  /** 'atLeast': below the curve's first point, or a single point's lower bound. */
  bound: MassBound;
}

export interface EscapeCurve {
  /** The rocket's id in static/data/rockets.json (its /fleet page). */
  rocketId: string;
  /** This row's configuration, unique across the table. */
  key: string;
  label: string;
  /** 'curve': interpolate between points. 'points': lower bounds only (flown or published cases). */
  kind: 'curve' | 'points';
  /** [C3 km²/s², kg] ascending in C3, as the source gives them (before `adapterKg`). */
  points: [number, number][];
  /** Taken off every point to reach the separated-spacecraft basis. */
  adapterKg?: number;
  /** How the points were read: a printed table, read off a plot, or flown/published cases. */
  read: 'table' | 'plot' | 'case';
  source: string;
}

export const ESCAPE_CURVES: EscapeCurve[] = [
  {
    rocketId: 'sls-block-1',
    key: 'sls-block-1',
    label: 'SLS Block 1',
    kind: 'curve',
    points: [
      [-2, 29600],
      [0, 28470],
      [5, 25890],
      [10, 23585],
      [16, 21120],
      [20, 19680],
      [25, 18000],
      [30, 16490],
      [35, 15110],
      [40, 13860],
      [45, 12730],
      [50, 11680],
      [55, 10730],
      [60, 9860],
      [65, 9050],
      [70, 8300],
      [75, 7620],
      [80, 6980],
      [85, 6390],
      [90, 5840],
    ],
    adapterKg: 400,
    read: 'table',
    source:
      'B. Holt, R. Stough, "SLS B1 and B1B Cargo Performance for Europa Clipper", NASA/MSFC, Feb 2020, NTRS 20200001750, slide 4',
  },
  {
    rocketId: 'falcon-heavy',
    key: 'falcon-heavy',
    label: 'Falcon Heavy',
    kind: 'curve',
    points: [
      [-2, 15500],
      [0.264, 14935],
      [5, 13600],
      [10, 12350],
      [15, 11200],
      [20, 10100],
      [25, 9100],
      [30, 8200],
      [35, 7400],
      [40, 6650],
      [45, 5950],
      [50, 5300],
      [60, 4100],
      [70, 3100],
      [80, 2200],
      [90, 1450],
      [100, 750],
    ],
    read: 'plot',
    source:
      'NASA Launch Services Program, Launch Vehicle Performance Planning Assessment, Falcon Heavy expendable, 2020-03-28 (elvperf.ksc.nasa.gov)',
  },
  {
    rocketId: 'falcon-heavy',
    key: 'falcon-heavy-reused',
    label: 'Falcon Heavy, cores recovered',
    kind: 'curve',
    points: [
      [-2, 7000],
      [0.264, 6645],
      [5, 5850],
      [10, 5150],
      [15, 4500],
      [20, 3850],
      [25, 3250],
      [30, 2750],
      [35, 2250],
      [40, 1800],
      [45, 1400],
      [50, 1000],
      [60, 300],
    ],
    read: 'plot',
    source:
      'NASA Launch Services Program, Launch Vehicle Performance Planning Assessment, Falcon Heavy with first-stage recovery, 2020-03-28',
  },
  {
    rocketId: 'long-march-3b',
    key: 'long-march-3b',
    label: 'Long March 3B',
    kind: 'curve',
    points: [
      [1, 3320],
      [5, 2990],
      [10, 2600],
      [15, 2260],
      [20, 1950],
      [25, 1650],
      [30, 1380],
      [35, 1130],
      [40, 880],
      [45, 660],
      [49, 450],
    ],
    read: 'plot',
    source: 'CALT/CGWIC, LM-3B User’s Manual, Issue 1999, Fig. 3-7 (Earth-escape performance)',
  },
  {
    rocketId: 'h-iia',
    key: 'h-iia-202',
    label: 'H-IIA 202',
    kind: 'curve',
    points: [
      [-20, 4280],
      [-10, 3360],
      [0, 2590],
      [10, 1930],
      [20, 1360],
      [40, 440],
    ],
    read: 'plot',
    source: 'MHI, H-IIA User’s Manual Ver. 4.0, Fig. 2.6-1 (H2A202, 4S fairing)',
  },
  {
    rocketId: 'soyuz-fregat',
    key: 'soyuz-fregat',
    label: 'Soyuz-ST/Fregat, Kourou',
    kind: 'curve',
    points: [
      [0, 2180],
      [5, 1900],
      [10, 1660],
      [15, 1450],
      [20, 1250],
      [25, 1065],
    ],
    read: 'plot',
    source: 'Arianespace, Soyuz CSG User’s Manual Issue 2, March 2012, Fig. 2.4.5a',
  },
  {
    rocketId: 'atlas-v-541',
    key: 'atlas-v-541',
    label: 'Atlas V 541',
    kind: 'points',
    // MSL (Curiosity), 3,893 kg at the planned C3 10.78: one flown case.
    points: [[10.78, 3893]],
    read: 'case',
    source: 'ULA, MSL Mission Overview (C3 10.78); NASA/JPL MSL Launch press kit (3,893 kg)',
  },
  {
    rocketId: 'ariane-6',
    key: 'ariane-64',
    label: 'Ariane 64',
    kind: 'points',
    // Lunar transfer orbit (C3 ≈ −1.93, from its 230 × 400,000 km orbit) and escape at v∞ 2.5 km/s.
    points: [
      [-1.93, 8600],
      [6.25, 6900],
    ],
    read: 'case',
    source: 'Arianespace, Ariane 6 User’s Manual Issue 2 Rev 0, 2021, §2.4.5',
  },
  {
    rocketId: 'ariane-6',
    key: 'ariane-62',
    label: 'Ariane 62',
    kind: 'points',
    points: [
      [-1.93, 3500],
      [6.25, 2600],
    ],
    read: 'case',
    source: 'Arianespace, Ariane 6 User’s Manual Issue 2 Rev 0, 2021, §2.4.5',
  },
];

/** The highest C3 a row publishes. */
export function curveEnd(curve: EscapeCurve): number {
  return curve.points[curve.points.length - 1][0];
}

/** What `curve` can send to `c3`; null where nothing is published. */
export function liftAt(curve: EscapeCurve, c3: number): EscapeLift | null {
  const adapter = curve.adapterKg ?? 0;
  const pts = curve.points.map(([c, kg]) => [c, kg - adapter] as [number, number]);
  if (curve.kind === 'points') {
    // The tightest published lower bound: the first point at or above this C3.
    const p = pts.find(([c]) => c3 <= c);
    return p ? { kg: p[1], bound: 'atLeast' } : null;
  }
  if (c3 < pts[0][0]) return { kg: pts[0][1], bound: 'atLeast' };
  if (c3 > pts[pts.length - 1][0]) return null;
  for (let i = 1; i < pts.length; i++) {
    const [c0, m0] = pts[i - 1];
    const [c1, m1] = pts[i];
    if (c3 <= c1) {
      const t = (c3 - c0) / (c1 - c0);
      return { kg: Math.exp(Math.log(m0) + t * (Math.log(m1) - Math.log(m0))), bound: 'exact' };
    }
  }
  return null;
}

export type LiftVerdict = 'can' | 'cannot' | 'unknown';

/** Whether `curve` can send `massKg` to `c3`. An 'atLeast' lift below the mass is not a no. */
export function canLift(curve: EscapeCurve, c3: number, massKg: number): LiftVerdict {
  const lift = liftAt(curve, c3);
  if (!lift) return 'unknown';
  if (lift.kg >= massKg) return 'can';
  return lift.bound === 'exact' ? 'cannot' : 'unknown';
}

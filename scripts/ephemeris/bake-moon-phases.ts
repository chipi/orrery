/**
 * Bake where the planets' major moons are along their orbits (ADR-112 open item, 0.9.16): each
 * moon's orbital longitude about its planet, 1950–2100, fitted from JPL Horizons states, written
 * to `src/lib/physics/ephemeris/moon-phases.generated.ts`. /fly's and /explore's decorative moons
 * read it (`moon-phases.ts`) to sit where the moon really was on the sim date.
 *
 *   npx tsx scripts/ephemeris/bake-moon-phases.ts [--cache=<dir>]
 *
 * Orbital longitude: the ascending node of the moon's osculating orbit on the ecliptic of J2000
 * plus its argument of latitude (minus it for a retrograde orbit), so it equals the ecliptic
 * longitude for an orbit near the ecliptic and runs evenly for any orbit. Per moon and 10-year
 * segment: Horizons states (moon @ planet centre, ecliptic, ICRF, UT) at a ladder of times out
 * from the segment's middle, which lets the longitude be unwrapped turn by turn, plus scattered
 * times; then a least-squares fit, a quadratic in time plus one eccentricity term at the
 * anomalistic rate, n minus the apsidal precession from JPL's mean-elements table. Checked against
 * separate Horizons times; a moon off by more than 2° anywhere fails the bake. The Earth's Moon is
 * not here: the kernel's Horizons Moon (`moon-horizons.ts`) already places it.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fetchHorizons, parseHorizonsCsv } from '../lib/horizons.mjs';

const START_JD = 2433282.5; // 1950-01-01
const SPAN_DAYS = 54787; // to 2100-01-01
const MAX_ERR_DEG = 2;
const OUT_TS = 'src/lib/physics/ephemeris/moon-phases.generated.ts';
const OUT_CHECK = 'src/lib/physics/ephemeris/moon-phases.check.json';
const JPL_ELEMENTS = 'https://ssd.jpl.nasa.gov/sats/elem/';

// JPL SSD planetary satellite mean elements (JPL_ELEMENTS, read 2026-12-27): sidereal period P
// (days, the unwrap's first guess), the precession periods (years) of the argument of periapsis and
// of the node (which regresses), and eccentricity.
// segYears: 10 unless the fit needs shorter segments: Phobos's apsis turns in 1.1 years (JPL gives
// two figures, so a 10-year segment lets the eccentricity term drift out of phase) and Miranda's
// plane precesses in 17.8 years.
type Spec = {
  id: string;
  code: string;
  planet: string;
  pDays: number;
  apsisYr: number;
  nodeYr: number;
  e: number;
  segYears?: number;
};
const MOONS: Spec[] = [
  {
    id: 'phobos',
    code: '401',
    planet: '499',
    pDays: 0.3187,
    apsisYr: 1.1,
    nodeYr: 2.3,
    e: 0.015,
    segYears: 1,
  },
  { id: 'deimos', code: '402', planet: '499', pDays: 1.2625, apsisYr: 0, nodeYr: 56.2, e: 0 },
  { id: 'io', code: '501', planet: '599', pDays: 1.762732, apsisYr: 1.333, nodeYr: 0, e: 0.004 },
  {
    id: 'europa',
    code: '502',
    planet: '599',
    pDays: 3.525463,
    apsisYr: 1.394,
    nodeYr: 30.202,
    e: 0.009,
  },
  {
    id: 'ganymede',
    code: '503',
    planet: '599',
    pDays: 7.155588,
    apsisYr: 68.301,
    nodeYr: 137.812,
    e: 0.001,
  },
  {
    id: 'callisto',
    code: '504',
    planet: '599',
    pDays: 16.69044,
    apsisYr: 277.921,
    nodeYr: 577.264,
    e: 0.007,
  },
  {
    id: 'enceladus',
    code: '602',
    planet: '699',
    pDays: 1.370218,
    apsisYr: 2.916,
    nodeYr: 0,
    e: 0.005,
  },
  {
    id: 'titan',
    code: '606',
    planet: '699',
    pDays: 15.945448,
    apsisYr: 346.68,
    nodeYr: 687.37,
    e: 0.029,
  },
  {
    id: 'iapetus',
    code: '608',
    planet: '699',
    pDays: 79.331002,
    apsisYr: 1662.9,
    nodeYr: 3130.302,
    e: 0.028,
  },
  {
    id: 'miranda',
    code: '705',
    planet: '799',
    pDays: 1.413479,
    apsisYr: 8.939,
    nodeYr: 17.787,
    e: 0.001,
    segYears: 2,
  },
  {
    id: 'ariel',
    code: '701',
    planet: '799',
    pDays: 2.520379,
    apsisYr: 28.901,
    nodeYr: 0,
    e: 0.001,
  },
  {
    id: 'umbriel',
    code: '702',
    planet: '799',
    pDays: 4.144177,
    apsisYr: 64.126,
    nodeYr: 129.945,
    e: 0.004,
  },
  {
    id: 'titania',
    code: '703',
    planet: '799',
    pDays: 8.705869,
    apsisYr: 579.928,
    nodeYr: 1644.649,
    e: 0.002,
  },
  {
    id: 'oberon',
    code: '704',
    planet: '799',
    pDays: 13.463237,
    apsisYr: 158.604,
    nodeYr: 192.798,
    e: 0.002,
  },
  { id: 'triton', code: '801', planet: '899', pDays: 5.8792, apsisYr: 0, nodeYr: 0, e: 0 },
  { id: 'charon', code: '901', planet: '999', pDays: 6.387222, apsisYr: 0, nodeYr: 0, e: 0 },
];

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.join('=')];
  }),
);

type Sample = { jd: number; lonDeg: number; retro: boolean };

/** Orbital longitude (deg, 0–360) and sense from a state vector in the ecliptic frame. */
export function orbitalLongitude(p: number[], v: number[]): { lonDeg: number; retro: boolean } {
  let [hx, hy, hz] = [
    p[1] * v[2] - p[2] * v[1],
    p[2] * v[0] - p[0] * v[2],
    p[0] * v[1] - p[1] * v[0],
  ];
  const h = Math.hypot(hx, hy, hz);
  [hx, hy, hz] = [hx / h, hy / h, hz / h];
  let [nx, ny] = [-hy, hx];
  const nn = Math.hypot(nx, ny);
  if (nn < 1e-9) [nx, ny] = [1, 0];
  else [nx, ny] = [nx / nn, ny / nn];
  // e2 = h × N (N = (nx, ny, 0))
  const [e2x, e2y, e2z] = [-hz * ny, hz * nx, hx * ny - hy * nx];
  const u = Math.atan2(p[0] * e2x + p[1] * e2y + p[2] * e2z, p[0] * nx + p[1] * ny);
  const node = Math.atan2(ny, nx);
  const retro = hz < 0;
  const lon = ((retro ? node - u : node + u) * 180) / Math.PI;
  return { lonDeg: ((lon % 360) + 360) % 360, retro };
}

async function sampleMoon(m: Spec, jds: number[]): Promise<Sample[]> {
  const out: Sample[] = [];
  for (let i = 0; i < jds.length; i += 60) {
    const batch = jds.slice(i, i + 60);
    const tag = `${m.id}-${batch[0].toFixed(4)}-${batch.length}`;
    const cache = args.cache ? path.join(args.cache, `${tag}.txt`) : null;
    let text: string;
    if (cache && existsSync(cache)) text = readFileSync(cache, 'utf8');
    else {
      ({ text } = await fetchHorizons({
        COMMAND: m.code,
        CENTER: `500@${m.planet}`,
        EPHEM_TYPE: 'VECTORS',
        VEC_TABLE: '2',
        OUT_UNITS: 'KM-S',
        REF_PLANE: 'ECLIPTIC',
        REF_SYSTEM: 'ICRF',
        TIME_TYPE: 'UT',
        CSV_FORMAT: 'YES',
        OBJ_DATA: 'NO',
        TLIST_TYPE: 'JD',
        TLIST: batch.map((j) => j.toFixed(6)).join(' '),
      }));
      if (cache) {
        mkdirSync(path.dirname(cache), { recursive: true });
        writeFileSync(cache, text);
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    for (const c of parseHorizonsCsv(text)) {
      const p = c.slice(2, 5).map(Number);
      const v = c.slice(5, 8).map(Number);
      out.push({ jd: Number(c[0]), ...orbitalLongitude(p, v) });
    }
  }
  if (out.length !== jds.length) throw new Error(`${m.id}: asked ${jds.length}, got ${out.length}`);
  return out;
}

/** Least squares by normal equations (small systems only). */
function lsq(rows: number[][], y: number[]): number[] {
  const n = rows[0].length;
  const a = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  rows.forEach((r, k) => {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) a[i][j] += r[i] * r[j];
      a[i][n] += r[i] * y[k];
    }
  });
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(a[k][i]) > Math.abs(a[piv][i])) piv = k;
    [a[i], a[piv]] = [a[piv], a[i]];
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = a[k][i] / a[i][i];
      for (let j = i; j <= n; j++) a[k][j] -= f * a[i][j];
    }
  }
  return a.map((r, i) => r[n] / r[i]);
}

const wrap180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/** One segment's coefficients [c0, c1, c2, s, c, k]: lon(τ) = c0 + c1τ + c2τ² + s·sin(kτ) + c·cos(kτ),
 *  τ = jd − mid (days), k in rad/day; c0 unwrapped degrees. */
export function fitSegment(mid: number, half: number, pts: Sample[], spec: Spec): number[] {
  const sorted = [...pts].sort((a, b) => Math.abs(a.jd - mid) - Math.abs(b.jd - mid));
  const sense = sorted[0].retro ? -1 : 1;
  let model = [sorted[0].lonDeg, (sense * 360) / spec.pDays, 0];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const s of sorted) {
    const t = s.jd - mid;
    const pred = model[0] + model[1] * t + model[2] * t * t;
    xs.push(t);
    ys.push(s.lonDeg + 360 * Math.round((pred - s.lonDeg) / 360));
    if (xs.length >= 3) {
      const quad = Math.max(...xs.map(Math.abs)) > 200;
      const sol = lsq(
        xs.map((x) => (quad ? [1, x / half, (x / half) ** 2] : [1, x / half])),
        ys,
      );
      model = [sol[0], sol[1] / half, quad ? sol[2] / half ** 2 : 0];
    }
  }
  // The periapsis longitude ϖ = Ω + ω moves at ω̇ + Ω̇; JPL's apsis period is ω's, measured from the
  // regressing node (Phobos: 0.896 − 0.428 °/day).
  const apsisDegPerDay =
    (spec.apsisYr > 0 ? 360 / (spec.apsisYr * 365.25) : 0) -
    (spec.nodeYr > 0 ? 360 / (spec.nodeYr * 365.25) : 0);
  const withEcc = spec.e >= 0.002 && sense > 0;
  const k = withEcc ? ((model[1] - apsisDegPerDay) * Math.PI) / 180 : 0;
  const sol = lsq(
    xs.map((x) =>
      withEcc
        ? [1, x / half, (x / half) ** 2, Math.sin(k * x), Math.cos(k * x)]
        : [1, x / half, (x / half) ** 2],
    ),
    ys,
  );
  return [sol[0], sol[1] / half, sol[2] / half ** 2, withEcc ? sol[3] : 0, withEcc ? sol[4] : 0, k];
}

export function evalSegment(seg: number[], tau: number): number {
  const [c0, c1, c2, s, c, k] = seg;
  return c0 + c1 * tau + c2 * tau * tau + s * Math.sin(k * tau) + c * Math.cos(k * tau);
}

// A deterministic scatter, so a re-bake asks Horizons for the same times (and the cache hits).
function scatter(seed: number, n: number): number[] {
  let x = seed >>> 0 || 1;
  return Array.from({ length: n }, () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 2 ** 32;
  });
}

const LADDER = [
  0, 0.004, 0.01, 0.025, 0.06, 0.15, 0.35, 0.8, 2, 5, 12, 30, 70, 160, 380, 900, 1826,
];

async function main() {
  const table: Record<string, { retro: boolean; segDays: number; segs: number[][] }> = {};
  const check: Record<string, [number, number][]> = {};
  const worst: string[] = [];
  let failed = false;
  for (const m of MOONS) {
    const segYears = m.segYears ?? 10;
    const SEG_DAYS = segYears * 365.25;
    const SEGMENTS = Math.round(SPAN_DAYS / SEG_DAYS);
    const half = SEG_DAYS / 2;
    const short = segYears < 10;
    const fitJds: number[][] = [];
    const checkJds: number[] = [];
    for (let s = 0; s < SEGMENTS; s++) {
      const mid = START_JD + (s + 0.5) * SEG_DAYS;
      const ts = new Set<number>();
      for (const d of LADDER) for (const sg of [1, -1]) if (d <= half) ts.add(mid + sg * d);
      for (const r of scatter(s * 97 + m.pDays * 1e4, short ? 30 : 60))
        ts.add(mid - half + r * SEG_DAYS);
      fitJds.push([...ts].sort((a, b) => a - b));
      for (const r of scatter(s * 31 + 7 + m.pDays * 1e3, short ? 1 : 4))
        checkJds.push(mid - half + r * SEG_DAYS);
    }
    const all = await sampleMoon(m, [...fitJds.flat(), ...checkJds]);
    const byJd = new Map(all.map((x) => [x.jd.toFixed(6), x]));
    const get = (j: number) => byJd.get(j.toFixed(6))!;
    const segs = fitJds.map((jds, s) =>
      fitSegment(START_JD + (s + 0.5) * SEG_DAYS, half, jds.map(get), m),
    );
    let maxErr = 0;
    const errOf = (x: Sample) => {
      const s = Math.min(SEGMENTS - 1, Math.floor((x.jd - START_JD) / SEG_DAYS));
      const mid = START_JD + (s + 0.5) * SEG_DAYS;
      return Math.abs(wrap180(evalSegment(segs[s], x.jd - mid) - x.lonDeg));
    };
    for (const jds of fitJds) for (const j of jds) maxErr = Math.max(maxErr, errOf(get(j)));
    let maxCheck = 0;
    for (const j of checkJds) maxCheck = Math.max(maxCheck, errOf(get(j)));
    worst.push(`${m.id.padEnd(10)} fit ${maxErr.toFixed(3)}°  check ${maxCheck.toFixed(3)}°`);
    if (Math.max(maxErr, maxCheck) > MAX_ERR_DEG) failed = true;
    table[m.id] = {
      retro: all[0].retro,
      segDays: SEG_DAYS,
      segs: segs.map((sg) => [
        +sg[0].toFixed(4),
        +sg[1].toPrecision(12),
        +sg[2].toPrecision(6),
        +sg[3].toFixed(4),
        +sg[4].toFixed(4),
        +sg[5].toPrecision(10),
      ]),
    };
    check[m.id] = checkJds.map((j) => [+j.toFixed(6), +get(j).lonDeg.toFixed(4)]);
  }
  console.log(worst.join('\n'));
  if (failed) {
    console.error(`FAIL: a moon is more than ${MAX_ERR_DEG}° off Horizons; nothing written`);
    process.exit(1);
  }
  const header = `// Generated by scripts/ephemeris/bake-moon-phases.ts from JPL Horizons (moon @ planet centre,
// ecliptic of J2000, ICRF, UT), ${new Date().toISOString().slice(0, 10)}; the unwrap's periods and
// the apsidal rates from JPL's satellite mean elements (${JPL_ELEMENTS}). Do not edit by hand.
// Worst error against Horizons per moon (fit samples and separate check times):
${worst.map((w) => `//   ${w}`).join('\n')}
`;
  writeFileSync(
    OUT_TS,
    `${header}
/** Orbital longitude segments: [c0, c1, c2, s, c, k], lon = c0 + c1·τ + c2·τ² + s·sin(kτ) + c·cos(kτ)
 *  in degrees, τ = jd − the segment's middle (days), k rad/day; each moon's segments are segDays long from startJd. */
export const MOON_PHASES = ${JSON.stringify({ startJd: START_JD, moons: table })} as const;
`,
  );
  writeFileSync(OUT_CHECK, `${JSON.stringify(check)}\n`);
  console.log(`wrote ${OUT_TS} and ${OUT_CHECK}`);
}

if (process.argv[1]?.endsWith('bake-moon-phases.ts')) await main();

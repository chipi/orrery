/**
 * Pure-function porkchop-grid computation. Lives in `$lib` (not in
 * `src/workers/`) so it can be unit-tested without needing a real
 * Worker context — Vitest's jsdom doesn't ship `self`/Worker globals.
 *
 * The v∞ fields a porkchop is drawn from (the Lab / MCP `porkchop` formula, /plan's C3 view), the
 * 180° line, and `vInfPair`, the transfer the mission formula (`mission-dv.ts`, RFC-044) prices.
 *
 * Earth/Mars heliocentric model is the same one used in `/explore` —
 * see `lambert-grid.constants.ts` for the values, derived from
 * `static/data/planets.json` at build time so they stay in sync.
 */

import { sunOrbitPeriodDays, synodicPeriodS } from '../util/heliocentric';
import { NO_LOOPS, familyTofRange, type LoopFamily } from './loops';
import { lambert } from './lambert';
import { bodyHelio, bodyHelioVel, type HelioBody } from './helio-state';
import {
  DESTINATIONS,
  EARTH_ORBIT,
  HELIO_GRID_EPOCH_SIM_DAY,
  MU_SUN,
  type DestinationId,
} from './lambert-grid.constants';

const AU_PER_YR_TO_KMS = 4.7404;

/** Sentinel total ∆v the geocentric and moon-mission models give an infeasible transfer, beside
 * their `feasible: false`. The baked grids store such a cell as null (RFC-043). */
export const DV_FAILED = 28;

/** A porkchop lattice: departure days × times of flight. */
export interface LambertRequest {
  /** Departure day range [start, end] in days from 2026-01-01 */
  depRange: [number, number];
  /** Time-of-flight range [start, end] in days */
  arrRange: [number, number];
  /** Cell counts [width, height] */
  steps: [number, number];
  /** Destination planet; defaults to 'mars'. */
  destinationId?: DestinationId;
  /** Loops round the Sun first (RFC-045); none by default. */
  family?: LoopFamily;
}

/** |v∞| at departure and at arrival (km/s) for an Earth → destination transfer, each the VECTOR
 * difference between the transfer's velocity (Lagrange f/g from the Lambert conic) and the body's
 * own velocity on its eccentric orbit. Scalar or "the planet moves tangentially" forms under-price
 * fast transfers (S1) and, with eccentric planets, miss up to ~2 km/s of Mars' radial motion.
 * `family`: the loops round the Sun first and their orbit (RFC-045); none by default. Null when
 * Lambert finds no feasible transfer. */
export function vInfPair(
  depDay: number,
  arrDay: number,
  destination: HelioBody,
  family: LoopFamily = NO_LOOPS,
): { dep: number; arr: number } | null {
  // Grid days count from 2026-01-01; the elements are at J2000.
  const t1 = depDay + HELIO_GRID_EPOCH_SIM_DAY;
  const t2 = arrDay + HELIO_GRID_EPOCH_SIM_DAY;
  // In 3D (RFC-043): the transfer leaves Earth's orbital plane for the destination's, and pays for it.
  const s = lambert(
    bodyHelio(t1, EARTH_ORBIT),
    bodyHelio(t2, destination),
    (arrDay - depDay) / 365.25,
    MU_SUN,
    { revs: family.loops, branch: family.branch },
  );
  if (!s) return null;
  const vE = bodyHelioVel(t1, EARTH_ORBIT);
  const vD = bodyHelioVel(t2, destination);
  return {
    dep: Math.hypot(s.v1.x - vE.x, s.v1.y - vE.y, s.v1.z - vE.z) * AU_PER_YR_TO_KMS,
    arr: Math.hypot(s.v2.x - vD.x, s.v2.y - vD.y, s.v2.z - vD.z) * AU_PER_YR_TO_KMS,
  };
}

/** A loop family's time-of-flight axis over a departure window (RFC-045): its shortest transfer
 *  (2-day flights, 10-day departures), to 1.5 transfer-orbit periods beyond it (`familyTofRange`). Null:
 *  none within 4,000 days. The bake and the Lab card read the same axis from here. */
export function loopTofRange(
  destination: HelioBody & { a: number },
  family: LoopFamily,
  depRange: [number, number],
): [number, number] | null {
  for (let t = 40; t <= 4000; t += 2)
    for (let d = depRange[0]; d <= depRange[1]; d += 10)
      if (vInfPair(d, d + t, destination, family))
        return familyTofRange(t, sunOrbitPeriodDays((1 + destination.a) / 2));
  return null;
}

/** A loop chart's departures round a direct-transfer window (RFC-045): one synodic period centred
 *  on it (at most three years, never narrower than the window; shifted, not cut, at the grid's
 *  first day). A window's dates are tuned to the direct transfer; a loop
 *  transfer's cheap departures fall elsewhere in the cycle (Mars 2026: C3 14.7 in the window's
 *  six months, 7.9 a year later). */
export function loopDepRange(
  destination: { a: number },
  window: [number, number],
): [number, number] {
  const synodic = Math.min(
    1095,
    synodicPeriodS(sunOrbitPeriodDays(1), sunOrbitPeriodDays(destination.a)),
  );
  const span = Math.max(synodic, window[1] - window[0]);
  const start = Math.max(0, Math.round((window[0] + window[1]) / 2 - span / 2));
  return [start, start + Math.round(span)];
}

/** Prograde angle (deg, 0–360) the transfer sweeps around the Sun from Earth at departure to the
 * destination at arrival. Under 180 is a Type I transfer, over 180 a Type II. */
export function transferAngleDeg(depDay: number, arrDay: number, destination: HelioBody): number {
  const r1 = bodyHelio(depDay + HELIO_GRID_EPOCH_SIM_DAY, EARTH_ORBIT);
  const r2 = bodyHelio(arrDay + HELIO_GRID_EPOCH_SIM_DAY, destination);
  const cos =
    (r1.x * r2.x + r1.y * r2.y + r1.z * r2.z) /
    (Math.hypot(r1.x, r1.y, r1.z) * Math.hypot(r2.x, r2.y, r2.z));
  const a = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  // Prograde: past 180° the transfer plane's pole r1 × r2 points south of the ecliptic.
  return r1.x * r2.y - r1.y * r2.x >= 0 ? a : 360 - a;
}

export interface PorkchopFields {
  depDays: number[];
  tofDays: number[];
  /** Launch energy C3 = v∞,dep² (km²/s²), [tof row][departure col]; NaN where no transfer exists. */
  c3: number[][];
  /** Arrival |v∞| (km/s), same layout; NaN where no transfer exists. */
  vInfArr: number[][];
  /** Transfer angle (deg), same layout: the Type I / Type II boundary is its 180 contour. */
  angleDeg: number[][];
}

/** The departure C3 and arrival v∞ fields a mission-design porkchop contours (the Lab card). */
export function computePorkchopFields(
  req: LambertRequest,
  destinationId: DestinationId = 'mars',
): PorkchopFields {
  const [w, h] = req.steps;
  const [depStart, depEnd] = req.depRange;
  const [tofStart, tofEnd] = req.arrRange;
  const destination = DESTINATIONS[req.destinationId ?? destinationId];
  const depDays = Array.from(
    { length: w },
    (_, i) => depStart + (i / (w - 1)) * (depEnd - depStart),
  );
  const tofDays = Array.from(
    { length: h },
    (_, j) => tofStart + (j / (h - 1)) * (tofEnd - tofStart),
  );
  const c3: number[][] = [];
  const vInfArr: number[][] = [];
  const angleDeg: number[][] = [];
  for (const tof of tofDays) {
    const c3Row: number[] = [];
    const arrRow: number[] = [];
    const angRow: number[] = [];
    for (const dep of depDays) {
      const v = vInfPair(dep, dep + tof, destination, req.family);
      c3Row.push(v ? v.dep * v.dep : NaN);
      arrRow.push(v ? v.arr : NaN);
      angRow.push(transferAngleDeg(dep, dep + tof, destination));
    }
    c3.push(c3Row);
    vInfArr.push(arrRow);
    angleDeg.push(angRow);
  }
  return { depDays, tofDays, c3, vInfArr, angleDeg };
}

/** The Type I / Type II boundary on a porkchop chart: where the transfer angle is 180°, as polylines
 * of [departure day, time of flight in days]. In 3D the transfer plane is undefined at 180°, so the
 * chart's ridge of expensive cells runs along this line. Traced over a `columns` × `rows` lattice
 * (marching squares, any slope: Pluto's line is nearly vertical), each crossing bisected along its
 * lattice edge to 0.01 day, the pieces then chained into polylines. */
export function typeBoundary(
  destination: HelioBody,
  depRange: [number, number],
  tofRange: [number, number],
  columns = 160,
  rows = 120,
): [number, number][][] {
  const f = (dep: number, tof: number) => transferAngleDeg(dep, dep + tof, destination) - 180;
  const dep = (i: number) => depRange[0] + (i / (columns - 1)) * (depRange[1] - depRange[0]);
  const tof = (j: number) => tofRange[0] + (j / (rows - 1)) * (tofRange[1] - tofRange[0]);
  const v: number[][] = [];
  for (let j = 0; j < rows; j++)
    v.push(Array.from({ length: columns }, (_, i) => f(dep(i), tof(j))));
  // A sign change through 180°, not the wrap from 360° to 0°.
  const crosses = (a: number, b: number) => a * b <= 0 && a !== b && Math.abs(a - b) < 180;
  /** The 180° point on a lattice edge, bisected between its two ends. */
  const cut = (d0: number, t0: number, d1: number, t1: number, f0: number): [number, number] => {
    let lo = 0;
    let hi = 1;
    let flo = f0;
    const span = Math.max(Math.abs(d1 - d0), Math.abs(t1 - t0));
    while ((hi - lo) * span > 0.01) {
      const mid = (lo + hi) / 2;
      const fm = f(d0 + mid * (d1 - d0), t0 + mid * (t1 - t0));
      if (flo * fm <= 0) hi = mid;
      else {
        lo = mid;
        flo = fm;
      }
    }
    const t = (lo + hi) / 2;
    return [d0 + t * (d1 - d0), t0 + t * (t1 - t0)];
  };
  // Each lattice edge's crossing once, keyed so neighbouring cells share it.
  const points = new Map<string, [number, number]>();
  const edge = (i0: number, j0: number, i1: number, j1: number): string | null => {
    if (!crosses(v[j0][i0], v[j1][i1])) return null;
    const key = `${i0},${j0},${i1},${j1}`;
    if (!points.has(key)) points.set(key, cut(dep(i0), tof(j0), dep(i1), tof(j1), v[j0][i0]));
    return key;
  };
  const links = new Map<string, string[]>();
  const link = (a: string, b: string) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < columns - 1; i++) {
      const hits = [
        edge(i, j, i + 1, j),
        edge(i + 1, j, i + 1, j + 1),
        edge(i, j + 1, i + 1, j + 1),
        edge(i, j, i, j + 1),
      ].filter((k): k is string => k !== null);
      if (hits.length === 2) link(hits[0], hits[1]);
      else if (hits.length === 4) {
        link(hits[0], hits[1]);
        link(hits[2], hits[3]);
      }
    }
  // Chain the pieces: start at line ends (one link), then whatever closed loops remain.
  const seen = new Set<string>();
  const lines: [number, number][][] = [];
  const walk = (start: string) => {
    const line: [number, number][] = [];
    let prev: string | null = null;
    let cur: string | null = start;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      line.push(points.get(cur)!);
      const next: string | undefined = (links.get(cur) ?? []).find(
        (k) => k !== prev && !seen.has(k),
      );
      prev = cur;
      cur = next ?? null;
    }
    if (line.length > 1) lines.push(line);
  };
  for (const [k, ls] of links) if (ls.length === 1 && !seen.has(k)) walk(k);
  for (const k of links.keys()) if (!seen.has(k)) walk(k);
  return lines;
}

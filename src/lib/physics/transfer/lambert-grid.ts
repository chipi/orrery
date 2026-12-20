/**
 * Pure-function porkchop-grid computation. Lives in `$lib` (not in
 * `src/workers/`) so it can be unit-tested without needing a real
 * Worker context — Vitest's jsdom doesn't ship `self`/Worker globals.
 *
 * Called by the build (`scripts/precompute-porkchops.ts`) and the Lab /
 * MCP `porkchop` formula; the browser Lambert worker it once fed was
 * removed in RFC-043 (nothing imported it).
 *
 * Earth/Mars heliocentric model is the same one used in `/explore` —
 * see `lambert-grid.constants.ts` for the values, derived from
 * `static/data/planets.json` at build time so they stay in sync.
 */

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

export interface LambertRequest {
  id: number;
  /** Departure day range [start, end] in days from epoch */
  depRange: [number, number];
  /** Time-of-flight range [start, end] in days */
  arrRange: [number, number];
  /** Cell counts [width, height] */
  steps: [number, number];
  /** Destination planet. Defaults to 'mars' (back-compat with the
   *  pre-v0.1.6 worker shape). ADR-026 §Lambert worker change. */
  destinationId?: DestinationId;
}

export interface LambertProgress {
  id: number;
  progress: number;
}

export interface LambertGrid {
  id: number;
  /** 2D grid of ∆v values (km/s, unclamped), indexed [row][col]. row = TOF axis, col = departure
   *  axis. Null where no transfer exists. */
  grid: (number | null)[][];
  /** Departure days (size = steps[0]). */
  depDays: number[];
  /** Time-of-flight days (size = steps[1]). */
  arrDays: number[];
  /** Cells with no transfer (null in `grid`). */
  failed: number;
}

/**
 * Compute the porkchop grid. Returns null if `shouldCancel` returns
 * true at any row boundary — the caller (worker) uses this to drop
 * partial results when a newer request supersedes this one.
 *
 * `onProgress` is invoked every 10 rows (and on the final row) with
 * a fraction in [0, 1]. The caller decides whether to surface those
 * progress values — the worker filters out stale ones via the same
 * id mechanism.
 */
export function computePorkchopGrid(
  req: LambertRequest,
  onProgress: (progress: number) => void,
  shouldCancel: () => boolean,
): Omit<LambertGrid, 'id'> | null {
  const [w, h] = req.steps;
  const [depStart, depEnd] = req.depRange;
  const [tofStart, tofEnd] = req.arrRange;
  const destination = DESTINATIONS[req.destinationId ?? 'mars'];

  const depDays: number[] = new Array(w);
  const arrDays: number[] = new Array(h);
  for (let i = 0; i < w; i++) {
    depDays[i] = depStart + (i / (w - 1)) * (depEnd - depStart);
  }
  for (let j = 0; j < h; j++) {
    arrDays[j] = tofStart + (j / (h - 1)) * (tofEnd - tofStart);
  }

  const grid: (number | null)[][] = new Array(h);
  let failed = 0;
  for (let j = 0; j < h; j++) {
    if (shouldCancel()) return null;

    grid[j] = new Array(w);
    const tofDay = arrDays[j];

    for (let i = 0; i < w; i++) {
      const depDay = depDays[i];
      const arrDay = depDay + tofDay;
      const dv = transferDv(depDay, arrDay, destination);
      if (dv === null) failed++;
      grid[j][i] = dv;
    }

    if (j % 10 === 0 || j === h - 1) {
      onProgress((j + 1) / h);
    }
  }

  if (shouldCancel()) return null;
  return { grid, depDays, arrDays, failed };
}

/** |v∞| at departure and at arrival (km/s) for an Earth → destination transfer, each the VECTOR
 * difference between the transfer's velocity (Lagrange f/g from the Lambert conic) and the body's
 * own velocity on its eccentric orbit. Scalar or "the planet moves tangentially" forms under-price
 * fast transfers (S1) and, with eccentric planets, miss up to ~2 km/s of Mars' radial motion.
 * Null when Lambert finds no feasible transfer. */
export function vInfPair(
  depDay: number,
  arrDay: number,
  destination: HelioBody,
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
  );
  if (!s) return null;
  const vE = bodyHelioVel(t1, EARTH_ORBIT);
  const vD = bodyHelioVel(t2, destination);
  return {
    dep: Math.hypot(s.v1.x - vE.x, s.v1.y - vE.y, s.v1.z - vE.z) * AU_PER_YR_TO_KMS,
    arr: Math.hypot(s.v2.x - vD.x, s.v2.y - vD.y, s.v2.z - vD.z) * AU_PER_YR_TO_KMS,
  };
}

/** A porkchop cell's ∆v (km/s): departure plus arrival |v∞|, the quantity /plan colours and budgets
 * against the rocket (before the destination's orbit-insertion cost). Null when no transfer exists.
 * The baked grids and /plan's exact-date readout both come from here. */
export function transferDv(depDay: number, arrDay: number, destination: HelioBody): number | null {
  const v = vInfPair(depDay, arrDay, destination);
  return v ? v.dep + v.arr : null;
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
  req: Omit<LambertRequest, 'id'>,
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
      const v = vInfPair(dep, dep + tof, destination);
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

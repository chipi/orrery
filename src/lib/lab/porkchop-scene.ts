/**
 * Porkchop geometry, as data (no DOM). The kernel solves a grid of departure day × time of flight;
 * the handbook plot has departure DATE on x and arrival DATE on y. `arrivalLattice` resamples a
 * field onto that (departure, arrival) lattice by linear interpolation along the flight-time axis
 * (NaN outside the solved band or where Lambert found no transfer). `contourSegments` is marching
 * squares on that lattice: the line segments where the field crosses a level, in lattice units.
 */

export interface Lattice {
  /** Departure and arrival days (grid days from the epoch) of each column / row. */
  dep: number[];
  arr: number[];
  /** value[row][col]: row = arrival, col = departure. */
  value: number[][];
}

/** Value of `grid` (rows = tof, cols = departure) at a departure column and a time of flight. */
function atTof(grid: number[][], tofDays: number[], col: number, tof: number): number {
  const n = tofDays.length;
  if (tof < tofDays[0] || tof > tofDays[n - 1]) return NaN;
  const f = ((tof - tofDays[0]) / (tofDays[n - 1] - tofDays[0])) * (n - 1);
  const j = Math.min(n - 2, Math.floor(f));
  const u = f - j;
  const a = grid[j][col];
  const b = grid[j + 1][col];
  return a + (b - a) * u; // NaN propagates: no transfer stays no transfer
}

export function arrivalLattice(
  grid: number[][],
  depDays: number[],
  tofDays: number[],
  rows = 60,
): Lattice {
  const arr0 = depDays[0] + tofDays[0];
  const arr1 = depDays[depDays.length - 1] + tofDays[tofDays.length - 1];
  const arr = Array.from({ length: rows }, (_, k) => arr0 + (k / (rows - 1)) * (arr1 - arr0));
  const value = arr.map((a) => depDays.map((d, col) => atTof(grid, tofDays, col, a - d)));
  return { dep: depDays, arr, value };
}

export type Segment = [number, number, number, number]; // x0, y0, x1, y1 in (col, row) units

/** Marching squares: the segments where `value` crosses `level`. Cells with a NaN corner are skipped. */
export function contourSegments(value: number[][], level: number): Segment[] {
  const out: Segment[] = [];
  for (let r = 0; r + 1 < value.length; r += 1) {
    for (let c = 0; c + 1 < value[r].length; c += 1) {
      const v = [value[r][c], value[r][c + 1], value[r + 1][c + 1], value[r + 1][c]];
      if (v.some((x) => !Number.isFinite(x))) continue;
      // edge crossings: bottom (r), right (c+1), top (r+1), left (c)
      const pts: [number, number][] = [];
      const edge = (a: number, b: number, p: (t: number) => [number, number]): void => {
        if (a < level !== b < level) pts.push(p((level - a) / (b - a)));
      };
      edge(v[0], v[1], (t) => [c + t, r]);
      edge(v[1], v[2], (t) => [c + 1, r + t]);
      edge(v[3], v[2], (t) => [c + t, r + 1]);
      edge(v[0], v[3], (t) => [c, r + t]);
      if (pts.length === 2) out.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
      else if (pts.length === 4) {
        out.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
        out.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]]);
      }
    }
  }
  return out;
}

/** First day of each month in [day0, day1] (grid days from `epochIso`), every `step` months. */
export function monthTicks(epochIso: string, day0: number, day1: number, step = 1): number[] {
  const e = Date.parse(epochIso);
  const start = new Date(e + day0 * 86_400_000);
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const out: number[] = [];
  for (;;) {
    const day = (d.getTime() - e) / 86_400_000;
    if (day > day1) return out;
    out.push(day);
    d.setUTCMonth(d.getUTCMonth() + step);
  }
}

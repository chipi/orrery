/**
 * The one set of 3-vector helpers: `{ x, y, z }` objects, and `[x, y, z]` tuples (the `t` names)
 * for the modules that keep their vectors as arrays. No guard on a zero vector: `unit` of one is
 * NaN, as every copy these replaced was.
 *
 * Importers bind them to locals once (`import * as v3 …; const { dot } = v3;`): vitest's module
 * transform turns every call of an imported binding into a property read, and moon-arrival's grid
 * search ran twice as slow with named imports (CI timed out moon-transfer.test.ts, 2026-12-24).
 */

export interface XYZ {
  x: number;
  y: number;
  z: number;
}

export const dot = (a: XYZ, b: XYZ): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: XYZ, b: XYZ): XYZ => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const add = (a: XYZ, b: XYZ): XYZ => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: XYZ, b: XYZ): XYZ => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: XYZ, k: number): XYZ => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const len = (a: XYZ): number => Math.hypot(a.x, a.y, a.z);
export const unit = (a: XYZ): XYZ => scale(a, 1 / len(a));

export type T3 = [number, number, number];
type T3In = readonly number[];

export const tdot = (a: T3In, b: T3In): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const tcross = (a: T3In, b: T3In): T3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const tsub = (a: T3In, b: T3In): T3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const tlen = (a: T3In): number => Math.hypot(a[0], a[1], a[2]);
export const tunit = (a: T3In): T3 => {
  const n = tlen(a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

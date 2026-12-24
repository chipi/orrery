/**
 * The lit sphere (lab-visuals proposals v2 §2.11, piece E): a body seen from a direction (the
 * sub-observer point) and lit from another (the sub-solar point), both as selenographic or
 * planetographic latitude and longitude. Orthographic projection, north up, east to the right;
 * a surface point's brightness is the Lambert term of its normal against the light. Pure
 * functions; the canvas only loops over pixels and paths.
 */
import * as v3 from '$lib/physics/util/vec3';

// bound once: vitest's module transform makes each imported call a property read (vec3.ts)
const { tdot: dot } = v3;

export interface LatLon {
  latDeg: number;
  lonDeg: number;
}
export type V3 = [number, number, number];

const R = Math.PI / 180;
const unit = ({ latDeg, lonDeg }: LatLon): V3 => [
  Math.cos(latDeg * R) * Math.cos(lonDeg * R),
  Math.cos(latDeg * R) * Math.sin(lonDeg * R),
  Math.sin(latDeg * R),
];

/**
 * The view from `observer`: body-frame vectors to screen (x east, y north, z toward the viewer),
 * and the light direction `sun` in the same screen frame.
 */
export function sphereView(
  observer: LatLon,
  sun: LatLon,
): { toScreen: (p: LatLon) => V3; light: V3 } {
  const L = observer.lonDeg * R;
  const B = observer.latDeg * R;
  const o = unit(observer);
  const e: V3 = [-Math.sin(L), Math.cos(L), 0];
  const u: V3 = [-Math.sin(B) * Math.cos(L), -Math.sin(B) * Math.sin(L), Math.cos(B)];
  const toScreenV = (v: V3): V3 => [dot(v, e), dot(v, u), dot(v, o)];
  return { toScreen: (p) => toScreenV(unit(p)), light: toScreenV(unit(sun)) };
}

/** Brightness 0..1 of the visible point at screen (x, y) on the unit disc; null off the disc. */
export function shadeAt(x: number, y: number, light: V3): number | null {
  const r2 = x * x + y * y;
  if (r2 > 1) return null;
  const z = Math.sqrt(1 - r2);
  return Math.max(0, x * light[0] + y * light[1] + z * light[2]);
}

/** The lit fraction of the visible disc for a light at `phaseAngleDeg` (k = ½(1 + cos α)). */
export function litFraction(phaseAngleDeg: number): number {
  return (1 + Math.cos(phaseAngleDeg * R)) / 2;
}

/**
 * A light direction for an older document that has only the lit fraction and the waxing flag:
 * the phase angle from k, the Sun on the right (east) while waxing, as seen from the north.
 */
export function lightFromFraction(k: number, waxing: boolean): V3 {
  const a = Math.acos(Math.max(-1, Math.min(1, 2 * k - 1)));
  const side = waxing ? 1 : -1;
  return [side * Math.sin(a), 0, Math.cos(a)];
}

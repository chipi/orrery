import type { Vec2 } from '$lib/physics/transfer/mission-arc';
import { orbitPath } from '$lib/physics/transfer/mission-arc';
import type { DestinationId } from '$lib/physics/transfer/lambert-grid.constants';

/** The 2D view never zooms in past a 1.5 AU fit, so a Venus trip does not blow up the Sun. */
export const FLY_2D_MIN_EXTENT_AU = 1.5;
/** The outermost point of the flight lands at this fraction of the shorter half-extent. */
export const FLY_2D_FIT_FRACTION = 0.85;
/** Time constant of the scale easing: 0.27 s settles 95 % of a change in about 0.8 s. */
export const FLY_2D_EASE_TAU_S = 0.27;
/** Beyond this fit the radial scale is compressed: a 30-100 AU flight at true scale puts Earth,
 *  Jupiter and Saturn inside the Sun's glow (Voyager 2 at 96 AU: Earth 3 px from the Sun). */
export const FLY_2D_COMPRESS_FROM_AU = 6;
/** The radial exponent of a compressed view: the square root. */
export const FLY_2D_COMPRESSED_EXPONENT = 0.5;
/** Distances labelled with a faint ring on a compressed view, in place of the 1 AU bar. */
export const FLY_2D_REFERENCE_RINGS_AU = [1, 3, 10, 30, 100] as const;

/** Farthest point from the Sun on a destination's orbit, in AU. */
export function destinationExtentAu(id: DestinationId): number {
  return orbitPath(id, 90).reduce((m, p) => Math.max(m, Math.hypot(p.x, p.z)), 0);
}

/** Farthest distance from the Sun over any number of point lists (the trajectory), in AU. */
export function pointsExtentAu(...lists: Vec2[][]): number {
  let max = 0;
  for (const pts of lists) for (const p of pts) max = Math.max(max, Math.hypot(p.x, p.z));
  return max;
}

/** Pixels per AU that puts `extentAu` (floored at 1.5 AU) at 85 % of the shorter half-extent. */
export function fitScale2d(extentAu: number, w: number, h: number): number {
  const extent = Math.max(extentAu, FLY_2D_MIN_EXTENT_AU);
  return (Math.min(w, h) / 2 / extent) * FLY_2D_FIT_FRACTION;
}

/** One easing step toward `target`; snaps when there is no current value yet. */
export function easeScale2d(current: number, target: number, dtSec: number): number {
  if (!(current > 0)) return target;
  const k = 1 - Math.exp(-Math.max(0, dtSec) / FLY_2D_EASE_TAU_S);
  return current + (target - current) * k;
}

/** The plan view's radial scale: the fit extent lands at `fitPx` from the Sun, and a point r AU
 *  out at fitPx · (r / extent)^exponent. Exponent 1 is true scale. */
export interface Radial2d {
  extentAu: number;
  fitPx: number;
  exponent: number;
}

/** `marginPx` keeps that much room past the fit radius: on the small wall map 85 % left an anchor
 *  ring at the fit radius past the canvas edge (Voyager 1's ARRIVAL). */
export function radial2d(extentAu: number, w: number, h: number, marginPx = 0): Radial2d {
  const extent = Math.max(extentAu, FLY_2D_MIN_EXTENT_AU);
  const half = Math.min(w, h) / 2;
  return {
    extentAu: extent,
    fitPx: Math.min(half * FLY_2D_FIT_FRACTION, half - marginPx),
    exponent: extent > FLY_2D_COMPRESS_FROM_AU ? FLY_2D_COMPRESSED_EXPONENT : 1,
  };
}

/**
 * The wall map's extent: the flight's own path, and a destination's or flyby body's orbit only
 * within twice the path's reach. Fitting a comet's whole orbit put Giotto's and the Vegas' flights
 * (Halley is their destination or a flyby), inside 1 AU, on the Sun at the centre of a map out to
 * Halley's 35 AU (operator 2026-12-17); the orbit now runs off the map. No path yet: every orbit.
 */
export function wallExtentAu(pathAu: number, flybyAu: number[], destAu: number): number {
  const bodies = [destAu, ...flybyAu];
  if (!(pathAu > 0)) return Math.max(0, ...bodies);
  return Math.max(pathAu, ...bodies.filter((au) => au <= 2 * pathAu));
}

/** Distance from the Sun on screen, in px, of a point `rAu` out. */
export function radialPx(rAu: number, r: Radial2d): number {
  if (!(rAu > 0)) return 0;
  return r.fitPx * Math.pow(rAu / r.extentAu, r.exponent);
}

/** A heliocentric point (AU) as an offset in px from the Sun; the direction is kept. */
export function project2d(x: number, z: number, r: Radial2d): { x: number; y: number } {
  const d = Math.hypot(x, z);
  if (d === 0) return { x: 0, y: 0 };
  const k = radialPx(d, r) / d;
  return { x: x * k, y: z * k };
}

/** The reference rings a compressed view labels (none at true scale, where the 1 AU bar is). */
export function referenceRings2d(r: Radial2d): number[] {
  if (r.exponent === 1) return [];
  return FLY_2D_REFERENCE_RINGS_AU.filter((au) => au <= r.extentAu * 1.02);
}

/** A box on the canvas, as offsets from the Sun: left, top, width, height (px). */
export interface Box2d {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Candidate label angles for a reference ring, in screen radians from the top, every 30°. */
const RING_LABEL_ANGLES = Array.from({ length: 12 }, (_, k) => -Math.PI / 2 + (k * Math.PI) / 6);

function overlapArea(a: Box2d, b: Box2d, pad: number): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + pad;
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + pad;
  return w > 0 && h > 0 ? w * h : 0;
}

/** The label's box when centred at `labelR` px from the Sun at angle `a`. */
export function ringLabelBox(labelR: number, a: number, w: number, h: number): Box2d {
  return { x: labelR * Math.cos(a) - w / 2, y: labelR * Math.sin(a) - h / 2, w, h };
}

/**
 * Where a reference ring's label goes: `current` while its box overlaps nothing (so a label does
 * not hop every frame), else the first candidate angle from the top whose box is clear, else the
 * one with the least overlap. `obstacles` are the boxes of the bodies, the craft and every label
 * already placed; the label is `w` × `h` px, centred `labelR` px from the Sun.
 */
export function ringLabelAngle(
  labelR: number,
  w: number,
  h: number,
  obstacles: readonly Box2d[],
  current: number | null,
  pad = 4,
): number {
  const overlap = (a: number) => {
    const box = ringLabelBox(labelR, a, w, h);
    return obstacles.reduce((s, o) => s + overlapArea(box, o, pad), 0);
  };
  if (current != null && overlap(current) === 0) return current;
  let best = RING_LABEL_ANGLES[0];
  let bestOverlap = Infinity;
  for (const a of RING_LABEL_ANGLES) {
    const o = overlap(a);
    if (o === 0) return a;
    if (o < bestOverlap) [best, bestOverlap] = [a, o];
  }
  return best;
}

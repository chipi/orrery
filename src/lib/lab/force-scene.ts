/**
 * Pure geometry + drag maths for the force-diagram figure (v0.9.13 Phase 1). `forceLayout(fig, w, h)`
 * turns a `force-diagram` spec and a CSS-px canvas size into every position the drawing and the
 * DOM handle overlay need, so both read the same numbers and the maths is unit-testable without a
 * canvas. Arrow lengths are on a STATED scale (`scaleN` newtons = a full-length arrow), never
 * normalised to the largest force, so doubling F visibly doubles its arrow within one scale step.
 */
import type { FigureSpec } from '$lib/physics/spec';

export type ForceDiagram = Extract<FigureSpec, { kind: 'force-diagram' }>;
export type DragSpec = NonNullable<ForceDiagram['drag']>;

export interface ForceVec {
  index: number;
  labelKey: string;
  mag: number;
  /** unit direction in CANVAS space (y down) */
  dx: number;
  dy: number;
  /** arrow origin, just outside the body */
  ox: number;
  oy: number;
  /** length in px of a full-scale arrow */
  maxLen: number;
}

export interface AccelArrow {
  value: number;
  dx: number;
  dy: number;
  ox: number;
  oy: number;
  maxLen: number;
  scale: number; // m/s2 for a full-length arrow (see forceLayout)
}

export interface ForceLayout {
  kind: 'ground' | 'vertical';
  bodyCx: number;
  bodyCy: number;
  bodyHalfW: number;
  bodyHalfH: number;
  rocket: boolean;
  groundY: number;
  scaleN: number;
  vectors: ForceVec[];
  accel: AccelArrow | null;
}

/** Smallest 1-2-5 x 10^n at or above `max`; the stated scale of the arrows. */
export function niceScale(max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(max));
  const n = max / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

/** Three significant digits, so a dragged value is `123`, never `123.04871`. */
export const sig3 = (x: number): number => (Number.isFinite(x) ? Number(x.toPrecision(3)) : 0);

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Body glyph scale from the mass: a heavier body is a bigger block (log, capped). */
export function massScale(massKg: number | undefined): number {
  if (massKg === undefined || !(massKg > 0)) return 1;
  return clamp(0.7 + 0.1 * Math.log10(Math.max(massKg, 1)), 0.7, 1.3);
}

const LANE = 24; // px between same-direction forces

export function netDirection(fig: ForceDiagram): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const v of fig.vectors) {
    x += v.dir.x * v.magN;
    y += -v.dir.y * v.magN; // data y is up, canvas y is down
  }
  const m = Math.hypot(x, y);
  return m > 0 ? { x: x / m, y: y / m } : { x: 1, y: 0 };
}

export function forceLayout(
  fig: ForceDiagram,
  w: number,
  h: number,
  frozenScaleN?: number,
): ForceLayout {
  const horizontal = fig.vectors.every((v) => Math.abs(v.dir.y) < 0.5);
  const rocket = fig.bodyLabelKey === 'lab.body.rocket';
  const ms = massScale(fig.massKg);
  const unit = Math.min(w, h * (horizontal ? 1.4 : 1));
  const scaleN = frozenScaleN ?? niceScale(Math.max(...fig.vectors.map((v) => v.magN), 0));

  let bodyCx: number;
  let bodyCy: number;
  let bodyHalfW: number;
  let bodyHalfH: number;
  let groundY = h;
  if (horizontal) {
    const s = unit * 0.2 * ms;
    groundY = h * 0.78;
    bodyHalfW = s / 2;
    bodyHalfH = s / 2;
    bodyCx = w * 0.12 + bodyHalfW + 8;
    bodyCy = groundY - bodyHalfH;
  } else if (rocket) {
    const rh = h * 0.3 * (0.8 + (0.3 * (ms - 0.7)) / 0.6);
    bodyHalfH = rh / 2;
    bodyHalfW = rh * 0.1;
    bodyCx = w / 2;
    bodyCy = h / 2;
  } else {
    const s = unit * 0.2 * ms;
    bodyHalfW = s / 2;
    bodyHalfH = s / 2;
    bodyCx = w / 2;
    bodyCy = h / 2;
  }

  // Same-direction forces fan sideways so two upward arrows sit side by side.
  const dirKey = (v: ForceDiagram['vectors'][number]): string =>
    `${Math.round(v.dir.x * 100)},${Math.round(v.dir.y * 100)}`;
  const groups = new Map<string, number[]>();
  fig.vectors.forEach((v, i) => {
    const k = dirKey(v);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(i);
  });

  const vectors: ForceVec[] = fig.vectors.map((v, i) => {
    const dx = v.dir.x;
    const dy = -v.dir.y;
    const grp = groups.get(dirKey(v))!;
    const lane = (grp.indexOf(i) - (grp.length - 1) / 2) * LANE;
    const reach = Math.abs(dx) * bodyHalfW + Math.abs(dy) * bodyHalfH + 4;
    const ox = bodyCx + dx * reach - dy * lane;
    const oy = bodyCy + dy * reach + dx * lane;
    // Room left on the canvas along the direction, minus a margin for the arrowhead.
    const room = dx > 0.01 ? (w - 14 - ox) / dx : dx < -0.01 ? (ox - 14) / -dx : Infinity;
    const roomY = dy > 0.01 ? (h - 14 - oy) / dy : dy < -0.01 ? (oy - 14) / -dy : Infinity;
    return {
      index: i,
      labelKey: v.labelKey,
      mag: v.magN,
      dx,
      dy,
      ox,
      oy,
      maxLen: Math.max(24, Math.min(room, roomY)),
    };
  });

  let accel: AccelArrow | null = null;
  if (fig.accelMs2 !== undefined && fig.accelMs2 > 0) {
    const n = netDirection(fig);
    const ox = horizontal ? bodyCx : w * 0.14;
    const oy = horizontal ? h * 0.2 : bodyCy;
    const room = n.x > 0.01 ? (w - 14 - ox) / n.x : n.x < -0.01 ? (ox - 14) / -n.x : Infinity;
    const roomY = n.y > 0.01 ? (h - 14 - oy) / n.y : n.y < -0.01 ? (oy - 14) / -n.y : Infinity;
    accel = {
      value: fig.accelMs2,
      dx: n.x,
      dy: n.y,
      ox,
      oy,
      maxLen: Math.max(24, Math.min(room, roomY)),
      // The acceleration a full-scale force would give this mass, so an arrow's length tracks F/m
      // exactly and dragging F (or changing m) visibly moves the acceleration arrow too.
      scale: fig.massKg && fig.massKg > 0 ? scaleN / fig.massKg : niceScale(fig.accelMs2),
    };
  }

  return {
    kind: horizontal ? 'ground' : 'vertical',
    bodyCx,
    bodyCy,
    bodyHalfW,
    bodyHalfH,
    rocket,
    groundY,
    scaleN,
    vectors,
    accel,
  };
}

/** Fraction of a full-length arrow for a magnitude on a scale (0..1). */
export const arrowFraction = (mag: number, scaleN: number): number =>
  scaleN > 0 ? clamp(mag / scaleN, 0, 1) : 0;

/** Where an arrow of `frac` of its full length ends. */
export const arrowTip = (
  v: { ox: number; oy: number; dx: number; dy: number; maxLen: number },
  frac: number,
): { x: number; y: number } => ({
  x: v.ox + v.dx * v.maxLen * frac,
  y: v.oy + v.dy * v.maxLen * frac,
});

const clampInput = (x: number, d: DragSpec): number => clamp(x, d.min ?? 0, d.max ?? Infinity);

/** The input value a pointer at `p` asks for: its projection on the arrow's axis, on the frozen scale. */
export function dragToInput(
  v: ForceVec,
  p: { x: number; y: number },
  scaleN: number,
  d: DragSpec,
): number {
  const along = (p.x - v.ox) * v.dx + (p.y - v.oy) * v.dy;
  const mag = clamp(along / v.maxLen, 0, 1) * scaleN;
  return clampInput(sig3(mag / d.perUnit), d);
}

/** Keyboard step for the handle: arrows nudge by 5 % of the scale, Shift x5, Home/End to the ends. */
export function nudgeInput(
  key: string,
  shift: boolean,
  currentInput: number,
  scaleN: number,
  d: DragSpec,
): number | null {
  const step = (scaleN / 20 / d.perUnit) * (shift ? 5 : 1);
  let next: number;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      next = currentInput + step;
      break;
    case 'ArrowLeft':
    case 'ArrowDown':
      next = currentInput - step;
      break;
    case 'Home':
      next = d.min ?? 0;
      break;
    case 'End':
      next = scaleN / d.perUnit;
      break;
    default:
      return null;
  }
  return clampInput(sig3(next), d);
}

/** Height (CSS px) of the motion strip under the diagram, when the figure carries an acceleration. */
export const MOTION_STRIP_H = 86;

export interface MotionStrip {
  /** Seconds and distance (m) of each ghost: t = 0, 2, … 10 s at ½ a t². */
  ghosts: { t: number; d: number }[];
  /** Distance and speed after the last second. */
  distanceM: number;
  speedMs: number;
}

/** Where a body starting from rest under a constant `accelMs2` is at 0, 2, … `seconds`. */
export function motionStrip(accelMs2: number, seconds = 10, step = 2): MotionStrip {
  const a = Math.max(0, accelMs2);
  const ghosts: { t: number; d: number }[] = [];
  for (let t = 0; t <= seconds + 1e-9; t += step) ghosts.push({ t, d: 0.5 * a * t * t });
  return { ghosts, distanceM: 0.5 * a * seconds * seconds, speedMs: a * seconds };
}

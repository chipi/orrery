/**
 * Curve geometry, as data (no DOM): the extents a curve figure plots over, tick lists for linear
 * and log axes, the series value at any x (what the dragged operating point and the hover readout
 * read), and a label placer that keeps direct labels off each other.
 */
import type { Vec2 } from '$lib/physics/spec';
import { niceTicks } from './figure-style';

export type Scale = 'linear' | 'log' | undefined;

export interface Extent {
  min: number;
  max: number;
}

/** The data range of one axis over every series point, plus the given extra values (regions, refs).
 *  A log axis keeps only positive values; a flat range opens to ±0.5 (×/÷ 2 on log). */
export function axisExtent(values: number[], scale: Scale): Extent {
  const vs = values.filter((v) => Number.isFinite(v) && (scale !== 'log' || v > 0));
  if (vs.length === 0) return scale === 'log' ? { min: 1, max: 10 } : { min: 0, max: 1 };
  let min = Math.min(...vs);
  let max = Math.max(...vs);
  if (min === max) {
    if (scale === 'log') {
      min /= 2;
      max *= 2;
    } else {
      min -= 0.5;
      max += 0.5;
    }
  }
  return { min, max };
}

/** Tick values: decades on a log axis spanning two or more of them, 1-2-5 inside a narrower one;
 *  `niceTicks` on a linear axis. */
export function axisTicks(e: Extent, scale: Scale, lengthPx: number, spacingPx: number): number[] {
  if (scale !== 'log')
    return niceTicks(e.min, e.max, 'linear', Math.max(2, Math.floor(lengthPx / spacingPx)));
  const lo = Math.floor(Math.log10(e.min));
  const hi = Math.ceil(Math.log10(e.max));
  const steps = hi - lo >= 2 && lengthPx / (hi - lo) < spacingPx * 2.5 ? [1] : [1, 2, 5];
  const out: number[] = [];
  for (let d = lo; d <= hi; d += 1)
    for (const s of steps) {
      const v = s * 10 ** d;
      if (v >= e.min * (1 - 1e-9) && v <= e.max * (1 + 1e-9)) out.push(v);
    }
  return out;
}

/** The series' y at x, linearly interpolated between the two points either side (in the axis
 *  space, so a log axis interpolates in log). Null outside the series' x range. */
export function valueAt(points: Vec2[], x: number, xScale: Scale, yScale: Scale): number | null {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length === 0) return null;
  const sorted = [...pts].sort((a, b) => a.x - b.x);
  if (x < sorted[0].x || x > sorted[sorted.length - 1].x) return null;
  const fx = (v: number): number => (xScale === 'log' ? Math.log10(v) : v);
  const fy = (v: number): number => (yScale === 'log' ? Math.log10(v) : v);
  const iy = (v: number): number => (yScale === 'log' ? 10 ** v : v);
  for (let i = 1; i < sorted.length; i += 1) {
    const a = sorted[i - 1];
    const b = sorted[i];
    if (x <= b.x) {
      if (b.x === a.x) return b.y;
      const u = (fx(x) - fx(a.x)) / (fx(b.x) - fx(a.x));
      return iy(fy(a.y) + (fy(b.y) - fy(a.y)) * u);
    }
  }
  return sorted[sorted.length - 1].y;
}

/** Round a dragged value to the input's step (or to 3 significant figures without one) and clamp
 *  it to the field's bounds. */
export function snapInput(v: number, field: { min?: number; max?: number; step?: number }): number {
  let out = v;
  if (field.step && field.step > 0) out = Math.round(out / field.step) * field.step;
  else if (out !== 0) {
    const mag = 10 ** (Math.floor(Math.log10(Math.abs(out))) - 2);
    out = Math.round(out / mag) * mag;
  }
  if (field.min !== undefined) out = Math.max(field.min, out);
  if (field.max !== undefined) out = Math.min(field.max, out);
  // strip float noise from the rounding (0.30000000000000004)
  return Number(out.toPrecision(12));
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Place a label of size w × h near an anchor: tries right, left, above and below, then further
 * out, and returns the first box inside `bounds` that clears every box in `taken` (which it then
 * joins). Null when nothing fits: the caller leaves the label to the alt text and readouts.
 */
export function placeLabel(
  anchor: { x: number; y: number },
  w: number,
  h: number,
  bounds: Box,
  taken: Box[],
  prefer: 'side' | 'up' = 'side',
): Box | null {
  const gap = 7;
  const fits = (b: Box): boolean =>
    b.x >= bounds.x &&
    b.y >= bounds.y &&
    b.x + b.w <= bounds.x + bounds.w &&
    b.y + b.h <= bounds.y + bounds.h &&
    !taken.some((t) => overlaps(t, b));
  // "up": a column of rows above the anchor (names over an axis tick), beside it on either side
  if (prefer === 'up')
    // the right of its own guide at any row before the left, so a name never reads as a neighbour's
    for (const x of [anchor.x + 3, anchor.x - w - 3])
      for (let k = 0; k < 8; k += 1) {
        const b = { x, y: anchor.y - gap - h - k * (h + 2), w, h };
        if (fits(b)) {
          taken.push(b);
          return b;
        }
      }
  for (const far of [0, 12, 24]) {
    const tries: Box[] = [
      { x: anchor.x + gap + far, y: anchor.y - h / 2, w, h },
      { x: anchor.x - gap - far - w, y: anchor.y - h / 2, w, h },
      { x: anchor.x - w / 2, y: anchor.y - gap - far - h, w, h },
      { x: anchor.x - w / 2, y: anchor.y + gap + far, w, h },
      { x: anchor.x + gap + far, y: anchor.y - gap - far - h, w, h },
      { x: anchor.x + gap + far, y: anchor.y + gap + far, w, h },
      { x: anchor.x - gap - far - w, y: anchor.y - gap - far - h, w, h },
      { x: anchor.x - gap - far - w, y: anchor.y + gap + far, w, h },
    ];
    for (const b of tries) {
      const inside =
        b.x >= bounds.x &&
        b.y >= bounds.y &&
        b.x + b.w <= bounds.x + bounds.w &&
        b.y + b.h <= bounds.y + bounds.h;
      if (inside && !taken.some((t) => overlaps(t, b))) {
        taken.push(b);
        return b;
      }
    }
  }
  return null;
}

/**
 * A name for a horizontal rule at height `y`: hugging the rule, just above it or just below,
 * from its right end leftward, then stacked a row or two up, so close rules (Apollo 11's LOI-1 and
 * TEI, 0.11 km/s apart) each keep their name instead of the second one being crowded out.
 */
export function placeOnRule(
  y: number,
  w: number,
  h: number,
  bounds: Box,
  taken: Box[],
  // the other rules' heights: a name never lies across a rule more than a row from its own, where
  // it would read as that rule's
  rules: number[] = [],
  step = 16,
): Box | null {
  // hugging the rule first (above, then below); then a row or two higher, so two rules a few
  // pixels apart stack their names in the order of the rules (callers place the lower one first)
  for (const k of [0, 1, 2])
    for (let x = bounds.x + bounds.w - w - 14; x >= bounds.x; x -= step)
      for (const by of k === 0 ? [y - h - 1, y + 1] : [y - h - 1 - k * (h + 1)]) {
        const b = { x, y: by, w, h };
        if (
          b.y >= bounds.y &&
          b.y + b.h <= bounds.y + bounds.h &&
          !taken.some((t) => overlaps(t, b)) &&
          !rules.some((r) => Math.abs(r - y) > h && r > b.y && r < b.y + b.h)
        ) {
          taken.push(b);
          return b;
        }
      }
  return null;
}

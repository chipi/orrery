/**
 * The ascent strip chart's geometry (lab-visuals proposals v2 §2.4 and §2.16): lanes that share
 * one time-from-liftoff axis, ticks a reader counts in, and event labels placed in rows so none
 * collide. Pure functions, tested without a DOM.
 */

/** T+ as m:ss under an hour, h:mm:ss above (T+ 1:23, T+ 11:49). */
export function tplus(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** A tick step (s) giving at most `maxTicks` ticks over `spanS`: 10 s up to 30 min. */
export function stripStep(spanS: number, maxTicks = 8): number {
  const steps = [10, 15, 30, 60, 120, 300, 600, 900, 1800];
  return steps.find((st) => spanS / st <= maxTicks) ?? 1800;
}

/** The top of a lane's axis: the next 1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × 10ⁿ at or above `v`. */
export function niceMax(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v - 1e-9) return m * p;
  return 10 * p;
}

/**
 * Rows for labels along an axis: each label (its centre x and width, px) goes in the first row
 * where it clears the labels already there by `gap`, scanning in x order. -1 when no row has
 * room: the label is left out (the readouts still name the event under the cursor).
 */
export function allocateRows(items: { x: number; w: number }[], rows: number, gap = 6): number[] {
  const order = items.map((_, i) => i).sort((a, b) => items[a].x - items[b].x);
  const rightEdge = new Array<number>(rows).fill(-Infinity);
  const out = new Array<number>(items.length).fill(-1);
  for (const i of order) {
    const left = items[i].x - items[i].w / 2;
    const row = rightEdge.findIndex((r) => left >= r + gap);
    if (row < 0) continue;
    out[i] = row;
    rightEdge[row] = items[i].x + items[i].w / 2;
  }
  return out;
}

/** The sample at or just before `t` and the fraction to the next, for interpolating a series. */
export function sampleAt<T extends { t: number }>(
  series: T[],
  t: number,
): { a: T; b: T; u: number } {
  if (series.length === 0) throw new Error('empty series');
  const i = series.findIndex((p) => p.t > t);
  if (i < 0) return { a: series[series.length - 1], b: series[series.length - 1], u: 0 };
  if (i === 0) return { a: series[0], b: series[0], u: 0 };
  const a = series[i - 1];
  const b = series[i];
  return { a, b, u: b.t === a.t ? 0 : (t - a.t) / (b.t - a.t) };
}

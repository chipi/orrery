import type { WallRowState } from '$lib/fly/capcom';

/**
 * The CAPCOM wall's numbered event marks, shared with the plan view (`drawPlanView`, for the Sun
 * and Earth-Moon flights) and the local drawings (`capcom-local-map.ts`). Kept apart from those
 * drawings because the plan view is in /fly's first load and the wall is not.
 */

export interface MapMark {
  n: number;
  state: WallRowState;
}

export interface PlacedMark extends MapMark {
  x: number;
  y: number;
}

export interface MarkGroup {
  x: number;
  y: number;
  /** "4"; "5–6" for consecutive marks that fall on one spot; "1,9" for others (a launch and the
   *  splashdown at Earth). */
  text: string;
  state: WallRowState;
}

const MARK_R = 9;
/** Width of one digit or dash of the marks' 11 px monospace face. */
const MARK_CHAR_PX = 6.7;
/** A mark's disc radius for its text: wide enough for "10–11" with a 4 px margin. */
export function markRadius(text: string): number {
  return Math.max(MARK_R, (text.length * MARK_CHAR_PX) / 2 + 4);
}

const RANK: Record<WallRowState, number> = { next: 3, future: 2, past: 1, after: 0 };

/** Folds marks whose discs would overlap into one, in number order (Apollo 11's touchdown and
 *  first step); the group shows its most urgent state. */
export function groupMarks(marks: readonly PlacedMark[]): MarkGroup[] {
  const groups: { x: number; y: number; ns: number[]; state: WallRowState }[] = [];
  for (const mk of [...marks].sort((a, b) => a.n - b.n)) {
    const r = markRadius(String(mk.n));
    const g = groups.find(
      (q) => Math.hypot(q.x - mk.x, q.y - mk.y) < markRadius(markText(q.ns)) + r,
    );
    if (g) {
      g.ns.push(mk.n);
      if (RANK[mk.state] > RANK[g.state]) g.state = mk.state;
    } else groups.push({ x: mk.x, y: mk.y, ns: [mk.n], state: mk.state });
  }
  return groups.map((g) => ({
    x: g.x,
    y: g.y,
    state: g.state,
    text: markText(g.ns),
  }));
}

/** Runs of consecutive numbers as "a–b", runs joined by commas: [1, 9] "1,9", [4, 5, 6, 7] "4–7". */
export function markText(ns: readonly number[]): string {
  const runs: [number, number][] = [];
  for (const n of ns) {
    const r = runs[runs.length - 1];
    if (r && n === r[1] + 1) r[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? String(a) : `${a}\u2013${b}`)).join(',');
}

const MARK_STROKE: Record<WallRowState, string> = {
  past: 'rgba(143,199,255,0.6)',
  next: '#ffc850',
  future: '#8fc7ff',
  after: 'rgba(220,228,240,0.55)',
};

/** Draws the groups; returns them as "4,5–6,7" for the canvas dataset (the e2e reads it). */
export function drawMarks(ctx: CanvasRenderingContext2D, marks: readonly PlacedMark[]): string {
  const groups = groupMarks(marks.filter((mk) => mk.state !== 'after'));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  for (const g of groups) {
    const r = markRadius(g.text);
    ctx.beginPath();
    ctx.arc(g.x, g.y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,14,30,0.6)';
    ctx.fill();
    ctx.lineWidth = g.state === 'next' ? 2.2 : 1.4;
    ctx.strokeStyle = MARK_STROKE[g.state];
    ctx.stroke();
    ctx.fillStyle = g.state === 'next' ? '#ffc850' : 'rgba(220,232,248,0.9)';
    ctx.fillText(g.text, g.x, g.y + 0.5);
  }
  ctx.restore();
  return groups.map((g) => g.text).join(',');
}

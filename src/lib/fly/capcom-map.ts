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
/** Half the width of a mark: a disc for one or two characters, a pill of the disc's height fitted
 *  to longer text ("10–11", "1–4,6–7,12–13"). A disc sized to the text covered half the wall's
 *  map for Rosetta (operator sweep 2026-12-16). */
export function markHalfWidth(text: string): number {
  return Math.max(MARK_R, (text.length * MARK_CHAR_PX) / 2 + 5);
}

/** The area marks are kept inside: a mark at the edge was drawn half off the map (Cassini, Dawn). */
export interface MarkBounds {
  w: number;
  h: number;
}

const RANK: Record<WallRowState, number> = { next: 3, future: 2, past: 1, after: 0 };

/** Folds marks whose pills would overlap into one (Apollo 11's touchdown and first step), until no
 *  two groups overlap: a group that widens can reach a mark it passed (Ulysses' "1,4" over 3). A
 *  group sits at its first mark, kept inside `bounds`, and shows its most urgent state. */
export function groupMarks(marks: readonly PlacedMark[], bounds?: MarkBounds): MarkGroup[] {
  let groups = [...marks]
    .sort((a, b) => a.n - b.n)
    .map((mk) => ({ ax: mk.x, ay: mk.y, ns: [mk.n], state: mk.state }));
  const at = (g: (typeof groups)[number]) => {
    const hw = markHalfWidth(markText(g.ns));
    if (!bounds) return { x: g.ax, y: g.ay, hw };
    const clamp = (v: number, lo: number, hi: number) =>
      lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
    return {
      x: clamp(g.ax, hw + 1, bounds.w - hw - 1),
      y: clamp(g.ay, MARK_R + 1, bounds.h - MARK_R - 1),
      hw,
    };
  };
  for (let merged = true; merged;) {
    merged = false;
    outer: for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        const a = at(groups[i]);
        const b = at(groups[j]);
        if (Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < 2 * MARK_R) {
          const g = groups[i];
          g.ns = [...g.ns, ...groups[j].ns].sort((p, q) => p - q);
          if (RANK[groups[j].state] > RANK[g.state]) g.state = groups[j].state;
          groups = groups.filter((_, k) => k !== j);
          merged = true;
          break outer;
        }
      }
  }
  return groups.map((g) => {
    const { x, y } = at(g);
    return { x, y, state: g.state, text: markText(g.ns) };
  });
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
export function drawMarks(
  ctx: CanvasRenderingContext2D,
  marks: readonly PlacedMark[],
  bounds?: MarkBounds,
): string {
  const groups = groupMarks(
    marks.filter((mk) => mk.state !== 'after'),
    bounds,
  );
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  for (const g of groups) {
    const inset = markHalfWidth(g.text) - MARK_R;
    ctx.beginPath();
    ctx.arc(g.x + inset, g.y, MARK_R, -Math.PI / 2, Math.PI / 2);
    ctx.arc(g.x - inset, g.y, MARK_R, Math.PI / 2, (3 * Math.PI) / 2);
    ctx.closePath();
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

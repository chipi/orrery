import * as m from '$lib/paraglide/messages';
import type { WallRowState } from '$lib/fly/capcom';

/**
 * The CAPCOM wall's flight map: numbered event marks, shared with the plan view
 * (`drawPlanView`, for the Sun and Earth-Moon flights), and the local drawings of the flights the
 * plan view does not define (4.1): Earth orbit, suborbital, and the transfers to L1 and L2.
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

export type LocalMapKind = 'earth-orbit' | 'suborbital' | 'l1-transfer' | 'l2-transfer';

export interface LocalMapInput {
  kind: LocalMapKind;
  metDays: number;
  filmDays: number;
  /** The events, with their MET; placed along the drawn path by time. */
  marks: readonly (MapMark & { metDays: number })[];
}

const SKY = '#04040c';
const RING = 'rgba(220,228,240,0.22)';
const FLOWN = '#7fbfff';
const PLANNED = 'rgba(127,191,255,0.45)';
const CRAFT = '#ff3a4c';
const LABEL_FONT = '11px "JetBrains Mono", ui-monospace, monospace';
const LABEL = 'rgba(200,214,232,0.8)';

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function craft(ctx: CanvasRenderingContext2D, x: number, y: number) {
  disc(ctx, x, y, 9, 'rgba(255,58,76,0.3)');
  disc(ctx, x, y, 4, CRAFT);
}

/** A path as a function of t in [0, 1]; flown up to `now`, dashed after. */
function path(ctx: CanvasRenderingContext2D, at: (t: number) => [number, number], now: number) {
  const N = 96;
  const split = Math.round(Math.max(0, Math.min(1, now)) * N);
  ctx.lineWidth = 1.8;
  if (split > 0) {
    ctx.beginPath();
    for (let i = 0; i <= split; i++) ctx[i ? 'lineTo' : 'moveTo'](...at(i / N));
    ctx.setLineDash([]);
    ctx.strokeStyle = FLOWN;
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = split; i <= N; i++) ctx[i > split ? 'lineTo' : 'moveTo'](...at(i / N));
  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = PLANNED;
  ctx.stroke();
  ctx.setLineDash([]);
}

/**
 * Earth orbit: Earth, the orbit ring, the craft at its place in the current revolution. The
 * events are not placed: a flight of many revolutions has no single spot for one, and the plan
 * list carries them. Suborbital: the arc from the pad to the splash, events along it by time.
 * L1 / L2: Earth, the Moon's orbit, the Lagrange point (1.5 million km, about four Moon
 * distances, sunward for L1, away from the Sun for L2) and the transfer to it, not to scale.
 */
export function drawLocalMap(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: LocalMapInput,
): { marks2d: string } {
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, W, H);
  ctx.font = LABEL_FONT;
  ctx.textBaseline = 'alphabetic';
  const progress = input.filmDays > 0 ? input.metDays / input.filmDays : 0;
  const placed: PlacedMark[] = [];

  if (input.kind === 'earth-orbit') {
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W, H) * 0.34;
    disc(ctx, cx, cy, R * 0.55, '#2a5d8a');
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = PLANNED;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = LABEL;
    ctx.textAlign = 'center';
    ctx.fillText(m.nav_earth(), cx, cy + 4);
    // A low-orbit revolution of 90 minutes, so the craft circles as MET runs: a sketch, not the orbit.
    const a = -Math.PI / 2 + ((input.metDays * 1440) / 90) * Math.PI * 2;
    craft(ctx, cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    return { marks2d: '' };
  }

  if (input.kind === 'suborbital') {
    const x0 = W * 0.12;
    const x1 = W * 0.88;
    const base = H * 0.78;
    const top = H * 0.2;
    ctx.beginPath();
    ctx.moveTo(W * 0.04, base);
    ctx.lineTo(W * 0.96, base);
    ctx.strokeStyle = RING;
    ctx.lineWidth = 1;
    ctx.stroke();
    const at = (t: number): [number, number] => [
      x0 + (x1 - x0) * t,
      base - (base - top) * 4 * t * (1 - t),
    ];
    path(ctx, at, progress);
    for (const mk of input.marks) {
      const [x, y] = at(input.filmDays > 0 ? Math.min(1, mk.metDays / input.filmDays) : 0);
      placed.push({ ...mk, x, y });
    }
    const [sx, sy] = at(Math.min(1, progress));
    craft(ctx, sx, sy);
    return { marks2d: drawMarks(ctx, placed) };
  }

  // L1 / L2: the Sun is off the left edge for L2 (the point is to the right), off the right for L1.
  const toRight = input.kind === 'l2-transfer';
  const ex = toRight ? W * 0.2 : W * 0.8;
  const cy = H * 0.55;
  const span = W * 0.6;
  const moonR = span / 4;
  const lx = toRight ? ex + span : ex - span;
  ctx.beginPath();
  ctx.arc(ex, cy, moonR, 0, Math.PI * 2);
  ctx.strokeStyle = RING;
  ctx.lineWidth = 1;
  ctx.stroke();
  disc(ctx, ex, cy, 6, '#4b9cd3');
  ctx.fillStyle = LABEL;
  ctx.textAlign = 'center';
  ctx.fillText(m.nav_earth(), ex, cy + 20);
  ctx.fillText(toRight ? 'L2' : 'L1', lx, cy + 26);
  ctx.beginPath();
  ctx.ellipse(lx, cy, 10, 16, 0, 0, Math.PI * 2);
  ctx.strokeStyle = RING;
  ctx.stroke();
  // A curve out to the point, placed by the share of the film flown: a sketch, not the path.
  const at = (t: number): [number, number] => [
    ex + (lx - ex) * t,
    cy - Math.sin(t * Math.PI) * H * 0.22,
  ];
  path(ctx, at, progress);
  for (const mk of input.marks) {
    const [x, y] = at(input.filmDays > 0 ? Math.min(1, mk.metDays / input.filmDays) : 0);
    placed.push({ ...mk, x, y });
  }
  const [sx, sy] = at(Math.min(1, progress));
  craft(ctx, sx, sy);
  return { marks2d: drawMarks(ctx, placed) };
}

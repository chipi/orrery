/**
 * Axis kit for the resolution-independent figures: a horizontal or vertical axis with
 * `niceTicks`, unit-bearing locale-formatted tick labels at the 11 px floor, and the room the
 * layout must reserve for them (`AXIS_X_H` / `AXIS_Y_W`), so a plot never collides with its
 * labels. Charts are not mirrored in RTL: the canvas draws left-to-right whatever the page does.
 */
import { niceTicks, type FigureRoles } from './figure-style';
import { fmtNumber } from './figure-format';
import { sceneFont } from './hero-canvas';

/** Height a bottom axis needs: tick (5) + gap (3) + label (11) + descender room. */
export const AXIS_X_H = 24;
/** Width a left axis needs for ~5-char tick labels. */
export const AXIS_Y_W = 40;

export interface AxisOpts {
  min: number;
  max: number;
  scale?: 'linear' | 'log';
  locale: string;
  roles: FigureRoles;
  /** Draw a faint gridline across the plot for each tick, `span` px long. */
  gridSpan?: number;
  /** Right edge (CSS px) the end label must not cross. */
  clipRight?: number;
  /** Explicit tick values (a log axis of 1, 2, 5, 10 ...); default `niceTicks`. */
  ticks?: number[];
  /** A unit suffix appended to the LAST tick label only ("km/s"). */
  unit?: string;
}

/** Map a data value onto [0, length] along an axis. */
export function axisPos(v: number, min: number, max: number, length: number, log = false): number {
  if (log) {
    const lo = Math.log10(Math.max(min, 1e-10));
    const hi = Math.log10(Math.max(max, 1e-10));
    return ((Math.log10(Math.max(v, 1e-10)) - lo) / (hi - lo)) * length;
  }
  return max === min ? 0 : ((v - min) / (max - min)) * length;
}

/** A bottom axis from (x0, y) to (x0 + length, y). Returns the y just below its labels. */
export function drawXAxis(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  length: number,
  o: AxisOpts,
): number {
  const log = o.scale === 'log';
  const ticks = o.ticks ?? niceTicks(o.min, o.max, o.scale, Math.max(2, Math.floor(length / 70)));
  ctx.save();
  ctx.strokeStyle = o.roles.axis;
  ctx.fillStyle = o.roles.textDim;
  ctx.lineWidth = 1;
  ctx.font = sceneFont(11);
  ctx.textAlign = 'center';
  ctx.beginPath();
  ctx.moveTo(x0, y + 0.5);
  ctx.lineTo(x0 + length, y + 0.5);
  ctx.stroke();
  ticks.forEach((v, i) => {
    if (v < o.min || v > o.max) return;
    const x = x0 + axisPos(v, o.min, o.max, length, log);
    if (o.gridSpan) {
      ctx.strokeStyle = o.roles.grid;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - o.gridSpan);
      ctx.stroke();
      ctx.strokeStyle = o.roles.axis;
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 5);
    ctx.stroke();
    const text = fmtNumber(v, o.locale) + (o.unit && i === ticks.length - 1 ? ` ${o.unit}` : '');
    // keep the end labels inside the canvas
    const half = ctx.measureText(text).width / 2;
    const cx = Math.min(Math.max(x, half + 2), (o.clipRight ?? Infinity) - half);
    ctx.fillText(text, cx, y + 5 + 3 + 11);
  });
  ctx.restore();
  return y + AXIS_X_H;
}

/** A left axis from (x, y0) down to (x, y0 + length), values rising upward. Ticks label to its left. */
export function drawYAxis(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  length: number,
  o: AxisOpts & { gridSpanX?: number },
): void {
  const log = o.scale === 'log';
  const ticks = o.ticks ?? niceTicks(o.min, o.max, o.scale, Math.max(2, Math.floor(length / 40)));
  ctx.save();
  ctx.strokeStyle = o.roles.axis;
  ctx.fillStyle = o.roles.textDim;
  ctx.lineWidth = 1;
  ctx.font = sceneFont(11);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.beginPath();
  ctx.moveTo(x - 0.5, y0);
  ctx.lineTo(x - 0.5, y0 + length);
  ctx.stroke();
  for (const v of ticks) {
    if (v < o.min || v > o.max) continue;
    const y = y0 + length - axisPos(v, o.min, o.max, length, log);
    if (o.gridSpanX) {
      ctx.strokeStyle = o.roles.grid;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + o.gridSpanX, y);
      ctx.stroke();
      ctx.strokeStyle = o.roles.axis;
    }
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillText(fmtNumber(v, o.locale), x - 7, Math.max(6, y));
  }
  ctx.restore();
}

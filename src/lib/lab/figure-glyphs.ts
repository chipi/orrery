/**
 * Glyph library v1 for the Lab figures: vector rocket, capsule, Earth, Moon and Sun, drawn with
 * plain canvas paths in CSS px (no raster, no dependency). The rocket and capsule are the
 * FlightMap spacecraft icons ('stack-full', 'burn-stage', 'capsule-entry', flight-maps.ts
 * IconKind) re-proportioned into one unit shape each and scaled by `size`, so a figure and the
 * goal's flight map show the same craft. Every glyph is centred on (cx, cy); `size` is its
 * height (rocket, capsule) or radius (bodies).
 */
import { heroGlow } from './hero-canvas';
import { rgbOf } from './figure-style';

export interface GlyphColors {
  /** hull stroke + fills */
  ink: string;
  /** flame / plume */
  warm: string;
}

/** A launch vehicle pointing up: nose, three stacked stages, fins; `flame` in 0..1 under the tail. */
export function drawRocket(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  c: GlyphColors,
  flame = 0,
): void {
  const h = size;
  const top = cy - h / 2;
  const w = h * 0.2; // widest stage
  const bottom = cy + h / 2;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.25, h * 0.016);
  ctx.strokeStyle = c.ink;
  ctx.fillStyle = 'rgba(11,15,28,0.92)';

  // nose cone
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.quadraticCurveTo(cx + w * 0.42, top + h * 0.09, cx + w * 0.42, top + h * 0.16);
  ctx.lineTo(cx - w * 0.42, top + h * 0.16);
  ctx.quadraticCurveTo(cx - w * 0.42, top + h * 0.09, cx, top);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // three stage bodies stepping wider
  const rows: [number, number, number][] = [
    [0.16, 0.4, 0.42],
    [0.4, 0.66, 0.5],
    [0.66, 0.9, 0.58],
  ];
  for (const [a, b, half] of rows) {
    ctx.beginPath();
    ctx.rect(cx - w * half, top + h * a, w * half * 2, h * (b - a));
    ctx.fill();
    ctx.stroke();
  }
  // fins
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * w * 0.58, top + h * 0.7);
    ctx.lineTo(cx + s * w * 1.05, top + h * 0.92);
    ctx.lineTo(cx + s * w * 0.58, top + h * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // engine bell
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.22, top + h * 0.9);
  ctx.lineTo(cx + w * 0.22, top + h * 0.9);
  ctx.lineTo(cx + w * 0.32, bottom);
  ctx.lineTo(cx - w * 0.32, bottom);
  ctx.closePath();
  ctx.stroke();
  if (flame > 0.02) {
    const fh = h * 0.42 * Math.min(1, flame);
    const g = ctx.createLinearGradient(0, bottom, 0, bottom + fh);
    g.addColorStop(0, `rgba(${rgbOf(c.warm)},0.95)`);
    g.addColorStop(1, `rgba(${rgbOf(c.warm)},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.32, bottom);
    ctx.lineTo(cx + w * 0.32, bottom);
    ctx.lineTo(cx, bottom + fh);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A blunt crew capsule, heat shield down; `plume` in 0..1 draws entry plasma behind it. */
export function drawCapsule(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  c: GlyphColors,
  plume = 0,
): void {
  const h = size;
  const w = h * 0.9;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.25, h * 0.03);
  if (plume > 0.02) {
    const g = ctx.createLinearGradient(0, cy, 0, cy - h * 1.2 * plume);
    g.addColorStop(0, `rgba(${rgbOf(c.warm)},0.8)`);
    g.addColorStop(1, `rgba(${rgbOf(c.warm)},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, cy - h * 0.1);
    ctx.lineTo(cx + w * 0.5, cy - h * 0.1);
    ctx.lineTo(cx, cy - h * 1.2 * plume);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = c.ink;
  ctx.fillStyle = 'rgba(11,15,28,0.92)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, cy + h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy + h * 0.5);
  ctx.lineTo(cx + w * 0.26, cy - h * 0.38);
  ctx.quadraticCurveTo(cx, cy - h * 0.54, cx - w * 0.26, cy - h * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // window + heat-shield rim
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.05, h * 0.09, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(2, h * 0.07);
  ctx.strokeStyle = c.warm;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, cy + h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy + h * 0.5);
  ctx.stroke();
  ctx.restore();
}

/** Earth: ocean disc, a few baked continents, a day-side highlight and an atmosphere rim. */
export function drawEarth(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  heroGlow(ctx, cx, cy, r * 1.35, '110,170,255', 0.28);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const ocean = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r * 1.05);
  ocean.addColorStop(0, '#3f86c6');
  ocean.addColorStop(0.7, '#1b4a86');
  ocean.addColorStop(1, '#0a1c3d');
  ctx.fillStyle = ocean;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(86,148,98,0.9)';
  const blob = (dx: number, dy: number, rx: number, ry: number, rot: number): void => {
    ctx.beginPath();
    ctx.ellipse(cx + dx * r, cy + dy * r, rx * r, ry * r, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(-0.25, -0.2, 0.28, 0.17, -0.5);
  blob(-0.1, 0.18, 0.12, 0.26, 0.2);
  blob(0.42, -0.05, 0.14, 0.28, 0.35);
  blob(0.1, -0.62, 0.2, 0.08, 0);
  // night side
  const shade = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  shade.addColorStop(0.45, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,8,0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,190,255,0.55)';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Moon: a grey sphere with baked maria and craters. `litFrom` is the sun direction in radians
 * (0 = lit from the right); omit for a fully lit disc. The terminator here is a soft shade, not
 * the exact lune (MoonPhaseCanvas draws the exact lune over a Moon glyph).
 */
export function drawMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  litFrom?: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const base = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r * 1.1);
  base.addColorStop(0, '#e6e6e0');
  base.addColorStop(0.7, '#b4b6bd');
  base.addColorStop(1, '#6f7380');
  ctx.fillStyle = base;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(88,92,108,0.55)';
  const sea = (dx: number, dy: number, rx: number, ry: number, rot: number): void => {
    ctx.beginPath();
    ctx.ellipse(cx + dx * r, cy + dy * r, rx * r, ry * r, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  sea(-0.28, -0.25, 0.26, 0.2, 0.4); // Imbrium
  sea(0.14, -0.3, 0.18, 0.15, 0); // Serenitatis
  sea(0.38, -0.02, 0.15, 0.13, 0.3); // Tranquillitatis
  sea(-0.45, 0.12, 0.3, 0.24, 0.1); // Oceanus Procellarum
  sea(0.0, 0.48, 0.2, 0.1, 0); // Nubium
  ctx.strokeStyle = 'rgba(70,74,90,0.5)';
  ctx.lineWidth = Math.max(0.75, r * 0.018);
  for (const [dx, dy, cr] of [
    [0.1, 0.62, 0.09],
    [-0.55, -0.35, 0.07],
    [0.58, 0.3, 0.08],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy + dy * r, cr * r, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (litFrom !== undefined) {
    const lx = Math.cos(litFrom);
    const ly = -Math.sin(litFrom);
    const g = ctx.createLinearGradient(cx + lx * r, cy + ly * r, cx - lx * r, cy - ly * r);
    g.addColorStop(0.35, 'rgba(4,4,12,0)');
    g.addColorStop(0.85, 'rgba(4,4,12,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
}

/** Sun: a layered glow around a white-hot disc. */
export function drawSun(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  heroGlow(ctx, cx, cy, r * 4, '255,200,80', 0.4);
  heroGlow(ctx, cx, cy, r * 2, '255,230,150', 0.55);
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, '#fffbe6');
  g.addColorStop(0.7, '#ffd36a');
  g.addColorStop(1, '#ff9d2e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

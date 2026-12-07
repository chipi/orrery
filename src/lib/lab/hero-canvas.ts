/**
 * Shared chrome for the Lab's canvas "hero" figures (v0.9 renderer phase 2). Each hero
 * (transfer-ellipse, moon-phase, force-diagram, dv-waterfall) is a thin Svelte component
 * that owns its data drawing; this module owns everything they share — the fixed geometry,
 * the lit bench background + vignette, the always-visible honesty line, the smoothstep, and
 * the reduced-motion-aware draw-in loop. Pure canvas 2D; no Svelte, no DOM lookups.
 */
import { createAnimateLoop, type AnimateLoop } from '$lib/three/animate-loop';

export const HERO_W = 480;
export const HERO_H = 320;
export const HERO_DPR = 2; // fixed internal upscale — crisp at the notebook's figure widths

/** Cubic smoothstep, for eased draw-ins. */
export const smooth = (x: number): number => x * x * (3 - 2 * x);

/** Does the user prefer reduced motion? (SSR-safe.) */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** The lit lab-bench background — a dark radial so the centre feels lit. */
export function heroBackground(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const bg = ctx.createRadialGradient(cx * 0.86, cy * 0.8, 20, cx, cy, HERO_W * 0.7);
  bg.addColorStop(0, '#0b0f1c');
  bg.addColorStop(0.55, '#070810');
  bg.addColorStop(1, '#030307');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, HERO_W, HERO_H);
}

/** Edge vignette — drawn over the figure, under the honesty line. */
export function heroVignette(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const vig = ctx.createRadialGradient(cx, cy, HERO_H * 0.36, cx, cy, HERO_H * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, HERO_W, HERO_H);
}

/** An additive radial glow blob (Sun, planet, mark) — uses 'lighter' compositing. */
export function heroGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: string,
  peak = 0.5,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${peak})`);
  g.addColorStop(0.5, `rgba(${rgb},${peak * 0.28})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The always-visible trust line — provenance + assumptions, bottom-left. */
export function drawHonestyLine(
  ctx: CanvasRenderingContext2D,
  provenanceText: string,
  assumptionsText: string,
): void {
  // Shared chrome drawn after arbitrary body drawing — reset text state defensively so the
  // trust line renders identically across every hero (a body draw may have left 'middle').
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "7px 'Space Mono', monospace";
  ctx.fillStyle = 'rgba(136,159,231,0.6)'; // a3-keep: Lab figure art, palette review at the end
  ctx.fillText(provenanceText, 8, HERO_H - 16);
  if (assumptionsText) {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillText(assumptionsText, 8, HERO_H - 6);
  }
}

/**
 * Run a smoothstep draw-in of `draw(progress)` over `duration` seconds, or draw the final
 * frame instantly when reduced motion / already-animated. Returns a cleanup fn for $effect.
 * `draw` receives eased progress in [0,1].
 */
export function heroDrawIn(
  ctx: CanvasRenderingContext2D,
  draw: (progress: number) => void,
  opts: { duration?: number; animate: boolean } = { animate: true },
): () => void {
  ctx.setTransform(HERO_DPR, 0, 0, HERO_DPR, 0, 0);
  if (!opts.animate || prefersReducedMotion()) {
    draw(1);
    return () => {};
  }
  const duration = opts.duration ?? 1.25;
  let elapsedT = 0;
  const loop: AnimateLoop = createAnimateLoop({
    onFrame: ({ dt }) => {
      elapsedT += dt;
      const p = Math.min(1, elapsedT / duration);
      draw(smooth(p));
      if (p >= 1) loop.stop();
    },
  });
  loop.start();
  return () => loop.cleanup();
}

// ─── Resolution-independent scenes (v0.9.13 Phase 1) ───────────────────────────────────────
// The fixed 480x320 bitmap above scales to the column, so a 7 px label renders at ~4.5 px on a
// phone. A *scene* instead sizes its backing store to the element's CSS box (DPR capped at 2) and
// hands `draw` the CSS-px size, so geometry is laid out per size by a `layout(w, h)` and a
// font is a real CSS px with an 11 px floor. Converted canvases draw no honesty line (the
// FigureFrame's DOM footer carries it) and no ground or vignette (FigureFrame paints both in CSS).

export const DPR_CAP = 2;
/** The type floor (tokens.css --size-label). Canvas text under it is a defect, not a choice. */
export const FONT_FLOOR = 11;
export const MONO = "'Space Mono', monospace";

/** A font size in CSS px, never under the floor. */
export const fs = (px: number): number => Math.max(FONT_FLOOR, px);
/** A canvas `font` string at CSS-px size `px` (floored). */
export const sceneFont = (px: number, weight?: number | string): string =>
  `${weight ? `${weight} ` : ''}${fs(px)}px ${MONO}`;

export interface SceneSize {
  /** CSS px */
  w: number;
  h: number;
  dpr: number;
}

/** Backing-store scale for a device ratio: capped, never under 1. */
export const sceneDpr = (devicePixelRatio: number): number =>
  Math.min(DPR_CAP, Math.max(1, devicePixelRatio || 1));

/** One rAF pump for every figure on the page: it runs only while some task wants frames. */
type SceneTask = (dt: number) => boolean; // return false when finished
const sceneTasks = new Set<SceneTask>();
let sceneLoop: AnimateLoop | null = null;

function runSceneTask(task: SceneTask): () => void {
  sceneTasks.add(task);
  if (!sceneLoop) {
    sceneLoop = createAnimateLoop({
      // createAnimateLoop pauses on document.hidden and resumes when the tab is shown.
      onFrame: ({ dt }) => {
        for (const run of [...sceneTasks]) if (!run(dt)) sceneTasks.delete(run);
        if (sceneTasks.size === 0) sceneLoop?.stop();
      },
    });
  }
  sceneLoop.start();
  return () => {
    sceneTasks.delete(task);
    if (sceneTasks.size === 0) sceneLoop?.stop();
  };
}

export interface Scene {
  /** Redraw now at the current draw-in progress. */
  redraw(): void;
  /**
   * Run `step(dt seconds)` each frame while the figure is on screen and the tab visible, until it
   * returns false. Under reduced motion the step is never scheduled: the caller snaps instead.
   */
  animate(step: (dt: number) => boolean): void;
  destroy(): void;
}

export interface SceneOptions {
  draw: (ctx: CanvasRenderingContext2D, size: SceneSize, progress: number) => void;
  /** Play the first-mount draw-in (once per component). */
  drawIn: boolean;
  duration?: number;
  /** Called after a resize with the new CSS size, so DOM overlays can follow the layout. */
  onSize?: (size: SceneSize) => void;
}

/**
 * Mount a resolution-independent scene on a canvas whose CSS box is sized by the page
 * (width:100% + aspect-ratio). Observes its size, caps DPR at 2, pauses off-screen via
 * IntersectionObserver and while the tab is hidden, and draws its final frame straight away
 * under reduced motion. Returns the handle; call `destroy()` from the effect cleanup.
 */
export function mountScene(canvas: HTMLCanvasElement, opts: SceneOptions): Scene | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const size: SceneSize = { w: 0, h: 0, dpr: 1 };
  const reduced = prefersReducedMotion();
  let progress = opts.drawIn && !reduced ? 0 : 1;
  let visible = typeof IntersectionObserver === 'undefined'; // no IO → assume on screen
  let stopTick: (() => void) | null = null;
  const steps = new Set<(dt: number) => boolean>();

  const tick: SceneTask = (dt) => {
    for (const step of [...steps]) if (!step(dt)) steps.delete(step);
    const keep = steps.size > 0 && visible;
    if (!keep) stopTick = null; // the pump drops a task that returns false; forget its handle
    return keep;
  };
  const sync = (): void => {
    const want = visible && steps.size > 0;
    if (want && !stopTick) stopTick = runSceneTask(tick);
    else if (!want && stopTick) {
      stopTick();
      stopTick = null;
    }
  };

  // Off screen, a data change only marks the canvas stale; it is redrawn the moment it scrolls in.
  // A notebook edit otherwise repaints every figure on the page, on screen or not.
  let drawn = false;
  let stale = false;
  const redraw = (): void => {
    if (size.w < 1 || size.h < 1) return;
    if (drawn && !visible) {
      stale = true;
      return;
    }
    drawn = true;
    stale = false;
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.save();
    ctx.direction = 'ltr'; // charts stay LTR in RTL locales
    ctx.textBaseline = 'alphabetic';
    ctx.clearRect(0, 0, size.w, size.h); // the frame paints ground + vignette in CSS
    opts.draw(ctx, size, smooth(progress));
    ctx.restore();
  };

  if (progress < 1) {
    const duration = opts.duration ?? 0.9;
    steps.add((dt) => {
      progress = Math.min(1, progress + dt / duration);
      redraw();
      return progress < 1;
    });
  }

  const measure = (): void => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = sceneDpr(window.devicePixelRatio);
    if (w === size.w && h === size.h && dpr === size.dpr) return;
    size.w = w;
    size.h = h;
    size.dpr = dpr;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    opts.onSize?.({ ...size });
    redraw();
  };

  const ro = new ResizeObserver(measure);
  ro.observe(canvas);
  const io =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          visible = entries.some((e) => e.isIntersecting);
          if (visible && stale) redraw();
          sync();
        });
  io?.observe(canvas);
  measure();
  sync();

  return {
    redraw,
    animate(step) {
      if (reduced) return;
      steps.add(step);
      sync();
    },
    destroy() {
      ro.disconnect();
      io?.disconnect();
      stopTick?.();
      stopTick = null;
      steps.clear();
    },
  };
}

/** Shorten `text` with an ellipsis so it measures at most `maxW` px in the context's current font. */
export function fitLabel(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${text.slice(0, lo)}…` : '…';
}

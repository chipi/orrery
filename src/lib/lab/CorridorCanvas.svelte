<!--
  CorridorCanvas: the re-entry corridor (lab-visuals proposals v2 §2.5). Left, the way in: the
  ground, the entry interface and the model's capture floor, and three paths from one entry point,
  each the vacuum conic the kernel uses (the chosen angle, the shallowest that is captured, the
  steepest within the g limit), height exaggerated by a stated factor. A captured path ends where
  it crosses the floor; a path that stays above it skips back out. Right, the same limits on an
  angle axis: too shallow (skips out) and too steep (over the g limit) hatched, the corridor
  between them, or the limits crossing (no ballistic corridor); the chosen angle as a pointer; on
  Earth, Apollo 11 (R3) and Artemis I (R11) above, which flew with lift. A slider sets the angle.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';
  import { drawCapsule } from './figure-glyphs';

  type EC = Extract<FigureSpec, { kind: 'entry-corridor' }>;
  type Props = {
    figure: EC;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
    onInput?: (key: string, value: number | string) => void;
    lockedKeys?: string[];
  };
  let {
    figure,
    t,
    ariaLabelKey,
    hideAssumptions = false,
    onInput,
    lockedKeys = [],
  }: Props = $props();

  const locale = getLocale();
  const deg = (v: number): string => `${fmtNumber(v, locale)}°`;
  const open = $derived(figure.gLimitBoundaryDeg > figure.skipBoundaryDeg);
  const axisMax = $derived(
    Math.min(
      90,
      Math.max(
        10,
        Math.ceil(
          1.25 *
            Math.max(
              figure.skipBoundaryDeg,
              figure.gLimitBoundaryDeg,
              figure.entryDeg,
              ...(figure.reference ?? []).map((r) => r.angleDeg),
            ),
        ),
      ),
    ),
  );

  const canDrag = $derived(
    !!(onInput && figure.drag && !lockedKeys.includes(figure.drag.inputKey)),
  );
  function slide(e: Event): void {
    if (!canDrag || !figure.drag) return;
    onInput!(figure.drag.inputKey, Number((e.currentTarget as HTMLInputElement).value));
  }

  // The angle pointer drags along the bar: it follows the pointer and the angle is set on release
  // (one solve, as with the slider, which stays the keyboard path).
  let bar = $state({ x: 0, w: 0, y: 0, h: 0 });
  let dragDeg = $state<number | null>(null);
  const shownDeg = $derived(dragDeg ?? figure.entryDeg);
  function degAt(e: PointerEvent): number {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const v = ((e.clientX - rect.left) / rect.width) * axisMax;
    return Math.min(axisMax, Math.max(0.5, Math.round(v * 10) / 10));
  }
  function barDown(e: PointerEvent): void {
    if (!canDrag) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragDeg = degAt(e);
    e.preventDefault();
  }
  function barMove(e: PointerEvent): void {
    if (dragDeg === null) return;
    dragDeg = degAt(e);
  }
  function barUp(): void {
    if (dragDeg === null || !figure.drag) return;
    const v = dragDeg;
    dragDeg = null;
    if (v !== figure.entryDeg) onInput!(figure.drag.inputKey, v);
  }

  const title = $derived(t('lab.fig.corridor-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.scale-corridor'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...[
        ...new Set([
          ...(figure.reference ?? []).map((c) => c.source),
          ...(figure.entryAltSource ? [figure.entryAltSource] : []),
        ]),
      ].map((src) => t('lab.fig.reference', { source: REF_SOURCES[src].title })),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.f.corridor.angle'), value: ltr(deg(figure.entryDeg)) },
    {
      label: t('lab.f.corridor.decel'),
      value: ltr(`${fmtNumber(figure.peakGeeAtEntry, locale)} g`),
    },
    {
      // a perigee inside the planet is the vacuum conic run through it: say so, not "-4,787 km"
      label: t('lab.f.corridor.perigee'),
      value:
        figure.perigeeAltKm < 0
          ? t('lab.fig.perigee-below')
          : ltr(`${fmtNumber(figure.perigeeAltKm, locale)} km`),
    },
    open
      ? {
          label: t('lab.f.corridor.width'),
          value: ltr(deg(figure.gLimitBoundaryDeg - figure.skipBoundaryDeg)),
        }
      : { label: t('lab.f.corridor.width'), value: t('lab.fig.no-corridor') },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          ...readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`),
          `${t('lab.fig.skips-out')} < ${deg(figure.skipBoundaryDeg)}`,
          `${t('lab.fig.over-g')} > ${deg(figure.gLimitBoundaryDeg)}`,
        ].join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(1.7);
  type Box = { x: number; y: number; w: number; h: number };

  function tag(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    align: 'left' | 'right' | 'center' = 'left',
  ): void {
    const w = ctx.measureText(text).width + 6;
    const bx = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
    ctx.fillRect(bx, y - 8, w, 16);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 3, y);
  }

  function hatch(ctx: CanvasRenderingContext2D, b: Box, color: string): void {
    if (b.w <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    ctx.fillStyle = `rgba(${rgbOf(color)},0.12)`;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = `rgba(${rgbOf(color)},0.5)`;
    ctx.lineWidth = 1;
    for (let k = -b.h; k < b.w + b.h; k += 7) {
      ctx.beginPath();
      ctx.moveTo(b.x + k, b.y + b.h);
      ctx.lineTo(b.x + k + b.h, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function geometry(
    ctx: CanvasRenderingContext2D,
    b: Box,
    r: ReturnType<typeof figureRoles>,
  ): void {
    const P = figure.paths!;
    const ei = figure.entryAltKm ?? 122;
    const floor = figure.captureAltKm ?? 60;
    const ends = [P.chosen, P.skip, P.gLimit].map((p) => p[p.length - 1][0]);
    // downrange shown: enough for the captured paths and a stretch of any skip
    const xMax = Math.max(
      400,
      Math.min(
        Math.max(...ends),
        Math.max(
          ...ends.filter((x, i) => {
            const p = [P.chosen, P.skip, P.gLimit][i];
            return p[p.length - 1][1] <= floor + 1e-6;
          }),
          300,
        ) * 1.8,
      ),
    );
    const inner = { x: b.x + 10, y: b.y + 30, w: b.w - 20, h: b.h - 52 };
    if (inner.w <= 0 || inner.h <= 0) return;
    const sx = inner.w / xMax;
    const sy = inner.h / (ei * 1.15);
    const X = (x: number): number => inner.x + x * sx;
    const Y = (a: number): number => inner.y + inner.h - a * sy;

    // the ground and the two altitudes
    ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.18)`;
    ctx.fillRect(inner.x, Y(0), inner.w, 4);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    for (const a of [ei, floor]) {
      ctx.beginPath();
      ctx.moveTo(inner.x, Y(a));
      ctx.lineTo(inner.x + inner.w, Y(a));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = sceneFont(11);
    // A level's label, right-aligned; wider than the plot, its "(a model setting)" part takes a
    // second line, stacked away from the line it labels (up above it, down below it).
    const levelTag = (text: string, y: number, away: -1 | 1): void => {
      const cut = Math.max(text.lastIndexOf(' ('), text.lastIndexOf('（'));
      const lines =
        ctx.measureText(text).width + 6 > inner.w && cut > 0
          ? [text.slice(0, cut), text.slice(cut).trim()]
          : [text];
      const ordered = away < 0 ? [...lines].reverse() : lines;
      ordered.forEach((line, i) =>
        tag(ctx, line, inner.x + inner.w, y + away * i * 16, r.textDim, 'right'),
      );
    };
    levelTag(
      figure.entryAltSource
        ? `${t('lab.fig.entry-interface')} ${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(ei)} km`
        : `${t('lab.fig.entry-interface-model')} ${fmtNumber(ei, locale)} km`,
      Y(ei) - 10,
      -1,
    );
    levelTag(`${t('lab.fig.capture-floor')} ${fmtNumber(floor, locale)} km`, Y(floor) + 11, 1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(inner.x, b.y, inner.w, b.h);
    ctx.clip();
    const line = (p: [number, number][], color: string, width: number, dash: number[]): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      p.forEach(([x, a], i) => (i === 0 ? ctx.moveTo(X(x), Y(a)) : ctx.lineTo(X(x), Y(a))));
      ctx.stroke();
      ctx.setLineDash([]);
      const [ex, ea] = p[p.length - 1];
      if (ea <= floor + 1e-6) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(X(ex), Y(ea), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    line(P.skip, r.danger, 1.5, [6, 4]);
    line(P.gLimit, r.warm, 1.5, [6, 4]);
    line(P.chosen, r.input, 2.5, []);
    ctx.restore();
    // the capsule just past the entry interface, heat shield first along the chosen path (as
    // drawn, so as steep as the height exaggeration makes it)
    if (P.chosen.length > 1) {
      const [x0, a0] = P.chosen[0];
      const [x1, a1] = P.chosen[1];
      const dx = X(x1) - X(x0);
      const dy = Y(a1) - Y(a0);
      const len = Math.hypot(dx, dy) || 1;
      const cx = X(x0) + (dx / len) * 14;
      const cy = Y(a0) + (dy / len) * 14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
      drawCapsule(ctx, 0, 0, 15, { ink: r.text, warm: r.warm }, 0.6);
      ctx.restore();
    }
    // the chosen angle, under the capsule where the paths start (the interface's
    // own label sits at the right end of its line)
    tag(ctx, deg(figure.entryDeg), inner.x + 2, Y(ei) + 34, r.input);
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    const n = sy / sx;
    const nTxt = n >= 10 ? Math.round(n / 10) * 10 : Math.round(n);
    ctx.fillText(t('lab.fig.height-x', { n: fmtNumber(nTxt, locale) }), inner.x, b.y + b.h - 4);
  }

  /**
   * The corridor on an angle axis, laid out top to bottom: the flown entries (a legend line each),
   * their diamonds and the chosen-angle pointer on one row, the bar, the two limits, the verdict
   * when the limits cross, the axis and its title. Every label stays inside the panel.
   */
  function corridor(
    ctx: CanvasRenderingContext2D,
    b: Box,
    r: ReturnType<typeof figureRoles>,
  ): void {
    const inner = { x: b.x + 14, y: b.y + 30, w: b.w - 28, h: b.h - 40 };
    if (inner.w <= 0 || inner.h <= 0) return;
    const X = (d: number): number => inner.x + (Math.min(d, axisMax) / axisMax) * inner.w;
    const fit = (text: string, x: number, y: number, color: string): void => {
      const w = ctx.measureText(text).width + 6;
      tag(
        ctx,
        text,
        Math.max(inner.x - 4, Math.min(x - w / 2, inner.x + inner.w + 4 - w)),
        y,
        color,
      );
    };
    ctx.font = sceneFont(11);
    const skip = figure.skipBoundaryDeg;
    const gl = figure.gLimitBoundaryDeg;
    let y = inner.y;

    const refs = figure.reference ?? [];
    if (refs.length > 0) {
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const heading = refs.every((ref) => ref.lifting)
        ? 'lab.fig.flown-with-lift'
        : 'lab.fig.flown-ballistic';
      ctx.fillText(t(heading), inner.x, y);
      y += 16;
      for (const ref of refs) {
        ctx.fillStyle = r.cool;
        ctx.fillText(`◇ ${t(ref.labelKey)} ${deg(ref.angleDeg)}`, inner.x, y);
        y += 16;
      }
    }
    // the diamonds and the pointer share the row above the bar
    const rowY = y + 6;
    ctx.strokeStyle = r.cool;
    ctx.lineWidth = 1.5;
    for (const ref of refs) {
      const x = X(ref.angleDeg);
      ctx.beginPath();
      ctx.moveTo(x, rowY - 5);
      ctx.lineTo(x + 5, rowY);
      ctx.lineTo(x, rowY + 5);
      ctx.lineTo(x - 5, rowY);
      ctx.closePath();
      ctx.stroke();
    }
    const barH = 24;
    const barY = rowY + 12 + barH / 2;
    const px = X(shownDeg);
    const top = barY - barH / 2 - 10;
    if (untrack(() => bar.x !== inner.x || bar.w !== inner.w || bar.y !== top))
      untrack(() => (bar = { x: inner.x, w: inner.w, y: top, h: barH + 10 }));
    ctx.fillStyle = r.input;
    ctx.beginPath();
    ctx.moveTo(px, barY - barH / 2 - 1);
    ctx.lineTo(px - 5, barY - barH / 2 - 9);
    ctx.lineTo(px + 5, barY - barH / 2 - 9);
    ctx.closePath();
    ctx.fill();

    hatch(ctx, { x: X(0), y: barY - barH / 2, w: X(skip) - X(0), h: barH }, r.danger);
    hatch(ctx, { x: X(gl), y: barY - barH / 2, w: X(axisMax) - X(gl), h: barH }, r.warm);
    if (open) {
      ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.35)`;
      ctx.fillRect(X(skip), barY - barH / 2, X(gl) - X(skip), barH);
      if (X(gl) - X(skip) > 70)
        tag(ctx, t('lab.fig.corridor-band'), (X(skip) + X(gl)) / 2, barY, r.text, 'center');
    }
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, barY - barH / 2);
    ctx.lineTo(px, barY + barH / 2);
    ctx.stroke();

    // the axis right under the bar
    const axY = barY + barH / 2;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.fillStyle = r.textDim;
    ctx.lineWidth = 1;
    const step = axisMax <= 12 ? 2 : axisMax <= 30 ? 5 : axisMax <= 60 ? 10 : 15;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let d = 0; d <= axisMax + 1e-9; d += step) {
      ctx.beginPath();
      ctx.moveTo(X(d), axY);
      ctx.lineTo(X(d), axY + 4);
      ctx.stroke();
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillText(`${fmtNumber(d, locale)}°`, X(d), axY + 6);
      ctx.restore();
    }
    // the axis title, on two lines at its bracket when one does not fit
    const title = t('lab.fig.angle-axis');
    const cut = title.search(/[(（]/);
    const lines =
      ctx.measureText(title).width > inner.w && cut > 0
        ? [title.slice(0, cut).trim(), title.slice(cut)]
        : [title];
    ctx.textAlign = 'left';
    y = axY + 22;
    for (const ln of lines) {
      ctx.fillText(ln, inner.x, y);
      y += 14;
    }
    // the limits and, when they cross, the verdict
    y += 10;
    fit(`${t('lab.fig.skips-out')} < ${deg(skip)}`, X(skip), y, r.danger);
    y += 18;
    fit(`${t('lab.fig.over-g')} > ${deg(gl)}`, X(gl), y, r.warm);
    if (!open) {
      y += 20;
      const v = t('lab.fig.no-corridor');
      const c = v.search(/[:：]/);
      const vl =
        ctx.measureText(v).width > inner.w && c > 0
          ? [v.slice(0, c + 1), v.slice(c + 1).trim()]
          : [v];
      for (const ln of vl) {
        fit(ln, inner.x + inner.w / 2, y, r.danger);
        y += 17;
      }
    }
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const want = w < 520 ? 0.62 : 1.75;
    if (want !== aspect) aspect = want;
    if (!figure.paths) return;
    if (progress < 1) ctx.globalAlpha = progress;
    const plotH = h - (canDrag ? 50 : 6);
    const wide = w >= 520;
    const left: Box = wide
      ? { x: 0, y: 0, w: w * 0.56, h: plotH }
      : { x: 0, y: 0, w, h: plotH * 0.42 };
    const right: Box = wide
      ? { x: w * 0.56, y: 0, w: w * 0.44, h: plotH }
      : { x: 0, y: plotH * 0.42, w, h: plotH * 0.58 };
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.12)`;
    ctx.beginPath();
    if (wide) {
      ctx.moveTo(right.x, 8);
      ctx.lineTo(right.x, plotH - 8);
    } else {
      ctx.moveTo(8, right.y);
      ctx.lineTo(w - 8, right.y);
    }
    ctx.stroke();
    geometry(ctx, left, r);
    corridor(ctx, right, r);
    ctx.globalAlpha = 1;
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 0.6 });
      hasAnimated = true;
      scene = sc;
      return () => {
        sc?.destroy();
        if (scene === sc) scene = null;
      };
    });
  });
  $effect(() => {
    void figure;
    void canDrag;
    void shownDeg;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={canDrag ? t('lab.fig.corridor-hint') : ''}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="ec-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canDrag && bar.w > 0}
      <div
        class="ec-bar"
        aria-hidden="true"
        style:left="{bar.x}px"
        style:top="{bar.y}px"
        style:width="{bar.w}px"
        style:height="{bar.h}px"
        onpointerdown={barDown}
        onpointermove={barMove}
        onpointerup={barUp}
        onpointercancel={barUp}
      ></div>
    {/if}
    {#if canDrag}
      <input
        class="ec-scrub"
        type="range"
        min="0.5"
        max={axisMax}
        step="0.1"
        value={figure.entryDeg}
        onchange={slide}
        aria-label={t('lab.f.corridor.angle')}
        aria-valuetext={deg(figure.entryDeg)}
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .ec-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* the bar and the pointer above it are the grab area for the angle */
  .ec-bar {
    position: absolute;
    min-height: 44px;
    cursor: ew-resize;
    touch-action: none;
  }
  .ec-scrub {
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: 4px;
    width: calc(100% - 16px);
    min-height: 44px;
    accent-color: var(--color-accent-hover);
    background: transparent;
  }
</style>

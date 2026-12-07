<!--
  DvWaterfallCanvas — the Δv ledger figure the escape / oberth / M-return / reach-orbit verdicts
  share. v0.9.13 Phase 1: a resolution-independent canvas in a FigureFrame (title, totals and the
  honesty footer are DOM), 11 px labels, and a real km/s axis from the shared axis kit so the bar
  lengths are readable, not just comparable. Gain bars are cool, cost bars warm.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, niceTicks, rgbOf } from './figure-style';
  import { fitLabel, mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { AXIS_X_H, axisPos, drawXAxis } from './figure-axes';
  import { fmtNumber, fmtQuantity, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type DvWaterfall = Extract<FigureSpec, { kind: 'dv-waterfall' }>;
  type Props = {
    figure: DvWaterfall;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    /** The host already shows the assumptions (the Card row), so the frame footer omits them. */
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const ROW = 30;
  const TOP = 10;

  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );

  const gained = $derived(
    figure.segments.filter((s) => s.kind === 'gain').reduce((a, s) => a + s.dv, 0),
  );
  const spent = $derived(
    figure.segments.filter((s) => s.kind === 'cost').reduce((a, s) => a + s.dv, 0),
  );
  const kms = (v: number): string => fmtQuantity(v, 'km/s', locale);
  const readouts = $derived([
    { label: t('lab.fig.dv-gain'), value: ltr(kms(gained)) },
    { label: t('lab.fig.dv-cost'), value: ltr(kms(spent)) },
    { label: t('lab.fig.dv-net'), value: ltr(kms(gained - spent)) },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          t('lab.fig.title-dv'),
          ...figure.segments.map((s) => `${t(s.labelKey)} ${kms(s.dv)}`),
          ...[
            [t('lab.fig.dv-gain'), gained],
            [t('lab.fig.dv-cost'), spent],
            [t('lab.fig.dv-net'), gained - spent],
          ].map(([l, v]) => `${l} ${kms(v as number)}`),
        ].join('. '),
  );
  const aspect = $derived(
    Math.min(2.4, Math.max(1, 320 / (figure.segments.length * ROW + AXIS_X_H + TOP + 8))),
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();

    const segs = figure.segments;
    ctx.font = sceneFont(11);
    // label column: as wide as the longest label, but never more than 40 % of the figure
    const names = segs.map((s) => t(s.labelKey));
    const labelW = Math.min(
      w * 0.4,
      Math.max(40, ...names.map((n) => ctx.measureText(n).width)) + 4,
    );
    const left = 8 + labelW + 8;
    const valueGutter = 40;
    const right = w - 10 - valueGutter;
    const avail = Math.max(20, right - left);
    const maxDv = Math.max(...segs.map((s) => s.dv), 0.001);
    const ticks = niceTicks(0, maxDv, 'linear', Math.max(2, Math.floor(avail / 70)));
    const step = ticks.length > 1 ? ticks[1] - ticks[0] : maxDv;
    const axisMax = Math.max(step, Math.ceil(maxDv / step - 1e-9) * step);

    const axisY = Math.max(TOP + segs.length * ROW + 6, h - AXIS_X_H - 4);
    const rowH = Math.min(ROW + 8, (axisY - TOP - 4) / Math.max(1, segs.length));
    const barH = Math.max(10, rowH * 0.58);

    // the km/s ruler, with faint gridlines running up through the bars
    drawXAxis(ctx, left, axisY, avail, {
      min: 0,
      max: axisMax,
      locale,
      roles: r,
      gridSpan: axisY - TOP,
      unit: 'km/s',
      clipRight: w - 4,
    });

    segs.forEach((seg, i) => {
      const y = TOP + i * rowH + (rowH - barH) / 2;
      const full = Math.max(2, axisPos(seg.dv, 0, axisMax, avail));
      const barW = full * progress;
      const color = seg.kind === 'gain' ? r.cool : r.warm;
      const rgb = rgbOf(color);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${rgb},0.22)`;
      ctx.fillRect(left - 1, y - 3, barW + 2, barH + 6);
      ctx.restore();
      const grad = ctx.createLinearGradient(left, 0, left + full, 0);
      grad.addColorStop(0, `rgba(${rgb},0.95)`);
      grad.addColorStop(1, `rgba(${rgb},0.6)`);
      ctx.fillStyle = grad;
      ctx.fillRect(left, y, barW, barH);

      ctx.font = sceneFont(11);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = r.text;
      ctx.fillText(fitLabel(ctx, names[i], labelW), 8 + labelW, y + barH / 2);

      ctx.textAlign = 'left';
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.max(0, Math.min(1, (progress - 0.6) / 0.4));
      ctx.fillText(fmtNumber(seg.dv, locale), left + barW + 6, y + barH / 2);
      ctx.globalAlpha = 1;
    });
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 0.9 });
      hasAnimated = true;
      scene = sc;
      return () => {
        sc?.destroy();
        if (scene === sc) scene = null;
      };
    });
  });

  // a new figure repaints in place (no replayed draw-in)
  $effect(() => {
    void figure;
    scene?.redraw();
  });
</script>

<FigureFrame
  title={t('lab.fig.title-dv')}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="wf-canvas"></canvas>
  {/snippet}
</FigureFrame>

<style>
  .wf-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

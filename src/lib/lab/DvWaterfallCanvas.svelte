<!--
  DvWaterfallCanvas: the delta-v budget the escape / oberth / return / reach-orbit / landing
  verdicts share, drawn as a floating waterfall (lab-visuals proposals v2 §2.3), laid on its side so
  translated names fit on one line in a label column. Each bar starts where the running total of
  its own kind ended: the "needed" bars reach the requirement, the "available" bars the capacity;
  the margin row between the two is a bracket or, hatched, the shortfall. When the goal names a
  flown mission (reach-the-moon: Apollo 11) its burns float below on the same axis.
  Geometry: dv-waterfall-scene.ts.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { REFERENCE_CASES, REF_SOURCES, type RefCaseId } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { fitLabel, mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { AXIS_X_H, axisPos, drawXAxis } from './figure-axes';
  import { fmtNumber, fmtQuantity, ltr } from './figure-format';
  import { waterfallScene } from './dv-waterfall-scene';
  import FigureFrame from './FigureFrame.svelte';

  type DvWaterfall = Extract<FigureSpec, { kind: 'dv-waterfall' }>;
  type Props = {
    figure: DvWaterfall;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    /** The host already shows the assumptions (the Card row), so the frame footer omits them. */
    hideAssumptions?: boolean;
    referenceCase?: RefCaseId;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false, referenceCase }: Props = $props();

  const locale = getLocale();
  const unit = $derived(figure.units ?? 'km/s');
  const qty = (v: number): string => fmtQuantity(v, unit, locale);

  // Apollo 11's TLI and LOI-1 (MSC note 70-FM-20): the burns a reach-the-Moon budget buys.
  const ledger = $derived.by(() => {
    if (referenceCase !== 'apollo11' || unit !== 'km/s') return null;
    const a = REFERENCE_CASES.apollo11;
    return {
      title: `${t(a.labelKey)} · ${a.date}`,
      source: REF_SOURCES[a.values.tliDv.source].title,
      burns: [
        { labelKey: 'lab.ref.tli', dv: a.values.tliDv.value },
        { labelKey: 'lab.ref.loi', dv: a.values.loi1Dv.value },
      ],
    };
  });
  const scene = $derived(waterfallScene(figure.segments, ledger?.burns ?? []));

  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}` +
      (ledger ? ` · ${t('lab.fig.reference', { source: ledger.source })}` : ''),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived(
    scene.budget
      ? [
          { label: t('lab.fig.dv-gain'), value: ltr(qty(scene.available)) },
          { label: t('lab.fig.dv-cost'), value: ltr(qty(scene.needed)) },
          { label: t('lab.fig.dv-net'), value: ltr(qty(scene.margin)) },
        ]
      : [{ label: t('lab.fig.dv-cost'), value: ltr(qty(scene.needed)) }],
  );
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          t('lab.fig.title-dv'),
          ...figure.segments.map((s) => `${t(s.labelKey)} ${qty(s.dv)}`),
          ...(scene.budget
            ? [
                `${t('lab.fig.dv-gain')} ${qty(scene.available)}`,
                `${t('lab.fig.dv-cost')} ${qty(scene.needed)}`,
                `${t('lab.fig.dv-net')} ${qty(scene.margin)}`,
                scene.margin < 0
                  ? t('lab.fig.short-by', { value: qty(-scene.margin) })
                  : t('lab.fig.margin-of', { value: qty(scene.margin) }),
              ]
            : [`${t('lab.fig.dv-cost')} ${qty(scene.needed)}`]),
          ...(ledger
            ? [
                `${ledger.title}: ${ledger.burns.map((b) => `${t(b.labelKey)} ${qty(b.dv)}`).join(', ')}`,
              ]
            : []),
        ].join('. '),
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let sceneHandle: Scene | null = null;
  let hasAnimated = false;

  function hatch(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (let d = -h; d < w; d += 6) {
      ctx.beginPath();
      ctx.moveTo(x + d, y + h);
      ctx.lineTo(x + d + h, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rows, top to bottom: the learner's segments, the margin row (a budget only), then (with a flown mission) a
  // heading row and its burns. Bars run left to right along one km/s (or m/s) axis.
  // Tall enough for a name wrapped onto two 11 px lines (German, Russian names run long).
  const ROW = 32;
  const marginRows = $derived(scene.budget ? 1 : 0);
  const rowCount = $derived(
    figure.segments.length + marginRows + (ledger ? 1 + ledger.burns.length : 0),
  );

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    const s = scene;
    const top = 6;
    ctx.font = sceneFont(11);

    // Label column: as wide as the longest label, at most 42 % of the figure.
    const names = [...s.bars.map((b) => t(b.labelKey)), ...s.refBars.map((b) => t(b.labelKey))];
    const labelW = Math.min(
      w * 0.42,
      Math.max(48, ...names.map((n) => ctx.measureText(n).width)) + 4,
    );
    const left = 8 + labelW + 8;
    const right = w - 12;
    const plotW = Math.max(30, right - left);
    const axisY = h - AXIS_X_H - 2;
    const rowH = Math.min(ROW + 4, (axisY - top) / rowCount);
    const barH = Math.max(10, Math.min(18, rowH * 0.5));
    const X = (v: number): number => left + axisPos(v, 0, s.axisMax, plotW);
    const rowMid = (i: number): number => top + (i + 0.5) * rowH;
    const grow = (b: { from: number; to: number }): number => b.from + (b.to - b.from) * progress;

    const nMine = s.bars.length;
    const learnerBottom = top + (nMine + marginRows) * rowH;
    drawXAxis(ctx, left, axisY, plotW, {
      min: 0,
      max: s.axisMax,
      locale,
      roles: r,
      gridSpan: axisY - top,
      unit,
      clipRight: w - 4,
    });

    const label = (text: string, y: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      // one line when it fits, else two (the second cut with an ellipsis if it must be)
      const words = text.split(' ');
      let first = words[0] ?? '';
      let k = 1;
      while (k < words.length && ctx.measureText(`${first} ${words[k]}`).width <= labelW) {
        first = `${first} ${words[k]}`;
        k += 1;
      }
      const rest = words.slice(k).join(' ');
      if (!rest) ctx.fillText(fitLabel(ctx, first, labelW), 8 + labelW, y);
      else {
        ctx.fillText(fitLabel(ctx, first, labelW), 8 + labelW, y - 6.5);
        ctx.fillText(fitLabel(ctx, rest, labelW), 8 + labelW, y + 6.5);
      }
    };
    const value = (v: number, x: number, y: number): void => {
      ctx.fillStyle = r.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = Math.max(0, (progress - 0.6) / 0.4);
      const text = fmtNumber(v, locale);
      // inside the plot: after the bar, or before it when the bar reaches the right edge
      const tw = ctx.measureText(text).width;
      ctx.fillText(text, x + 5 + tw > right ? x - 5 - tw : x + 5, y);
      ctx.globalAlpha = 1;
    };

    // The learner's bars: gains cool, costs warm, each floating on its own running total.
    s.bars.forEach((b, i) => {
      const y = rowMid(i);
      const color = b.kind === 'gain' ? r.cool : r.warm;
      ctx.fillStyle = `rgba(${rgbOf(color)},0.85)`;
      ctx.fillRect(X(b.from), y - barH / 2, X(grow(b)) - X(b.from), barH);
      label(t(b.labelKey), y, r.text);
      value(b.to - b.from, X(grow(b)), y);
    });

    // Available (cool, solid) and needed (warm, dashed): vertical rules through the learner's
    // rows; the margin row between them is a bracket, or hatched and named when short.
    if (progress >= 1 && s.budget) {
      const xA = X(s.available);
      const xN = X(s.needed);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = r.cool;
      ctx.beginPath();
      ctx.moveTo(xA + 0.5, top);
      ctx.lineTo(xA + 0.5, learnerBottom);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = r.warm;
      ctx.beginPath();
      ctx.moveTo(xN + 0.5, top);
      ctx.lineTo(xN + 0.5, learnerBottom);
      ctx.stroke();
      ctx.restore();

      const y = rowMid(nMine);
      const x0 = Math.min(xA, xN);
      const x1 = Math.max(xA, xN);
      const short = s.margin < 0;
      const words = short
        ? t('lab.fig.short-by', { value: qty(-s.margin) })
        : t('lab.fig.margin-of', { value: qty(s.margin) });
      if (short) {
        hatch(ctx, x0, y - barH / 2, Math.max(2, x1 - x0), barH, `rgba(${rgbOf(r.danger)},0.9)`);
      } else {
        ctx.strokeStyle = r.ok;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, y - 5);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.lineTo(x1, y - 5);
        ctx.stroke();
      }
      label(words, y, short ? r.danger : r.ok);
    }

    // The flown mission: a heading row, then its burns, hollow, on the same axis.
    if (ledger && s.refBars.length > 0) {
      const yHead = rowMid(nMine + marginRows);
      ctx.strokeStyle = r.grid;
      ctx.beginPath();
      ctx.moveTo(8, yHead - rowH / 2 + 0.5);
      ctx.lineTo(right, yHead - rowH / 2 + 0.5);
      ctx.stroke();
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitLabel(ctx, ledger.title, right - 8), 8, yHead);
      ctx.strokeStyle = r.text;
      ctx.lineWidth = 1.25;
      s.refBars.forEach((b, i) => {
        const y = rowMid(nMine + marginRows + 1 + i);
        ctx.strokeRect(X(b.from) + 0.5, y - barH / 2 + 0.5, X(grow(b)) - X(b.from) - 1, barH - 1);
        label(t(b.labelKey), y, r.text);
        value(b.to - b.from, X(grow(b)), y);
      });
    }
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 0.9 });
      hasAnimated = true;
      sceneHandle = sc;
      return () => {
        sc?.destroy();
        if (sceneHandle === sc) sceneHandle = null;
      };
    });
  });

  // a new figure repaints in place (no replayed draw-in)
  $effect(() => {
    void figure;
    void referenceCase;
    sceneHandle?.redraw();
  });
</script>

<FigureFrame
  title={t('lab.fig.title-dv')}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  aspect={Math.min(2.4, Math.max(1, 340 / (rowCount * ROW + AXIS_X_H + 12)))}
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

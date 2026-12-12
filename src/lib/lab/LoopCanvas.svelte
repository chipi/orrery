<!--
  LoopCanvas: fixed bank against closed loop (ADR-104). One off-nominal lunar return flown twice:
  on the bank planned for the nominal entry, and by the Apollo CMC steering as it goes. Above, the
  two paths, altitude against downrange on one range axis, with the target and where each lands
  (a landing past the axis is an arrow at its edge with its range). Below, the deceleration in g
  against time for both. A slider moves the entry-angle error.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec, EntryLoopRun } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type EL = Extract<FigureSpec, { kind: 'entry-loop' }>;
  type Props = {
    figure: EL;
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
  const km = (v: number): string => `${fmtNumber(Math.round(v), locale)} km`;
  const signedKm = (v: number): string =>
    `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtNumber(Math.abs(v) < 10 ? Math.abs(v) : Math.round(Math.abs(v)), locale)} km`;
  const drag = $derived(figure.drag);
  const canDrag = $derived(!!(onInput && drag && !lockedKeys.includes(drag.inputKey)));
  function slide(e: Event): void {
    if (!canDrag || !drag) return;
    onInput!(drag.inputKey, Number((e.currentTarget as HTMLInputElement).value));
  }

  const missText = (run: EntryLoopRun): string =>
    run.outcome === 'skip' ? t('lab.fig.skips-out') : signedKm(run.missKm);
  const title = $derived(t('lab.fig.loop-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.loop-scale'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.f.entryloop.fixed-miss'), value: ltr(missText(figure.fixed)) },
    { label: t('lab.f.entryloop.cmc-miss'), value: ltr(missText(figure.closedLoop)) },
    {
      label: t('lab.f.entryloop.fixed-peakg'),
      value: ltr(`${fmtNumber(figure.fixed.peakG, locale)} g`),
    },
    {
      label: t('lab.f.entryloop.cmc-peakg'),
      value: ltr(`${fmtNumber(figure.closedLoop.peakG, locale)} g`),
    },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          `${t('lab.f.entryloop.angle-err')} ${fmtNumber(figure.angleErrDeg, locale)}°`,
          ...readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`),
        ].join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(1.5);

  function tag(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    lo: number,
    hi: number,
  ): void {
    const w = ctx.measureText(text).width + 6;
    const bx = Math.max(lo, Math.min(x - w / 2, hi - w));
    ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
    ctx.fillRect(bx, y - 8, w, 16);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 3, y);
  }

  function niceStep(span: number, px: number): number {
    const raw = span / Math.max(1, px / 70);
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
  }

  // a label longer than its room steps down a size rather than running off the edge
  function fitText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    room: number,
  ): void {
    ctx.font = sceneFont(11);
    if (ctx.measureText(text).width > room) ctx.font = sceneFont(9);
    let shown = text;
    while (shown.length > 4 && ctx.measureText(shown).width > room) shown = shown.slice(0, -2);
    ctx.fillText(shown === text ? text : `${shown.trimEnd()}…`, x, y);
    ctx.font = sceneFont(11);
  }

  // The entry ends at drogue deploy (Apollo's 7.3 km, the profile's model setting): the g plot
  // stops there, before the parachutes' opening loads and the 1 g under the canopy.
  const CHUTE_KM = 7.3;
  function entryOnly(run: EntryLoopRun): EntryLoopRun['trajectory'] {
    // the sample that crosses the deploy height already carries the drogue's opening load
    const end = run.trajectory.findIndex((p, i) => i > 0 && p.altKm < CHUTE_KM + 0.5);
    return end < 0 ? run.trajectory : run.trajectory.slice(0, end);
  }

  function landedKm(run: EntryLoopRun): number {
    return figure.targetKm + run.missKm;
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const want = w < 520 ? 0.8 : 1.5;
    if (want !== aspect) aspect = want;

    const runs = [
      { run: figure.fixed, color: r.warm, dash: [6, 4], label: t('lab.fig.loop-fixed') },
      { run: figure.closedLoop, color: r.input, dash: [], label: t('lab.fig.loop-cmc') },
    ];
    // the range axis holds the target with room past it; a landing beyond it is an arrow
    const xMax = figure.targetKm * 1.45;
    const L = 40;
    const R = w - 18;
    const X = (v: number): number => L + (Math.min(v, xMax) / xMax) * (R - L);
    const lo = L - 4;
    const hi = R + 4;

    // ── the paths: altitude against downrange ──
    const pTop = 30;
    const pBot = Math.round(h * 0.5);
    const altMax = 130;
    const Ya = (a: number): number => pBot - (Math.min(a, altMax) / altMax) * (pBot - pTop);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L, pTop);
    ctx.lineTo(L, pBot);
    ctx.lineTo(R, pBot);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let a = 0; a <= altMax; a += 40) ctx.fillText(fmtNumber(a, locale), L - 5, Ya(a));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${t('lab.axis.altitude')} (km)`, L, pTop - 6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const kStep = niceStep(xMax, R - L);
    for (let v = 0; v <= xMax; v += kStep) {
      ctx.beginPath();
      ctx.moveTo(X(v), pBot);
      ctx.lineTo(X(v), pBot + 4);
      ctx.stroke();
      ctx.fillText(fmtNumber(v, locale), X(v), pBot + 6);
    }
    ctx.textAlign = 'left';
    fitText(ctx, t('lab.fig.range-axis'), L, pBot + 20, R - L);

    // the target pin
    const tx = X(figure.targetKm);
    ctx.fillStyle = r.ink;
    ctx.beginPath();
    ctx.moveTo(tx, pBot - 1);
    ctx.lineTo(tx - 6, pBot - 12);
    ctx.lineTo(tx + 6, pBot - 12);
    ctx.closePath();
    ctx.fill();
    const targetText = `${t('lab.fig.target')} ${km(figure.targetKm)}`;
    tag(ctx, targetText, tx + 12 + ctx.measureText(targetText).width / 2, pBot - 10, r.ink, lo, hi);

    const reveal = Math.min(1, progress);
    for (const [i, { run, color, dash, label }] of runs.entries()) {
      const pts = run.trajectory;
      const n = Math.max(2, Math.round(pts.length * reveal));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash);
      ctx.beginPath();
      let clipped = false;
      for (let k = 0; k < n; k += 1) {
        const p = pts[k];
        // past the axis or over the plot's ceiling (a skip-out): the line stops at the edge
        if (p.downrangeKm > xMax || p.altKm > altMax) {
          clipped = true;
          break;
        }
        const x = X(p.downrangeKm);
        const y = Ya(p.altKm);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (reveal < 1) continue;
      const end = landedKm(run);
      const rowY = pTop + 14 + i * 18;
      if (clipped || end > xMax) {
        // past the axis: an arrow at the right edge, with where it comes down
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(R, rowY);
        ctx.lineTo(R - 9, rowY - 5);
        ctx.lineTo(R - 9, rowY + 5);
        ctx.closePath();
        ctx.fill();
        // a skip-out is still coasting when the run ends: it has not landed anywhere yet
        const what =
          run.outcome === 'skip'
            ? `${label}: ${t('lab.fig.skips-out')}`
            : `${label}: ${t('lab.fig.loop-lands-at', { km: km(end) })}`;
        ctx.font = sceneFont(11);
        const tw = ctx.measureText(what).width;
        tag(ctx, what, R - 14 - tw / 2, rowY, color, lo, R - 12);
      } else {
        const ex = X(end);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex, pBot + 2);
        ctx.lineTo(ex, pBot - 8);
        ctx.stroke();
        tag(
          ctx,
          `${label}: ${t('lab.fig.loop-miss', { km: signedKm(run.missKm) })}`,
          ex,
          rowY,
          color,
          lo,
          hi,
        );
      }
    }

    // ── the deceleration against time ──
    // a narrow figure stacks the Apollo 11 note over the g label: room for one more row
    const gTop = pBot + (w < 520 ? 74 : 58);
    const gBot = h - (canDrag ? 62 : 24);
    if (gBot - gTop > 40) {
      const tMax = Math.max(...runs.map(({ run }) => entryOnly(run).at(-1)?.tS ?? 0), 60);
      const gMax = Math.max(...runs.map(({ run }) => run.peakG), 4) * 1.1;
      const Xt = (s: number): number => L + (Math.min(s, tMax) / tMax) * (R - L);
      const Yg = (g: number): number => gBot - (g / gMax) * (gBot - gTop);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L, gTop);
      ctx.lineTo(L, gBot);
      ctx.lineTo(R, gBot);
      ctx.stroke();
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const gStep = niceStep(gMax, (gBot - gTop) * 2.5);
      for (let g = gStep; g < gMax; g += gStep) {
        ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.1)`;
        ctx.beginPath();
        ctx.moveTo(L, Yg(g));
        ctx.lineTo(R, Yg(g));
        ctx.stroke();
        ctx.fillText(fmtNumber(g, locale), L - 5, Yg(g));
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(t('lab.fig.decel-g'), L, gTop - 4);
      // Apollo 11's own miss, for scale, at the right of the panel's label row
      const refText = t('lab.fig.loop-ref', {
        mission: t(figure.reference.labelKey),
        km: `${fmtNumber(figure.reference.missKm, locale)} km`,
      });
      const room = R - L - ctx.measureText(t('lab.fig.decel-g')).width - 16;
      ctx.fillStyle = r.cool;
      ctx.textAlign = 'right';
      // on its own row above the label when the two do not fit side by side
      const fits = ctx.measureText(refText).width <= room;
      if (!fits) ctx.font = sceneFont(9);
      ctx.fillText(refText, R, fits ? gTop - 4 : gTop - 18);
      ctx.font = sceneFont(11);
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const sStep = niceStep(tMax, R - L);
      for (let s = 0; s <= tMax; s += sStep) ctx.fillText(fmtNumber(s, locale), Xt(s), gBot + 4);
      ctx.textAlign = 'left';
      fitText(ctx, t('lab.fig.time-since-entry'), L, gBot + 18, R - L);
      for (const { run, color, dash } of runs) {
        const pts = entryOnly(run);
        const n = Math.max(2, Math.round(pts.length * reveal));
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash(dash);
        ctx.beginPath();
        for (let k = 0; k < n && k < pts.length; k += 1) {
          const x = Xt(pts[k].tS);
          const y = Yg(pts[k].g);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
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
  $effect(() => {
    void figure;
    void canDrag;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={canDrag ? t('lab.fig.loop-hint') : ''}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="el-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canDrag && drag}
      <input
        class="el-scrub"
        type="range"
        min={drag.min}
        max={drag.max}
        step={drag.step}
        value={figure.angleErrDeg}
        onchange={slide}
        aria-label={t('lab.f.entryloop.angle-err')}
        aria-valuetext={`${fmtNumber(figure.angleErrDeg, locale)}°`}
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .el-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .el-scrub {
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

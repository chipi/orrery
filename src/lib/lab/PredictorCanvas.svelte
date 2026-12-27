<!--
  PredictorCanvas: the predictor-corrector's look-ahead (RFC-047). Chang'e 5's skip entry or
  Artemis I's (PredGuid) as flown (solid), altitude against downrange on one range axis, with the target. From a chosen instant,
  three dashed flights ahead: the flights the computer would predict at one more lift up, the bank
  it chose and one more lift down, each landing short or long of the target (a landing past the axis
  is an arrow at its edge); Chang'e 5's chosen one lands on it, Artemis I's does not (PredGuid aims
  at the hand-over to the final phase). The legend below names each with its bank
  and its miss. A slider moves the instant.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type EP = Extract<FigureSpec, { kind: 'entry-predictor' }>;
  type Props = {
    figure: EP;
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
  // a landing within the solver's tolerance of the target reads as on it
  const ON_TARGET_KM = 10;
  const drag = $derived(figure.drag);
  const canDrag = $derived(!!(onInput && drag && !lockedKeys.includes(drag.inputKey)));
  function slide(e: Event): void {
    if (!canDrag || !drag) return;
    onInput!(drag.inputKey, Number((e.currentTarget as HTMLInputElement).value));
  }

  const roleLabel = (role: 'up' | 'chosen' | 'down'): string => t(`lab.fig.pred-${role}`);
  const outcome = (landedKm: number): string => {
    const d = landedKm - figure.targetKm;
    if (Math.abs(d) <= ON_TARGET_KM) return t('lab.fig.pred-on');
    return t(d < 0 ? 'lab.fig.pred-short' : 'lab.fig.pred-long', { km: km(Math.abs(d)) });
  };
  const bankText = (deg: number): string => fmtNumber(Math.round(deg), locale);
  const rowText = (role: 'up' | 'chosen' | 'down', deg: number, landedKm: number): string =>
    t('lab.fig.pred-row', {
      label: roleLabel(role),
      bank: bankText(deg),
      outcome: outcome(landedKm),
    });

  const title = $derived(t('lab.fig.pred-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.pred-scale'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const byRole = (role: 'up' | 'chosen' | 'down') =>
    figure.fan.find((m) => m.role === role)!.flight;
  const readouts = $derived([
    { label: t('lab.f.rangectl.bank'), value: ltr(`${bankText(figure.bankDeg)}°`) },
    { label: t('lab.f.entrypred.up-km'), value: ltr(km(byRole('up').landedKm)) },
    { label: t('lab.f.entrypred.chosen-km'), value: ltr(km(byRole('chosen').landedKm)) },
    { label: t('lab.f.entrypred.down-km'), value: ltr(km(byRole('down').landedKm)) },
    { label: t('lab.f.rangectl.target'), value: ltr(km(figure.targetKm)) },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          `${t('lab.f.entrypred.instant')} ${fmtNumber(figure.instantS, locale)}`,
          ...readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`),
        ].join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(1.4);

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

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const want = w < 520 ? 0.95 : 1.45;
    if (want !== aspect) aspect = want;

    const members = [
      { role: 'up' as const, color: r.warm },
      { role: 'chosen' as const, color: r.ok },
      { role: 'down' as const, color: r.cool },
    ].map((m) => ({ ...m, flight: byRole(m.role) }));

    // the range axis holds the target with room past it; a landing beyond it is an arrow
    const xMax = figure.targetKm * 1.45;
    const L = 40;
    const R = w - 18;
    const X = (v: number): number => L + (Math.min(v, xMax) / xMax) * (R - L);
    const lo = L - 4;
    const hi = R + 4;

    const rows = 4;
    const pTop = 30;
    const pBot = h - 52 - rows * 18 - (canDrag ? 38 : 0);
    const bakedMax = Math.max(...figure.baked.trajectory.map((p) => p.altKm), 40);
    const altMax = Math.ceil((bakedMax * 1.1) / 20) * 20;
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
    const aStep = niceStep(altMax, (pBot - pTop) * 1.6);
    for (let a = 0; a <= altMax; a += aStep) ctx.fillText(fmtNumber(a, locale), L - 5, Ya(a));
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
    ctx.font = sceneFont(11);
    tag(ctx, targetText, tx, pBot - 24, r.ink, lo, hi);

    const reveal = Math.min(1, progress);
    const line = (
      pts: { downrangeKm: number; altKm: number }[],
      color: string,
      dash: number[],
      width: number,
    ): boolean => {
      const n = Math.max(2, Math.round(pts.length * reveal));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      let clipped = false;
      for (let k = 0; k < n && k < pts.length; k += 1) {
        const p = pts[k];
        // past the axis or over the plot's ceiling: the line stops at the edge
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
      return clipped;
    };

    line(figure.baked.trajectory, r.text, [], 2);
    for (const m of members) line(m.flight.trajectory, m.color, [6, 4], 2);

    // the instant, on the flown path
    const here = figure.baked.trajectory.reduce((best, p) =>
      Math.abs(p.tS - figure.instantS) < Math.abs(best.tS - figure.instantS) ? p : best,
    );
    if (reveal >= 1 && here.downrangeKm <= xMax) {
      const hx = X(here.downrangeKm);
      const hy = Ya(here.altKm);
      ctx.strokeStyle = r.input;
      ctx.fillStyle = r.ground;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = sceneFont(11);
      tag(ctx, t('lab.fig.pred-now'), hx, hy - 16, r.input, lo, hi);
    }

    if (reveal >= 1) {
      // where each look-ahead lands, on the axis; past the axis, an arrow at the edge
      for (const [i, m] of members.entries()) {
        const end = m.flight.landedKm;
        ctx.fillStyle = m.color;
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 2;
        if (end > xMax) {
          const ay = pBot - 8 - i * 9;
          ctx.beginPath();
          ctx.moveTo(R, ay);
          ctx.lineTo(R - 9, ay - 4);
          ctx.lineTo(R - 9, ay + 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(X(end), pBot + 2);
          ctx.lineTo(X(end), pBot - 8);
          ctx.stroke();
        }
      }
    }

    // ── the legend: each path, its bank and where it lands ──
    const legTop = pBot + 46;
    const legend = [
      {
        color: r.text,
        dash: [] as number[],
        text: t('lab.fig.pred-baked'),
      },
      ...members.map((m) => ({
        color: m.color,
        dash: [6, 4],
        text: rowText(m.role, m.flight.bankDeg, m.flight.landedKm),
      })),
    ];
    for (const [i, row] of legend.entries()) {
      const y = legTop + i * 18;
      ctx.strokeStyle = row.color;
      ctx.lineWidth = 2;
      ctx.setLineDash(row.dash);
      ctx.beginPath();
      ctx.moveTo(L, y);
      ctx.lineTo(L + 22, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = row.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      fitText(ctx, row.text, L + 30, y, R - L - 30);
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
  hint={canDrag ? t('lab.fig.pred-hint') : ''}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="ep-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canDrag && drag}
      <input
        class="ep-scrub"
        type="range"
        min={drag.min}
        max={drag.max}
        step={drag.step}
        value={figure.instantS}
        onchange={slide}
        aria-label={t('lab.f.entrypred.instant')}
        aria-valuetext={`${fmtNumber(figure.instantS, locale)} s`}
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .ep-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .ep-scrub {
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

<!--
  RangeCanvas: steering the landing point with the bank angle (lab-visuals proposals v2 §2.19).
  Above, a range axis from the entry interface (km, with n mi ticks, the unit the Apollo source
  uses): the reachable band from lift down to lift up, the target pin and where the solved bank
  lands. Below, on the same range scale, the peak deceleration of every constant bank (the
  footprint curve) and the learner's point on it. Apollo 11's planned and flown ranges (R3) are
  marked on the axis for scale only: it came back from the Moon, the model from low orbit. A dial
  shows the solved bank (0 = lift up). A slider moves the target.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type ER = Extract<FigureSpec, { kind: 'entry-range' }>;
  type Props = {
    figure: ER;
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
  const NMI_KM = 1.852;
  const km = (v: number): string => `${fmtNumber(Math.round(v), locale)} km`;
  const drag = $derived(figure.drag);
  const canDrag = $derived(!!(onInput && drag && !lockedKeys.includes(drag.inputKey)));
  function slide(e: Event): void {
    if (!canDrag || !drag) return;
    onInput!(drag.inputKey, Number((e.currentTarget as HTMLInputElement).value));
  }

  // The pin drags along the axis: it follows the pointer and the target is set on release (the
  // solve runs once, as with the slider, which stays the keyboard path).
  let axis = $state({ L: 0, R: 0, xMax: 1, y: 0 });
  let pinKm = $state<number | null>(null);
  const shownKm = $derived(pinKm ?? figure.targetKm);
  function kmAt(e: PointerEvent): number {
    if (!drag) return figure.targetKm;
    const rect = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
    const v = ((e.clientX - rect.left - axis.L) / (axis.R - axis.L)) * axis.xMax;
    const snapped = Math.round(v / drag.step) * drag.step;
    return Math.min(drag.max, Math.max(drag.min, snapped));
  }
  function pinDown(e: PointerEvent): void {
    if (!canDrag) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pinKm = figure.targetKm;
    e.preventDefault();
  }
  function pinMove(e: PointerEvent): void {
    if (pinKm === null) return;
    pinKm = kmAt(e);
  }
  function pinUp(): void {
    if (pinKm === null || !drag) return;
    const v = pinKm;
    pinKm = null;
    if (v !== figure.targetKm) onInput!(drag.inputKey, v);
  }

  const title = $derived(t('lab.fig.range-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.scale-range'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.f.rangectl.target'), value: ltr(km(figure.targetKm)) },
    { label: t('lab.f.rangectl.landed'), value: ltr(km(figure.solvedRangeKm)) },
    { label: t('lab.f.rangectl.bank'), value: ltr(`${fmtNumber(figure.bankDeg, locale)}°`) },
    {
      label: t('lab.f.rangectl.peakg'),
      value: ltr(`${fmtNumber(figure.solvedPeakG, locale)} g`),
    },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          ...readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`),
          `${t('lab.fig.reachable')} ${km(figure.footLoKm)}–${km(figure.footHiKm)}`,
          figure.reachable ? '' : t('lab.fig.unreachable'),
        ]
          .filter(Boolean)
          .join('. '),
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

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const want = w < 520 ? 0.85 : 1.5;
    if (want !== aspect) aspect = want;
    if (progress < 1) ctx.globalAlpha = progress;

    const refs = figure.reference ?? [];
    const xMax =
      Math.max(figure.footHiKm, figure.targetKm, ...refs.map((q) => q.flownKm), drag?.max ?? 0) *
      1.04;
    const L = 18;
    const R = w - 18;
    const X = (v: number): number => L + (v / xMax) * (R - L);
    const lo = L - 4;
    const hi = R + 4;

    // the bank dial, top right
    const dial = { x: R - 34, y: 44, r: 22 };
    ctx.font = sceneFont(11);
    const bankText = `${fmtNumber(figure.bankDeg, locale)}°`;
    const topHi = dial.x - dial.r - 12 - ctx.measureText(bankText).width;
    // the range strip
    const axY = 124;
    if (untrack(() => axis.L !== L || axis.R !== R || axis.xMax !== xMax || axis.y !== axY))
      untrack(() => (axis = { L, R, xMax, y: axY }));
    const bandY = axY - 30;
    ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.35)`;
    ctx.fillRect(X(figure.footLoKm), bandY - 9, X(figure.footHiKm) - X(figure.footLoKm), 18);
    ctx.fillStyle = r.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('lab.fig.reachable'), (X(figure.footLoKm) + X(figure.footHiKm)) / 2, bandY);
    // the km axis below, the n mi ticks above it
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L, axY);
    ctx.lineTo(R, axY);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textBaseline = 'top';
    const kStep = niceStep(xMax, R - L);
    for (let v = 0; v <= xMax; v += kStep) {
      ctx.beginPath();
      ctx.moveTo(X(v), axY);
      ctx.lineTo(X(v), axY + 4);
      ctx.stroke();
      ctx.fillText(fmtNumber(v, locale), X(v), axY + 6);
    }
    ctx.textBaseline = 'bottom';
    const nStep = niceStep(xMax / NMI_KM, R - L);
    ctx.textAlign = 'center';
    let lastN = 0;
    // a number under the pin or the landing mark gives way: the tick stays, the label would be hidden
    const marks = [X(shownKm), X(figure.solvedRangeKm)];
    for (let v = nStep; v * NMI_KM <= xMax; v += nStep) {
      const x = X(v * NMI_KM);
      ctx.beginPath();
      ctx.moveTo(x, axY);
      ctx.lineTo(x, axY - 3);
      ctx.stroke();
      const label = fmtNumber(v, locale);
      const half = ctx.measureText(label).width / 2 + 7;
      if (marks.every((m) => Math.abs(m - x) > half)) ctx.fillText(label, x, axY - 4);
      lastN = v;
    }
    // the unit at the left end, clear of the numbers
    void lastN;
    ctx.textAlign = 'left';
    ctx.fillText('n mi', L + 8, axY - 4);
    ctx.textBaseline = 'top';
    ctx.fillText(t('lab.fig.range-axis'), L, axY + 20);
    // the entry interface at zero; its name in the free space left of the band, or above it
    ctx.fillStyle = r.text;
    ctx.beginPath();
    ctx.arc(X(0), axY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    const eiText = t('lab.fig.entry-interface');
    const eiFits = ctx.measureText(eiText).width < X(figure.footLoKm) - X(0) - 10;
    ctx.textBaseline = eiFits ? 'middle' : 'bottom';
    ctx.fillText(eiText, X(0), eiFits ? bandY : bandY - 14);

    // the target pin (where the pointer holds it while dragged) and where it lands
    const tx = X(shownKm);
    ctx.fillStyle = r.input;
    ctx.beginPath();
    ctx.moveTo(tx, axY - 1);
    ctx.lineTo(tx - 6, axY - 12);
    ctx.lineTo(tx + 6, axY - 12);
    ctx.closePath();
    ctx.fill();
    const sx = X(figure.solvedRangeKm);
    ctx.strokeStyle = r.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, axY - 16);
    ctx.lineTo(sx, axY + 2);
    ctx.stroke();
    tag(
      ctx,
      `${t('lab.fig.target')} ${km(figure.targetKm)}`,
      tx,
      eiFits ? bandY - 26 : bandY - 42,
      r.input,
      lo,
      topHi,
    );
    if (!figure.reachable)
      tag(
        ctx,
        `${t('lab.fig.unreachable')} · ${t('lab.fig.lands')} ${km(figure.solvedRangeKm)}`,
        sx,
        eiFits ? bandY - 44 : bandY - 58,
        r.danger,
        lo,
        topHi,
      );

    // Apollo 11, for scale: hollow marks on the axis
    ctx.font = sceneFont(11);
    for (const ref of refs) {
      for (const [v, k, row] of [
        [ref.plannedKm, 'lab.fig.planned', 0],
        [ref.flownKm, 'lab.fig.flown', 1],
      ] as const) {
        const x = X(v);
        ctx.strokeStyle = r.cool;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, axY + 1);
        ctx.lineTo(x + 5, axY + 10);
        ctx.lineTo(x - 5, axY + 10);
        ctx.closePath();
        ctx.stroke();
        tag(ctx, `${t(ref.labelKey)} ${t(k)}`, x, axY + 46 + row * 17, r.cool, lo, hi);
      }
    }

    // peak g against range, on the same range scale
    const gTop = axY + 92;
    const gBot = h - (canDrag ? 74 : 30);
    if (gBot - gTop > 40) {
      const gMax = Math.max(...figure.footprint.map((p) => p.peakG)) * 1.08;
      const Y = (g: number): number => gBot - (g / gMax) * (gBot - gTop);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L, gTop);
      ctx.lineTo(L, gBot);
      ctx.lineTo(R, gBot);
      ctx.stroke();
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const gStep = niceStep(gMax, (gBot - gTop) * 3);
      for (let g = gStep; g < gMax; g += gStep) {
        ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.1)`;
        ctx.beginPath();
        ctx.moveTo(L, Y(g));
        ctx.lineTo(R, Y(g));
        ctx.stroke();
        ctx.fillText(`${fmtNumber(g, locale)} g`, L + 3, Y(g) - 7);
      }
      ctx.textBaseline = 'top';
      ctx.fillText(t('lab.fig.peak-g-axis'), L + 3, gTop - 16);
      const pts = [...figure.footprint].sort((a, b) => a.rangeKm - b.rangeKm);
      ctx.strokeStyle = r.warm;
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((p, i) =>
        i === 0 ? ctx.moveTo(X(p.rangeKm), Y(p.peakG)) : ctx.lineTo(X(p.rangeKm), Y(p.peakG)),
      );
      ctx.stroke();
      ctx.fillStyle = r.ink;
      ctx.beginPath();
      ctx.arc(X(figure.solvedRangeKm), Y(figure.solvedPeakG), 5, 0, Math.PI * 2);
      ctx.fill();
      tag(
        ctx,
        `${fmtNumber(figure.solvedPeakG, locale)} g`,
        X(figure.solvedRangeKm),
        Y(figure.solvedPeakG) - 16,
        r.ink,
        lo,
        hi,
      );
      // the lift-down and lift-up ends of the curve
      tag(ctx, t('lab.fig.lift-down'), X(pts[0].rangeKm) + 40, Y(pts[0].peakG), r.warm, lo, hi);
      const last = pts[pts.length - 1];
      tag(ctx, t('lab.fig.lift-up'), X(last.rangeKm) - 20, Y(last.peakG) + 14, r.warm, lo, hi);
    }

    // the dial: the lift vector rolled by the bank, 0 straight up
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.4)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dial.x, dial.y, dial.r, 0, Math.PI * 2);
    ctx.stroke();
    const a = (figure.bankDeg * Math.PI) / 180;
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(dial.x, dial.y);
    ctx.lineTo(dial.x + Math.sin(a) * dial.r, dial.y - Math.cos(a) * dial.r);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('lab.fig.lift-up'), dial.x, dial.y - dial.r - 3);
    ctx.textBaseline = 'top';
    ctx.fillText(t('lab.fig.lift-down'), dial.x, dial.y + dial.r + 3);
    ctx.fillStyle = r.input;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(bankText, dial.x - dial.r - 6, dial.y);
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
    void shownKm;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={canDrag ? t('lab.fig.range-hint') : ''}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="er-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canDrag && drag && axis.R > axis.L}
      <div
        class="er-pin"
        aria-hidden="true"
        style:left="{axis.L + (shownKm / axis.xMax) * (axis.R - axis.L)}px"
        style:top="{axis.y}px"
        onpointerdown={pinDown}
        onpointermove={pinMove}
        onpointerup={pinUp}
        onpointercancel={pinUp}
      ></div>
    {/if}
    {#if canDrag && drag}
      <input
        class="er-scrub"
        type="range"
        min={drag.min}
        max={drag.max}
        step={drag.step}
        value={figure.targetKm}
        onchange={slide}
        aria-label={t('lab.f.rangectl.target')}
        aria-valuetext={km(figure.targetKm)}
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .er-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .er-scrub {
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: 4px;
    width: calc(100% - 16px);
    min-height: 44px;
    accent-color: var(--color-accent-hover);
    background: transparent;
  }
  /* the pin's grab area: 44 px square over the triangle, which sits just above the axis */
  .er-pin {
    position: absolute;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -80%);
    cursor: ew-resize;
    touch-action: none;
  }
</style>

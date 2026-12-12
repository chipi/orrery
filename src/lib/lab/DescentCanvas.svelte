<!--
  DescentCanvas: the landing computer (lab-visuals proposals v2 §2.17), on one time scrub. Left,
  the phase portrait, height against descent speed: the schedule the computer tracks (v = k·h,
  floored at its terminal speed) as a wide dashed line under the path actually flown, so both
  show where they coincide; the region where even full braking cannot stop before the ground,
  v > √(2·a·h) with a the card's brake cap, hatched; the soft-touchdown box at the bottom. Right,
  a side view of the lander at the scrub time with a plume as long as the throttle, and the
  thrust as a share of the model's maximum against time. Everything from the kernel's run.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';
  import { REF_SOURCES } from '$lib/physics/reference-cases';

  type DG = Extract<FigureSpec, { kind: 'descent-guidance' }>;
  type Props = {
    figure: DG;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const ms = (v: number): string => `${fmtNumber(v, locale)} m/s`;
  const S = $derived(figure.samples);
  const tEnd = $derived(S[S.length - 1]?.tS ?? 0);
  let tNow = $state<number | null>(null);
  const tShow = $derived(tNow === null ? tEnd : Math.min(tNow, tEnd));
  const at = $derived.by(() => {
    const ts = S.map((s) => s.tS ?? 0);
    let j = ts.findIndex((v) => v >= tShow);
    if (j < 0) j = ts.length - 1;
    if (j === 0) j = 1;
    const u = ts[j] === ts[j - 1] ? 1 : (tShow - ts[j - 1]) / (ts[j] - ts[j - 1]);
    const lerp = (a: number, b: number): number => a + (b - a) * Math.max(0, Math.min(1, u));
    return {
      hM: lerp(S[j - 1].altKm, S[j].altKm) * 1000,
      v: lerp(S[j - 1].speedMs, S[j].speedMs),
      thr: lerp(S[j - 1].throttle ?? 0, S[j].throttle ?? 0),
    };
  });

  const title = $derived(t('lab.fig.descent-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.scale-descent'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...(figure.reference?.sources ?? []).map((s) =>
        t('lab.fig.reference', { source: REF_SOURCES[s as keyof typeof REF_SOURCES].title }),
      ),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.f.pdescent.touchdown'), value: ltr(ms(figure.touchdownMs)) },
    {
      label: t('lab.f.pdescent.decel'),
      value: ltr(`${fmtNumber(figure.peakDecelG, locale)} g`),
    },
    { label: t('lab.f.pdescent.dv'), value: ltr(ms(figure.dvUsedMs)) },
    { label: 'T+', value: ltr(`${fmtNumber(Math.round(tShow), locale)} s`) },
    ...(figure.reference
      ? [
          {
            label: t(figure.reference.labelKey),
            value: t('lab.fig.descent-reference', {
              h: ltr(`${fmtNumber(Math.round(figure.reference.startAltKm * 10) / 10, locale)} km`),
              s: ltr(`${fmtNumber(Math.round(figure.reference.durationS), locale)} s`),
              v: ltr(ms(Math.round(figure.reference.touchdownMs * 100) / 100)),
            }),
          },
        ]
      : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : readouts
          .slice(0, 3)
          .map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`)
          .join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(1.6);
  type Box = { x: number; y: number; w: number; h: number };

  function niceStep(span: number, px: number, gap = 55): number {
    const raw = span / Math.max(1, px / gap);
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw) ?? 10 * p;
  }

  function tag(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    b: Box,
  ): void {
    const w = ctx.measureText(text).width + 6;
    const bx = Math.max(b.x, Math.min(x, b.x + b.w - w));
    ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
    ctx.fillRect(bx, y - 8, w, 16);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 3, y);
  }

  function portrait(
    ctx: CanvasRenderingContext2D,
    b: Box,
    r: ReturnType<typeof figureRoles>,
  ): void {
    const hMax = (figure.startAltKm ?? Math.max(...S.map((s) => s.altKm))) * 1000;
    const vMax = Math.max(...S.map((s) => s.speedMs)) * 1.12;
    const p = { x: b.x + 40, y: b.y + 22, w: b.w - 52, h: b.h - 58 };
    if (p.w <= 0 || p.h <= 0) return;
    const X = (v: number): number => p.x + (Math.min(v, vMax) / vMax) * p.w;
    const Y = (hh: number): number => p.y + p.h - (hh / hMax) * p.h;
    // too fast to stop: v > √(2·a·h)
    const a = figure.maxBrakeMs2 ?? 0;
    if (a > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      for (let i = 0; i <= 60; i += 1) {
        const hh = (hMax * i) / 60;
        ctx.lineTo(X(Math.sqrt(2 * a * hh)), Y(hh));
      }
      ctx.lineTo(X(vMax), Y(hMax));
      ctx.lineTo(X(vMax), Y(0));
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = `rgba(${rgbOf(r.danger)},0.1)`;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = `rgba(${rgbOf(r.danger)},0.45)`;
      ctx.lineWidth = 1;
      for (let k = -p.h; k < p.w + p.h; k += 8) {
        ctx.beginPath();
        ctx.moveTo(p.x + k, p.y + p.h);
        ctx.lineTo(p.x + k + p.h, p.y);
        ctx.stroke();
      }
      ctx.restore();
      // at the right edge, just above the hatching there (where √(2·a·h) meets the axis end),
      // clear of the soft-touchdown label on the floor; a label wider than 70% of the plot wraps
      // at the space nearest its middle, the second line above the first
      const hEdge = Math.min(hMax, (vMax * vMax) / (2 * a));
      const label = t('lab.fig.too-fast');
      let lines = [label];
      if (ctx.measureText(label).width + 6 > p.w * 0.7) {
        const mid = label.length / 2;
        const spaces = [...label.matchAll(/ /g)].map((m) => m.index ?? 0);
        const cut = spaces.sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0];
        if (cut !== undefined) lines = [label.slice(0, cut), label.slice(cut + 1)];
      }
      const yLabel = Math.max(p.y + 26, Math.min(Y(hEdge) - 10, Y(0) - 44));
      lines.forEach((line, i) => {
        const tw = ctx.measureText(line).width + 6;
        tag(ctx, line, p.x + p.w - tw, yLabel - (lines.length - 1 - i) * 16, r.danger, p);
      });
    }
    // axes
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y + p.h);
    ctx.lineTo(p.x + p.w, p.y + p.h);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const hs = niceStep(hMax, p.h, 34);
    for (let hh = 0; hh <= hMax + 1e-9; hh += hs)
      ctx.fillText(fmtNumber(hh, locale), p.x - 4, Y(hh));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const vs = niceStep(vMax, p.w);
    for (let v = 0; v <= vMax; v += vs) ctx.fillText(fmtNumber(v, locale), X(v), p.y + p.h + 4);
    ctx.textAlign = 'left';
    ctx.fillText(t('lab.fig.speed-axis'), p.x, p.y + p.h + 20);
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('lab.fig.height-m'), b.x + 4, p.y - 6);

    // the soft-touchdown box
    const soft = figure.softMs ?? 3;
    ctx.strokeStyle = r.cool;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(X(0), Y(0) - 14, Math.max(6, X(soft) - X(0)), 14);
    // the schedule, wide and dashed, under the path
    const k = figure.scheduleGain;
    ctx.strokeStyle = `rgba(${rgbOf(r.warm)},0.8)`;
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    const floorH = figure.terminalMs / k;
    ctx.moveTo(X(figure.terminalMs), Y(0));
    ctx.lineTo(X(figure.terminalMs), Y(floorH));
    ctx.lineTo(X(Math.min(vMax, k * hMax)), Y(Math.min(hMax, vMax / k)));
    ctx.stroke();
    ctx.setLineDash([]);
    // the path flown
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2;
    ctx.beginPath();
    S.forEach((s, i) =>
      i === 0
        ? ctx.moveTo(X(s.speedMs), Y(s.altKm * 1000))
        : ctx.lineTo(X(s.speedMs), Y(s.altKm * 1000)),
    );
    ctx.stroke();
    ctx.fillStyle = r.ink;
    ctx.beginPath();
    ctx.arc(X(at.v), Y(at.hM), 5, 0, Math.PI * 2);
    ctx.fill();
    // labels: the schedule near its top, the path at its start, the box under the axis title
    const hS = Math.min(hMax * 0.8, (vMax / k) * 0.8);
    tag(ctx, t('lab.fig.schedule', { k: fmtNumber(k, locale) }), X(k * hS) + 8, Y(hS), r.warm, p);
    const s0 = S[0];
    tag(ctx, t('lab.fig.path-flown'), X(s0.speedMs) - 80, Y(s0.altKm * 1000) + 14, r.input, p);
    ctx.font = sceneFont(11);
    tag(
      ctx,
      t('lab.fig.soft-box', { v: fmtNumber(soft, locale) }),
      X(soft) + 6,
      Y(0) - 22,
      r.cool,
      p,
    );
  }

  function sideAndThrust(
    ctx: CanvasRenderingContext2D,
    b: Box,
    r: ReturnType<typeof figureRoles>,
    stacked: boolean,
  ): void {
    const hMax = (figure.startAltKm ?? 2.5) * 1000;
    // the side view: a column with the ground, the lander at its height, the plume
    const sv: Box = stacked
      ? { x: b.x, y: b.y, w: b.w * 0.3, h: b.h }
      : { x: b.x, y: b.y, w: b.w, h: b.h * 0.55 };
    const col = { x: sv.x + sv.w / 2, top: sv.y + 20, bot: sv.y + sv.h - 10 };
    ctx.fillStyle = `rgba(${rgbOf(r.textDim)},0.35)`;
    ctx.fillRect(sv.x + 10, col.bot, sv.w - 20, 3);
    const ly = col.bot - (at.hM / hMax) * (col.bot - col.top - 20) - 12;
    // plume (length ∝ throttle) under the nozzle
    const plume = 6 + at.thr * 34;
    const grad = ctx.createLinearGradient(col.x, ly + 10, col.x, ly + 10 + plume);
    grad.addColorStop(0, `rgba(${rgbOf(r.warm)},0.95)`);
    grad.addColorStop(1, `rgba(${rgbOf(r.warm)},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(col.x - 4, ly + 10);
    ctx.lineTo(col.x + 4, ly + 10);
    ctx.lineTo(col.x, ly + 10 + plume);
    ctx.closePath();
    ctx.fill();
    // the lander: a body, a nozzle and two legs (our own glyph)
    ctx.fillStyle = r.text;
    ctx.fillRect(col.x - 9, ly - 8, 18, 12);
    ctx.fillStyle = r.textDim;
    ctx.fillRect(col.x - 3, ly + 4, 6, 6);
    ctx.strokeStyle = r.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(col.x - 8, ly + 3);
    ctx.lineTo(col.x - 15, ly + 12);
    ctx.moveTo(col.x + 8, ly + 3);
    ctx.lineTo(col.x + 15, ly + 12);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${fmtNumber(Math.round(at.hM), locale)} m`, col.x, sv.y + 2);

    // thrust against time
    const th: Box = stacked
      ? { x: b.x + b.w * 0.3 + 30, y: b.y + 18, w: b.w * 0.7 - 40, h: b.h - 54 }
      : { x: b.x + 36, y: b.y + b.h * 0.55 + 22, w: b.w - 46, h: b.h * 0.45 - 58 };
    if (th.w <= 0 || th.h <= 10 || tEnd <= 0) return;
    const X = (s: number): number => th.x + (s / tEnd) * th.w;
    const Y = (f: number): number => th.y + th.h - f * th.h;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(th.x, th.y);
    ctx.lineTo(th.x, th.y + th.h);
    ctx.lineTo(th.x + th.w, th.y + th.h);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const f of [0, 0.5, 1]) ctx.fillText(`${fmtNumber(f * 100, locale)}`, th.x - 4, Y(f));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const ts = niceStep(tEnd, th.w);
    for (let s = 0; s <= tEnd; s += ts) ctx.fillText(fmtNumber(s, locale), X(s), th.y + th.h + 3);
    ctx.textAlign = 'left';
    ctx.fillText(`${t('lab.axis.time')} (s)`, th.x, th.y + th.h + 17);
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('lab.fig.thrust-axis'), th.x - 30, th.y - 4);
    ctx.strokeStyle = r.warm;
    ctx.lineWidth = 2;
    ctx.beginPath();
    S.forEach((s, i) =>
      i === 0
        ? ctx.moveTo(X(s.tS ?? 0), Y(s.throttle ?? 0))
        : ctx.lineTo(X(s.tS ?? 0), Y(s.throttle ?? 0)),
    );
    ctx.stroke();
    ctx.strokeStyle = `rgba(${rgbOf(r.ink)},0.8)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(tShow), th.y);
    ctx.lineTo(X(tShow), th.y + th.h);
    ctx.stroke();
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    // phones: taller, so the lander's column below the portrait has room to show the descent
    const want = w < 520 ? 0.64 : 1.6;
    if (want !== aspect) aspect = want;
    if (S.length < 2 || S[0].tS === undefined) return;
    if (progress < 1) ctx.globalAlpha = progress;
    const plotH = h - 50;
    const wide = w >= 520;
    const left: Box = wide
      ? { x: 0, y: 0, w: w * 0.56, h: plotH }
      : { x: 0, y: 0, w, h: plotH * 0.52 };
    const right: Box = wide
      ? { x: w * 0.56, y: 0, w: w * 0.44, h: plotH }
      : { x: 0, y: plotH * 0.52, w, h: plotH * 0.48 };
    portrait(ctx, left, r);
    sideAndThrust(ctx, right, r, !wide);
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
    void tShow;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={t('lab.fig.descent-hint')}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="dg-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if tEnd > 0}
      <input
        class="dg-scrub"
        type="range"
        min="0"
        max={Math.ceil(tEnd * 10) / 10}
        step="0.1"
        value={tShow}
        oninput={(e) => (tNow = Number((e.currentTarget as HTMLInputElement).value))}
        aria-label={`${t('lab.axis.time')} (s)`}
        aria-valuetext="{fmtNumber(Math.round(tShow), locale)} s, {fmtNumber(
          Math.round(at.hM),
          locale,
        )} m, {ms(at.v)}"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .dg-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .dg-scrub {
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

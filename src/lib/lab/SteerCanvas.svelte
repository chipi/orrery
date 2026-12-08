<!--
  SteerCanvas: a lifting entry steered by bank (lab-visuals proposals v2 §2.18), three panels on
  one time scrub. Top, the corridor in entry angle: the ballistic bar and the lifting bar, the
  angle being flown, and the flown lunar returns' angles (Apollo 11, R3; Artemis I, R11) on the
  lifting row. Middle, the path: altitude against downrange from the kernel's 2-DOF simulation,
  height exaggerated by a stated factor, the capsule at the scrub time and a dial with its bank
  (0 = lift up). Bottom, the deceleration in g against time, the learner's g limit as a red rule
  and Apollo 11's two sensed peaks (R3) marked at the right edge for comparison.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { REFERENCE_CASES } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type ES = Extract<FigureSpec, { kind: 'entry-steering' }>;
  type Props = {
    figure: ES;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const deg = (v: number): string => `${fmtNumber(v, locale)}°`;
  const traj = $derived(figure.trajectory);
  const tEnd = $derived(traj[traj.length - 1]?.tS ?? 0);
  let tNow = $state<number | null>(null);
  const tShow = $derived(tNow === null ? tEnd : Math.min(tNow, tEnd));
  const at = $derived.by(() => {
    const ts = traj.map((s) => s.tS ?? 0);
    // linear in time between the two samples either side of the scrub
    const i = Math.max(
      1,
      ts.findIndex((v) => v >= tShow),
    );
    const j = ts.findIndex((v) => v >= tShow) < 0 ? ts.length - 1 : i;
    const u = ts[j] === ts[j - 1] ? 1 : (tShow - ts[j - 1]) / (ts[j] - ts[j - 1]);
    const pick = (k: 'altKm' | 'downrangeKm' | 'g' | 'cosBank' | 'speedKms'): number => {
      const a = traj[j - 1][k] ?? 0;
      const b = traj[j][k] ?? 0;
      return a + (b - a) * Math.max(0, Math.min(1, u));
    };
    return {
      altKm: pick('altKm'),
      downrangeKm: pick('downrangeKm'),
      g: pick('g'),
      bankDeg: (Math.acos(Math.max(-1, Math.min(1, pick('cosBank')))) * 180) / Math.PI,
      speedKms: pick('speedKms'),
    };
  });

  const title = $derived(t('lab.fig.steer-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.scale-steer'),
      ...(figure.referencePeaksG
        ? [
            t('lab.fig.apollo-sensed', {
              g: fmtNumber(REFERENCE_CASES.apollo11.values.maxEntryG.value, locale),
            }),
          ]
        : []),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.f.esteer.liftwidth'), value: ltr(deg(figure.liftWidthDeg)) },
    { label: t('lab.f.esteer.ballwidth'), value: ltr(deg(figure.ballWidthDeg)) },
    {
      label: t('lab.f.esteer.peakg'),
      value: ltr(`${fmtNumber(figure.peakGeeAtEntry, locale)} g`),
    },
    { label: 'T+', value: ltr(`${fmtNumber(Math.round(tShow), locale)} s`) },
    { label: t('lab.f.rangectl.bank'), value: ltr(deg(Math.round(at.bankDeg))) },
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
  let aspect = $state(1.05);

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

  function niceStep(span: number, px: number, gap = 60): number {
    const raw = span / Math.max(1, px / gap);
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw) ?? 10 * p;
  }

  /** x-axis ticks with their numbers under a baseline. */
  function xTicks(
    ctx: CanvasRenderingContext2D,
    max: number,
    X: (v: number) => number,
    y: number,
    px: number,
    color: string,
  ): void {
    const step = niceStep(max, px);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let v = 0; v <= max + 1e-9; v += step) {
      ctx.beginPath();
      ctx.moveTo(X(v), y);
      ctx.lineTo(X(v), y + 3);
      ctx.stroke();
      ctx.fillText(fmtNumber(v, locale), X(v), y + 4);
    }
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const want = w < 520 ? 0.54 : 1.0;
    if (want !== aspect) aspect = want;
    if (traj.length < 2 || traj[0].tS === undefined) return;
    if (progress < 1) ctx.globalAlpha = progress;
    const L = 16;
    const R = w - 16;
    const lo = L - 4;
    const hi = R + 4;
    const plotH = h - 50;

    // ── A: the corridor in entry angle ──
    const refs = figure.reference ?? [];
    const angles = [
      figure.ballShallowDeg,
      figure.ballSteepDeg,
      figure.liftShallowDeg,
      figure.liftSteepDeg,
      figure.entryAngleDeg,
      ...refs.map((q) => q.angleDeg),
    ].filter((v) => v > 0);
    const a0 = Math.max(0, Math.floor(Math.min(...angles)) - 1);
    const a1 = Math.ceil(Math.max(...angles)) + 1;
    const labelW =
      Math.max(
        ctx.measureText(t('lab.fig.ballistic-row')).width,
        ctx.measureText(t('lab.fig.lifting-row', { ld: fmtNumber(figure.liftToDrag, locale) }))
          .width,
      ) + 12;
    const narrow = w < 520;
    const bx0 = narrow ? L : L + labelW;
    const XA = (d: number): number => bx0 + ((d - a0) / (a1 - a0)) * (R - bx0);
    const row1 = narrow ? 30 : 22;
    const row2 = narrow ? row1 + 40 : row1 + 26;
    const bar = (y: number, s: number, e: number, color: string, label: string): void => {
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = narrow ? 'bottom' : 'middle';
      ctx.fillText(label, L, narrow ? y - 10 : y);
      if (e > s) {
        ctx.fillStyle = `rgba(${rgbOf(color)},0.45)`;
        ctx.fillRect(XA(s), y - 8, XA(e) - XA(s), 16);
        ctx.fillStyle = r.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (XA(e) - XA(s) > 36) ctx.fillText(deg(e - s), (XA(s) + XA(e)) / 2, y);
      }
    };
    bar(row1, figure.ballShallowDeg, figure.ballSteepDeg, r.textDim, t('lab.fig.ballistic-row'));
    bar(
      row2,
      figure.liftShallowDeg,
      figure.liftSteepDeg,
      r.cool,
      t('lab.fig.lifting-row', { ld: fmtNumber(figure.liftToDrag, locale) }),
    );
    ctx.strokeStyle = r.cool;
    ctx.lineWidth = 1.5;
    for (const q of refs) {
      const x = XA(q.angleDeg);
      ctx.beginPath();
      ctx.moveTo(x, row2 - 13);
      ctx.lineTo(x + 5, row2 - 8);
      ctx.lineTo(x, row2 - 3);
      ctx.lineTo(x - 5, row2 - 8);
      ctx.closePath();
      ctx.stroke();
    }
    const ex = XA(figure.entryAngleDeg);
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex, row1 - 10);
    ctx.lineTo(ex, row2 + 10);
    ctx.stroke();
    const axA = row2 + 14;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx0, axA);
    ctx.lineTo(R, axA);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let d = a0; d <= a1; d += 1) {
      ctx.beginPath();
      ctx.moveTo(XA(d), axA);
      ctx.lineTo(XA(d), axA + 3);
      ctx.stroke();
      ctx.fillText(deg(d), XA(d), axA + 4);
    }
    // the flown angles named in one line under the axis
    const refLine = refs.map((q) => `◇ ${t(q.labelKey)} ${deg(q.angleDeg)}`).join('   ');
    ctx.fillStyle = r.cool;
    ctx.textAlign = 'left';
    ctx.fillText(refLine, L, axA + 20);
    tag(ctx, deg(figure.entryAngleDeg), ex, row1 - 16, r.input, lo, hi);

    // ── B: the path, altitude against downrange ──
    const bTop = axA + 56;
    const bBot = bTop + (plotH - bTop) * 0.44;
    const xMax = Math.max(...traj.map((s) => s.downrangeKm ?? 0)) * 1.04 || 1;
    const aMax = 125;
    const XB = (x: number): number => L + (x / xMax) * (R - L);
    const YB = (a: number): number => bBot - (a / aMax) * (bBot - bTop - 14);
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${t('lab.axis.altitude')} (km)`, L, bTop - 14);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.beginPath();
    ctx.moveTo(L, bBot);
    ctx.lineTo(R, bBot);
    ctx.stroke();
    for (const a of [50, 100]) {
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.1)`;
      ctx.beginPath();
      ctx.moveTo(L, YB(a));
      ctx.lineTo(R, YB(a));
      ctx.stroke();
      ctx.fillStyle = r.textDim;
      ctx.textBaseline = 'bottom';
      ctx.fillText(fmtNumber(a, locale), L + 2, YB(a) - 1);
    }
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2;
    ctx.beginPath();
    traj.forEach((s, i) =>
      i === 0
        ? ctx.moveTo(XB(s.downrangeKm ?? 0), YB(s.altKm))
        : ctx.lineTo(XB(s.downrangeKm ?? 0), YB(s.altKm)),
    );
    ctx.stroke();
    ctx.fillStyle = r.ink;
    ctx.beginPath();
    ctx.arc(XB(at.downrangeKm), YB(at.altKm), 5, 0, Math.PI * 2);
    ctx.fill();
    xTicks(ctx, xMax / 1.04, XB, bBot, R - L, r.textDim);
    ctx.fillStyle = r.textDim;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(t('lab.fig.downrange-km'), L, bBot + 18);
    const n = (bBot - bTop - 14) / aMax / ((R - L) / xMax);
    ctx.textAlign = 'right';
    ctx.fillText(
      t('lab.fig.height-x', {
        n: fmtNumber(n >= 10 ? Math.round(n / 10) * 10 : Math.round(n), locale),
      }),
      R,
      bBot + 18,
    );
    // the bank dial, top right of the path panel
    const dial = { x: R - 26, y: bTop + 20, r: 18 };
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.4)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dial.x, dial.y, dial.r, 0, Math.PI * 2);
    ctx.stroke();
    const b = (at.bankDeg * Math.PI) / 180;
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(dial.x, dial.y);
    ctx.lineTo(dial.x + Math.sin(b) * dial.r, dial.y - Math.cos(b) * dial.r);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('lab.fig.lift-up'), dial.x, dial.y - dial.r - 2);
    ctx.textBaseline = 'top';
    ctx.fillText(t('lab.fig.lift-down'), dial.x, dial.y + dial.r + 2);
    ctx.fillStyle = r.input;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(deg(Math.round(at.bankDeg)), dial.x - dial.r - 6, dial.y);

    // ── C: g against time ──
    const cTop = bBot + 56;
    const cBot = plotH - 32;
    if (cBot - cTop > 30) {
      const gMax =
        Math.max(figure.gLimitG, figure.peakGeeAtEntry, ...(figure.referencePeaksG ?? [])) * 1.1;
      const XC = (s: number): number => L + (s / tEnd) * (R - L - 70);
      const YC = (g: number): number => cBot - (g / gMax) * (cBot - cTop);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L, cTop);
      ctx.lineTo(L, cBot);
      ctx.lineTo(R - 70, cBot);
      ctx.stroke();
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(t('lab.fig.decel-g'), L, cTop - 2);
      const gStep = niceStep(gMax, cBot - cTop, 22);
      ctx.textBaseline = 'middle';
      for (let g = gStep; g < gMax; g += gStep) {
        ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.1)`;
        ctx.beginPath();
        ctx.moveTo(L, YC(g));
        ctx.lineTo(R - 70, YC(g));
        ctx.stroke();
        ctx.fillText(fmtNumber(g, locale), L + 3, YC(g) - 6);
      }
      xTicks(ctx, tEnd, XC, cBot, R - L - 70, r.textDim);
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(t('lab.fig.time-since-entry'), L, cBot + 18);
      // the g limit
      ctx.strokeStyle = r.danger;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(L, YC(figure.gLimitG));
      ctx.lineTo(R - 70, YC(figure.gLimitG));
      ctx.stroke();
      ctx.setLineDash([]);
      tag(
        ctx,
        `${t('lab.fig.g-limit')} ${fmtNumber(figure.gLimitG, locale)} g`,
        L + 70,
        YC(figure.gLimitG) + 10,
        r.danger,
        lo,
        R - 74,
      );
      ctx.strokeStyle = r.warm;
      ctx.lineWidth = 2;
      ctx.beginPath();
      traj.forEach((s, i) =>
        i === 0 ? ctx.moveTo(XC(s.tS ?? 0), YC(s.g ?? 0)) : ctx.lineTo(XC(s.tS ?? 0), YC(s.g ?? 0)),
      );
      ctx.stroke();
      ctx.strokeStyle = `rgba(${rgbOf(r.ink)},0.8)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(XC(tShow), cTop);
      ctx.lineTo(XC(tShow), cBot);
      ctx.stroke();
      // Apollo 11's two peaks at the right edge
      const peaks = figure.referencePeaksG ?? [];
      if (peaks.length > 0) {
        ctx.strokeStyle = r.cool;
        ctx.lineWidth = 1.5;
        for (const g of peaks) {
          ctx.beginPath();
          ctx.moveTo(R - 66, YC(g));
          ctx.lineTo(R - 50, YC(g));
          ctx.stroke();
        }
        ctx.fillStyle = r.cool;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const ys = peaks.map(YC);
        const words = t('lab.fig.apollo-peaks').split(' ');
        const lines: string[] = [];
        for (const wd of words) {
          const lastLine = lines[lines.length - 1];
          if (lastLine && ctx.measureText(`${lastLine} ${wd}`).width < 60)
            lines[lines.length - 1] = `${lastLine} ${wd}`;
          else lines.push(wd);
        }
        for (const g of peaks) lines.push(`${fmtNumber(g, locale)} g`);
        const y0 = Math.max(cTop - 44, Math.min(...ys) - 10 - lines.length * 13);
        lines.forEach((ln, i) => ctx.fillText(ln, R - 62, y0 + i * 13));
      }
    }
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
  hint={t('lab.fig.steer-hint')}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="st-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if tEnd > 0}
      <input
        class="st-scrub"
        type="range"
        min="0"
        max={Math.ceil(tEnd)}
        step="1"
        value={Math.round(tShow)}
        oninput={(e) => (tNow = Number((e.currentTarget as HTMLInputElement).value))}
        aria-label={t('lab.fig.time-since-entry')}
        aria-valuetext="{fmtNumber(Math.round(tShow), locale)} s, {fmtNumber(at.g, locale)} g, {deg(
          Math.round(at.bankDeg),
        )}"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .st-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .st-scrub {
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

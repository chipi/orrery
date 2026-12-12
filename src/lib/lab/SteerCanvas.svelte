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

  // Two handles, each previewed while dragged and committed on release (one kernel run, as with
  // the card's sliders, which stay the keyboard path): the entry-angle line on the corridor bars,
  // and the bank dial, whose needle is the lift vector seen nose-on: its angle the bank, its
  // length the lift-to-drag.
  const LD_MAX = 0.6;
  const canDrag = (key: string): boolean => !!onInput && !lockedKeys.includes(key);
  const canBank = $derived(figure.bankDeg !== undefined && canDrag('bankDeg'));
  let geo = $state({ a0: 0, a1: 1, bx0: 0, R: 1, row1: 0, row2: 0, dx: 0, dy: 0, dr: 1 });
  let angleNow = $state<number | null>(null);
  let dialNow = $state<{ bankDeg: number; ld: number } | null>(null);
  const shownAngle = $derived(angleNow ?? figure.entryAngleDeg);
  function localXY(e: PointerEvent): { x: number; y: number } {
    const rect = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function angleDown(e: PointerEvent): void {
    if (!canDrag('entryAngleDeg')) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    angleNow = figure.entryAngleDeg;
    e.preventDefault();
  }
  function angleMove(e: PointerEvent): void {
    if (angleNow === null) return;
    const { x } = localXY(e);
    const a = geo.a0 + ((x - geo.bx0) / (geo.R - geo.bx0)) * (geo.a1 - geo.a0);
    angleNow = Math.min(9, Math.max(3, Math.round(a / 0.02) * 0.02));
  }
  function angleUp(): void {
    if (angleNow === null) return;
    const v = Number(angleNow.toFixed(2));
    angleNow = null;
    if (v !== figure.entryAngleDeg) onInput!('entryAngleDeg', v);
  }
  function dialAt(e: PointerEvent): { bankDeg: number; ld: number } {
    const { x, y } = localXY(e);
    const dx = x - geo.dx;
    const dy = y - geo.dy;
    const bank = Math.round((Math.abs(Math.atan2(dx, -dy)) * 180) / Math.PI / 5) * 5;
    const ld = Math.round((Math.min(1, Math.hypot(dx, dy) / geo.dr) * LD_MAX) / 0.05) * 0.05;
    return { bankDeg: bank, ld: canDrag('liftToDrag') ? ld : figure.liftToDrag };
  }
  function dialDown(e: PointerEvent): void {
    if (!canBank) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dialNow = dialAt(e);
    e.preventDefault();
  }
  function dialMove(e: PointerEvent): void {
    if (dialNow === null) return;
    dialNow = dialAt(e);
  }
  function dialUp(): void {
    if (dialNow === null) return;
    const { bankDeg, ld } = dialNow;
    dialNow = null;
    if (bankDeg !== figure.bankDeg) onInput!('bankDeg', bankDeg);
    if (Math.abs(ld - figure.liftToDrag) > 1e-9) onInput!('liftToDrag', Number(ld.toFixed(2)));
  }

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
      ctx.textBaseline = 'middle';
      if (!narrow) ctx.fillText(label, L, y); // narrow: drawn above the bar, over the angle line
      if (e > s) {
        ctx.fillStyle = `rgba(${rgbOf(color)},0.45)`;
        ctx.fillRect(XA(s), y - 8, XA(e) - XA(s), 16);
        ctx.fillStyle = r.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // the width in the bar, clear of the angle line and the flown angles' diamonds (on the
        // bar when narrow): the middle, else the middle of a side; none fits, the readout has it
        const text = deg(e - s);
        const half = ctx.measureText(text).width / 2 + 5;
        const lineX = XA(shownAngle);
        const marks = [lineX, ...(narrow && y === row2 ? refs.map((q) => XA(q.angleDeg)) : [])];
        const xs = [
          XA(s),
          ...marks.filter((m) => m > XA(s) && m < XA(e)).sort((p, q) => p - q),
          XA(e),
        ];
        const spots = [(XA(s) + XA(e)) / 2, ...xs.slice(1).map((x1, k) => (xs[k] + x1) / 2)];
        const cx = spots.find(
          (c) =>
            c - half >= XA(s) && c + half <= XA(e) && marks.every((m) => Math.abs(c - m) >= half),
        );
        if (cx !== undefined) ctx.fillText(text, cx, y);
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
    // the flown angles' diamonds: above the lifting bar, or on it when its name sits above it
    const dy = narrow ? row2 : row2 - 8;
    for (const q of refs) {
      const x = XA(q.angleDeg);
      ctx.beginPath();
      ctx.moveTo(x, dy - 5);
      ctx.lineTo(x + 5, dy);
      ctx.lineTo(x, dy + 5);
      ctx.lineTo(x - 5, dy);
      ctx.closePath();
      ctx.stroke();
    }
    const ex = XA(shownAngle);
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
    tag(ctx, deg(shownAngle), ex, row1 - 16, r.input, lo, hi);
    // on a narrow figure the rows' names sit above the bars, where the angle line crosses them:
    // redraw them over it on the ground
    if (narrow) {
      const names = [
        t('lab.fig.ballistic-row'),
        t('lab.fig.lifting-row', { ld: fmtNumber(figure.liftToDrag, locale) }),
      ];
      [row1, row2].forEach((y, i) =>
        tag(ctx, names[i], L + ctx.measureText(names[i]).width / 2 + 3, y - 16, r.textDim, lo, hi),
      );
    }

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
    // left of the right-hand column, where Apollo 11's peak label can climb this high
    ctx.fillText(
      t('lab.fig.height-x', {
        n: fmtNumber(n >= 10 ? Math.round(n / 10) * 10 : Math.round(n), locale),
      }),
      R - 70,
      bBot + 18,
    );
    // the bank dial, top right of the path panel: the lift vector nose-on, its length the L/D
    const dial = canBank ? { x: R - 30, y: bTop + 26, r: 24 } : { x: R - 26, y: bTop + 20, r: 18 };
    const nextGeo = { a0, a1, bx0, R, row1, row2, dx: dial.x, dy: dial.y, dr: dial.r };
    if (untrack(() => JSON.stringify(geo) !== JSON.stringify(nextGeo)))
      untrack(() => (geo = nextGeo));
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.4)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dial.x, dial.y, dial.r, 0, Math.PI * 2);
    ctx.stroke();
    const b = ((dialNow?.bankDeg ?? at.bankDeg) * Math.PI) / 180;
    const len = canBank
      ? (Math.min(LD_MAX, dialNow?.ld ?? figure.liftToDrag) / LD_MAX) * dial.r
      : dial.r;
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(dial.x, dial.y);
    ctx.lineTo(dial.x + Math.sin(b) * len, dial.y - Math.cos(b) * len);
    ctx.stroke();
    if (canBank) {
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(dial.x + Math.sin(b) * len, dial.y - Math.cos(b) * len, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    // centred on the dial, but kept inside the canvas when the word is wider than the margin
    const inside = (s: string): number => Math.min(dial.x, w - 2 - ctx.measureText(s).width / 2);
    ctx.fillText(t('lab.fig.lift-up'), inside(t('lab.fig.lift-up')), dial.y - dial.r - 2);
    ctx.textBaseline = 'top';
    ctx.fillText(t('lab.fig.lift-down'), inside(t('lab.fig.lift-down')), dial.y + dial.r + 2);
    ctx.fillStyle = r.input;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(deg(Math.round(dialNow?.bankDeg ?? at.bankDeg)), dial.x - dial.r - 6, dial.y);
    if (canBank) {
      ctx.fillText(
        `L/D ${fmtNumber(dialNow?.ld ?? figure.liftToDrag, locale)}`,
        dial.x - dial.r - 6,
        dial.y + 14,
      );
    }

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
    void angleNow;
    void dialNow;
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
    {#if canDrag('entryAngleDeg')}
      <div
        class="st-angle"
        aria-hidden="true"
        style:left="{geo.bx0 + ((shownAngle - geo.a0) / (geo.a1 - geo.a0)) * (geo.R - geo.bx0)}px"
        style:top="{geo.row1 - 14}px"
        style:height="{geo.row2 - geo.row1 + 28}px"
        onpointerdown={angleDown}
        onpointermove={angleMove}
        onpointerup={angleUp}
        onpointercancel={angleUp}
      ></div>
    {/if}
    {#if canBank}
      <div
        class="st-dial"
        aria-hidden="true"
        style:left="{geo.dx}px"
        style:top="{geo.dy}px"
        style:width="{geo.dr * 2 + 20}px"
        style:height="{geo.dr * 2 + 20}px"
        onpointerdown={dialDown}
        onpointermove={dialMove}
        onpointerup={dialUp}
        onpointercancel={dialUp}
      ></div>
    {/if}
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
  .st-angle {
    position: absolute;
    width: 44px;
    transform: translateX(-50%);
    cursor: ew-resize;
    touch-action: none;
  }
  .st-dial {
    position: absolute;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    cursor: grab;
    touch-action: none;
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

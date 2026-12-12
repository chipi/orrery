<!--
  FlybyCanvas: a gravity assist in two frames (lab-visuals proposals v2 §2.10). Left, the planet's
  frame to scale: the planet at its true radius, the hyperbola through the closest approach (from
  r_p, v∞ and the planet's µ, JPL's GM), the inside of the planet hatched, and beside it the two
  v∞ arrows from one point, equal in length, with the turn between them. Right, the Sun's frame:
  the planet's velocity, then v∞ before and after added tip to tail, so the craft's velocity
  before and after and the speed gained read off directly; the circle of every v∞ the flyby could
  leave with shows the 2·v∞ ceiling at its far side. A log slider sets the closest approach;
  Voyager 2's (R27, JPL Horizons) is ticked on its scale.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { REF_SOURCES, REFERENCE_CASES } from '$lib/physics/reference-cases';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type AT = Extract<FigureSpec, { kind: 'assist-turn' }>;
  type Props = {
    figure: AT;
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
  const kms = (v: number): string => `${fmtNumber(v, locale)} km/s`;
  const planet = $derived(t(figure.planetLabelKey ?? 'lab.body.jupiter'));
  const V2 = REFERENCE_CASES.voyager2Jupiter.values;
  // in the slider's own radii (the figure's planet radius), so the tick and the slider agree
  const voyagerRadii = $derived(
    figure.planetRadiusKm ? V2.closestApproachRange.value / figure.planetRadiusKm : null,
  );

  // the closest-approach slider: log scale, 1000 steps
  const drag = $derived(figure.drag);
  const canDrag = $derived(!!(onInput && drag && !lockedKeys.includes(drag.inputKey)));
  const toU = (r: number): number =>
    drag ? (1000 * Math.log(r / drag.min)) / Math.log(drag.max / drag.min) : 0;
  const fromU = (u: number): number => (drag ? drag.min * (drag.max / drag.min) ** (u / 1000) : 2);
  function slide(e: Event): void {
    if (!canDrag || !drag) return;
    const r = fromU(Number((e.currentTarget as HTMLInputElement).value));
    onInput!(drag.inputKey, Math.round(r / 0.05) * 0.05);
  }

  const title = $derived(t('lab.fig.flyby-title', { planet }));
  const provenanceText = $derived(
    [
      t('lab.fig.scale-flyby'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...((canDrag && drag && voyagerRadii !== null) || figure.voyager2
        ? [t('lab.fig.reference', { source: REF_SOURCES.R27.title })]
        : []),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.fig.turn'), value: ltr(`${fmtNumber(figure.turnDeg, locale)}°`) },
    ...(figure.gainKms !== undefined
      ? [{ label: t('lab.fig.speed-gain'), value: ltr(kms(figure.gainKms)) }]
      : []),
    { label: t('lab.fig.ceiling'), value: ltr(kms(figure.boostKms)) },
    ...(figure.periapsisRadii !== undefined
      ? [
          {
            label: t('lab.f.assistchain.periapsis'),
            value: ltr(fmtNumber(figure.periapsisRadii, locale)),
          },
        ]
      : []),
    ...(figure.voyager2
      ? [
          {
            label: t('lab.fig.voyager2-at', {
              planet: t(figure.planetLabelKey ?? 'lab.body.jupiter'),
            }),
            value: t('lab.fig.voyager2-flyby', {
              a: ltr(kms(figure.voyager2.vInfInKms)),
              b: ltr(kms(figure.voyager2.vInfOutKms)),
            }),
          },
        ]
      : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`).join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(1.6);

  type Box = { x: number; y: number; w: number; h: number };

  function arrow(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    width = 2,
  ): void {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 1) return;
    const head = Math.min(9, L * 0.4);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - Math.cos(a - 0.4) * head, y1 - Math.sin(a - 0.4) * head);
    ctx.lineTo(x1 - Math.cos(a + 0.4) * head, y1 - Math.sin(a + 0.4) * head);
    ctx.closePath();
    ctx.fill();
  }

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

  /** The planet's frame: the hyperbola to scale, and the v∞ compass. */
  function planetFrame(
    ctx: CanvasRenderingContext2D,
    b: Box,
    r: ReturnType<typeof figureRoles>,
  ): void {
    const e = figure.eccentricity!;
    const R = figure.planetRadiusKm!;
    const rp = figure.periapsisRadii! * R;
    const p = rp * (1 + e);
    const nuInf = Math.acos(-1 / e);
    // perifocal points out to 6 r_p, turned so the craft comes in moving left (−x), then
    // mirrored so it leaves upward, as in the Sun's frame (y up)
    const sinInf = Math.sin(nuInf);
    const rot = Math.PI - Math.atan2(e - 1 / e, sinInf);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 200; i += 1) {
      const nu = -nuInf + (2 * nuInf * i) / 200;
      const rr = p / (1 + e * Math.cos(nu));
      if (!(rr > 0) || rr > 6 * rp) continue;
      const x = rr * Math.cos(nu);
      const y = rr * Math.sin(nu);
      pts.push([x * Math.cos(rot) - y * Math.sin(rot), -(x * Math.sin(rot) + y * Math.cos(rot))]);
    }
    const xs = pts.map((q) => q[0]).concat([-R, R]);
    const ys = pts.map((q) => q[1]).concat([-R, R]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const inner = { x: b.x + 10, y: b.y + 26, w: b.w * 0.62 - 14, h: b.h - 36 };
    const s = Math.min(inner.w / (x1 - x0), inner.h / (y1 - y0));
    if (!(s > 0)) return; // a box too small to draw in (the first frame, before the aspect settles)
    const cx = inner.x + inner.w / 2 - ((x0 + x1) / 2) * s;
    const cy = inner.y + inner.h / 2 + ((y0 + y1) / 2) * s;
    const P = (q: [number, number]): [number, number] => [cx + q[0] * s, cy - q[1] * s];

    // the planet: its true radius, the inside hatched (no closer approach than the cloud tops)
    const Rpx = Math.max(1.5, R * s);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Rpx, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${rgbOf(r.warm)},0.25)`;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = `rgba(${rgbOf(r.danger)},0.55)`;
    ctx.lineWidth = 1;
    for (let k = -Rpx * 2; k < Rpx * 2; k += 6) {
      ctx.beginPath();
      ctx.moveTo(cx + k - Rpx, cy + Rpx);
      ctx.lineTo(cx + k + Rpx, cy - Rpx);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = `rgba(${rgbOf(r.warm)},0.8)`;
    ctx.beginPath();
    ctx.arc(cx, cy, Rpx, 0, Math.PI * 2);
    ctx.stroke();

    // the path, with its direction
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((q, i) => {
      const [x, y] = P(q);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    const end = P(pts[pts.length - 1]);
    const pre = P(pts[pts.length - 4]);
    arrow(ctx, pre[0], pre[1], end[0], end[1], r.input);
    if (Rpx > 14) tag(ctx, planet, cx, cy, r.text, 'center');
    else tag(ctx, planet, cx + Rpx + 4, cy + 12, r.text);
    if (Rpx > 18)
      tag(ctx, t('lab.fig.inside-planet'), cx, cy + Math.min(Rpx * 0.5, 22), r.danger, 'center');

    // the compass: v∞ before and after from one point, the turn between them
    const k = { x: b.x + b.w * 0.81, y: b.y + b.h * 0.55 };
    const L = Math.min(b.w * 0.15, b.h * 0.22);
    const d = (figure.turnDeg * Math.PI) / 180;
    const before = [k.x - L, k.y] as const;
    const after = [k.x - L * Math.cos(d), k.y - L * Math.sin(d)] as const;
    arrow(ctx, k.x, k.y, before[0], before[1], r.textDim);
    arrow(ctx, k.x, k.y, after[0], after[1], r.input);
    ctx.strokeStyle = r.warm;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(k.x, k.y, L * 0.42, Math.PI, Math.PI + d, false);
    ctx.stroke();
    ctx.font = sceneFont(11);
    tag(
      ctx,
      `${fmtNumber(figure.turnDeg, locale)}°`,
      k.x - L * 0.42 * Math.cos(d / 2) - 4,
      k.y - L * 0.42 * Math.sin(d / 2) - 10,
      r.warm,
      'right',
    );
    tag(ctx, 'v∞', before[0] - 4, before[1], r.textDim, 'right');
    tag(ctx, 'v∞', after[0], after[1] - 12, r.input, 'center');
  }

  /** The Sun's frame: the planet's velocity plus v∞, before and after, tip to tail. */
  function sunFrame(
    ctx: CanvasRenderingContext2D,
    b: Box,
    r: ReturnType<typeof figureRoles>,
  ): void {
    const vp = figure.planetKms!;
    const vi = figure.vInfKms;
    const xs = [0, vp - vi, vp + vi];
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const inner = { x: b.x + 16, y: b.y + 30, w: b.w - 32, h: b.h - 56 };
    const s = Math.min(inner.w / (x1 - x0), inner.h / (2 * vi || 1));
    if (!(s > 0)) return; // a box too small to draw in (the first frame, before the aspect settles)
    const ox = inner.x + (inner.w - (x1 - x0) * s) / 2 - x0 * s;
    const oy = inner.y + inner.h / 2;
    const S = (v: [number, number]): [number, number] => [ox + v[0] * s, oy - v[1] * s];
    const Pt = S([vp, 0]);
    // every v∞ the flyby could leave with: a circle around the planet's velocity's tip
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(Pt[0], Pt[1], vi * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const ceil = S([vp + vi, 0]);
    ctx.fillStyle = r.textDim;
    ctx.beginPath();
    ctx.arc(ceil[0], ceil[1], 3, 0, Math.PI * 2);
    ctx.fill();
    tag(ctx, '2v∞', ceil[0], ceil[1] + 14, r.textDim, 'center');

    const A = S(figure.helioIn!);
    const B = S(figure.helioOut!);
    arrow(ctx, ox, oy, Pt[0], Pt[1], `rgba(${rgbOf(r.warm)},0.9)`, 2.5);
    arrow(ctx, Pt[0], Pt[1], A[0], A[1], r.textDim, 1.5);
    arrow(ctx, Pt[0], Pt[1], B[0], B[1], r.input, 1.5);
    // before lies along the planet's velocity (a Hohmann arrival): drawn just below the axis
    arrow(ctx, ox, oy + 9, A[0], A[1] + 9, r.textDim, 2.5);
    arrow(ctx, ox, oy, B[0], B[1], r.ink, 2.5);
    ctx.fillStyle = r.text;
    ctx.beginPath();
    ctx.arc(ox, oy, 3, 0, Math.PI * 2);
    ctx.fill();
    tag(ctx, `${planet} ${kms(vp)}`, ox, oy + 42, r.warm);
    tag(
      ctx,
      `${t('lab.fig.before')} ${kms(Math.hypot(...figure.helioIn!))}`,
      ox,
      oy + 25,
      r.textDim,
    );
    const afterText = `${t('lab.fig.after')} ${kms(Math.hypot(...figure.helioOut!))}`;
    const aw = ctx.measureText(afterText).width + 6;
    tag(
      ctx,
      afterText,
      Math.max(b.x + 4, Math.min(B[0] - aw / 2, b.x + b.w - aw - 4)),
      B[1] - 14,
      r.ink,
    );
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const want = w < 480 ? 0.78 : 1.7;
    if (want !== aspect) aspect = want;
    if (figure.eccentricity === undefined || figure.helioIn === undefined) return;
    if (progress < 1) ctx.globalAlpha = progress;

    const axisH = canDrag ? 86 : 0;
    const plotH = h - axisH;
    const wide = w >= 480;
    const left: Box = wide
      ? { x: 0, y: 0, w: w * 0.55, h: plotH }
      : { x: 0, y: 0, w, h: plotH * 0.52 };
    const right: Box = wide
      ? { x: w * 0.55, y: 0, w: w * 0.45, h: plotH }
      : { x: 0, y: plotH * 0.52, w, h: plotH * 0.48 };
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    // panel headings, on two lines at the colon when one does not fit
    const heading = (text: string, bx: Box): number => {
      const cut = text.search(/[:：]/);
      const lines =
        ctx.measureText(text).width > bx.w - 20 && cut > 0
          ? [text.slice(0, cut + 1), text.slice(cut + 1).trim()]
          : [text];
      lines.forEach((ln, i) => ctx.fillText(ln, bx.x + 10, bx.y + 8 + i * 14));
      return lines.length;
    };
    const lh = heading(t('lab.fig.planet-frame', { planet }), left);
    const rh = heading(t('lab.fig.sun-frame'), right);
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
    planetFrame(ctx, { ...left, y: left.y + (lh - 1) * 14, h: left.h - (lh - 1) * 14 }, r);
    sunFrame(ctx, { ...right, y: right.y + (rh - 1) * 14, h: right.h - (rh - 1) * 14 }, r);
    ctx.globalAlpha = 1;

    // the slider's scale: closest approach in planet radii, log, Voyager 2's ticked
    if (canDrag && drag) {
      const y = h - 54;
      const X = (rr: number): number => 16 + (toU(rr) / 1000) * (w - 32);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.4)`;
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (const v of [1.05, 2, 5, 10, 20, 50, 100]) {
        ctx.beginPath();
        ctx.moveTo(X(v), y);
        ctx.lineTo(X(v), y + 5);
        ctx.stroke();
        ctx.fillText(fmtNumber(v === 1.05 ? 1 : v, locale), X(v), y - 2);
      }
      if (voyagerRadii !== null) {
        const vx = X(voyagerRadii);
        ctx.strokeStyle = r.cool;
        ctx.beginPath();
        ctx.moveTo(vx, y - 26);
        ctx.lineTo(vx, y + 5);
        ctx.stroke();
        ctx.fillStyle = r.cool;
        ctx.textAlign = 'left';
        ctx.fillText(t('lab.ref.voyager2'), vx + 4, y - 16);
      }
    }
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
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={canDrag ? t('lab.fig.flyby-hint') : ''}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="fb-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canDrag && drag}
      <input
        class="fb-scrub"
        type="range"
        min="0"
        max="1000"
        step="1"
        value={toU(figure.periapsisRadii ?? 2)}
        onchange={slide}
        aria-label={t('lab.f.assistchain.periapsis')}
        aria-valuetext="{fmtNumber(figure.periapsisRadii ?? 2, locale)}, {t(
          'lab.fig.turn',
        )} {fmtNumber(figure.turnDeg, locale)}°"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .fb-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .fb-scrub {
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

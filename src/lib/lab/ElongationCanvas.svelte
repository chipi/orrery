<!--
  ElongationCanvas: where a planet is against the Sun, and how it looks (lab-visuals proposals v2
  §2.14). Above (or left): the Sun, Earth and the planet from above, the orbits to scale and both
  planets where they really are on the date (JPL elements, ephemeris/planets.ts); the lines from
  Earth to the Sun and to the planet with the angle between them; for an inner planet, the line
  of sight tangent to its orbit (the widest it can swing), with the right angle at the tangent
  point. Beside it: the planet's phase from the Sun-planet-Earth angle on the lit sphere
  (lit-sphere.ts), lit on the Sun's side, and which star it is. A date slider writes the card.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { BODY_PALETTE } from '$lib/body-palette';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { drawEarth, drawSun } from './figure-glyphs';
  import { fmtNumber, ltr } from './figure-format';
  import { scaleToFit, type Pt } from './orbit-scene';
  import { placeLabel, type Box } from './curve-scene';
  import { shadeAt, type V3 } from './lit-sphere';
  import FigureFrame from './FigureFrame.svelte';

  type SkyChart = Extract<FigureSpec, { kind: 'sky-chart' }>;
  type Props = {
    figure: SkyChart;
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
  const planet = $derived(t(figure.planetLabelKey));
  const planetId = $derived(figure.planetLabelKey.split('.').pop() ?? '');
  const dayFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const day = (iso: string): string => dayFmt.format(new Date(iso));
  const deg = (v: number): string => `${fmtNumber(v, locale)}°`;
  const pct = $derived(
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
      figure.litFraction ?? 0,
    ),
  );
  const side = $derived(t(figure.eastern ? 'lab.fig.evening-star' : 'lab.fig.morning-star'));

  // the date slider: whole days either side of the date the figure first showed (half a Venus cycle)
  const SPAN = 292;
  const canScrub = $derived(
    !!(onInput && figure.drag && figure.dateIso && !lockedKeys.includes(figure.drag.inputKey)),
  );
  let origin = $state<number | null>(null);
  const figDay = $derived(
    figure.dateIso ? Math.round(Date.parse(figure.dateIso) / 86_400_000) : null,
  );
  $effect(() => {
    if (figDay === null) return;
    if (origin === null || Math.abs(figDay - origin) > SPAN) origin = figDay;
  });
  const offset = $derived(origin !== null && figDay !== null ? figDay - origin : 0);
  function scrub(e: Event): void {
    if (!canScrub || origin === null || !figure.drag) return;
    const d = origin + Number((e.currentTarget as HTMLInputElement).value);
    onInput!(figure.drag.inputKey, new Date(d * 86_400_000).toISOString().slice(0, 10));
  }

  const title = $derived(t('lab.fig.sky-title', { planet }));
  const provenanceText = $derived(
    [
      t('lab.fig.scale-sky'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.fig.angle-from-sun'), value: ltr(deg(figure.elongationDeg)) },
    { label: t('lab.fig.lit'), value: ltr(pct) },
    ...(figure.nextGreatest
      ? [
          {
            label: t('lab.fig.next-greatest'),
            value: `${day(figure.nextGreatest.dateIso)} · ${ltr(deg(figure.nextGreatest.deg))}`,
          },
        ]
      : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          `${t('lab.fig.angle-from-sun')} ${deg(figure.elongationDeg)}`,
          side,
          `${t('lab.fig.lit')} ${pct}`,
          figure.nextGreatest
            ? `${t('lab.fig.next-greatest')} ${day(figure.nextGreatest.dateIso)}, ${deg(figure.nextGreatest.deg)}`
            : '',
        ]
          .filter(Boolean)
          .join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let disc: HTMLCanvasElement | null = null;

  function phaseDisc(Rpx: number, light: V3, rgb: string): HTMLCanvasElement {
    const n = Math.max(2, Math.round(Rpx * 2));
    const off = disc ?? document.createElement('canvas');
    disc = off;
    off.width = n;
    off.height = n;
    const c = off.getContext('2d')!;
    const img = c.createImageData(n, n);
    const [cr, cg, cb] = rgb.split(',').map(Number);
    for (let py = 0; py < n; py += 1)
      for (let px = 0; px < n; px += 1) {
        const s = shadeAt((px + 0.5) / (n / 2) - 1, 1 - (py + 0.5) / (n / 2), light);
        const i = (py * n + px) * 4;
        if (s === null) continue;
        const f = 0.06 + 0.94 * Math.min(1, s * 1.15);
        img.data[i] = cr * f;
        img.data[i + 1] = cg * f;
        img.data[i + 2] = cb * f;
        img.data[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    return off;
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const dpr = ctx.getTransform().a || 1;
    if (!figure.earthXY || !figure.planetXY) return;

    // layout: the top-down view on the left, the phase beside it
    const plotH = h - (canScrub ? 50 : 6);
    const view = { x: 0, y: 0, w: w * 0.62, h: plotH };
    const side = { x: w * 0.62, y: 0, w: w * 0.38, h: plotH };

    const c = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
    const orbits = [...(figure.earthOrbit ?? []), ...(figure.planetOrbit ?? [])];
    const maxAu = Math.max(1.05, ...orbits.map((p) => Math.hypot(p[0], p[1])));
    const s = scaleToFit(maxAu, Math.min(view.w, view.h) / 2 - 14);
    const P = (p: [number, number]): Pt => ({ x: c.x + p[0] * s, y: c.y - p[1] * s });
    const taken: Box[] = [{ x: c.x - 9, y: c.y - 9, w: 18, h: 18 }];
    const bounds = { x: view.x + 2, y: view.y + 2, w: view.w - 4, h: view.h - 4 };
    const label = (text: string, p: Pt, color: string, prefer: 'side' | 'up' = 'side'): void => {
      const b = placeLabel(p, ctx.measureText(text).width + 6, 15, bounds, taken, prefer);
      if (!b) return;
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillText(text, b.x + 3, b.y + b.h / 2);
      ctx.restore();
    };

    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    for (const orbit of [figure.earthOrbit, figure.planetOrbit]) {
      if (!orbit) continue;
      ctx.beginPath();
      orbit.forEach((q, i) => (i === 0 ? ctx.moveTo(P(q).x, P(q).y) : ctx.lineTo(P(q).x, P(q).y)));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    drawSun(ctx, c.x, c.y, 6);

    const E = P(figure.earthXY);
    const V = P(figure.planetXY);
    taken.push({ x: E.x - 7, y: E.y - 7, w: 14, h: 14 }, { x: V.x - 7, y: V.y - 7, w: 14, h: 14 });

    const rgb = BODY_PALETTE[planetId]?.glowRGB ?? rgbOf(r.text);

    // the widest swing from here: the sight line from Earth tangent to the planet's orbit (a
    // circle at its present distance), on the planet's side, with the right angle at the tangent
    // point; the next greatest elongation is the readout
    if (figure.maxElongationDeg !== undefined && progress >= 1) {
      const rp = Math.hypot(V.x - c.x, V.y - c.y);
      const dE = Math.hypot(c.x - E.x, c.y - E.y);
      const L = Math.sqrt(Math.max(0, dE * dE - rp * rp));
      const sgn = figure.eastern ? -1 : 1; // east of the Sun: counter-clockwise from Earth's view
      const a = Math.atan2(c.y - E.y, c.x - E.x) + sgn * Math.asin(Math.min(1, rp / dE));
      const T = { x: E.x + Math.cos(a) * L, y: E.y + Math.sin(a) * L };
      ctx.strokeStyle = `rgba(${rgbOf(r.warm)},0.8)`;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(E.x, E.y);
      ctx.lineTo(T.x, T.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const u = { x: (E.x - T.x) / L, y: (E.y - T.y) / L };
      const v = { x: (c.x - T.x) / rp, y: (c.y - T.y) / rp };
      const k = 7;
      ctx.beginPath();
      ctx.moveTo(T.x + u.x * k, T.y + u.y * k);
      ctx.lineTo(T.x + (u.x + v.x) * k, T.y + (u.y + v.y) * k);
      ctx.lineTo(T.x + v.x * k, T.y + v.y * k);
      ctx.stroke();
    }

    // sight lines from Earth, and the angle between them
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.5)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(E.x, E.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(E.x, E.y);
    ctx.lineTo(V.x, V.y);
    ctx.stroke();
    const aSun = Math.atan2(c.y - E.y, c.x - E.x);
    const aPl = Math.atan2(V.y - E.y, V.x - E.x);
    let d = aPl - aSun;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const ar = Math.min(34, Math.hypot(V.x - E.x, V.y - E.y) * 0.45);
    ctx.beginPath();
    ctx.arc(E.x, E.y, ar, aSun, aSun + d, d < 0);
    ctx.stroke();
    const mid = aSun + d / 2;

    drawEarth(ctx, E.x, E.y, 5);
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.beginPath();
    ctx.arc(V.x, V.y, 5, 0, Math.PI * 2);
    ctx.fill();
    // names and angles, placed clear of each other and of the bodies
    label(t('lab.body.earth'), E, r.text);
    label(planet, V, r.text);
    label(
      deg(figure.elongationDeg),
      { x: E.x + Math.cos(mid) * (ar + 4), y: E.y + Math.sin(mid) * (ar + 4) },
      r.input,
    );

    // the phase: the planet as seen from Earth, lit on the Sun's side (west of an evening star)
    if (figure.phaseAngleDeg !== undefined && progress >= 1) {
      const R = Math.min(side.w * 0.34, side.h * 0.26);
      const pc = { x: side.x + side.w / 2, y: side.y + side.h / 2 - 12 };
      const a = (figure.phaseAngleDeg * Math.PI) / 180;
      // in the sky (north up, east left) the Sun is to the right (west) of an evening star
      const lx = figure.eastern ? 1 : -1;
      const img = phaseDisc(R * dpr, [lx * Math.sin(a), 0, Math.cos(a)], rgb);
      ctx.drawImage(img, pc.x - R, pc.y - R, R * 2, R * 2);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.3)`;
      ctx.beginPath();
      ctx.arc(pc.x, pc.y, R, 0, Math.PI * 2);
      ctx.stroke();
      // which star, on two lines at its colon when it would not fit on one
      const text = t(figure.eastern ? 'lab.fig.evening-star' : 'lab.fig.morning-star');
      const cut = text.search(/[:：]/);
      const lines =
        ctx.measureText(text).width > side.w - 12 && cut > 0
          ? [text.slice(0, cut + 1), text.slice(cut + 1).trim()]
          : [text];
      ctx.fillStyle = r.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      lines.forEach((ln, i) => ctx.fillText(ln, pc.x, pc.y + R + 8 + i * 15));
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
    void canScrub;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={canScrub ? t('lab.fig.sky-hint') : ''}
  aspect={1.2}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="el-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canScrub}
      <input
        class="el-scrub"
        type="range"
        min={-SPAN}
        max={SPAN}
        step="1"
        value={offset}
        onchange={scrub}
        aria-label={t('lab.fig.date-aria')}
        aria-valuetext="{figure.dateIso ? day(figure.dateIso) : ''}, {deg(figure.elongationDeg)}"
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

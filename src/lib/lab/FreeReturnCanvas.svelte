<!--
  FreeReturnCanvas: the circumlunar free return the kernel flew (transfer/free-return), in two
  views, both to scale, in the parking orbit's plane. Above, seen from the stars: Earth-centred,
  the Moon's last month on the Moon model, where it was at injection and where the craft meets it,
  the path out in front of the Moon, round its far side and home. Below, turning with the Moon: Earth and Moon held still, so the same flight draws
  the figure of eight. A dot a day on both; injection, perilune and entry named.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { drawEarth } from './figure-glyphs';
  import { fmtNumber, ltr, ltrNumbers } from './figure-format';
  import { placeLabel, type Box } from './curve-scene';
  import FigureFrame from './FigureFrame.svelte';

  type FR = Extract<FigureSpec, { kind: 'free-return' }>;
  type Props = {
    figure: FR;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const SAMPLE_S = 1800; // the kernel's path spacing
  const perDay = 86400 / SAMPLE_S;
  const days = (d: number): string => `${fmtNumber(d, locale)} d`;
  const kms = (v: number): string => `${fmtNumber(v, locale)} km/s`;
  const km = (v: number): string => `${fmtNumber(Math.round(v), locale)} km`;
  const deg = (v: number): string => `${fmtNumber(v, locale)}°`;
  const moon = $derived(t('lab.body.moon'));
  const ref = $derived(figure.reference);

  const title = $derived(t('lab.fig.free-return-title'));
  const provenanceText = $derived(
    [
      figure.apollo11Flight
        ? t('lab.fig.scale-free-return-a11', { h: fmtNumber(figure.periluneAltKm, locale) })
        : t('lab.fig.scale-free-return', { h: fmtNumber(figure.periluneAltKm, locale) }),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...(ref?.sources ?? []).map((s) => t('lab.fig.reference', { source: REF_SOURCES[s].title })),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.fig.injection'), value: ltr(`${figure.injectionIso.slice(0, 10)} UTC`) },
    {
      label: t('lab.fig.parking-orbit'),
      value:
        figure.parkingInclinationDeg === undefined
          ? t('lab.fig.parking-moon-plane')
          : t('lab.fig.parking-inclined', { deg: ltr(deg(figure.parkingInclinationDeg)) }),
    },
    { label: 'Δv', value: ltr(kms(figure.injectionDvKms)) },
    { label: t('lab.fig.to-perilune'), value: ltr(days(figure.periluneDays)) },
    { label: t('lab.fig.to-entry'), value: ltr(days(figure.entryDays)) },
    { label: t('lab.f.entry-angle'), value: ltr(deg(Math.abs(figure.entryAngleDeg))) },
    ...(ref
      ? [
          {
            label: t(ref.labelKey),
            value: ltr(`${days(ref.coastDays)} · Δv ${kms(ref.tliKms)}`),
          },
        ]
      : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [title, ...readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`)].join('. '),
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(0.8);

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, sz.h);
    ctx.font = sceneFont(11);
    const taken: Box[] = [];
    const label = (raw: string, p: { x: number; y: number }, color: string): void => {
      const text = ltrNumbers(raw);
      const b = placeLabel(p, ctx.measureText(text).width + 6, 15, bounds, taken);
      if (!b) return;
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + 3, b.y + b.h / 2);
    };
    // a view's heading, wrapped at a space when the canvas is too narrow; returns its height
    const heading = (text: string, y: number): number => {
      ctx.fillStyle = r.textDim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let line = '';
      let yy = y;
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > w - 20) {
          ctx.fillText(line, 10, yy);
          line = word;
          yy += 15;
        } else line = next;
      }
      ctx.fillText(line, 10, yy);
      return yy + 15 - y;
    };
    const aM = figure.moonDistanceKm;
    const moonPx = (s: number): number => Math.max(3.5, figure.moonRadiusKm * s);
    const path = (
      pts: [number, number][],
      P: (p: [number, number]) => { x: number; y: number },
    ): void => {
      const upto = Math.max(1, Math.round((pts.length - 1) * progress));
      ctx.strokeStyle = r.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= upto; i += 1) {
        const q = P(pts[i]);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      ctx.fillStyle = r.ink;
      for (let i = perDay; i <= upto; i += perDay) {
        const q = P(pts[i]);
        ctx.beginPath();
        ctx.arc(q.x, q.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const periIdx = Math.round(figure.periluneDays * perDay);

    // ─ view 1: from the stars, Earth-centred, the Moon's last month on the Moon model
    const top1 = 8;
    const h1 = Math.min(w * 0.9, 420);
    const head1 = heading(t('lab.fig.view-inertial'), top1);
    const reach = Math.max(aM, ...figure.moonPath.map((p) => Math.hypot(p[0], p[1])));
    const s1 = (h1 - head1 - 24) / (2 * reach);
    const c1 = { x: w / 2, y: top1 + head1 + (h1 - head1) / 2 };
    let bounds = { x: 2, y: top1 + head1, w: w - 4, h: h1 - head1 };
    const P1 = (p: [number, number]): { x: number; y: number } => ({
      x: c1.x + p[0] * s1,
      y: c1.y - p[1] * s1,
    });
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    figure.moonPath.forEach((p, i) => {
      const q = P1(p);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    drawEarth(ctx, c1.x, c1.y, Math.max(3, figure.earthRadiusKm * s1));
    const m0 = P1(figure.moonAtStart);
    const m1 = P1([-aM, 0]);
    ctx.strokeStyle = r.cool;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(m0.x, m0.y, moonPx(s1), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = r.cool;
    ctx.beginPath();
    ctx.arc(m1.x, m1.y, moonPx(s1), 0, Math.PI * 2);
    ctx.fill();
    path(figure.inertial, P1);
    const start1 = P1(figure.inertial[0]);
    for (const q of [m0, m1, start1, { x: c1.x, y: c1.y }])
      taken.push({ x: q.x - 7, y: q.y - 7, w: 14, h: 14 });
    if (progress >= 1) {
      label(t('lab.fig.at-departure', { body: moon }), m0, r.textDim);
      label(t('lab.fig.at-perilune', { h: km(figure.periluneAltKm) }), m1, r.cool);
      label(t('lab.fig.injection'), start1, r.warm);
    }

    // ─ view 2: turning with the Moon, Earth and Moon held still
    const top2 = top1 + h1 + 10;
    const head2 = heading(t('lab.fig.view-rotating', { body: moon }), top2);
    const xMin = -figure.earthRadiusKm * 6;
    const xMax = aM * 1.06;
    const s2 = (w - 24) / (xMax - xMin);
    const yMax = Math.max(...figure.rotating.map((p) => Math.abs(p[1])));
    const h2 = 2 * yMax * s2 + 40 + head2;
    const c2 = { x: 12 - xMin * s2, y: top2 + head2 + (h2 - head2) / 2 };
    bounds = { x: 2, y: top2 + head2, w: w - 4, h: h2 - head2 };
    const P2 = (p: [number, number]): { x: number; y: number } => ({
      x: c2.x + p[0] * s2,
      y: c2.y - p[1] * s2,
    });
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.2)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(P2([xMin, 0]).x, c2.y);
    ctx.lineTo(P2([xMax, 0]).x, c2.y);
    ctx.stroke();
    drawEarth(ctx, c2.x, c2.y, Math.max(3, figure.earthRadiusKm * s2));
    const mm = P2([aM, 0]);
    ctx.fillStyle = r.cool;
    ctx.beginPath();
    ctx.arc(mm.x, mm.y, moonPx(s2), 0, Math.PI * 2);
    ctx.fill();
    path(figure.rotating, P2);
    taken.push({ x: mm.x - 7, y: mm.y - 7, w: 14, h: 14 });
    if (progress >= 1) {
      const end = P2(figure.rotating[figure.rotating.length - 1]);
      taken.push({ x: c2.x - 7, y: c2.y - 7, w: 14, h: 14 });
      label(moon, { x: mm.x, y: mm.y + moonPx(s2) + 4 }, r.cool);
      const pi = P2(figure.rotating[Math.min(periIdx, figure.rotating.length - 1)]);
      label(days(figure.periluneDays), pi, r.ink);
      label(t('lab.fig.entry-at', { d: days(figure.entryDays) }), end, r.warm);
    }
    ctx.globalAlpha = 1;
    // the canvas grows to hold both views
    const fit = w / (top2 + h2 + 6);
    if (Math.abs(fit - aspect) > 0.01) aspect = fit;
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 1.2 });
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
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={t('lab.fig.free-return-hint')}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="fr-canvas"></canvas>
  {/snippet}
</FigureFrame>

<style>
  .fr-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

<!--
  MoonPhaseCanvas: the Moon on a date (lab-visuals proposals v2 §2.11). A lit sphere: shaded pixel
  by pixel from the real sub-solar point and turned to the real sub-Earth point (the optical
  libration), both from the Moon model (ephemeris/moon-observer.ts); north up, east right. The
  maria are the IAU gazetteer's outlines and the craters its centres (selenography.data.ts); a
  crater is named only near the terminator, where its shadows show. Beside it, the Sun, Earth and
  Moon from above (not to scale) and the month as a bar from new to new. A date slider writes the
  card's date input. Older documents without the sub-solar point light the sphere from the lit
  fraction alone.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import { lightFromFraction, shadeAt, sphereView, type LatLon, type V3 } from './lit-sphere';
  import { CRATERS, MARIA } from './selenography.data';
  import { allocateRows } from './strip-scene';
  import FigureFrame from './FigureFrame.svelte';
  import { R_MOON_KM } from '$lib/physics/util/constants';

  type MoonPhase = Extract<FigureSpec, { kind: 'moon-phase' }>;
  type Props = {
    figure: MoonPhase;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    /** The host already shows the assumptions (the Card row), so the frame footer omits them. */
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

  const MOON_RADIUS_KM = R_MOON_KM;
  const locale = getLocale();
  const k = $derived(Math.max(0, Math.min(1, figure.illuminatedFraction)));
  const pct = $derived(
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(k),
  );
  const dayFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const day = (iso: string | undefined): string => (iso ? dayFmt.format(new Date(iso)) : '');

  const observer = $derived<LatLon>(figure.libration ?? { latDeg: 0, lonDeg: 0 });
  const view = $derived.by(() => {
    if (figure.subSolar) return sphereView(observer, figure.subSolar);
    const v = sphereView(observer, { latDeg: 0, lonDeg: 0 });
    return { toScreen: v.toScreen, light: lightFromFraction(k, figure.waxing) };
  });

  // the date slider: whole days either side of the date the figure first showed
  const canScrub = $derived(
    !!(onInput && figure.drag && figure.dateIso && !lockedKeys.includes(figure.drag.inputKey)),
  );
  let origin = $state<number | null>(null);
  const figDay = $derived(
    figure.dateIso ? Math.round(Date.parse(figure.dateIso) / 86_400_000) : null,
  );
  $effect(() => {
    if (figDay === null) return;
    if (origin === null || Math.abs(figDay - origin) > 30) origin = figDay;
  });
  const offset = $derived(origin !== null && figDay !== null ? figDay - origin : 0);
  function scrub(e: Event): void {
    if (!canScrub || origin === null || !figure.drag) return;
    const d = origin + Number((e.currentTarget as HTMLInputElement).value);
    onInput!(figure.drag.inputKey, new Date(d * 86_400_000).toISOString().slice(0, 10));
  }

  const provenanceText = $derived(
    [
      figure.subSolar ? t('lab.fig.moon-scale') : '',
      t('lab.fig.earthshine-note'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ]
      .filter(Boolean)
      .join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((key) => t(key)).join(' · ') : '',
  );
  const title = $derived(`${t('lab.fig.title-moon')}: ${t(figure.phaseLabelKey)}`);
  const readouts = $derived([
    { label: t('lab.fig.lit'), value: ltr(pct) },
    ...(figure.ageDays !== undefined
      ? [
          {
            label: t('lab.f.moonphase.age'),
            value: ltr(`${fmtNumber(figure.ageDays, locale)} d`),
          },
        ]
      : []),
    ...(figure.phaseAngleDeg !== undefined
      ? [
          {
            label: t('lab.fig.phase-angle'),
            value: ltr(`${fmtNumber(figure.phaseAngleDeg, locale)}°`),
          },
        ]
      : []),
    ...(figure.nextFullIso
      ? [{ label: t('lab.fig.next-full'), value: day(figure.nextFullIso) }]
      : []),
    ...(figure.nextNewIso ? [{ label: t('lab.fig.next-new'), value: day(figure.nextNewIso) }] : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          `${t('lab.fig.title-moon')}: ${t(figure.phaseLabelKey)}, ${t('lab.fig.lit')} ${pct}`,
          figure.phaseAngleDeg !== undefined
            ? `${t('lab.fig.phase-angle')} ${fmtNumber(figure.phaseAngleDeg, locale)}°`
            : '',
          figure.nextFullIso ? `${t('lab.fig.next-full')} ${day(figure.nextFullIso)}` : '',
          figure.nextNewIso ? `${t('lab.fig.next-new')} ${day(figure.nextNewIso)}` : '',
        ]
          .filter(Boolean)
          .join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let sphere: HTMLCanvasElement | null = null;

  /** The shaded sphere, drawn at device resolution into an offscreen canvas of side 2·R·dpr. */
  function renderSphere(
    Rpx: number,
    light: V3,
    r: ReturnType<typeof figureRoles>,
    earthshine: number,
  ): HTMLCanvasElement {
    const n = Math.max(2, Math.round(Rpx * 2));
    const off = sphere ?? document.createElement('canvas');
    sphere = off;
    off.width = n;
    off.height = n;
    const c = off.getContext('2d')!;
    c.clearRect(0, 0, n, n);
    // albedo: highlands, then the maria darker (outlines projected; points over the limb are
    // pulled onto it)
    c.fillStyle = 'rgb(196,198,204)'; // a3-keep: lunar highland albedo for the shaded sphere
    c.beginPath();
    c.arc(n / 2, n / 2, n / 2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgb(112,116,128)'; // a3-keep: lunar mare albedo for the shaded sphere
    for (const m of MARIA) {
      const pts = m.outline.map(([lon, lat]) => view.toScreen({ latDeg: lat, lonDeg: lon }));
      if (pts.every((p) => p[2] < 0)) continue;
      c.beginPath();
      pts.forEach((p, i) => {
        const s = p[2] < 0 ? 1 / Math.hypot(p[0], p[1]) : 1;
        const x = n / 2 + p[0] * s * (n / 2);
        const y = n / 2 - p[1] * s * (n / 2);
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.closePath();
      c.fill();
    }
    // light: the Lambert term per pixel. The night side is lit by Earth (earthshine): Earth seen
    // from the Moon is nearly full when the Moon is a thin crescent, so the glow follows
    // `earthshine` (0..1, the complement of the Moon's own lit fraction). Its strength is
    // schematic (the footer says so); a floor keeps the disc readable at full Moon.
    const img = c.getImageData(0, 0, n, n);
    const night = rgbOf(r.ground).split(',').map(Number);
    const base = 0.06 + 0.16 * earthshine;
    for (let py = 0; py < n; py += 1)
      for (let px = 0; px < n; px += 1) {
        const x = (px + 0.5) / (n / 2) - 1;
        const y = 1 - (py + 0.5) / (n / 2);
        const s = shadeAt(x, y, light);
        const i = (py * n + px) * 4;
        if (s === null) {
          img.data[i + 3] = 0;
          continue;
        }
        const f = base + (1 - base) * Math.min(1, s * 1.15);
        for (let ch = 0; ch < 3; ch += 1)
          img.data[i + ch] = Math.round(night[ch] + (img.data[i + ch] - night[ch]) * f);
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

    const barY = h - (canScrub ? 66 : 22);
    const R = Math.min(w * 0.31, (barY - 34) / 2);
    const c = { x: R + 16, y: R + 14 };

    // the sphere
    const img = renderSphere(R * dpr, view.light, r, 1 - k);
    ctx.globalAlpha = progress;
    ctx.drawImage(img, c.x - R, c.y - R, R * 2, R * 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.25)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.stroke();
    if (progress < 1) return;

    // the lunar north pole, where the view puts it (libration tips it); on the limb when it is
    // just out of sight, with a short tick outward and the letter
    {
      const p = view.toScreen({ latDeg: 90, lonDeg: 0 });
      const len = Math.hypot(p[0], p[1]) || 1;
      const q = p[2] < 0 ? [p[0] / len, p[1] / len] : [p[0], p[1]];
      const out = [p[0] / len, p[1] / len];
      const px = c.x + q[0] * R;
      const py = c.y - q[1] * R;
      const tx = c.x + out[0] * (R + 7);
      const ty = c.y - out[1] * (R + 7);
      ctx.strokeStyle = r.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = r.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(t('lab.cv.north-short'), tx + 4, Math.max(8, ty));
    }

    // craters: a ring each, named near the terminator (and on the near side)
    const taken: { x: number; y: number; w: number; h: number }[] = [];
    for (const cr of CRATERS) {
      const p = view.toScreen(cr);
      if (p[2] < 0.15) continue;
      const x = c.x + p[0] * R;
      const y = c.y - p[1] * R;
      const rr = Math.max(1.5, (cr.diameterKm / 2 / MOON_RADIUS_KM) * R);
      ctx.strokeStyle = `rgba(${rgbOf(r.ground)},0.55)`;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.stroke();
      const s = p[0] * view.light[0] + p[1] * view.light[1] + p[2] * view.light[2];
      if (Math.abs(s) > 0.3) continue;
      const tw = ctx.measureText(cr.name).width + 6;
      const box = { x: x + rr + 3, y: y - 7.5, w: tw, h: 15 };
      if (box.x + box.w > w - 2) box.x = x - rr - 3 - tw;
      if (
        taken.some(
          (o) =>
            o.x < box.x + box.w && box.x < o.x + o.w && o.y < box.y + box.h && box.y < o.y + o.h,
        )
      )
        continue;
      taken.push(box);
      ctx.fillStyle = 'rgba(4,4,12,0.72)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.fillStyle = r.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(cr.name, box.x + 3, y);
    }

    // the Sun, Earth and Moon from above (not to scale): the Sun's light from the left, the Moon
    // on its orbit at its age (0 new, between Earth and Sun), its lit half toward the Sun
    if (figure.ageDeg !== undefined) {
      // sized so the Sun's arrows start clear of the Moon's disc
      const ir = Math.min((w - 12 - (c.x + R + 10)) / 2.05, R * 0.62);
      if (ir > 28) {
        const g = { x: w - ir - 12, y: c.y + R - ir };
        ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(g.x, g.y, ir * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = r.warm;
        ctx.fillStyle = r.warm;
        for (const dy of [-0.5, 0, 0.5]) {
          const y = g.y + dy * ir;
          const x0 = g.x - ir * 1.05;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0 + ir * 0.22, y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x0 + ir * 0.28, y);
          ctx.lineTo(x0 + ir * 0.2, y - 3);
          ctx.lineTo(x0 + ir * 0.2, y + 3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = r.cool;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 5, 0, Math.PI * 2);
        ctx.fill();
        const a = (figure.ageDeg * Math.PI) / 180;
        const m = { x: g.x - Math.cos(a) * ir * 0.72, y: g.y + Math.sin(a) * ir * 0.72 };
        ctx.fillStyle = `rgba(${rgbOf(r.text)},0.25)`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = r.ink;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 5, Math.PI / 2, (3 * Math.PI) / 2);
        ctx.fill();
        ctx.fillStyle = r.textDim;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(t('lab.fig.not-to-scale'), g.x, g.y + ir * 0.78);
      }
    }

    // the month: new to new by the age angle, the four phases marked, the date's place on it
    if (figure.ageDeg !== undefined) {
      const x0 = 16;
      const x1 = w - 16;
      const X = (deg: number): number => x0 + (deg / 360) * (x1 - x0);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.45)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, barY);
      ctx.lineTo(x1, barY);
      ctx.stroke();
      const marks: [number, string, 'left' | 'center' | 'right'][] = [
        [0, 'lab.moon.phase.new', 'left'],
        [90, 'lab.moon.phase.first-quarter', 'center'],
        [180, 'lab.moon.phase.full', 'center'],
        [270, 'lab.moon.phase.last-quarter', 'center'],
        [360, 'lab.moon.phase.new', 'right'],
      ];
      ctx.lineWidth = 1;
      ctx.fillStyle = r.textDim;
      // names below the bar, or above it where they would collide (the phone's width)
      const boxes = marks.map(([deg, key, align]) => {
        const tw = ctx.measureText(t(key)).width + 8;
        const cx =
          align === 'left' ? X(deg) + tw / 2 : align === 'right' ? X(deg) - tw / 2 : X(deg);
        return { x: cx, w: tw };
      });
      const rowOf = allocateRows(boxes, 2, 2);
      marks.forEach(([deg, key], i) => {
        ctx.beginPath();
        ctx.moveTo(X(deg), barY - 4);
        ctx.lineTo(X(deg), barY + 4);
        ctx.stroke();
        if (rowOf[i] < 0) return;
        ctx.textAlign = 'center';
        ctx.textBaseline = rowOf[i] === 0 ? 'top' : 'bottom';
        ctx.fillText(t(key), boxes[i].x, rowOf[i] === 0 ? barY + 6 : barY - 6);
      });
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(X(figure.ageDeg), barY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 0.8 });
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
  hint={canScrub ? t('lab.fig.moon-hint') : ''}
  aspect={figure.ageDeg !== undefined ? 1.15 : 1.5}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="mp-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if canScrub}
      <input
        class="mp-scrub"
        type="range"
        min="-30"
        max="30"
        step="1"
        value={offset}
        onchange={scrub}
        aria-label={t('lab.fig.date-aria')}
        aria-valuetext={day(figure.dateIso)}
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .mp-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .mp-scrub {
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

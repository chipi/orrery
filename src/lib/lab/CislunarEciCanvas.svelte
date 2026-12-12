<!--
  CislunarEciCanvas: the coast from a low parking orbit to the Moon, Earth-centred and to scale
  (lab-visuals proposals v2 §2.7). The Moon's orbit, the half-ellipse from the TLI burn at
  perigee to the Moon's distance at apogee, day ticks along it, and the Moon where it is at
  TLI, day by day during the coast and where it meets the craft: you aim where it WILL be. Earth
  and the parking orbit are a few pixels here, so a lens over perigee shows them with the TLI
  burn. A time slider moves the craft and the Moon together. Apollo 11's flown coast sits beside
  the minimum-energy one as a readout (sourced). Geometry: orbit-scene.ts.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { MU_EARTH_KM3_S2, R_MOON_KM } from '$lib/physics/util/constants';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { drawEarth } from './figure-glyphs';
  import { fmtNumber, ltr } from './figure-format';
  import { placeLabel, type Box } from './curve-scene';
  import { lensFactor, lensMap, scaleToFit, timeTicks, transferAt, type Pt } from './orbit-scene';
  import FigureFrame from './FigureFrame.svelte';

  type CislunarEci = Extract<FigureSpec, { kind: 'cislunar-eci' }>;
  type Props = {
    figure: CislunarEci;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const mu = $derived(figure.muKm3s2 ?? MU_EARTH_KM3_S2);
  const r1 = $derived(figure.leoRadiusKm);
  const r2 = $derived(figure.moonDistanceKm);
  const tofS = $derived(figure.tofDays * 86400);
  const travel = $derived((figure.moonTravelDeg * Math.PI) / 180);
  const ticks = $derived(timeTicks(tofS));

  let frac = $state(0.5); // the scrub, 0 (TLI) to 1 (arrival)
  const at = $derived(transferAt(frac * tofS, r1, r2, mu));
  // Where the Moon is (km, Earth-centred, the meeting point on −x) `f` of the way through the
  // coast: on the Moon model's track when the kernel sent one, else on a circle at a steady rate
  // (an older document).
  const moonAt = (f: number): Pt => {
    const track = figure.moonTrack;
    if (!track || track.length < 2) {
      const a = Math.PI - travel + travel * f;
      return { x: r2 * Math.cos(a), y: r2 * Math.sin(a) };
    }
    const d = f * figure.tofDays;
    let i = track.findIndex((p) => p.tDays >= d);
    if (i <= 0) i = i === 0 ? 1 : track.length - 1;
    const p = track[i - 1];
    const q = track[i];
    const u = q.tDays === p.tDays ? 0 : (d - p.tDays) / (q.tDays - p.tDays);
    return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u };
  };
  const toMoonKm = $derived.by(() => {
    const m = moonAt(frac);
    return Math.hypot(at.rKm * Math.cos(at.nu) - m.x, at.rKm * Math.sin(at.nu) - m.y);
  });

  const km = (v: number): string => `${fmtNumber(v, locale)} km`;
  const days = (sec: number): string => `${fmtNumber(sec / 86400, locale)} d`;
  const kms = (v: number): string => `${fmtNumber(v, locale)} km/s`;
  const deg = (d: number): string => `${fmtNumber(d, locale)}°`;
  const earth = $derived(t('lab.body.earth'));
  const moon = $derived(t('lab.body.moon'));
  const ref = $derived(figure.reference);
  // the flown coast and TLI; the burn's length too (too short an arc to draw at either scale)
  const refValue = $derived(
    ref
      ? [
          days(ref.coastDays * 86400),
          `Δv ${kms(ref.tliKms)}`,
          ...(ref.tliBurnS !== undefined
            ? [t('lab.fig.burn-s', { s: fmtNumber(ref.tliBurnS, locale) })]
            : []),
        ].join(' · ')
      : '',
  );

  let lensK = $state<number | null>(null);
  const title = $derived(t('lab.fig.cislunar-title'));
  const provenanceText = $derived(
    [
      lensK
        ? `${t('lab.fig.scale-cislunar')} · ${t('lab.fig.inset', { k: lensK })}`
        : t('lab.fig.scale-cislunar'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...(ref?.sources ?? []).map((s) => t('lab.fig.reference', { source: REF_SOURCES[s].title })),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.fig.elapsed'), value: ltr(days(frac * tofS)) },
    { label: t('lab.fig.distance', { body: earth }), value: ltr(km(at.rKm)) },
    { label: t('lab.fig.speed'), value: ltr(kms(at.speedKms)) },
    { label: t('lab.fig.distance', { body: moon }), value: ltr(km(toMoonKm)) },
    { label: t('lab.fig.moon-moves'), value: ltr(deg(figure.moonTravelDeg)) },
    ...(figure.moonSoiKm
      ? [{ label: t('lab.fig.moon-soi'), value: ltr(km(figure.moonSoiKm)) }]
      : []),
    ...(ref ? [{ label: t(ref.labelKey), value: ltr(refValue) }] : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          `${km(r1)} → ${km(r2)}, ${days(tofS)}`,
          `Δv ${kms(figure.tliKms)}`,
          `Δv ${kms(figure.loiKms)}`,
          `${t('lab.fig.moon-moves')} ${deg(figure.moonTravelDeg)}`,
          ref ? `${t(ref.labelKey)} ${refValue}` : '',
        ]
          .filter(Boolean)
          .join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const c = { x: w / 2, y: h / 2 };
    const taken: Box[] = [];
    const bounds = { x: 2, y: 2, w: w - 4, h: h - 4 };
    const label = (text: string, p: Pt, color: string, prefer: 'side' | 'up' = 'side'): void => {
      const b = placeLabel(p, ctx.measureText(text).width + 6, 15, bounds, taken, prefer);
      if (!b) return;
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + 3, b.y + b.h / 2);
    };

    const a = (r1 + r2) / 2;
    const e = (r2 - r1) / (r2 + r1);
    const s = scaleToFit(r2, Math.min(w, h) / 2 - 22);
    const P = (rad: number, nu: number): Pt => ({
      x: c.x + rad * s * Math.cos(nu),
      y: c.y - rad * s * Math.sin(nu),
    });
    const conic = (nu: number): number => (a * (1 - e * e)) / (1 + e * Math.cos(nu));

    // the lens: the perigee magnified, so the parking orbit stands clear of Earth's limb; it
    // sits above the slider in the corner the coast leaves free
    const lensR = Math.min(w, h) * 0.2;
    const lc = { x: w - lensR - 8, y: h - lensR - 54 };
    const k = lensFactor(Math.max(1200, (r1 - figure.earthRadiusKm) * 5), lensR * 2, s);
    if (untrack(() => lensK) !== k) untrack(() => (lensK = k));
    if (k)
      taken.push({ x: lc.x - lensR - 4, y: lc.y - lensR - 4, w: lensR * 2 + 8, h: lensR * 2 + 8 });

    // the Moon's orbit: its last lap on the Moon model's track (a circle for an older document)
    const W = (p: Pt): Pt => ({ x: c.x + p.x * s, y: c.y - p.y * s });
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.5)`;
    ctx.beginPath();
    if (figure.moonTrack && figure.moonTrack.length > 1)
      figure.moonTrack.forEach((p, i) =>
        i === 0 ? ctx.moveTo(W(p).x, W(p).y) : ctx.lineTo(W(p).x, W(p).y),
      );
    else ctx.arc(c.x, c.y, r2 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    drawEarth(ctx, c.x, c.y, Math.max(2, figure.earthRadiusKm * s));

    // the unflown half, faint; the coast, solid and drawn in
    ctx.strokeStyle = `rgba(${rgbOf(r.ink)},0.25)`;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 90; i += 1) {
      const nu = Math.PI + (Math.PI * i) / 90;
      const p = P(conic(nu), nu);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = r.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 120 * progress; i += 1) {
      const nu = (Math.PI * i) / 120;
      const p = P(conic(nu), nu);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    if (progress < 1) return;

    // the Moon: its motion during the coast, a dot a day, where it was at TLI (hollow) and where
    // it meets the craft (solid); its size is enlarged (said in the footer)
    const moonPx = Math.max(3.5, (figure.moonRadiusKm ?? R_MOON_KM) * s);
    ctx.strokeStyle = `rgba(${rgbOf(r.cool)},0.7)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 60; i += 1) {
      const q = W(moonAt(i / 60));
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    ctx.fillStyle = r.cool;
    for (let d = 1; d * 86400 < tofS; d += 1) {
      const q = W(moonAt((d * 86400) / tofS));
      ctx.beginPath();
      ctx.arc(q.x, q.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    const m0 = W(moonAt(0));
    const m1 = W(moonAt(1));
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = r.cool;
    ctx.beginPath();
    ctx.arc(m0.x, m0.y, moonPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.45)`;
    ctx.beginPath();
    ctx.arc(m1.x, m1.y, moonPx, 0, Math.PI * 2);
    ctx.fill();
    const mNow = W(moonAt(frac));
    // the Moon's sphere of influence, around the Moon where it is now: inside it, the Moon's pull
    // is the one that counts (the patched-conic hand-over)
    if (figure.moonSoiKm) {
      ctx.strokeStyle = `rgba(${rgbOf(r.cool)},0.55)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(mNow.x, mNow.y, figure.moonSoiKm * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = r.cool;
    ctx.beginPath();
    ctx.arc(mNow.x, mNow.y, moonPx, 0, Math.PI * 2);
    ctx.fill();
    for (const q of [m0, m1, mNow]) taken.push({ x: q.x - 7, y: q.y - 7, w: 14, h: 14 });
    // the swept angle, named at the middle of the arc, outside the orbit
    const mid = moonAt(0.5);
    label(deg(figure.moonTravelDeg), W({ x: mid.x * 1.06, y: mid.y * 1.06 }), r.cool);

    // the burn and the Moon are named before the ticks, so they keep the places next to them
    label(`Δv ${kms(figure.loiKms)}`, m1, r.warm);
    label(t('lab.fig.at-arrival', { body: moon }), m1, r.text);
    label(t('lab.fig.at-departure', { body: moon }), m0, r.textDim);
    if (figure.moonSoiKm) {
      const a = Math.atan2(mNow.y - c.y, mNow.x - c.x) + Math.PI / 4;
      const rr = figure.moonSoiKm * s;
      label(
        t('lab.fig.moon-soi'),
        { x: mNow.x + Math.cos(a) * rr, y: mNow.y + Math.sin(a) * rr },
        r.cool,
      );
    }

    // day ticks along the coast
    for (let tS = ticks.stepS; tS < tofS - ticks.stepS * 0.3; tS += ticks.stepS) {
      const q = transferAt(tS, r1, r2, mu);
      const p = P(q.rKm, q.nu);
      const nx = Math.cos(q.nu);
      const ny = -Math.sin(q.nu);
      ctx.strokeStyle = r.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x - nx * 4, p.y - ny * 4);
      ctx.lineTo(p.x + nx * 4, p.y + ny * 4);
      ctx.stroke();
      label(
        `${fmtNumber(tS / ticks.per, locale)} ${ticks.unit}`,
        { x: p.x + nx * 10, y: p.y + ny * 10 },
        r.textDim,
      );
    }

    // the lens over perigee: Earth's limb, the parking orbit, the coast leaving it, the TLI burn
    if (k) {
      const fp = P(r1, 0);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fp.x, fp.y);
      ctx.lineTo(lc.x - lensR * 0.7, lc.y - lensR * 0.7);
      ctx.stroke();

      // radial out is drawn up, so the limb and the orbit read as level arcs
      const map = lensMap({ x: r1, y: 0 }, lc, s, k, 0);
      const sk = s * k;
      const o = map({ x: 0, y: 0 });
      ctx.save();
      ctx.beginPath();
      ctx.arc(lc.x, lc.y, lensR, 0, Math.PI * 2);
      ctx.fillStyle = r.ground;
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.3)`;
      ctx.beginPath();
      ctx.arc(o.x, o.y, figure.earthRadiusKm * sk, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = r.cool;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.7)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(o.x, o.y, r1 * sk, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // the coast leaving perigee: it climbs off the parking orbit
      const span = lensR / sk;
      ctx.strokeStyle = r.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const nu = ((span * 1.2) / r1) * (i / 40);
        const rr = conic(nu);
        const q = map({ x: rr * Math.cos(nu), y: rr * Math.sin(nu) });
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      ctx.restore();

      // the burn: a prograde arrow at perigee, along the orbit
      const peri = map({ x: r1, y: 0 });
      const ahead = map({ x: r1, y: 1 });
      const ux = ahead.x - peri.x;
      const uy = ahead.y - peri.y;
      const un = Math.hypot(ux, uy) || 1;
      const tx = ux / un;
      const ty = uy / un;
      const L = lensR * 0.45;
      const hx = peri.x + tx * L;
      const hy = peri.y + ty * L;
      ctx.strokeStyle = r.warm;
      ctx.fillStyle = r.warm;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(peri.x, peri.y);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - tx * 8 - ty * 4.5, hy - ty * 8 + tx * 4.5);
      ctx.lineTo(hx - tx * 8 + ty * 4.5, hy - ty * 8 - tx * 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(peri.x, peri.y, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.6)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(lc.x, lc.y, lensR, 0, Math.PI * 2);
      ctx.stroke();

      // names inside the lens: the burn above its arrow, the orbit's altitude below the ring
      ctx.save();
      ctx.direction = 'ltr'; // numbers and the factor read the same in every locale
      ctx.textBaseline = 'middle';
      const tag = (text: string, x: number, y: number, color: string): void => {
        const tw = ctx.measureText(text).width;
        const bx = Math.min(lc.x + lensR * 0.85 - tw, Math.max(lc.x - lensR * 0.85, x - tw / 2));
        ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
        ctx.fillRect(bx - 3, y - 7.5, tw + 6, 15);
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.fillText(text, bx, y);
      };
      tag(`Δv ${kms(figure.tliKms)}`, (peri.x + hx) / 2, peri.y - lensR * 0.42, r.warm);
      tag(km(r1 - figure.earthRadiusKm), lc.x, peri.y + lensR * 0.22, r.text);
      // the factor on the rim, up and right, outside the circle
      ctx.fillStyle = r.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      const kw = ctx.measureText(`×${k}`).width;
      ctx.fillText(
        `×${fmtNumber(k, locale)}`,
        Math.min(w - 4, lc.x + lensR * 0.72 + 2 + kw),
        lc.y - lensR * 0.72 - 2,
      );
      ctx.restore();
    }

    // the craft at the scrubbed time
    const p = P(at.rKm, at.nu);
    ctx.fillStyle = `rgba(${rgbOf(r.input)},0.25)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.input;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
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
    void frac;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={t('lab.fig.transfer-hint')}
  aspect={1.15}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="ci-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    <input
      class="ci-scrub"
      type="range"
      min="0"
      max="1"
      step={Math.min(0.01, ticks.stepS / tofS / 10)}
      bind:value={frac}
      aria-label={t('lab.fig.scrub-aria')}
      aria-valuetext="{days(frac * tofS)}, {km(at.rKm)}, {kms(at.speedKms)}"
    />
  {/snippet}
</FigureFrame>

<style>
  .ci-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .ci-scrub {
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

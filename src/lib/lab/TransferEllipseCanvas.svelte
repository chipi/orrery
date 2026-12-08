<!--
  TransferEllipseCanvas: the two-burn transfer between circular orbits, to scale (lab-visuals
  proposals v2 §2.6). Both orbits and the half-ellipse in real proportion; ticks mark equal
  times along the flight (hours or days), so the craft visibly slows on the way out. In the
  heliocentric frame the target planet is drawn where it is at departure and where it is at
  arrival, with the lead angle between: you leave when the target is that far ahead. Burns are
  tangent arrows named with their Δv. A time slider moves the craft along the flight and reads
  out elapsed time, distance and speed. Geometry: orbit-scene.ts (transferAt, timeTicks). Older
  documents without the transfer's real numbers draw the kernel's normalised arc only.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { AU_TO_KM } from '$lib/physics/util/constants';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { drawEarth, drawSun } from './figure-glyphs';
  import { fmtNumber, ltr } from './figure-format';
  import { placeLabel, type Box } from './curve-scene';
  import { scaleToFit, timeTicks, transferAt, type Pt } from './orbit-scene';
  import FigureFrame from './FigureFrame.svelte';
  import { REF_SOURCES } from '$lib/physics/reference-cases';

  type Transfer = Extract<FigureSpec, { kind: 'transfer-ellipse' }>;
  type Props = {
    figure: Transfer;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const helio = $derived(figure.frame === 'heliocentric');
  // the real numbers; without them (an older document) only the normalised arc is drawn
  const real = $derived(
    figure.r1Km && figure.r2Km && figure.muKm3s2 && figure.tofDays
      ? {
          r1: figure.r1Km,
          r2: figure.r2Km,
          mu: figure.muKm3s2,
          tofS: figure.tofDays * 86400,
        }
      : null,
  );
  const ticks = $derived(real ? timeTicks(real.tofS) : null);
  const outward = $derived(real ? real.r1 <= real.r2 : true);

  // Lead angle: how far ahead of the departure point the target is when the burn fires
  // (prograde, circular orbits): it covers n2·tof while the craft covers 180°.
  const leadDeg = $derived.by(() => {
    if (!real || !helio) return null;
    const n2 = Math.sqrt(real.mu / real.r2 ** 3);
    let d = 180 - (((n2 * real.tofS * 180) / Math.PI) % 360);
    if (d < -180) d += 360;
    return d;
  });

  let frac = $state(0.5); // the scrub, 0 (departure) to 1 (arrival)

  // The craft drags along the flight: the pointer's angle about the primary is the true anomaly,
  // and Kepler's equation turns it back into the fraction of the flight (the slider stays the
  // keyboard path).
  let craft = $state<{
    cx: number;
    cy: number;
    e: number;
    inward: boolean;
    x: number;
    y: number;
  } | null>(null);
  let grabbing = false;
  function fracAt(e: PointerEvent): number {
    if (!craft) return frac;
    const rect = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
    const dx = e.clientX - rect.left - craft.cx;
    const dy = -(e.clientY - rect.top - craft.cy);
    let nu = Math.atan2(dy, dx);
    if (nu < 0) nu += 2 * Math.PI;
    // the flight covers 0..π outward, π..2π inward; past either end the nearer end holds
    const lo = craft.inward ? Math.PI : 0;
    // angle past the start, 0..2π: over π is off the flight, and the half nearer 2π is before it
    const past = (nu - lo + 2 * Math.PI) % (2 * Math.PI);
    if (past > Math.PI) nu = past > 1.5 * Math.PI ? lo : lo + Math.PI;
    const ecc = craft.e;
    let E =
      2 * Math.atan2(Math.sqrt(1 - ecc) * Math.sin(nu / 2), Math.sqrt(1 + ecc) * Math.cos(nu / 2));
    if (E < 0) E += 2 * Math.PI;
    const M = E - ecc * Math.sin(E);
    return Math.min(1, Math.max(0, (M - lo) / Math.PI));
  }
  function craftDown(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    grabbing = true;
    e.preventDefault();
  }
  function craftMove(e: PointerEvent): void {
    if (grabbing) frac = fracAt(e);
  }
  function craftUp(): void {
    grabbing = false;
  }
  const at = $derived(real ? transferAt(frac * real.tofS, real.r1, real.r2, real.mu) : null);

  const dist = (km: number): string =>
    helio ? `${fmtNumber(km / AU_TO_KM, locale)} AU` : `${fmtNumber(km, locale)} km`;
  // in the flight's own unit (hours for a climb to GEO, days for a cruise), from 0 to the end
  const elapsed = (sec: number): string =>
    real && real.tofS < 2 * 86400
      ? `${fmtNumber(sec / 3600, locale)} h`
      : `${fmtNumber(sec / 86400, locale)} d`;
  const kms = (v: number): string => `${fmtNumber(v, locale)} km/s`;
  const primary = $derived(
    t(figure.primaryLabelKey ?? figure.bodies[0]?.labelKey ?? 'lab.body.primary'),
  );

  const title = $derived(t('lab.fig.transfer-title'));
  const provenanceText = $derived(
    [
      helio ? t('lab.fig.scale-helio') : t('lab.fig.to-scale'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...(figure.flown
        ? [
            t('lab.fig.flown-solve', { mission: t(figure.flown.labelKey) }),
            ...figure.flown.sources.map((id) =>
              t('lab.fig.reference', { source: REF_SOURCES[id].title }),
            ),
          ]
        : []),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived(
    real && at
      ? [
          { label: t('lab.fig.elapsed'), value: ltr(elapsed(frac * real.tofS)) },
          { label: t('lab.fig.distance', { body: primary }), value: ltr(dist(at.rKm)) },
          { label: t('lab.fig.speed'), value: ltr(kms(at.speedKms)) },
          ...(leadDeg !== null
            ? [{ label: t('lab.fig.lead'), value: ltr(`${fmtNumber(leadDeg, locale)}°`) }]
            : []),
          ...(figure.flown
            ? [
                {
                  label: t(figure.flown.labelKey),
                  value: ltr(`${fmtNumber(figure.flown.days, locale)} d`),
                },
              ]
            : []),
        ]
      : [],
  );
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          real ? `${dist(real.r1)} → ${dist(real.r2)}, ${elapsed(real.tofS)}` : '',
          figure.dv1Kms !== undefined ? `Δv ${kms(figure.dv1Kms)}` : '',
          figure.dv2Kms !== undefined ? `Δv ${kms(figure.dv2Kms)}` : '',
          leadDeg !== null ? `${t('lab.fig.lead')} ${fmtNumber(leadDeg, locale)}°` : '',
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

    if (!real) {
      // an older document: the kernel's normalised half-ellipse, unscaled
      const s0 = Math.min(w, h) / 2 - 20;
      ctx.strokeStyle = r.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      figure.arc.forEach((p, i) =>
        i === 0
          ? ctx.moveTo(c.x + p.x * s0, c.y - p.y * s0)
          : ctx.lineTo(c.x + p.x * s0, c.y - p.y * s0),
      );
      ctx.stroke();
      return;
    }

    const rp = Math.min(real.r1, real.r2);
    const ra = Math.max(real.r1, real.r2);
    const a = (rp + ra) / 2;
    const e = (ra - rp) / (ra + rp);
    // the flown cruise can reach past the circular target orbit (real orbits are ellipses)
    const flownMax = Math.max(0, ...(figure.flown?.points.map((p) => Math.hypot(p.x, p.y)) ?? []));
    const s = scaleToFit(Math.max(ra, flownMax), Math.min(w, h) / 2 - 22);
    // periapsis on +x; the flight runs counter-clockwise (prograde)
    const P = (rad: number, nu: number): Pt => ({
      x: c.x + rad * s * Math.cos(nu),
      y: c.y - rad * s * Math.sin(nu),
    });
    const conic = (nu: number): number => (a * (1 - e * e)) / (1 + e * Math.cos(nu));
    const nu0 = outward ? 0 : Math.PI;

    // the two orbits
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.5)`;
    for (const rad of [real.r1, real.r2]) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, rad * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // the primary: to scale around a planet; the Sun as a glyph (declared in the footer)
    if (helio) drawSun(ctx, c.x, c.y, 7);
    else if (figure.primaryLabelKey === 'lab.body.earth')
      drawEarth(ctx, c.x, c.y, Math.max(2, (figure.primaryRadiusKm ?? 0) * s));
    else {
      ctx.fillStyle = r.cool;
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(2, (figure.primaryRadiusKm ?? 0) * s), 0, Math.PI * 2);
      ctx.fill();
    }

    // the unflown half of the ellipse, faint; the flight, solid and drawn in
    ctx.strokeStyle = `rgba(${rgbOf(r.ink)},0.25)`;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 90; i += 1) {
      const nu = nu0 + Math.PI + (Math.PI * i) / 90;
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
      const nu = nu0 + (Math.PI * i) / 120;
      const p = P(conic(nu), nu);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    if (progress < 1) return;

    // a flown cruise beside it: the two-body path between its launch and landing days, dashed,
    // named at its end with its length in days
    if (figure.flown && figure.flown.points.length > 1) {
      const F = (p: Pt): Pt => ({ x: c.x + p.x * s, y: c.y - p.y * s });
      ctx.strokeStyle = r.cool;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      figure.flown.points.forEach((p, i) => {
        const q = F(p);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      const end = F(figure.flown.points[figure.flown.points.length - 1]);
      ctx.fillStyle = r.cool;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      taken.push({ x: end.x - 6, y: end.y - 6, w: 12, h: 12 });
      label(`${t(figure.flown.labelKey)} · ${fmtNumber(figure.flown.days, locale)} d`, end, r.cool);
    }

    // equal-time ticks along the flight, every other one named
    if (ticks) {
      let n = 0;
      for (let tS = ticks.stepS; tS < real.tofS - ticks.stepS * 0.3; tS += ticks.stepS) {
        n += 1;
        const q = transferAt(tS, real.r1, real.r2, real.mu);
        const p = P(q.rKm, q.nu);
        const nx = Math.cos(q.nu);
        const ny = -Math.sin(q.nu);
        ctx.strokeStyle = r.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x - nx * 4, p.y - ny * 4);
        ctx.lineTo(p.x + nx * 4, p.y + ny * 4);
        ctx.stroke();
        if (n % 2 === 1)
          label(
            `${fmtNumber(tS / ticks.per, locale)} ${ticks.unit}`,
            { x: p.x + nx * 10, y: p.y + ny * 10 },
            r.textDim,
          );
      }
    }

    // the planets (heliocentric): leaving one, the target at departure (hollow) and at arrival
    const depAt = P(real.r1, nu0);
    const arrAt = P(real.r2, nu0 + Math.PI);
    if (helio && leadDeg !== null) {
      const lead = nu0 + (leadDeg * Math.PI) / 180;
      const tgt0 = P(real.r2, lead);
      // the target's own motion during the flight, along its orbit
      ctx.strokeStyle = `rgba(${rgbOf(r.cool)},0.7)`;
      ctx.lineWidth = 2;
      // prograde (counter-clockwise) from where it was to where it meets the craft
      const swept = Math.sqrt(real.mu / real.r2 ** 3) * real.tofS;
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const q = P(real.r2, lead + (swept * i) / 60);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      ctx.strokeStyle = r.cool;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tgt0.x, tgt0.y, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = r.cool;
      ctx.beginPath();
      ctx.arc(arrAt.x, arrAt.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(depAt.x, depAt.y, 5, 0, Math.PI * 2);
      ctx.fill();
      taken.push(
        { x: tgt0.x - 7, y: tgt0.y - 7, w: 14, h: 14 },
        { x: arrAt.x - 7, y: arrAt.y - 7, w: 14, h: 14 },
        { x: depAt.x - 7, y: depAt.y - 7, w: 14, h: 14 },
      );
      if (figure.departLabelKey) label(t(figure.departLabelKey), depAt, r.text);
      if (figure.arriveLabelKey) {
        label(t('lab.fig.at-arrival', { body: t(figure.arriveLabelKey) }), arrAt, r.text);
        label(t('lab.fig.at-departure', { body: t(figure.arriveLabelKey) }), tgt0, r.textDim);
      }
    }

    // the burns: tangent arrows (prograde when raising, retrograde when lowering)
    const burn = (p: Pt, nu: number, dv: number | undefined): void => {
      if (dv === undefined) return;
      const sign = outward ? 1 : -1;
      const tx = -Math.sin(nu) * sign;
      const ty = -Math.cos(nu) * sign;
      const L = 26;
      ctx.strokeStyle = r.warm;
      ctx.fillStyle = r.warm;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + tx * L, p.y + ty * L);
      ctx.stroke();
      const hx = p.x + tx * L;
      const hy = p.y + ty * L;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - tx * 7 - ty * 4, hy - ty * 7 + tx * 4);
      ctx.lineTo(hx - tx * 7 + ty * 4, hy - ty * 7 - tx * 4);
      ctx.closePath();
      ctx.fill();
      label(`Δv ${kms(dv)}`, { x: hx, y: hy }, r.warm);
    };
    burn(depAt, nu0, figure.dv1Kms);
    burn(arrAt, nu0 + Math.PI, figure.dv2Kms);

    // the craft at the scrubbed time
    if (at) {
      const p = P(at.rKm, at.nu);
      const next = { cx: c.x, cy: c.y, e, inward: !outward, x: p.x, y: p.y };
      if (untrack(() => !craft || craft.x !== p.x || craft.y !== p.y || craft.cx !== c.x))
        untrack(() => (craft = next));
      ctx.fillStyle = `rgba(${rgbOf(r.input)},0.25)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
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
  hint={real ? t('lab.fig.transfer-hint') : ''}
  aspect={1.15}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="te-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if real && craft}
      <div
        class="te-craft"
        aria-hidden="true"
        style:left="{craft.x}px"
        style:top="{craft.y}px"
        onpointerdown={craftDown}
        onpointermove={craftMove}
        onpointerup={craftUp}
        onpointercancel={craftUp}
      ></div>
    {/if}
    {#if real && ticks}
      <input
        class="te-scrub"
        type="range"
        min="0"
        max="1"
        step={Math.min(0.01, ticks.stepS / real.tofS / 10)}
        bind:value={frac}
        aria-label={t('lab.fig.scrub-aria')}
        aria-valuetext="{elapsed(frac * real.tofS)}, {at ? dist(at.rKm) : ''}, {at
          ? kms(at.speedKms)
          : ''}"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .te-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* the craft's grab area, 44 px around the dot */
  .te-craft {
    position: absolute;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    cursor: grab;
    touch-action: none;
  }
  .te-scrub {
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

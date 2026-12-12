<!--
  OrbitDiagramCanvas: the learner's circular orbit drawn to scale with its world (lab-visuals
  proposals v2 §2.12). Flown and named orbits sit on the same drawing, each from reference-cases:
  Apollo 11's parking orbit and the ISS as bands (perigee to apogee, the source's altitude range),
  GPS and geostationary as rings. Low orbits are a skin on the planet at this scale, so a lens
  with a stated factor (×10, ×20) magnifies the limb. The learner's ring drags in and out (a
  role="slider": arrows step 5%, Shift ten steps, Home/End the field's bounds). Geometry:
  orbit-scene.ts.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FieldSpec, FigureSpec } from '$lib/physics/spec';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { BODY_PALETTE } from '$lib/body-palette';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, fitLabel, type Scene, type SceneSize } from './hero-canvas';
  import { drawEarth } from './figure-glyphs';
  import { fmtNumber, ltr } from './figure-format';
  import { placeLabel, type Box } from './curve-scene';
  import {
    altitudeAt,
    lensFactor,
    lensMap,
    lensUnmap,
    logStep,
    periodParts,
    scaleToFit,
    type Pt,
  } from './orbit-scene';
  import FigureFrame from './FigureFrame.svelte';

  type OrbitFig = Extract<FigureSpec, { kind: 'orbit' }>;
  type Ring = NonNullable<OrbitFig['rings']>[number];
  type Props = {
    figure: OrbitFig;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
    onInput?: (key: string, value: number | string) => void;
    lockedKeys?: string[];
    fields?: FieldSpec[];
  };
  let {
    figure,
    t,
    ariaLabelKey,
    hideAssumptions = false,
    onInput,
    lockedKeys = [],
    fields = [],
  }: Props = $props();

  const locale = getLocale();
  const plain = (key: string): string => t(key).replace(/\s*\([^)]*\)\s*$/, '');
  const km = (v: number): string => `${fmtNumber(v, locale)} km`;
  const period = (min: number): string => {
    const p = periodParts(min);
    return `${fmtNumber(p.value, locale)} ${p.unit}`;
  };
  const ringAlt = (r: Ring): string =>
    r.toAltitudeKm !== undefined
      ? `${fmtNumber(r.altitudeKm, locale)}–${km(r.toAltitudeKm)}`
      : km(r.altitudeKm);

  // a ring's circular speed, or the band's two edges (the lower orbit is the faster)
  const ringSpeed = (r: Ring): string | null => {
    if (r.speedKms === undefined) return null;
    const lo = fmtNumber(r.speedKms, locale);
    const hi = r.toSpeedKms === undefined ? lo : fmtNumber(r.toSpeedKms, locale);
    // one value when the edges round alike (Apollo 11's 183-186 km is 7.8 km/s at both)
    return lo === hi ? `${lo} km/s` : `${lo}–${hi} km/s`;
  };
  const ringValue = (r: Ring): string =>
    [ringAlt(r), r.periodMin ? period(r.periodMin) : null, ringSpeed(r)]
      .filter((x) => x !== null)
      .join(' · ');

  const rings = $derived(figure.rings ?? []);
  const body = $derived(t(figure.bodyLabelKey));
  const perDay = $derived(1440 / figure.periodMin);

  const dragField = $derived(
    figure.drag
      ? fields.find((f) => f.key === figure.drag!.inputKey && f.kind === 'number')
      : undefined,
  );
  const editable = $derived(
    !!(figure.drag && onInput && dragField && !lockedKeys.includes(figure.drag.inputKey)),
  );

  const title = $derived(t('lab.fig.orbit-title', { body }));
  const sources = $derived([
    ...new Set([...rings.map((r) => r.source), ...(figure.karman ? [figure.karman.source] : [])]),
  ]);
  let lensK = $state<number | null>(null);
  const provenanceText = $derived(
    [
      lensK
        ? `${t('lab.fig.to-scale')} · ${t('lab.fig.inset', { k: lensK })}`
        : t('lab.fig.to-scale'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...sources.map((s) => t('lab.fig.reference', { source: REF_SOURCES[s].title })),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  // Play: a dot on every orbit, all from the same line, each at its true rate; one simulated hour
  // a second, so the ISS laps in ~1.5 s and a geostationary satellite in 24 s.
  let playing = $state(false);
  let simMin = $state(0);
  let playRaf = 0;
  function tick(prev: number): void {
    playRaf = requestAnimationFrame((now) => {
      simMin += ((now - prev) / 1000) * 60;
      tick(now);
    });
  }
  function togglePlay(): void {
    playing = !playing;
    if (playing) tick(performance.now());
    else if (playRaf) cancelAnimationFrame(playRaf);
  }
  $effect(() => () => {
    if (playRaf) cancelAnimationFrame(playRaf);
  });
  const hm = (min: number): string => {
    const hh = Math.floor(min / 60);
    return `${fmtNumber(hh, locale)} h ${fmtNumber(Math.floor(min - hh * 60), locale)} min`;
  };

  const readouts = $derived([
    ...(simMin > 0 ? [{ label: t('lab.fig.sim-time'), value: ltr(hm(simMin)) }] : []),
    { label: plain('lab.f.regime.altitude'), value: ltr(km(figure.altitudeKm)) },
    { label: plain('lab.f.regime.period'), value: ltr(period(figure.periodMin)) },
    {
      label: plain('lab.f.regime.speed'),
      value: ltr(`${fmtNumber(figure.speedKms, locale)} km/s`),
    },
    { label: t('lab.fig.orbits-per-day'), value: ltr(fmtNumber(perDay, locale)) },
    ...rings.map((r) => ({ label: t(r.labelKey), value: ltr(ringValue(r)) })),
    ...(figure.karman
      ? [{ label: t(figure.karman.labelKey), value: ltr(km(figure.karman.altitudeKm)) }]
      : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          `${km(figure.altitudeKm)}, ${period(figure.periodMin)}, ${fmtNumber(figure.speedKms, locale)} km/s`,
          ...rings.map((r) => `${t(r.labelKey)} ${ringValue(r)}`),
          ...(figure.karman
            ? [`${t(figure.karman.labelKey)} ${km(figure.karman.altitudeKm)}`]
            : []),
        ].join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  // the current view, for the handle and the pointer (plain: a redraw never re-triggers itself)
  let view: {
    c: Pt;
    s: number;
    lens: null | { c: Pt; r: number; map: (p: Pt) => Pt; unmap: (p: Pt) => Pt; k: number };
  } = { c: { x: 0, y: 0 }, s: 0, lens: null };
  let handle = $state<Pt | null>(null);
  let size = $state({ w: 0, h: 0 });

  // the direction the learner's ring is handled and labelled at: up and to the right
  const DIR = { x: Math.cos(Math.PI / 4), y: Math.sin(Math.PI / 4) };

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);

    const R = figure.bodyRadiusKm;
    const own = R + figure.altitudeKm;
    const outer = Math.max(
      own,
      R + (figure.refAltitudeKm ?? 0),
      ...rings.map((g) => R + (g.toAltitudeKm ?? g.altitudeKm)),
    );
    const c = { x: Math.min(w, h) / 2, y: h / 2 };
    const s = scaleToFit(outer, Math.min(w, h) / 2 - 16);
    const P = (p: Pt): Pt => ({ x: c.x + p.x * s, y: c.y - p.y * s });

    // The lens: the low orbits, magnified, in the corner the main circle leaves free.
    const leo = rings.filter((g) => (g.toAltitudeKm ?? g.altitudeKm) < 2000);
    const ownLow = figure.altitudeKm < 2000;
    const lowest = Math.max(
      ...leo.map((g) => g.toAltitudeKm ?? g.altitudeKm),
      ownLow ? figure.altitudeKm : 0,
    );
    const span = Math.max(600, lowest * 1.35);
    const lensR = Math.min(w, h) * 0.24;
    const lc = { x: w - lensR - 6, y: h - lensR - 6 };
    const k = leo.length || ownLow ? lensFactor(span, lensR * 2, s) : null;
    const theta = Math.atan2(-(lc.y - c.y), lc.x - c.x);
    const focus = {
      x: Math.cos(theta) * (R + span * 0.42),
      y: Math.sin(theta) * (R + span * 0.42),
    };
    const lens = k
      ? {
          c: lc,
          r: lensR,
          map: lensMap(focus, lc, s, k, theta),
          unmap: lensUnmap(focus, lc, s, k, theta),
          k,
        }
      : null;
    view = { c, s, lens };
    if (untrack(() => lensK) !== (k ?? null)) untrack(() => (lensK = k ?? null));
    if (untrack(() => size.w !== w || size.h !== h)) untrack(() => (size = { w, h }));

    const taken: Box[] = [];
    const bounds = { x: 2, y: 2, w: w - 4, h: h - 4 };
    if (lens)
      taken.push({ x: lc.x - lensR - 4, y: lc.y - lensR - 4, w: lensR * 2 + 8, h: lensR * 2 + 8 });
    const label = (text: string, at: Pt, color: string): void => {
      const tw = ctx.measureText(text).width + 6;
      const b = placeLabel(at, tw, 15, bounds, taken);
      if (!b) return;
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + 3, b.y + b.h / 2);
    };

    // a ring or a band, in any view (the main one or the lens)
    const ringIn = (
      to: (p: Pt) => Pt,
      scale: number,
      g: { from: number; to?: number },
      stroke: string,
      dash: number[],
      width: number,
    ): void => {
      const o = to({ x: 0, y: 0 });
      if (g.to !== undefined) {
        const r0 = (R + g.from) * scale;
        const r1 = Math.max(r0 + 1.5, (R + g.to) * scale);
        ctx.fillStyle = `rgba(${rgbOf(stroke)},0.22)`;
        ctx.beginPath();
        ctx.arc(o.x, o.y, r1, 0, Math.PI * 2);
        ctx.arc(o.x, o.y, r0, 0, Math.PI * 2, true);
        ctx.fill();
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(o.x, o.y, (R + (g.to ?? g.from)) * scale, 0, Math.PI * 2 * progress);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const bodyAt = (o: Pt, rad: number): void => {
      if (figure.bodyLabelKey === 'lab.body.earth') {
        drawEarth(ctx, o.x, o.y, rad);
        return;
      }
      const id = figure.bodyLabelKey.split('.').pop() ?? '';
      const pal = BODY_PALETTE[id] ?? { core: '#dffcfa', bright: '#7fe0ff', glowRGB: '90,190,255' }; // a3-keep: Lab figure art, palette review at the end
      const g = ctx.createRadialGradient(
        o.x - rad * 0.3,
        o.y - rad * 0.3,
        rad * 0.1,
        o.x,
        o.y,
        rad,
      );
      g.addColorStop(0, pal.core);
      g.addColorStop(1, pal.bright);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, rad, 0, Math.PI * 2);
      ctx.fill();
    };

    // ── main view, to scale
    const refColor = r.text;
    if (figure.refAltitudeKm)
      ringIn(P, s, { from: figure.refAltitudeKm }, `rgba(${rgbOf(r.warm)},0.6)`, [4, 5], 1);
    for (const g of rings)
      ringIn(
        P,
        s,
        { from: g.altitudeKm, to: g.toAltitudeKm },
        `rgba(${rgbOf(refColor)},0.55)`,
        g.toAltitudeKm ? [] : [4, 4],
        1,
      );
    ringIn(P, s, { from: figure.altitudeKm }, r.input, [], 2);
    bodyAt(c, R * s);
    const ownAt = P({ x: DIR.x * own, y: DIR.y * own });

    // the moving dots, from the +x line, counter-clockwise; a band's dot rides its middle
    if (simMin > 0) {
      const dot = (rad: number, periodMin: number, color: string): void => {
        const a = (2 * Math.PI * simMin) / periodMin;
        const q = P({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      };
      for (const g of rings) {
        if (g.speedKms === undefined) continue;
        const alt = (g.altitudeKm + (g.toAltitudeKm ?? g.altitudeKm)) / 2;
        const v = (g.speedKms + (g.toSpeedKms ?? g.speedKms)) / 2;
        dot(R + alt, (2 * Math.PI * (R + alt)) / v / 60, r.text);
      }
      dot(own, figure.periodMin, r.input);
    }

    // names: the high rings in the main view, the low ones in the lens
    for (const g of rings) {
      const top = R + (g.toAltitudeKm ?? g.altitudeKm);
      if (lens && top - R < 2000) continue;
      const v = ringSpeed(g);
      label(
        v ? `${t(g.labelKey)} · ${v}` : t(g.labelKey),
        P({ x: -Math.cos(Math.PI / 3) * top, y: Math.sin(Math.PI / 3) * top }),
        r.text,
      );
    }

    // ── the lens
    if (lens) {
      const fp = P(focus);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fp.x, fp.y);
      ctx.lineTo(lc.x - lensR * 0.7, lc.y - lensR * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, span * 0.5 * s + 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.arc(lc.x, lc.y, lensR, 0, Math.PI * 2);
      ctx.fillStyle = r.ground;
      ctx.fill();
      ctx.clip();
      const sk = s * lens.k;
      if (figure.karman)
        ringIn(
          lens.map,
          sk,
          { from: figure.karman.altitudeKm },
          `rgba(${rgbOf(r.warm)},0.75)`,
          [2, 4],
          1,
        );
      for (const g of rings)
        if ((g.toAltitudeKm ?? g.altitudeKm) < 2000)
          ringIn(
            lens.map,
            sk,
            { from: g.altitudeKm, to: g.toAltitudeKm },
            `rgba(${rgbOf(refColor)},0.7)`,
            g.toAltitudeKm ? [] : [4, 4],
            1,
          );
      ringIn(lens.map, sk, { from: figure.altitudeKm }, r.input, [], 2);
      // the planet's limb: a plain fill, the glyph's texture means nothing at this scale
      const o = lens.map({ x: 0, y: 0 });
      ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.3)`;
      ctx.beginPath();
      ctx.arc(o.x, o.y, R * sk, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = r.cool;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.6)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(lc.x, lc.y, lensR, 0, Math.PI * 2);
      ctx.stroke();
      // the factor on the rim, up and right, outside the circle
      const kx = lc.x + lensR * 0.72;
      const ky = lc.y - lensR * 0.72;
      ctx.save();
      ctx.direction = 'ltr'; // a factor reads ×50 in every locale
      ctx.fillStyle = r.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      const kw = ctx.measureText(`×${lens.k}`).width;
      const kr = Math.min(w - 4, kx + 2 + kw);
      ctx.fillText(`×${fmtNumber(lens.k, locale)}`, kr, ky - 2);
      ctx.restore();
      taken.push({ x: kr - kw - 2, y: ky - 16, w: kw + 4, h: 16 });

      // the low rings' names, inside the lens on its left, just above each ring
      const inner = {
        x: lc.x - lensR * 0.68,
        y: lc.y - lensR * 0.68,
        w: lensR * 1.36,
        h: lensR * 1.36,
      };
      const lensTaken: Box[] = [];
      const levelOf = (altKm: number): number =>
        lc.y - (R + altKm - Math.hypot(focus.x, focus.y)) * sk;
      const lensNames = [
        ...(figure.karman
          ? [
              {
                top: figure.karman.altitudeKm,
                name: t(figure.karman.labelKey),
                warm: true,
              },
            ]
          : []),
        ...rings.map((g) => ({
          top: g.toAltitudeKm ?? g.altitudeKm,
          name: t(g.labelKey),
          warm: false,
        })),
      ];
      for (const g of lensNames) {
        const top = g.top;
        if (top >= 2000) continue;
        // stop short of the satellite's handle, right of centre (0.4 lens radii)
        const text = fitLabel(ctx, g.name, lc.x + lensR * 0.4 - 16 - inner.x);
        const tw = ctx.measureText(text).width + 6;
        const y = levelOf(top) - 16;
        const box = {
          x: inner.x,
          y: Math.max(inner.y, Math.min(inner.y + inner.h - 15, y)),
          w: tw,
          h: 15,
        };
        if (lensTaken.some((o) => o.y < box.y + box.h && box.y < o.y + o.h)) box.y -= 16;
        lensTaken.push(box);
        ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = g.warm ? r.warm : r.text;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, box.x + 3, box.y + box.h / 2);
      }
    }

    // the learner's satellite and its handle: in the lens when the orbit is low
    const ownLens = lens && figure.altitudeKm < span * 0.9;
    // in the lens: on the ring, right of the names (whichever way round the ring runs there)
    const hp = ownLens
      ? (() => {
          const d = (lens!.r * 0.4) / (own * s * lens!.k);
          const at = (a: number): Pt => lens!.map({ x: Math.cos(a) * own, y: Math.sin(a) * own });
          const p1 = at(theta - d);
          const p2 = at(theta + d);
          return p1.x > p2.x ? p1 : p2;
        })()
      : ownAt;
    ctx.fillStyle = `rgba(${rgbOf(r.input)},0.25)`;
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, editable ? 11 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.input;
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2);
    ctx.fill();
    taken.push({ x: hp.x - 11, y: hp.y - 11, w: 22, h: 22 });
    label(
      fitLabel(ctx, `${km(figure.altitudeKm)} · ${period(figure.periodMin)}`, w * 0.6),
      hp,
      r.input,
    );
    const prev = untrack(() => handle);
    if (!prev || prev.x !== hp.x || prev.y !== hp.y) untrack(() => (handle = hp));
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 0.7 });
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
    void simMin;
    untrack(() => scene?.redraw());
  });

  // ─── dragging the ring in and out ─────────────────────────────────────────────────────────
  let dragging = false;
  let inLens = false;
  let pending: Pt | null = null;
  let raf = 0;

  function local(e: PointerEvent): Pt | null {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function clamp(v: number): number {
    return Math.min(dragField?.max ?? Infinity, Math.max(dragField?.min ?? 0, v));
  }
  function apply(): void {
    raf = 0;
    if (!pending || !dragging || !figure.drag || !onInput) return;
    const R = figure.bodyRadiusKm;
    let altKm: number;
    if (inLens && view.lens) {
      const world = view.lens.unmap(pending);
      altKm = Math.hypot(world.x, world.y) - R;
    } else altKm = altitudeAt(Math.hypot(pending.x - view.c.x, pending.y - view.c.y), view.s, R);
    onInput(figure.drag.inputKey, Math.round(clamp(altKm)));
    pending = null;
  }
  function onDown(e: PointerEvent): void {
    if (!editable) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragging = true;
    const L = view.lens;
    inLens = !!(L && handle && Math.hypot(handle.x - L.c.x, handle.y - L.c.y) <= L.r);
    e.preventDefault();
  }
  function onMove(e: PointerEvent): void {
    if (!dragging) return;
    pending = local(e);
    if (!raf) raf = requestAnimationFrame(apply);
  }
  function onUp(): void {
    if (raf) cancelAnimationFrame(raf);
    apply();
    dragging = false;
  }
  $effect(() => () => {
    if (raf) cancelAnimationFrame(raf);
  });
  function onKey(e: KeyboardEvent): void {
    if (!editable || !figure.drag || !onInput || !dragField) return;
    const lo = dragField.min ?? 0;
    const hi = dragField.max ?? Infinity;
    const now = figure.altitudeKm;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = logStep(now, 1, e.shiftKey, lo, hi);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown')
      next = logStep(now, -1, e.shiftKey, lo, hi);
    else if (e.key === 'Home') next = lo;
    else if (e.key === 'End') next = hi;
    if (next === null) return;
    e.preventDefault();
    onInput(figure.drag.inputKey, Math.round(next));
  }
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={editable ? t('lab.fig.orbit-drag-hint') : ''}
  aspect={1.1}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="od-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if figure.rings?.some((g) => g.speedKms !== undefined)}
      <button type="button" class="od-play" aria-pressed={playing} onclick={togglePlay}>
        {playing ? t('lab.fig.pause') : t('lab.fig.play')}
      </button>
    {/if}
    {#if editable && handle && dragField && size.w > 0 && !playing}
      <div
        class="od-handle"
        role="slider"
        tabindex="0"
        aria-label={t('lab.fig.orbit-handle-aria')}
        aria-orientation="vertical"
        aria-valuemin={dragField.min}
        aria-valuemax={dragField.max}
        aria-valuenow={figure.altitudeKm}
        aria-valuetext={km(figure.altitudeKm)}
        style:left="{Math.min(Math.max(handle.x, 22), size.w - 22)}px"
        style:top="{Math.min(Math.max(handle.y, 22), size.h - 22)}px"
        onpointerdown={onDown}
        onpointermove={onMove}
        onpointerup={onUp}
        onpointercancel={onUp}
        onkeydown={onKey}
      ></div>
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .od-canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
  }
  .od-play {
    position: absolute;
    top: 8px;
    left: 8px;
    min-height: 44px;
    min-width: 44px;
    padding: 0 14px;
    font: inherit;
    font-size: 13px;
    color: var(--color-chip-text);
    background: var(--color-chip-glass);
    border: 1px solid var(--color-chip-edge);
    border-radius: 6px;
    cursor: pointer;
  }
  .od-play:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
  .od-handle {
    position: absolute;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    cursor: grab;
    touch-action: none;
  }
  .od-handle:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
</style>

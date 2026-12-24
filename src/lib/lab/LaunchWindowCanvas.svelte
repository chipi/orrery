<!--
  LaunchWindowCanvas: when you can leave (lab-visuals proposals v2 §2.8). Two views on one date.
  Above, the Sun and both orbits to scale with the planets where they really are on that date
  (JPL elements), the angle the target must lead by for a Hohmann flight and the angle it leads
  by now. Below, the lead angle over the years: a sawtooth that crosses the needed angle once a
  synodic period, each crossing a window, with Mars 2020's real launch period (R10) and today on
  the same axis. The date slider drives both views. Older documents without the timeline draw
  the circular sketch only.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { phaseDeg } from '$lib/physics/transfer/phase-timeline';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { drawSun } from './figure-glyphs';
  import { fmtNumber, ltr } from './figure-format';
  import { placeLabel, type Box } from './curve-scene';
  import { scaleToFit, type Pt } from './orbit-scene';
  import FigureFrame from './FigureFrame.svelte';
  import { SIM_DAY_EPOCH_MS } from '$lib/physics/util/constants';

  type LW = Extract<FigureSpec, { kind: 'launch-window' }>;
  type Props = {
    figure: LW;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const tl = $derived(figure.timeline ?? null);
  const span = $derived(tl ? (tl.depart.length - 1) * tl.stepDays : 0);
  const need = $derived(((figure.requiredPhaseDeg % 360) + 360) % 360);

  const DAY0 = SIM_DAY_EPOCH_MS;
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const date = (day: number): string => dateFmt.format(new Date(DAY0 + day * 86_400_000));
  const todayDay = Math.floor((Date.now() - DAY0) / 86_400_000);

  // the scrub: days from the timeline's start; today when it is on the axis, else the first window
  let off = $state(0);
  let placed = false;
  $effect(() => {
    if (!tl || placed) return;
    placed = true;
    const today = todayDay - tl.startDay;
    off =
      today >= 0 && today <= span
        ? today
        : Math.max(0, (tl.alignDays[0] ?? tl.startDay) - tl.startDay);
  });
  const idx = $derived(tl ? Math.min(tl.depart.length - 1, Math.round(off / tl.stepDays)) : 0);

  // Play: the date runs forward 60 days a second, the planets with it, and stops at the axis's
  // end (from the end, it starts over)
  let playing = $state(false);
  let playRaf = 0;
  function stop(): void {
    playing = false;
    if (playRaf) cancelAnimationFrame(playRaf);
    playRaf = 0;
  }
  function step(prev: number): void {
    playRaf = requestAnimationFrame((now) => {
      const next = off + ((now - prev) / 1000) * 60;
      if (next >= span) {
        off = Math.floor(span);
        stop();
        return;
      }
      off = next;
      step(now);
    });
  }
  function togglePlay(): void {
    if (playing) return stop();
    if (off >= Math.floor(span)) off = 0;
    playing = true;
    step(performance.now());
  }
  $effect(() => () => stop());
  const nowDay = $derived(tl ? tl.startDay + off : 0);
  const leadNow = $derived(tl ? phaseDeg(tl.depart[idx], tl.arrive[idx]) : null);
  const nextWindow = $derived(tl ? (tl.alignDays.find((d) => d >= nowDay - 0.5) ?? null) : null);
  const ref = $derived(figure.reference);
  const refText = $derived(ref ? `${date(ref.fromDay)} – ${date(ref.toDay)}` : '');

  const deg = (d: number): string => `${fmtNumber(d, locale)}°`;
  const title = $derived(t('lab.fig.window-title'));
  const provenanceText = $derived(
    [
      tl ? t('lab.fig.scale-window') : t('lab.fig.scale-helio'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...(ref?.sources ?? []).map((s) => t('lab.fig.reference', { source: REF_SOURCES[s].title })),
    ].join(' · '),
  );
  // The circular model's window nearest the flown launch period, and how far it falls from it:
  // the needed angle assumes circular orbits and the model's own flight time, not the flown one.
  const refWindow = $derived(
    ref && tl && tl.alignDays.length
      ? tl.alignDays.reduce((best, d) =>
          Math.abs(d - ref.fromDay) < Math.abs(best - ref.fromDay) ? d : best,
        )
      : null,
  );
  const offsetNote = $derived(
    ref && refWindow !== null && ref.flownDays !== undefined && ref.fromDay - refWindow > 7
      ? t('lab.fig.window-offset', {
          window: date(refWindow),
          // whole days from the date shown (the window instant is mid-day), so a reader counting
          // from the printed date gets the same number
          days: fmtNumber(ref.fromDay - Math.floor(refWindow), locale),
          mission: t(ref.labelKey),
          model: fmtNumber(Math.round(figure.transferDays), locale),
          flown: fmtNumber(ref.flownDays, locale),
        })
      : '',
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    ...(tl ? [{ label: t('lab.fig.date'), value: date(nowDay) }] : []),
    ...(leadNow !== null ? [{ label: t('lab.fig.lead-now'), value: ltr(deg(leadNow)) }] : []),
    { label: t('lab.fig.lead'), value: ltr(deg(figure.requiredPhaseDeg)) },
    ...(nextWindow !== null ? [{ label: t('lab.fig.next-window'), value: date(nextWindow) }] : []),
    {
      label: t('lab.f.synodic.period'),
      value: ltr(`${fmtNumber(figure.synodicDays, locale)} d`),
    },
    ...(ref
      ? [{ label: t('lab.fig.launch-period', { mission: t(ref.labelKey) }), value: refText }]
      : []),
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          `${t(figure.departLabelKey)} → ${t(figure.arriveLabelKey)}`,
          `${t('lab.fig.lead')} ${deg(figure.requiredPhaseDeg)}`,
          `${t('lab.f.synodic.period')} ${fmtNumber(figure.synodicDays, locale)} d`,
          tl && tl.alignDays.length
            ? `${t('lab.fig.windows')} ${tl.alignDays.map(date).join(', ')}`
            : '',
          ref ? `${t('lab.fig.launch-period', { mission: t(ref.labelKey) })} ${refText}` : '',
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
    const taken: Box[] = [];
    const label = (
      text: string,
      p: Pt,
      color: string,
      bounds: Box,
      prefer: 'side' | 'up' = 'side',
    ): void => {
      const b = placeLabel(p, ctx.measureText(text).width + 6, 15, bounds, taken, prefer);
      if (!b) return;
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + 3, b.y + b.h / 2);
    };

    // ── above: the orbits on the scrubbed date
    const topH = tl ? h * 0.6 : h;
    const c = { x: w / 2, y: topH / 2 + 4 };
    const topBounds = { x: 2, y: 2, w: w - 4, h: topH - 4 };
    const maxAu = tl
      ? Math.max(...[...tl.departOrbit, ...tl.arriveOrbit].map((p) => Math.hypot(p[0], p[1])))
      : figure.outerDrawR;
    const s = scaleToFit(maxAu, Math.min(w, topH) / 2 - 16);
    const P = (p: [number, number]): Pt => ({ x: c.x + p[0] * s, y: c.y - p[1] * s });

    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.5)`;
    if (tl) {
      for (const orbit of [tl.departOrbit, tl.arriveOrbit]) {
        ctx.beginPath();
        orbit.forEach((q, i) =>
          i === 0 ? ctx.moveTo(P(q).x, P(q).y) : ctx.lineTo(P(q).x, P(q).y),
        );
        ctx.stroke();
      }
    } else {
      for (const rad of [figure.innerDrawR, figure.outerDrawR]) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, rad * s, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    drawSun(ctx, c.x, c.y, 7);
    taken.push({ x: c.x - 9, y: c.y - 9, w: 18, h: 18 });

    // the planets: on the date, or (circular sketch) the departure planet on +x
    const dep: [number, number] = tl
      ? tl.depart[idx]
      : [figure.departInner ? figure.innerDrawR : figure.outerDrawR, 0];
    const depAng = Math.atan2(dep[1], dep[0]);
    const arrR = tl
      ? Math.hypot(...tl.arrive[idx])
      : figure.departInner
        ? figure.outerDrawR
        : figure.innerDrawR;
    const arr: [number, number] = tl
      ? tl.arrive[idx]
      : [
          arrR * Math.cos(depAng + (need * Math.PI) / 180),
          arrR * Math.sin(depAng + (need * Math.PI) / 180),
        ];
    const depR = Math.hypot(dep[0], dep[1]);
    const wedgeR = Math.min(depR, arrR) * s * 0.55;
    // the needed lead: a filled wedge from the departure planet's ray, counter-clockwise
    const wedge = (from: number, deg: number, rad: number, fill: string, stroke: string): void => {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.arc(c.x, c.y, rad, -from, -(from + (deg * Math.PI) / 180), true);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    if (progress >= 1) {
      wedge(depAng, need, wedgeR, `rgba(${rgbOf(r.warm)},0.22)`, r.warm);
      if (leadNow !== null)
        wedge(depAng, leadNow, wedgeR * 0.7, `rgba(${rgbOf(r.cool)},0.18)`, r.cool);
    }
    // rays from the Sun to each planet
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
    ctx.lineWidth = 1;
    for (const q of [dep, arr]) {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(P(q).x, P(q).y);
      ctx.stroke();
    }
    const dp = P(dep);
    const ap = P(arr);
    ctx.fillStyle = r.ink;
    ctx.beginPath();
    ctx.arc(dp.x, dp.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.cool;
    ctx.beginPath();
    ctx.arc(ap.x, ap.y, 5, 0, Math.PI * 2);
    ctx.fill();
    taken.push(
      { x: dp.x - 7, y: dp.y - 7, w: 14, h: 14 },
      { x: ap.x - 7, y: ap.y - 7, w: 14, h: 14 },
    );
    label(t(figure.departLabelKey), dp, r.text, topBounds);
    label(t(figure.arriveLabelKey), ap, r.cool, topBounds);
    if (progress >= 1) {
      const mid = (a0: number, d: number, rad: number): Pt => {
        const m = a0 + ((d / 2) * Math.PI) / 180;
        return { x: c.x + Math.cos(m) * rad, y: c.y - Math.sin(m) * rad };
      };
      label(deg(figure.requiredPhaseDeg), mid(depAng, need, wedgeR + 10), r.warm, topBounds);
      if (leadNow !== null)
        label(deg(leadNow), mid(depAng, leadNow, wedgeR * 0.45), r.cool, topBounds);
    }
    if (!tl) return;

    // ── below: the lead angle over the years, 0 to 360°, a window at each crossing
    const x0 = 16;
    const x1 = w - 16;
    const yTop = topH + 18;
    const yBot = h - 58;
    const X = (day: number): number => x0 + ((day - tl.startDay) / span) * (x1 - x0);
    const Y = (d: number): number => yBot - (d / 360) * (yBot - yTop);
    const lowBounds = { x: 2, y: topH, w: w - 4, h: h - topH - 44 };

    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, yTop, x1 - x0, yBot - yTop);
    // years along the bottom
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const y2000 = (y: number): number => (Date.UTC(y, 0, 1) - DAY0) / 86_400_000;
    const firstYear = new Date(DAY0 + tl.startDay * 86_400_000).getUTCFullYear();
    const lastYear = new Date(DAY0 + (tl.startDay + span) * 86_400_000).getUTCFullYear();
    const yearStep = Math.max(
      1,
      Math.ceil((lastYear - firstYear + 1) / Math.max(2, (x1 - x0) / 48)),
    );
    for (let y = firstYear; y <= lastYear + 1; y += yearStep) {
      const x = X(y2000(y));
      if (x < x0 - 1 || x > x1 + 1) continue;
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.18)`;
      ctx.beginPath();
      ctx.moveTo(x, yTop);
      ctx.lineTo(x, yBot);
      ctx.stroke();
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillText(String(y), x, yBot + 3);
      ctx.restore();
    }
    // a flown launch period, shaded
    if (ref) {
      const a = X(ref.fromDay);
      const b = Math.max(a + 2, X(ref.toDay));
      ctx.fillStyle = `rgba(${rgbOf(r.text)},0.3)`;
      ctx.fillRect(a, yTop, b - a, yBot - yTop);
    }
    // the needed angle, a rule
    ctx.strokeStyle = r.warm;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, Y(need));
    ctx.lineTo(x1, Y(need));
    ctx.stroke();
    ctx.setLineDash([]);
    // the angle's scale inside the plot: 360° top-left, 0° bottom-right (clear of 2020's window)
    ctx.fillStyle = r.textDim;
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${fmtNumber(360, locale)}°`, x0 + 3, yTop + 2);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${fmtNumber(0, locale)}°`, x1 - 3, yBot - 2);
    ctx.restore();
    taken.push({ x: x0, y: yTop, w: 34, h: 16 }, { x: x1 - 20, y: yBot - 16, w: 20, h: 16 });
    label(deg(figure.requiredPhaseDeg), { x: x1 - 4, y: Y(need) }, r.warm, lowBounds, 'up');
    // the lead now, a sawtooth (lifted at each wrap)
    ctx.strokeStyle = r.cool;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let prev: number | null = null;
    for (let i = 0; i < tl.depart.length; i += 1) {
      const d = phaseDeg(tl.depart[i], tl.arrive[i]);
      const x = x0 + (i / (tl.depart.length - 1)) * (x1 - x0);
      if (prev === null || Math.abs(d - prev) > 180) ctx.moveTo(x, Y(d));
      else ctx.lineTo(x, Y(d));
      prev = d;
    }
    ctx.stroke();
    // the windows: where the two meet
    ctx.fillStyle = r.warm;
    for (const d of tl.alignDays) {
      ctx.beginPath();
      ctx.arc(X(d), Y(need), 4, 0, Math.PI * 2);
      ctx.fill();
      taken.push({ x: X(d) - 5, y: Y(need) - 5, w: 10, h: 10 });
    }
    // today, and the scrubbed date
    const tx = X(todayDay);
    if (tx >= x0 && tx <= x1) {
      ctx.strokeStyle = r.text;
      ctx.setLineDash([2, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx, yTop);
      ctx.lineTo(tx, yBot);
      ctx.stroke();
      ctx.setLineDash([]);
      label(
        t('lab.fig.today'),
        { x: tx, y: yTop - 9 },
        r.text,
        { ...lowBounds, y: topH - 4 },
        'up',
      );
    }
    if (ref) label(t(ref.labelKey), { x: X(ref.fromDay), y: yTop + 10 }, r.text, lowBounds);
    const cx = X(nowDay);
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, yTop);
    ctx.lineTo(cx, yBot);
    ctx.stroke();
    if (leadNow !== null) {
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(cx, Y(leadNow), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // the axis's meaning, once, at its top-left
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('lab.fig.lead-now'), x0, yTop - 3);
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
    void off;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={[hideAssumptions ? '' : assumptionsText, offsetNote].filter(Boolean).join(' · ')}
  {readouts}
  hint={tl ? t('lab.fig.window-hint') : ''}
  aspect={tl ? 0.8 : 1.15}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="lw-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if tl}
      <button type="button" class="lw-play" aria-pressed={playing} onclick={togglePlay}>
        {playing ? t('lab.fig.pause') : t('lab.fig.play')}
      </button>
    {/if}
    {#if tl}
      <input
        class="lw-scrub"
        oninput={stop}
        type="range"
        min="0"
        max={Math.floor(span)}
        step="1"
        bind:value={off}
        aria-label={t('lab.fig.date-aria')}
        aria-valuetext="{date(nowDay)}, {t('lab.fig.lead-now')} {leadNow !== null
          ? deg(leadNow)
          : ''}"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .lw-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .lw-play {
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
  .lw-play:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
  .lw-scrub {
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

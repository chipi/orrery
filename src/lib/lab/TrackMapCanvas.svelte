<!--
  TrackMapCanvas: the ground track on a map (lab-visuals proposals v2 §2.13). An equirectangular
  world, 360° × 180°, the land from Natural Earth (public domain, land.data.ts), a graticule, the
  ±inclination limits, and three laps of the true spherical track from the kernel, each in its
  own colour, split where it wraps past ±180°. The laps' northward equator crossings are dotted on
  the map and listed under it with their longitudes, each the last one shifted west. A minute
  scrub moves the station and the circle of ground it is above the horizon from.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr, ltrNumbers } from './figure-format';
  import { LAND } from './land.data';
  import { drawSun } from './figure-glyphs';
  import FigureFrame from './FigureFrame.svelte';

  type GT = Extract<FigureSpec, { kind: 'ground-track' }>;
  type Props = {
    figure: GT;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const R = Math.PI / 180;
  const lonText = (lon: number): string => {
    const d = fmtNumber(Math.abs(Math.round(lon * 10) / 10), locale);
    if (Math.abs(lon) < 0.05) return `${fmtNumber(0, locale)}°`;
    return t(lon > 0 ? 'lab.fig.deg-east' : 'lab.fig.deg-west', { d });
  };
  const latText = (lat: number): string => {
    const d = fmtNumber(Math.abs(Math.round(lat * 10) / 10), locale);
    if (Math.abs(lat) < 0.05) return `${fmtNumber(0, locale)}°`;
    return t(lat > 0 ? 'lab.fig.deg-north' : 'lab.fig.deg-south', { d });
  };

  const track = $derived(figure.track ?? []);
  const period = $derived(figure.periodMin ?? 0);
  const tEnd = $derived(track[track.length - 1]?.tMin ?? 0);
  let tNow = $state<number | null>(null);
  const tShow = $derived(tNow === null ? 0 : Math.min(tNow, tEnd));
  const at = $derived.by(() => {
    const i = Math.min(track.length - 1, Math.max(0, Math.round(tShow)));
    return track[i] ?? { tMin: 0, latDeg: 0, lonDeg: 0 };
  });
  const lap = $derived(period > 0 ? Math.min(3, Math.floor(tShow / period) + 1) : 1);
  // the Sun's sub-point at the slider's time, between its 10-minute samples
  const sunAt = $derived.by(() => {
    const s = figure.sun ?? [];
    if (s.length === 0) return null;
    const j = Math.max(
      1,
      s.findIndex((p) => p.tMin >= tShow),
    );
    const a = s[Math.min(j, s.length - 1) - 1];
    const b = s[Math.min(j, s.length - 1)];
    const u =
      b.tMin === a.tMin ? 0 : Math.max(0, Math.min(1, (tShow - a.tMin) / (b.tMin - a.tMin)));
    const dLon = ((b.lonDeg - a.lonDeg + 540) % 360) - 180;
    return {
      latDeg: a.latDeg + (b.latDeg - a.latDeg) * u,
      lonDeg: ((((a.lonDeg + dLon * u + 180) % 360) + 360) % 360) - 180,
    };
  });
  const clock = $derived(
    figure.startIso
      ? new Date(Date.parse(figure.startIso) + Math.round(tShow) * 60_000).toISOString()
      : null,
  );
  const passText = $derived.by(() => {
    const o = figure.observer;
    if (!o) return '';
    const who = figure.elementSet ? 'iss' : 'model';
    return o.passTMin !== undefined
      ? t(`lab.fig.${who}-pass`, {
          min: fmtNumber(o.passTMin, locale),
          elev: fmtNumber(Math.round(o.maxElevDeg ?? 0), locale),
        })
      : t(`lab.fig.${who}-no-pass`, { elev: fmtNumber(figure.passMinElevDeg ?? 10, locale) });
  });
  // what the track is: the ISS from its element set (dated), or a model orbit
  const whatText = $derived(
    figure.elementSet
      ? t('lab.fig.iss-elements', {
          date: figure.elementSet.epochIso.slice(0, 10),
          days: fmtNumber(Math.round(figure.elementSet.ageDays), locale),
        })
      : t('lab.fig.model-not-iss'),
  );

  const title = $derived(t('lab.fig.gtrack-title'));
  const provenanceText = $derived(
    [
      t(figure.elementSet ? 'lab.fig.scale-gtrack-iss' : 'lab.fig.scale-gtrack'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    { label: t('lab.f.gtrack.shift'), value: ltr(`${fmtNumber(figure.shiftDeg, locale)}°`) },
    { label: t('lab.fig.minutes-in'), value: ltr(fmtNumber(Math.round(tShow), locale)) },
    ...(clock
      ? [{ label: 'UTC', value: ltr(`${clock.slice(0, 10)} ${clock.slice(11, 16)}`) }]
      : []),
    { label: t('lab.axis.latitude'), value: ltr(latText(at.latDeg)) },
    { label: t('lab.axis.longitude'), value: ltr(lonText(at.lonDeg)) },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          `${t('lab.f.gtrack.shift')} ${fmtNumber(figure.shiftDeg, locale)}°`,
          ...(figure.nodesDeg ?? []).map(
            (lon, k) =>
              `${t('lab.fig.lap', { n: k + 1 })} ${t('lab.fig.crosses-north', { lon: lonText(lon) })}`,
          ),
          t('lab.fig.lat-limit', { i: fmtNumber(figure.inclinationDeg, locale) }),
          passText,
        ]
          .filter(Boolean)
          .map((x) => x.replace(/\.$/, ''))
          .join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(1.5);

  /** A polyline in lon/lat, lifted where it jumps across ±180°. */
  function lonLatLine(
    ctx: CanvasRenderingContext2D,
    pts: [number, number][],
    X: (lon: number) => number,
    Y: (lat: number) => number,
  ): void {
    ctx.beginPath();
    pts.forEach(([lon, lat], i) => {
      if (i === 0 || Math.abs(lon - pts[i - 1][0]) > 180) ctx.moveTo(X(lon), Y(lat));
      else ctx.lineTo(X(lon), Y(lat));
    });
    ctx.stroke();
  }

  /**
   * Earth from above the North Pole (east is counter-clockwise): the orbit's northward crossing is
   * fixed in space (dashed, to the right); the 0° meridian turns east under it, one lap's turn
   * (the westward shift) per orbit, so each lap crosses further west. A tick for each lap's start.
   */
  function polar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    pr: number,
    r: ReturnType<typeof figureRoles>,
    colW: number,
  ): number {
    const turn = (tMin: number): number =>
      period > 0 ? (figure.shiftDeg * tMin * Math.PI) / (180 * period) : 0;
    const ray = (a: number, r0: number, r1: number): void => {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy - Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy - Math.sin(a) * r1);
      ctx.stroke();
    };
    ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.18)`;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.5)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // the orbit's northward crossing: a direction in space, so drawn outside the disc
    ctx.strokeStyle = r.ink;
    ctx.setLineDash([4, 3]);
    ray(0, pr + 3, pr + 22);
    ctx.setLineDash([]);
    // each lap's start: where the 0° meridian was when that lap crossed
    (figure.nodesDeg ?? []).forEach((_, k) => {
      ctx.strokeStyle = [r.input, r.cool, r.ink][k] ?? r.ink;
      ctx.lineWidth = 2;
      ray(turn(k * period), pr - 6, pr + 4);
    });
    // the 0° meridian now, and Earth's turn (an arc arrow, east)
    const now = turn(tShow);
    ctx.strokeStyle = r.text;
    ctx.lineWidth = 1.5;
    ray(now, 0, pr);
    ctx.fillStyle = r.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // its name inside the disc, just above the line's outer end
    ctx.fillText('0°', cx + Math.cos(now) * pr * 0.78, cy - Math.sin(now) * pr * 0.78 - 9);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.6)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, pr * 0.45, -0.3, -1.4, true);
    ctx.stroke();
    const ah = { x: cx + Math.cos(1.4) * pr * 0.45, y: cy - Math.sin(1.4) * pr * 0.45 };
    ctx.beginPath();
    ctx.moveTo(ah.x, ah.y);
    ctx.lineTo(ah.x + 5, ah.y - 3);
    ctx.lineTo(ah.x + 4, ah.y + 4);
    ctx.closePath();
    ctx.fill();
    // the title above and the caption below, centred on the disc but kept inside the canvas
    const W = ctx.canvas.width / (ctx.getTransform().a || 1);
    const inside = (text: string, y: number): void => {
      const tw = ctx.measureText(text).width;
      ctx.fillText(text, Math.max(4 + tw / 2, Math.min(W - 4 - tw / 2, cx)), y);
    };
    ctx.fillStyle = r.textDim;
    ctx.textBaseline = 'bottom';
    inside(t('lab.fig.polar-title'), cy - pr - 8);
    // the caption wraps to the disc's column, so the legend beside it keeps its width
    ctx.fillStyle = r.ink;
    ctx.textBaseline = 'top';
    const lines = wrapWords(ctx, t('lab.fig.polar-node'), colW);
    lines.forEach((line, i) => inside(line, cy + pr + 6 + i * 15));
    return lines.length * 15;
  }

  /** Words into lines no wider than maxW (a single long word keeps its own line). */
  function wrapWords(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxW) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    return lines;
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    const narrow = w < 520;
    if (track.length < 2) return;
    if (progress < 1) ctx.globalAlpha = progress;

    // wide: latitude labels in the left margin, sized to this locale; narrow: inside the map
    const latW = Math.max(...[-60, 60].map((l) => ctx.measureText(latText(l)).width));
    const m = { x: narrow ? 8 : Math.ceil(latW) + 8, y: 10 };
    const mapW = w - m.x - 10;
    const mapH = mapW / 2;
    const X = (lon: number): number => m.x + ((lon + 180) / 360) * mapW;
    const Y = (lat: number): number => m.y + ((90 - lat) / 180) * mapH;

    // the sea, the land
    ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.08)`;
    ctx.fillRect(m.x, m.y, mapW, mapH);
    ctx.fillStyle = `rgba(${rgbOf(r.text)},0.16)`;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
    ctx.lineWidth = 0.8;
    for (const ring of LAND) {
      ctx.beginPath();
      ring.forEach(([lon, lat], i) =>
        i === 0 ? ctx.moveTo(X(lon), Y(lat)) : ctx.lineTo(X(lon), Y(lat)),
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // night at the slider's time: the terminator is where the Sun is on the horizon, tan(lat) =
    // −cos(lon − λ☉)/tan(δ☉); the dark side runs to the pole the Sun is away from
    if (sunAt) {
      const dec = Math.sign(sunAt.latDeg || 1) * Math.max(0.1, Math.abs(sunAt.latDeg)) * R;
      const pole = sunAt.latDeg < 0 ? 90 : -90;
      ctx.fillStyle = 'rgba(0,0,8,0.42)'; // a3-keep: the night side over a map (theme-independent shade)
      ctx.save();
      ctx.beginPath();
      ctx.rect(m.x, m.y, mapW, mapH);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(X(-180), Y(pole));
      for (let lon = -180; lon <= 180; lon += 2) {
        const lat = Math.atan(-Math.cos((lon - sunAt.lonDeg) * R) / Math.tan(dec)) / R;
        ctx.lineTo(X(lon), Y(lat));
      }
      ctx.lineTo(X(180), Y(pole));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // the graticule, labelled on the left and the bottom
    const labelStep = narrow ? 90 : 60;
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.12)`;
    ctx.lineWidth = 1;
    ctx.fillStyle = r.textDim;
    for (let lon = -150; lon < 180; lon += 30) {
      ctx.beginPath();
      ctx.moveTo(X(lon), m.y);
      ctx.lineTo(X(lon), m.y + mapH);
      ctx.stroke();
      if (lon % labelStep !== 0) continue;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(ltrNumbers(lonText(lon)), X(lon), m.y + mapH + 3);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      ctx.moveTo(m.x, Y(lat));
      ctx.lineTo(m.x + mapW, Y(lat));
      ctx.stroke();
      ctx.textBaseline = 'middle';
      if (narrow) {
        ctx.fillStyle = 'rgba(4,4,12,0.7)'; // a3-keep: Lab figure ground under a map label
        ctx.fillRect(m.x + 1, Y(lat) - 7, ctx.measureText(latText(lat)).width + 6, 14);
        ctx.fillStyle = r.textDim;
        ctx.textAlign = 'left';
        ctx.fillText(ltrNumbers(latText(lat)), m.x + 4, Y(lat));
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(ltrNumbers(latText(lat)), m.x - 3, Y(lat));
      }
    }
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.4)`;
    ctx.strokeRect(m.x, m.y, mapW, mapH);

    // the inclination limits
    ctx.strokeStyle = `rgba(${rgbOf(r.warm)},0.7)`;
    ctx.setLineDash([5, 4]);
    for (const s of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(m.x, Y(s * figure.inclinationDeg));
      ctx.lineTo(m.x + mapW, Y(s * figure.inclinationDeg));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // three laps
    const colors = [r.input, r.cool, r.ink];
    for (let k = 0; k < 3; k += 1) {
      const pts = track
        .filter((p) => p.tMin >= k * period - 1e-9 && p.tMin <= (k + 1) * period + 1e-9)
        .map((p) => [p.lonDeg, p.latDeg] as [number, number]);
      ctx.strokeStyle = colors[k];
      ctx.lineWidth = k === lap - 1 ? 2.4 : 1.4;
      lonLatLine(ctx, pts, X, Y);
    }
    // the northward equator crossings
    (figure.nodesDeg ?? []).forEach((lon, k) => {
      ctx.fillStyle = colors[k];
      ctx.beginPath();
      ctx.arc(X(lon), Y(0), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(fmtNumber(k + 1, locale), X(lon), Y(0) + 6);
    });

    // the station and its horizon footprint (a small circle of radius ρ on the sphere)
    const rho = (figure.footprintDeg ?? 0) * R;
    const la0 = at.latDeg * R;
    const lo0 = at.lonDeg;
    const ring: [number, number][] = [];
    for (let az = 0; az <= 360; az += 6) {
      const A = az * R;
      const lat = Math.asin(
        Math.sin(la0) * Math.cos(rho) + Math.cos(la0) * Math.sin(rho) * Math.cos(A),
      );
      const dLon = Math.atan2(
        Math.sin(A) * Math.sin(rho) * Math.cos(la0),
        Math.cos(rho) - Math.sin(la0) * Math.sin(lat),
      );
      const lon = ((((lo0 + dLon / R + 180) % 360) + 360) % 360) - 180;
      ring.push([lon, lat / R]);
    }
    ctx.strokeStyle = r.ink;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    lonLatLine(ctx, ring, X, Y);
    ctx.setLineDash([]);
    ctx.fillStyle = r.ink;
    ctx.beginPath();
    ctx.arc(X(lo0), Y(at.latDeg), 5, 0, Math.PI * 2);
    ctx.fill();
    // the point under the Sun, and you
    if (sunAt) drawSun(ctx, X(sunAt.lonDeg), Y(sunAt.latDeg), 5);
    const you = figure.observer;
    if (you) {
      const ox = X(you.lonDeg);
      const oy = Y(you.latDeg);
      ctx.strokeStyle = r.warm;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox - 5, oy - 5);
      ctx.lineTo(ox + 5, oy + 5);
      ctx.moveTo(ox + 5, oy - 5);
      ctx.lineTo(ox - 5, oy + 5);
      ctx.stroke();
    }

    // the view from above the North Pole: beside the legend when wide, under it when narrow
    const pr = narrow ? Math.min(64, (w - 40) / 4) : Math.min(62, mapH * 0.3);
    // the polar view's column: the disc's width; its caption wraps inside it, its title may be wider
    const colW = narrow ? w - 16 : pr * 2 + 24;
    const titleW = ctx.measureText(t('lab.fig.polar-title')).width;
    const capH = wrapWords(ctx, t('lab.fig.polar-node'), colW).length * 15;
    const polarY = m.y + mapH + 42 + pr; // its centre when wide
    // the room the polar view takes beside a legend line at height yy
    const polarW = (yy: number): number => {
      if (narrow || yy > polarY + pr + 10 + capH) return 0;
      return yy < polarY - pr - 2 ? Math.max(pr * 2 + 40, titleW + 16) : pr * 2 + 40;
    };

    // under the map: the limits, the crossings, the footprint; a line too long wraps at a space
    const say = (raw: string, x: number, y0: number): number => {
      const text = ltrNumbers(raw);
      let line = '';
      let yy = y0;
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > w - x - 6 - polarW(yy)) {
          ctx.fillText(line, x, yy);
          line = word;
          yy += 15;
        } else line = next;
      }
      ctx.fillText(line, x, yy);
      return yy + 16;
    };
    let y = m.y + mapH + 22;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = r.warm;
    y = say(t('lab.fig.lat-limit', { i: fmtNumber(figure.inclinationDeg, locale) }), m.x, y);
    (figure.nodesDeg ?? []).forEach((lon, k) => {
      ctx.fillStyle = colors[k];
      ctx.beginPath();
      ctx.arc(m.x + 4, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.text;
      y = say(
        `${t('lab.fig.lap', { n: k + 1 })} ${t('lab.fig.crosses-north', { lon: lonText(lon) })}`,
        m.x + 14,
        y,
      );
    });
    ctx.strokeStyle = r.ink;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(m.x + 4, y, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = r.text;
    const fp = t('lab.fig.footprint');
    const fpNums = `(${fmtNumber(figure.footprintDeg ?? 0, locale)}°, ${fmtNumber(
      Math.round(figure.altitudeKm ?? 0),
      locale,
    )} km)`;
    y = say(`${fp} ${fpNums}`, m.x + 14, y);
    if (sunAt) {
      drawSun(ctx, m.x + 4, y, 4);
      ctx.fillStyle = r.text;
      y = say(t('lab.fig.night-legend'), m.x + 14, y);
    }
    if (you) {
      ctx.strokeStyle = r.warm;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, y - 4);
      ctx.lineTo(m.x + 8, y + 4);
      ctx.moveTo(m.x + 8, y - 4);
      ctx.lineTo(m.x, y + 4);
      ctx.stroke();
      ctx.fillStyle = r.text;
      y = say(`${passText} ${whatText}`, m.x + 14, y);
    }
    const legendEnd = y;
    const pc = narrow ? { x: w / 2, y: legendEnd + 26 + pr } : { x: w - 10 - pr - 14, y: polarY };
    const polarCapH = polar(ctx, pc.x, pc.y, pr, r, colW);
    y = Math.max(legendEnd, pc.y + pr + 12 + polarCapH);
    ctx.globalAlpha = 1;
    // the canvas grows to the legend's wrapped height, plus the scrub's 48 px under it
    const fit = w / (y + 48);
    if (Math.abs(fit - aspect) > 0.01) aspect = fit;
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
  hint={`${t('lab.fig.gtrack-hint')} ${t('lab.fig.orbit-keys')}`}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="gt-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if tEnd > 0}
      <input
        class="gt-scrub"
        type="range"
        min="0"
        max={tEnd}
        step="1"
        value={tShow}
        oninput={(e) => (tNow = Number((e.currentTarget as HTMLInputElement).value))}
        onkeydown={(e) => {
          // PageUp / PageDown: one whole orbit, so the next lap's track is one key away
          if ((e.key !== 'PageUp' && e.key !== 'PageDown') || period <= 0) return;
          e.preventDefault();
          const step = e.key === 'PageUp' ? period : -period;
          tNow = Math.max(0, Math.min(tEnd, tShow + step));
        }}
        aria-label={t('lab.fig.minutes-in')}
        aria-valuetext="{fmtNumber(Math.round(tShow), locale)}, {latText(at.latDeg)}, {lonText(
          at.lonDeg,
        )}"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .gt-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .gt-scrub {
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

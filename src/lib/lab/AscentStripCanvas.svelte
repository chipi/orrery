<!--
  AscentStripCanvas: the climb to orbit against time (lab-visuals proposals v2 §2.4 and §2.16).
  Lanes share one T+ axis: for the ascent, altitude and inertial speed, with the target orbit's
  altitude and circular speed as rules, Apollo 11's eight sourced points (R4) beside the Lab's
  generic two-stage rocket, and the Δv bill as one stacked bar above; for the guidance figure,
  commanded pitch (the open-loop table, then the closed-loop computer, the dip below the
  horizon hatched) over altitude. Events are rules with their names in two rows above the lanes.
  A T+ slider moves a cursor through every lane and the readouts follow it.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr } from './figure-format';
  import { allocateRows, niceMax, sampleAt, stripStep, tplus } from './strip-scene';
  import FigureFrame from './FigureFrame.svelte';
  import { R_EARTH_KM } from '$lib/physics/util/constants';

  type Ascent = Extract<FigureSpec, { kind: 'ascent-trajectory' }>;
  type Guidance = Extract<FigureSpec, { kind: 'guidance-timeline' }>;
  type Props = {
    figure: Ascent | Guidance;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  type Row = {
    t: number;
    altKm: number;
    speedKms: number;
    pitchDeg: number;
    downrangeKm?: number;
    qKpa?: number;
    closedLoop?: boolean;
  };
  type LaneId = 'alt' | 'speed' | 'pitch';
  type Pt2 = { x: number; y: number };

  const locale = getLocale();
  const ascent = $derived(figure.kind === 'ascent-trajectory' ? figure : null);
  const guidance = $derived(figure.kind === 'guidance-timeline' ? figure : null);
  const rows = $derived<Row[]>(
    ascent
      ? (ascent.states ?? [])
      : (guidance?.samples ?? []).map((s) => ({
          t: s.t,
          altKm: s.altKm ?? 0,
          speedKms: s.speedKms ?? 0,
          pitchDeg: s.pitchDeg,
          closedLoop: s.closedLoop,
        })),
  );
  const hasAlt = $derived(rows.some((r) => r.altKm > 0));
  const lanes = $derived<LaneId[]>(
    ascent ? ['alt', 'speed'] : hasAlt ? ['pitch', 'alt'] : ['pitch'],
  );
  const events = $derived(
    ascent
      ? (ascent.eventTimes ?? [])
      : (guidance?.events ?? []).map((e) => ({ type: e.type, t: e.t })),
  );
  const ref = $derived(ascent?.reference);
  const endS = $derived(Math.max(rows.at(-1)?.t ?? 1, ...(ref ? ref.points.map((p) => p.tS) : [])));

  let tS = $state(-1); // the cursor; placed at the end of the flight once the data is there
  $effect(() => {
    if (tS < 0 && rows.length) tS = Math.round(rows.at(-1)!.t);
  });
  const cur = $derived.by(() => {
    if (!rows.length) return null;
    const { a, b, u } = sampleAt(rows, Math.max(0, tS));
    const mix = (x: number | undefined, y: number | undefined): number | undefined =>
      x === undefined || y === undefined ? undefined : x + (y - x) * u;
    return {
      altKm: mix(a.altKm, b.altKm)!,
      speedKms: mix(a.speedKms, b.speedKms)!,
      pitchDeg: mix(a.pitchDeg, b.pitchDeg)!,
      downrangeKm: mix(a.downrangeKm, b.downrangeKm),
      qKpa: mix(a.qKpa, b.qKpa),
      closedLoop: u < 0.5 ? a.closedLoop : b.closedLoop,
    };
  });

  const evName = (type: string): string => t(`lab.ev.${type.replace(/_/g, '-')}`);
  const km = (v: number): string => `${fmtNumber(v, locale)} km`;
  const kms = (v: number): string => `${fmtNumber(v, locale)} km/s`;
  const deg = (v: number): string => `${fmtNumber(v, locale)}°`;

  const title = $derived(t(ascent ? 'lab.fig.ascent-title' : 'lab.fig.guidance-title'));
  const provenanceText = $derived(
    [
      t('lab.fig.generic-rocket'),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
      ...[
        ...new Set([
          ...(ref?.sources ?? []),
          ...(figure.karman ? [figure.karman.source] : []),
          ...(figure.flownEvents ? [figure.flownEvents.source] : []),
        ]),
      ].map((s) => t('lab.fig.reference', { source: REF_SOURCES[s].title })),
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  // the flown rocket's events on this axis, numbered; the readout names the last one passed
  const flownShown = $derived(
    (figure.flownEvents?.events ?? [])
      .filter((e) => e.tS <= endS)
      .map((e, i) => ({ ...e, n: i + 1 })),
  );
  // an unguided climb: the orbit its last state is on, perigee × apogee (below 0 km: it comes down)
  const endOrbitText = $derived(
    ascent?.endOrbit
      ? `${fmtNumber(Math.round(ascent.endOrbit.perigeeKm), locale)} × ${km(Math.round(ascent.endOrbit.apogeeKm))}`
      : '',
  );
  const flownNow = $derived(flownShown.filter((e) => e.tS <= tS).at(-1) ?? flownShown[0]);
  const readouts = $derived(
    cur
      ? [
          { label: 'T+', value: ltr(tplus(tS)) },
          ...(hasAlt ? [{ label: t('lab.axis.altitude'), value: ltr(km(cur.altKm)) }] : []),
          ...(hasAlt && cur.speedKms > 0
            ? [{ label: t('lab.fig.speed'), value: ltr(kms(cur.speedKms)) }]
            : []),
          ...(cur.downrangeKm !== undefined
            ? [{ label: t('lab.fig.downrange'), value: ltr(km(cur.downrangeKm)) }]
            : []),
          { label: t('lab.fig.pitch'), value: ltr(deg(cur.pitchDeg)) },
          ...(cur.qKpa !== undefined
            ? [{ label: t('lab.fig.q'), value: ltr(`${fmtNumber(cur.qKpa, locale)} kPa`) }]
            : []),
          ...(flownNow
            ? [
                {
                  label: t(figure.flownEvents!.labelKey),
                  value: `${flownNow.n} ${t(flownNow.labelKey)} · T+${tplus(flownNow.tS)}`,
                },
              ]
            : []),
          ...(ascent?.openLoop
            ? [
                { label: t('lab.fig.steering'), value: t('lab.fig.open-loop') },
                ...(ascent.endOrbit
                  ? [{ label: t('lab.fig.end-orbit'), value: ltr(endOrbitText) }]
                  : []),
              ]
            : []),
          ...(guidance && cur.closedLoop !== undefined
            ? [
                {
                  label: t('lab.fig.steering'),
                  value: t(cur.closedLoop ? 'lab.fig.closed-loop' : 'lab.fig.open-loop'),
                },
              ]
            : []),
        ]
      : [],
  );
  const alt = $derived.by(() => {
    if (ariaLabelKey) return t(ariaLabelKey);
    const parts = [title];
    if (ascent) {
      parts.push(
        `${t('lab.fig.target-orbit')} ${km(ascent.orbitAltKm)}, ${kms(ascent.targetSpeedKms)}`,
        `${t('lab.f.ascent.finalspeed')} ${kms(ascent.finalSpeedKms)}`,
        `${t('lab.f.ascent.gravity')} ${kms(ascent.losses.gravityKms)}`,
        `${t('lab.f.ascent.drag')} ${kms(ascent.losses.dragKms)}`,
        `${t('lab.f.ascent.steering')} ${kms(ascent.losses.steeringKms)}`,
      );
      if (ascent.openLoop)
        parts.push(
          `${t('lab.fig.open-loop')}${ascent.endOrbit ? `, ${t('lab.fig.end-orbit')} ${endOrbitText}` : ''}`,
        );
      const last = ref?.points.at(-1);
      if (ref && last)
        parts.push(
          `${t(ref.labelKey)}: ${evName(last.labelKey.replace(/^lab\.ev\./, ''))} T+${tplus(last.tS)}, ${km(last.altKm)}, ${kms(last.speedKms)}`,
        );
    } else if (guidance) {
      parts.push(
        `${t('lab.f.guidance.handoff')} T+${tplus(guidance.handoffTimeS)}`,
        `${t('lab.f.guidance.loftpeak')} ${km(Math.round(guidance.loftPeakKm))}`,
      );
    }
    parts.push(events.map((e) => `${evName(e.type)} T+${tplus(e.t)}`).join(', '));
    return parts.filter(Boolean).join('. ');
  });

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;

  /** A small rocket centred on (x, y), nose up at `pitchDeg` above the downrange direction. */
  function rocketAt(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pitchDeg: number,
    color: string,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-(pitchDeg * Math.PI) / 180);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(4,4,12,0.9)'; // a3-keep: Lab figure ground, an outline on the lanes
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(9, 0); // the nose, along +x (downrange) before the rotation
    ctx.lineTo(4, -3);
    ctx.lineTo(-7, -3);
    ctx.lineTo(-9, -5.5);
    ctx.lineTo(-9, 5.5);
    ctx.lineTo(-7, 3);
    ctx.lineTo(4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function trueScale(
    ctx: CanvasRenderingContext2D,
    right: number,
    bottom: number,
    laneW: number,
    laneH: number,
    r: ReturnType<typeof figureRoles>,
  ): void {
    const pts = rows.filter((row) => row.downrangeKm !== undefined);
    if (pts.length < 2) return;
    const R = R_EARTH_KM;
    const thMax = Math.max(1e-3, (pts.at(-1)!.downrangeKm ?? 0) / R);
    const w = Math.min(260, laneW * 0.34);
    // under the Kármán rule (40% up the lane at its 250 km top); a lane too short skips it
    const h = Math.min(96, laneH * 0.34);
    if (w < 120 || h < 50) return;
    const bx = right - w - 6;
    const by = bottom - h - 6;
    // launch site at the top of the planet; x along the surface, y up, one km scale for both
    const k = (w - 20) / (R * Math.sin(thMax));
    const ox = bx + 10;
    const oy = by + 26;
    const at = (th: number, alt: number): Pt2 => ({
      x: ox + (R + alt) * Math.sin(th) * k,
      y: oy - ((R + alt) * Math.cos(th) - R) * k,
    });
    ctx.save();
    ctx.fillStyle = r.ground;
    ctx.fillRect(bx, by, w, h);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, w, h);
    ctx.beginPath();
    ctx.rect(bx, by, w, h);
    ctx.clip();
    // the surface, falling away below the launch site's horizon
    ctx.fillStyle = `rgba(${rgbOf(r.cool)},0.3)`;
    ctx.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const p = at((thMax * 1.1 * i) / 40, 0);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(bx + w, by + h);
    ctx.lineTo(ox, by + h);
    ctx.closePath();
    ctx.fill();
    // the flight so far
    ctx.strokeStyle = r.input;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let last: Pt2 | null = null;
    for (const row of pts) {
      if (row.t > tS) break;
      const p = at((row.downrangeKm ?? 0) / R, row.altKm);
      if (!last) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
      last = p;
    }
    ctx.stroke();
    if (last) {
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(last.x, last.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t('lab.fig.true-scale'), bx + 4, by + 3);
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.font = sceneFont(11);
    if (!rows.length) return;

    const x0 = 16;
    const x1 = w - 16;
    const X = (sec: number): number => x0 + (sec / endS) * (x1 - x0);
    let y = 6;

    // the Δv bill: circular speed, then each loss, as one bar
    if (ascent) {
      const parts = [
        { v: ascent.targetSpeedKms, c: r.ink, key: 'lab.f.orbvel.vcirc' },
        { v: ascent.losses.gravityKms, c: r.warm, key: 'lab.f.ascent.gravity' },
        { v: ascent.losses.dragKms, c: r.cool, key: 'lab.f.ascent.drag' },
        { v: ascent.losses.steeringKms, c: r.textDim, key: 'lab.f.ascent.steering' },
      ];
      const total = parts.reduce((s, p) => s + p.v, 0);
      let bx = x0;
      ctx.textBaseline = 'middle';
      for (const p of parts) {
        const bw = (p.v / total) * (x1 - x0);
        ctx.fillStyle = `rgba(${rgbOf(p.c)},0.75)`;
        ctx.fillRect(bx, y, Math.max(0, bw - 1), 16);
        const named = `${t(p.key)} ${fmtNumber(p.v, locale)}`;
        const bare = fmtNumber(p.v, locale);
        const text =
          ctx.measureText(named).width + 8 < bw
            ? named
            : ctx.measureText(bare).width + 6 < bw
              ? bare
              : '';
        if (text) {
          ctx.fillStyle = r.ground;
          ctx.textAlign = 'left';
          ctx.fillText(text, bx + 4, y + 8.5);
        }
        bx += bw;
      }
      ctx.fillStyle = r.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillText(`= ${kms(total)}`, x1, y + 19);
      ctx.restore();
      ctx.textAlign = 'left';
      ctx.fillStyle = r.textDim;
      ctx.fillText(t('lab.fig.dv-bill'), x0, y + 19);
      y += 38;
    }

    // event names: two rows above the lanes, each over its rule
    const rowH = 15;
    // each label where it will be drawn: over its rule, kept inside the plot
    const labels = events.map((e) => {
      const lw = ctx.measureText(evName(e.type)).width + 6;
      return { x: Math.min(x1 - lw / 2, Math.max(x0 + lw / 2, X(e.t))), w: lw };
    });
    const rowOf = allocateRows(labels, 2);
    const lanesTop = y + rowH * 2 + 4;
    const axisH = 18;
    // a row under the lanes for a flown rocket's numbered events
    const flownH = flownShown.length ? 18 : 0;
    const lanesBot = h - 52 - axisH - flownH;
    const gap = 12;
    const laneH = (lanesBot - lanesTop - gap * (lanes.length - 1)) / lanes.length;

    // the lanes
    const value = (row: Row, id: LaneId): number =>
      id === 'alt' ? row.altKm : id === 'speed' ? row.speedKms : row.pitchDeg;
    for (let li = 0; li < lanes.length; li += 1) {
      const id = lanes[li];
      const top = lanesTop + li * (laneH + gap);
      const bot = top + laneH;
      const refMax =
        id === 'alt'
          ? Math.max(ascent?.orbitAltKm ?? 0, ...(ref?.points.map((p) => p.altKm) ?? []))
          : id === 'speed'
            ? Math.max(ascent?.targetSpeedKms ?? 0, ...(ref?.points.map((p) => p.speedKms) ?? []))
            : 0;
      const dataMax = Math.max(refMax, ...rows.map((row) => value(row, id)));
      const yMin = id === 'pitch' ? Math.min(0, Math.floor(guidance?.minPitchDeg ?? 0) - 5) : 0;
      const yMax = id === 'pitch' ? 90 : niceMax(dataMax * 1.05);
      const Y = (v: number): number => bot - ((v - yMin) / (yMax - yMin)) * (bot - top);

      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, top, x1 - x0, bot - top);
      // the lane's name and its top value, inside at the top, in the corner the flight leaves free
      const startsHigh = (value(rows[0], id) - yMin) / (yMax - yMin) > 0.7;
      ctx.fillStyle = r.textDim;
      ctx.textAlign = startsHigh ? 'right' : 'left';
      ctx.textBaseline = 'top';
      const unit = id === 'alt' ? 'km' : id === 'speed' ? 'km/s' : '°';
      const name = t(
        id === 'alt' ? 'lab.axis.altitude' : id === 'speed' ? 'lab.fig.speed' : 'lab.fig.pitch',
      );
      ctx.fillText(
        `${name} (${unit}) · ${fmtNumber(yMax, locale)}`,
        startsHigh ? x1 - 4 : x0 + 4,
        top + 3,
      );

      // below the horizon, hatched and named
      if (id === 'pitch' && yMin < 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, Y(0), x1 - x0, bot - Y(0));
        ctx.clip();
        ctx.strokeStyle = `rgba(${rgbOf(r.danger)},0.35)`;
        for (let hx = x0 - (bot - top); hx < x1; hx += 7) {
          ctx.beginPath();
          ctx.moveTo(hx, bot);
          ctx.lineTo(hx + (bot - Y(0)), Y(0));
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.6)`;
        ctx.beginPath();
        ctx.moveTo(x0, Y(0));
        ctx.lineTo(x1, Y(0));
        ctx.stroke();
        // named at the left: the table flies high there, and the lowest pitch is named on the right
        ctx.fillStyle = r.danger;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(t('lab.fig.below-horizon'), x0 + 4, Y(0) + 2);
      }

      // where space is said to begin: a thin dashed rule, named at the right above it (the true-scale
      // inset sits under it)
      if (id === 'alt' && figure.karman && figure.karman.altitudeKm < yMax) {
        const ky = Y(figure.karman.altitudeKm);
        ctx.strokeStyle = `rgba(${rgbOf(r.cool)},0.7)`;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(x0, ky);
        ctx.lineTo(x1, ky);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = r.cool;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(
          `${t(figure.karman.labelKey)} · ${km(figure.karman.altitudeKm)}`,
          x1 - 4,
          ky - 2,
        );
      }

      // the target: the orbit's altitude, its circular speed
      const rule =
        id === 'alt' ? ascent?.orbitAltKm : id === 'speed' ? ascent?.targetSpeedKms : undefined;
      if (rule !== undefined) {
        ctx.strokeStyle = r.warm;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x0, Y(rule));
        ctx.lineTo(x1, Y(rule));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = r.warm;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.save();
        ctx.direction = 'ltr';
        ctx.fillText(id === 'alt' ? km(rule) : kms(rule), x1 - 4, Y(rule) - 2);
        ctx.restore();
      }

      // the flight, drawn in; pitch in two colours (the table, then the computer)
      const n = Math.max(2, Math.ceil(rows.length * progress));
      ctx.lineWidth = 2;
      for (let i = 1; i < n; i += 1) {
        const a = rows[i - 1];
        const b = rows[i];
        ctx.strokeStyle = id === 'pitch' && !b.closedLoop ? r.warm : r.ink;
        ctx.beginPath();
        ctx.moveTo(X(a.t), Y(value(a, id)));
        ctx.lineTo(X(b.t), Y(value(b, id)));
        ctx.stroke();
      }

      // Apollo 11: hollow points, the same axes
      if (ref && id !== 'pitch') {
        ctx.strokeStyle = r.cool;
        ctx.lineWidth = 1.5;
        for (const p of ref.points) {
          ctx.beginPath();
          ctx.arc(X(p.tS), Y(id === 'alt' ? p.altKm : p.speedKms), 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (li === lanes.length - 1) {
          const last = ref.points.at(-1)!;
          ctx.fillStyle = r.cool;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'top';
          ctx.fillText(t(ref.labelKey), X(last.tS) - 6, Y(last.speedKms) + 4);
        }
      }

      // the guidance figure's lowest pitch, named
      if (id === 'pitch' && guidance && guidance.minPitchDeg < 0) {
        const low = rows.reduce((m, row) => (row.pitchDeg < m.pitchDeg ? row : m), rows[0]);
        ctx.fillStyle = r.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.save();
        ctx.direction = 'ltr';
        const mw = ctx.measureText(deg(guidance.minPitchDeg)).width;
        ctx.fillText(
          deg(guidance.minPitchDeg),
          Math.min(x1 - mw / 2 - 3, X(low.t)),
          Y(low.pitchDeg) + 4,
        );
        ctx.restore();
      }

      // the climb at true scale, in the altitude lane's empty lower right: the path over Earth's
      // curved surface, equal axes, up to the cursor (only the ascent carries downrange)
      if (id === 'alt' && ascent && progress >= 1) trueScale(ctx, x1, bot, x1 - x0, bot - top, r);

      // the cursor's point on this lane; on the altitude lane (or the pitch lane when there is
      // none) the rocket itself, its nose at the pitch the kernel flies at this moment
      if (cur && progress >= 1) {
        const v = id === 'alt' ? cur.altKm : id === 'speed' ? cur.speedKms : cur.pitchDeg;
        const glyphLane = hasAlt ? 'alt' : 'pitch';
        if (id === glyphLane) rocketAt(ctx, X(tS), Y(v), cur.pitchDeg, r.input);
        else {
          ctx.fillStyle = r.input;
          ctx.beginPath();
          ctx.arc(X(tS), Y(v), 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // event rules through every lane, names in their rows
    events.forEach((e, i) => {
      const x = X(e.t);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.3)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, lanesTop - (rowOf[i] === 0 ? rowH * 2 : rowH) + rowH - 2);
      ctx.lineTo(x, lanesBot);
      ctx.stroke();
      if (rowOf[i] < 0) return;
      const ly = y + (1 - rowOf[i]) * rowH + rowH / 2;
      const lx = labels[i].x;
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(lx - labels[i].w / 2, ly - 7.5, labels[i].w, 15);
      ctx.fillStyle = r.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(evName(e.type), lx, ly);
    });
    if (guidance) {
      const x = X(guidance.handoffTimeS);
      ctx.strokeStyle = r.ink;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, lanesTop);
      ctx.lineTo(x, lanesBot);
      ctx.stroke();
      ctx.setLineDash([]);
      // its name, under the lane's title row, right of the line (the table is on its left)
      ctx.fillStyle = r.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(t('lab.f.guidance.handoff'), x + 4, lanesTop + 20);
    }

    // the T+ axis
    const step = stripStep(endS, Math.max(4, Math.floor((x1 - x0) / 56)));
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.save();
    ctx.direction = 'ltr';
    for (let s = 0; s <= endS + 0.5; s += step) ctx.fillText(tplus(s), X(s), lanesBot + flownH + 3);
    ctx.restore();

    // the flown rocket's events: ticks under the lanes, numbered; a number that would touch the
    // one before steps right of it (BECO, separation and ignition are seconds apart)
    if (flownShown.length) {
      const ry = lanesBot + 2;
      ctx.fillStyle = r.warm;
      ctx.strokeStyle = r.warm;
      ctx.lineWidth = 1;
      ctx.font = sceneFont(10);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let freeX = -Infinity;
      for (const e of flownShown) {
        const x = X(e.tS);
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x, ry + 4);
        ctx.stroke();
        const label = String(e.n);
        const lw = ctx.measureText(label).width;
        const lx = Math.max(x - lw / 2, freeX);
        ctx.fillText(label, lx, ry + 5);
        freeX = lx + lw + 4;
      }
      ctx.font = sceneFont(11);
    }

    // the cursor through every lane
    if (progress >= 1) {
      ctx.strokeStyle = r.input;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(X(tS), lanesTop);
      ctx.lineTo(X(tS), lanesBot);
      ctx.stroke();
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
    void tS;
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={t(
    ascent
      ? ascent.openLoop
        ? 'lab.fig.ascent-open-hint'
        : 'lab.fig.ascent-hint'
      : 'lab.fig.guidance-hint',
  )}
  aspect={ascent ? 0.95 : 1.1}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="as-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if rows.length}
      <input
        class="as-scrub"
        type="range"
        min="0"
        max={Math.ceil(endS)}
        step="1"
        bind:value={tS}
        aria-label={t('lab.fig.tplus-aria')}
        aria-valuetext="T+{tplus(tS)}{cur && hasAlt ? `, ${km(cur.altKm)}` : ''}{cur
          ? `, ${deg(cur.pitchDeg)}`
          : ''}"
      />
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .as-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .as-scrub {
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

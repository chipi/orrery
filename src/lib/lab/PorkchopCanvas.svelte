<!--
  PorkchopCanvas: the launch-energy chart interplanetary missions are planned from, drawn the way
  the JPL mission-design handbooks plot it (lab-visuals proposals v2 §2.9): departure date across,
  ARRIVAL date up, the launch energy C3 (km²/s²) as a single-hue field with labelled contours,
  arrival v∞ (km/s) as dashed contours, flight-time diagonals, and the transfer angle's 180°
  line between Type I and Type II. The lowest-C3 transfer is ringed; in the 2020 Mars window the
  flown Mars 2020 launch is a hollow diamond, and NASA Glenn's published optima for the window are
  filled diamonds (RFC-043). Pointing at the plot reads out any transfer or reference; a link opens
  the window in /plan.
  Geometry (resampling, contours, month ticks): porkchop-scene.ts.
-->
<script lang="ts">
  import { setFamilyParams } from '$lib/physics/transfer/loops';
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, fmtQuantity, ltr, prettyUnit } from './figure-format';
  import { arrivalLattice, contourSegments, monthTicks, type Lattice } from './porkchop-scene';
  import { REFERENCE_CASES, REF_SOURCES } from '$lib/physics/reference-cases';
  import FigureFrame from './FigureFrame.svelte';
  import { localHref } from '$lib/locale';

  type Porkchop = Extract<FigureSpec, { kind: 'porkchop' }>;
  type Props = {
    figure: Porkchop;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const C3_LEVELS = [10, 15, 20, 30, 50];
  const VINF_LEVELS = [3, 4, 5, 6];
  const TOF_STEP = 50;
  const epoch = $derived(figure.epochIso ?? '2026-01-01');
  const isC3 = $derived(figure.units === 'km2/s2');
  const unitText = $derived(prettyUnit(figure.units));

  const dateOf = (day: number): Date => new Date(Date.parse(epoch) + day * 86_400_000);
  const isoDay = (day: number): string => dateOf(day).toISOString().slice(0, 10);
  const monthFmt = new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });

  const field = $derived(arrivalLattice(figure.grid, figure.depDays, figure.tofDays));
  const vinf = $derived(
    figure.vInfArrGrid ? arrivalLattice(figure.vInfArrGrid, figure.depDays, figure.tofDays) : null,
  );
  const angle = $derived(
    figure.angleGrid ? arrivalLattice(figure.angleGrid, figure.depDays, figure.tofDays) : null,
  );

  const best = $derived.by(() => {
    let min = Infinity;
    let i = 0;
    let j = 0;
    figure.grid.forEach((row, jj) =>
      row.forEach((v, ii) => {
        if (Number.isFinite(v) && v < min) {
          min = v;
          i = ii;
          j = jj;
        }
      }),
    );
    const dep = figure.depDays[i];
    const tof = figure.tofDays[j];
    return { value: min, dep, tof, arr: dep + tof, vinf: figure.vInfArrGrid?.[j]?.[i] };
  });

  const q = (v: number): string => fmtQuantity(v, figure.units, locale);
  const days = (d: number): string =>
    t('lab.fig.tof-days', { d: fmtNumber(Math.round(d), locale) });

  const windowLabel = $derived(
    figure.window ? t('lab.fig.c3-window', { mission: t(figure.window.labelKey) }) : '',
  );
  const windowDays = $derived(
    figure.window
      ? `${figure.window.clipped ? '≥ ' : ''}${days(figure.window.toDay - figure.window.fromDay)}`
      : '',
  );

  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}` +
      (figure.window
        ? ` · ${t('lab.fig.c3-window-note', { mission: t(figure.window.labelKey) })}`
        : '') +
      (figure.refPoint || figure.window
        ? ` · ${t('lab.fig.reference', { source: REF_SOURCES[REFERENCE_CASES.mars2020.values.launchC3.source].title })}`
        : '') +
      (figure.references?.length
        ? ` · ${t('lab.fig.reference', { source: REF_SOURCES[figure.references[0].source].title })}`
        : ''),
  );
  // Whose numbers the published markers are (names are never translated).
  const REF_NAME: Record<string, string> = { R36: 'NASA Glenn', R43: 'JPL' };
  const refs = $derived(figure.references ?? []);
  const refName = (r: (typeof refs)[number]): string =>
    `${REF_NAME[r.source] ?? r.source} · ${r.window}${r.transferType ? ` Type ${r.transferType}` : ''}`;
  const fixed = (v: number, n: number): string =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: n, maximumFractionDigits: n }).format(v);
  const signed = (pct: number): string => `${pct < -0.005 ? '−' : '+'}${fixed(Math.abs(pct), 2)} %`;
  /** A reference's headline comparison: its C3 (the handbook), else launch v∞ (JPL's tool). */
  const headline = (r: (typeof refs)[number]) =>
    r.compared.find((c) => c.quantity === 'c3') ??
    r.compared.find((c) => c.quantity === 'vinf-dep');
  /** The hover and text-equivalent line for a reference. */
  const refLine = (r: (typeof refs)[number]): string | null => {
    const c = headline(r);
    if (!c) return null;
    const p = {
      name: refName(r),
      value: fixed(c.theirs, 3),
      ours: fixed(c.ours, 3),
      delta: signed(c.deltaPct),
    };
    return c.quantity === 'c3' ? t('lab.fig.ref-at', p) : t('lab.fig.ref-at-vinf', p);
  };
  const refCheck = $derived.by(() => {
    const all = refs.flatMap((r) => r.compared);
    if (all.length === 0) return null;
    const worst = Math.max(...all.map((c) => Math.abs(c.deltaPct)));
    return {
      label: t('lab.fig.ref-check', { source: REF_NAME[refs[0].source] ?? refs[0].source }),
      value: t('lab.fig.ref-check-value', {
        count: refs.length,
        pct: fixed(Math.max(0.01, Math.ceil(worst * 100) / 100), 2),
      }),
    };
  });
  const familyQuery = $derived.by(() => {
    const p = new URLSearchParams();
    setFamilyParams(p, { loops: figure.loops ?? 0, branch: figure.branch ?? 'lower' });
    return p.size ? `&${p}` : '';
  });
  // /plan covers 2026–2029 departures for these destinations: open the lowest-C3 transfer there.
  const planHref = $derived(
    figure.destination && best.dep >= 0 && best.dep <= 1460
      ? localHref(
          `/plan?${figure.destination === 'mars' ? '' : `dest=${figure.destination}&`}view=c3&dep=${Math.round(best.dep)}&tof=${Math.round(best.tof)}${familyQuery}`,
        )
      : null,
  );

  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived(
    Number.isFinite(best.value)
      ? [
          { label: t(isC3 ? 'lab.fig.lowest-c3' : 'lab.fig.dv-cost'), value: ltr(q(best.value)) },
          { label: t('lab.fig.leave'), value: ltr(isoDay(best.dep)) },
          { label: t('lab.fig.arrive'), value: ltr(isoDay(best.arr)) },
          { label: t('lab.fig.cruise'), value: ltr(days(best.tof)) },
          ...(figure.window
            ? [
                {
                  label: windowLabel,
                  value: ltr(
                    `${isoDay(figure.window.fromDay)} → ${isoDay(figure.window.toDay)} · ${windowDays}`,
                  ),
                },
              ]
            : []),
          ...(refCheck ? [{ label: refCheck.label, value: refCheck.value }] : []),
          ...(best.vinf !== undefined && Number.isFinite(best.vinf)
            ? [
                {
                  label: t('lab.f.porkchop.arrvinf'),
                  value: ltr(fmtQuantity(best.vinf, 'km/s', locale)),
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
          t('lab.fig.title-porkchop'),
          `${t('lab.fig.lowest-c3')} ${q(best.value)}`,
          `${t('lab.fig.leave')} ${isoDay(best.dep)}`,
          `${t('lab.fig.arrive')} ${isoDay(best.arr)}`,
          ...(figure.refPoint
            ? [
                `${t(figure.refPoint.labelKey)}: ${isoDay(figure.refPoint.depDay)} → ${isoDay(
                  figure.refPoint.depDay + figure.refPoint.tofDay,
                )}, C3 ${q(figure.refPoint.c3)}`,
              ]
            : []),
          ...refs.flatMap((r) => refLine(r) ?? []),
        ].join('. '),
  );

  // The transfer under the pointer, as words (the frame's hint line).
  let hover = $state('');

  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let plot = { left: 0, right: 0, top: 0, bottom: 0 };

  function sample(l: Lattice, dep: number, arr: number): number {
    const c = ((dep - l.dep[0]) / (l.dep[l.dep.length - 1] - l.dep[0])) * (l.dep.length - 1);
    const r = ((arr - l.arr[0]) / (l.arr[l.arr.length - 1] - l.arr[0])) * (l.arr.length - 1);
    const ci = Math.round(c);
    const ri = Math.round(r);
    return l.value[ri]?.[ci] ?? NaN;
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.font = sceneFont(11);
    const left = 58;
    const right = w - 10;
    // room above the plot for the launch-energy window's bracket
    const top = figure.window ? 36 : 22;
    const bottom = h - 30;
    plot = { left, right, top, bottom };
    const l = field;
    const d0 = l.dep[0];
    const d1 = l.dep[l.dep.length - 1];
    const a0 = l.arr[0];
    const a1 = l.arr[l.arr.length - 1];
    const X = (d: number): number => left + ((d - d0) / (d1 - d0)) * (right - left);
    const Y = (a: number): number => bottom - ((a - a0) / (a1 - a0)) * (bottom - top);
    const cx = (c: number): number => X(l.dep[0] + (c / (l.dep.length - 1)) * (d1 - d0));
    const cy = (rr: number): number => Y(a0 + (rr / (l.arr.length - 1)) * (a1 - a0));

    // The field: bright where C3 is low, fading out over 40 km²/s² above the minimum.
    const span = isC3 ? 40 : 7;
    const rgb = rgbOf(r.cool);
    const cols = l.dep.length;
    const rows = l.arr.length;
    const shownCols = Math.max(1, Math.ceil(cols * progress));
    for (let rr = 0; rr < rows; rr += 1) {
      for (let c = 0; c < shownCols; c += 1) {
        const v = l.value[rr][c];
        if (!Number.isFinite(v)) continue;
        const s = Math.max(0, Math.min(1, (v - best.value) / span));
        ctx.fillStyle = `rgba(${rgb},${(0.85 * (1 - s) ** 1.6 + 0.06).toFixed(3)})`;
        const x = cx(c - 0.5);
        const y = cy(rr + 0.5);
        ctx.fillRect(x, y, cx(c + 0.5) - x + 0.5, cy(rr - 0.5) - y + 0.5);
      }
    }
    if (progress < 1) return;

    const stroke = (segs: [number, number, number, number][]): void => {
      ctx.beginPath();
      for (const [x0, y0, x1, y1] of segs) {
        ctx.moveTo(cx(x0), cy(y0));
        ctx.lineTo(cx(x1), cy(y1));
      }
      ctx.stroke();
    };
    const labelAt = (
      segs: [number, number, number, number][],
      text: string,
      color: string,
    ): void => {
      // on the contour's right-most point inside the plot
      let best2: [number, number] | null = null;
      for (const [x0, y0] of segs) {
        const px = cx(x0);
        const py = cy(y0);
        if (py < top + 10 || py > bottom - 4 || px > right - 24) continue;
        if (!best2 || px > best2[0]) best2 = [px, py];
      }
      if (!best2) return;
      const tw = ctx.measureText(text).width;
      const lx = Math.max(left + tw / 2 + 2, Math.min(right - tw / 2 - 2, best2[0]));
      ctx.fillStyle = 'rgba(4,4,12,0.8)'; // a3-keep: Lab figure ground under a contour label
      ctx.fillRect(lx - tw / 2 - 2, best2[1] - 7, tw + 4, 13);
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, lx, best2[1]);
    };

    // Flight-time diagonals: arrival = departure + T.
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    ctx.strokeStyle = r.grid;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    const tofLabels: [number, string][] = [];
    for (let T = Math.ceil((a0 - d1) / TOF_STEP) * TOF_STEP; T <= a1 - d0; T += TOF_STEP) {
      if (T <= 0) continue;
      ctx.beginPath();
      ctx.moveTo(X(d0), Y(d0 + T));
      ctx.lineTo(X(d1), Y(d1 + T));
      ctx.stroke();
      // label where the diagonal leaves the top of the plot
      const dTop = a1 - T;
      if (dTop > d0 && dTop < d1 && T % 100 === 0) tofLabels.push([X(dTop), days(T)]);
    }
    ctx.setLineDash([]);

    // Arrival v∞, dashed warm.
    if (vinf) {
      ctx.strokeStyle = `rgba(${rgbOf(r.warm)},0.75)`;
      ctx.setLineDash([5, 3]);
      for (const lv of VINF_LEVELS) stroke(contourSegments(vinf.value, lv));
      ctx.setLineDash([]);
    }
    // Type I / Type II: the 180° transfer-angle line.
    let typeSegs: [number, number, number, number][] = [];
    if (figure.typeLine) {
      // The kernel's line (the one /plan draws), as lattice segments for the shared stroke and label.
      const col = (d: number) => ((d - d0) / (d1 - d0)) * (l.dep.length - 1);
      const row = (a: number) => ((a - a0) / (a1 - a0)) * (l.arr.length - 1);
      for (const line of figure.typeLine)
        for (let k = 1; k < line.length; k++) {
          const [p, q] = [line[k - 1], line[k]];
          typeSegs.push([col(p[0]), row(p[0] + p[1]), col(q[0]), row(q[0] + q[1])]);
        }
    } else if (angle) typeSegs = contourSegments(angle.value, 180);
    if (typeSegs.length) {
      ctx.strokeStyle = r.textDim;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 3, 2, 3]);
      stroke(typeSegs);
      ctx.setLineDash([]);
    }
    // C3 contours, solid ink, labelled with their level.
    ctx.strokeStyle = r.ink;
    ctx.lineWidth = 1.25;
    const c3Segs = (isC3 ? C3_LEVELS : []).map((lv) => [lv, contourSegments(l.value, lv)] as const);
    for (const [, segs] of c3Segs) stroke(segs);
    ctx.font = sceneFont(11);
    for (const [lv, segs] of c3Segs) labelAt(segs, fmtNumber(lv, locale), r.text);
    if (vinf)
      for (const lv of VINF_LEVELS)
        labelAt(contourSegments(vinf.value, lv), fmtNumber(lv, locale), r.warm);
    if (typeSegs.length)
      labelAt(
        typeSegs,
        t(
          figure.loops === 2
            ? 'lab.fig.type-line-2'
            : figure.loops === 1
              ? 'lab.fig.type-line-1'
              : 'lab.fig.type-line',
        ),
        r.textDim,
      );
    ctx.restore();

    // Axes: months along both; the arrival axis is a date axis too.
    ctx.strokeStyle = r.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, right - left - 1, bottom - top - 1);
    ctx.fillStyle = r.textDim;
    ctx.font = sceneFont(11);
    const xStep = Math.max(1, Math.ceil((d1 - d0) / 30.4 / Math.max(1, (right - left) / 62)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const d of monthTicks(epoch, d0, d1, xStep)) {
      ctx.beginPath();
      ctx.moveTo(X(d), bottom);
      ctx.lineTo(X(d), bottom + 4);
      ctx.stroke();
      ctx.fillText(
        monthFmt.format(dateOf(d)),
        Math.min(right - 18, Math.max(left + 18, X(d))),
        bottom + 16,
      );
    }
    const yStep = Math.max(1, Math.ceil((a1 - a0) / 30.4 / Math.max(1, (bottom - top) / 26)));
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const a of monthTicks(epoch, a0, a1, yStep)) {
      ctx.beginPath();
      ctx.moveTo(left - 4, Y(a));
      ctx.lineTo(left, Y(a));
      ctx.stroke();
      ctx.fillText(monthFmt.format(dateOf(a)), left - 6, Math.max(top + 6, Y(a)));
    }
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText(t('lab.fig.axis-departure'), left, h - 2);
    // the arrival axis is the vertical one: its title sits above it
    ctx.fillText(`↑ ${t('lab.fig.axis-arrival')}`, 4, 13);
    ctx.textAlign = 'center';
    for (const [x, text] of tofLabels) ctx.fillText(text, x, top + 12);

    // The lowest-C3 transfer: a ring with a crosshair.
    const bx = X(best.dep);
    const by = Y(best.arr);
    ctx.strokeStyle = r.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.moveTo(bx - 11, by);
    ctx.lineTo(bx + 11, by);
    ctx.moveTo(bx, by - 11);
    ctx.lineTo(bx, by + 11);
    ctx.stroke();

    // A flown mission on the same axes: hollow diamond and its name.
    if (figure.refPoint) {
      const px = X(figure.refPoint.depDay);
      const py = Y(figure.refPoint.depDay + figure.refPoint.tofDay);
      ctx.strokeStyle = r.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py - 7);
      ctx.lineTo(px + 7, py);
      ctx.lineTo(px, py + 7);
      ctx.lineTo(px - 7, py);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = r.text;
      // the name goes on whichever side has room, clamped inside the plot
      const name = `${t(figure.refPoint.labelKey)} · C3 ${fmtNumber(figure.refPoint.c3, locale)}`;
      const nw = ctx.measureText(name).width;
      const nx =
        px + 10 + nw <= right - 2
          ? px + 10
          : px - 10 - nw >= left + 2
            ? px - 10 - nw
            : Math.max(left + 2, Math.min(right - 2 - nw, px - nw / 2));
      const ny = nx === px + 10 || nx === px - 10 - nw ? py + 4 : py + 20;
      ctx.fillStyle = 'rgba(4,4,12,0.8)'; // a3-keep: Lab figure ground under the reference name
      ctx.fillRect(nx - 2, ny - 10, nw + 4, 13);
      ctx.fillStyle = r.text;
      ctx.textAlign = 'left';
      ctx.fillText(name, nx, ny);
    }

    // Published optima: filled diamonds (a tool's optima triangles, as on /plan) with a dark
    // keyline, so they read on the bright field.
    for (const ref of refs) {
      const px = X(ref.depDay);
      const py = Y(ref.depDay + ref.tofDay);
      ctx.beginPath();
      if (ref.kind === 'tool-optimum') {
        ctx.moveTo(px, py - 6);
        ctx.lineTo(px + 6, py + 5);
        ctx.lineTo(px - 6, py + 5);
      } else {
        ctx.moveTo(px, py - 6);
        ctx.lineTo(px + 6, py);
        ctx.lineTo(px, py + 6);
        ctx.lineTo(px - 6, py);
      }
      ctx.closePath();
      ctx.fillStyle = r.text;
      ctx.fill();
      ctx.strokeStyle = 'rgba(4,4,12,0.9)'; // a3-keep: Lab figure ground, the marker's keyline
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // The window for a flown mission's launch energy: a bracket over the departure days, named
    // with its width (≥ when the span runs off the grid)
    if (figure.window) {
      const wx0 = Math.max(left, X(figure.window.fromDay));
      const wx1 = Math.min(right, X(figure.window.toDay));
      const by = top - 8;
      ctx.strokeStyle = r.warm;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx0, top - 2);
      ctx.lineTo(wx0, by);
      ctx.lineTo(wx1, by);
      ctx.lineTo(wx1, top - 2);
      ctx.stroke();
      const text = `${windowLabel} · ${windowDays}`;
      const tw = ctx.measureText(text).width;
      const tx = Math.max(left, Math.min(right - tw, (wx0 + wx1) / 2 - tw / 2));
      ctx.fillStyle = r.warm;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(text, tx, by - 2);
    }
  }

  function onMove(e: PointerEvent): void {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { left, right, top, bottom } = plot;
    if (x < left || x > right || y < top || y > bottom) {
      hover = '';
      return;
    }
    const l = field;
    const dep = l.dep[0] + ((x - left) / (right - left)) * (l.dep[l.dep.length - 1] - l.dep[0]);
    const arr = l.arr[0] + ((bottom - y) / (bottom - top)) * (l.arr[l.arr.length - 1] - l.arr[0]);
    const near = refs.find((ref) => {
      const px =
        left + ((ref.depDay - l.dep[0]) / (l.dep[l.dep.length - 1] - l.dep[0])) * (right - left);
      const py =
        bottom -
        ((ref.depDay + ref.tofDay - l.arr[0]) / (l.arr[l.arr.length - 1] - l.arr[0])) *
          (bottom - top);
      return Math.hypot(px - x, py - y) < 10;
    });
    const line = near ? refLine(near) : null;
    if (line) {
      hover = line;
      return;
    }
    const v = sample(l, dep, arr);
    if (!Number.isFinite(v)) {
      hover = '';
      return;
    }
    const vi = vinf ? sample(vinf, dep, arr) : NaN;
    hover = t('lab.fig.porkchop-at', {
      dep: isoDay(dep),
      arr: isoDay(arr),
      tof: days(arr - dep),
      value: `${fmtNumber(v, locale)} ${unitText}`,
      vinf: Number.isFinite(vi) ? fmtQuantity(vi, 'km/s', locale) : '—',
    });
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 0.9 });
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
    scene?.redraw();
  });
</script>

<FigureFrame
  title={t('lab.fig.title-porkchop')}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={hover || t(figure.loops ? 'lab.fig.porkchop-hint-loops' : 'lab.fig.porkchop-hint')}
  aspect={1.1}
>
  {#snippet plot()}
    <canvas
      bind:this={canvas}
      class="pc-canvas"
      onpointermove={onMove}
      onpointerleave={() => (hover = '')}
    ></canvas>
  {/snippet}
</FigureFrame>
{#if planHref}
  <a class="pc-plan" href={planHref}>{t('lab.fig.plan-it')} →</a>
{/if}

<style>
  .pc-plan {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    color: var(--color-state);
  }
  .pc-canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
  }
</style>

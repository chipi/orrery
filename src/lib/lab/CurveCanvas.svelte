<!--
  CurveCanvas: a physical relationship with the learner's operating point on it (lab-visuals
  proposals v2 §2.2). Axes carry their units (log where the data spans decades); the operating
  point is a filled marker labelled with its values and can be dragged along the curve (it writes
  the Card's x input; arrow keys step it, Home/End jump to the field's bounds); flown missions sit
  on the same axes as hollow diamonds (a point, an x tick, or a Δv rule), each from
  reference-cases; where the physics rules values out, the band is hatched and named. Pointing at
  the plot reads the curve under the pointer. Geometry: curve-scene.ts.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FieldSpec, FigureSpec } from '$lib/physics/spec';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, fidelityStyle, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, fitLabel, type Scene, type SceneSize } from './hero-canvas';
  import { fmtNumber, ltr, prettyUnit } from './figure-format';
  import { axisPos } from './figure-axes';
  import {
    axisExtent,
    axisTicks,
    overlaps,
    placeLabel,
    placeOnRule,
    snapInput,
    valueAt,
    type Box,
    type Extent,
  } from './curve-scene';
  import FigureFrame from './FigureFrame.svelte';

  type Curve = Extract<FigureSpec, { kind: 'curve' }>;
  type Props = {
    figure: Curve;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
    onInput?: (key: string, value: number | string) => void;
    lockedKeys?: string[];
    /** The Card's input fields: the dragged input's bounds and step. */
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
  const OPERATING = new Set(['lab.mark.you-are-here', 'lab.mark.today']);

  // Big SI values read in a prefixed unit (1,470,000 N -> 1.47 MN; 17,200 kg -> 17.2 t), so tick
  // labels stay short and the axis title carries the unit.
  type AxisUnit = { div: number; unit: string; mixed?: boolean };
  function axisUnit(unit: string, e: Extent, labelKey: string, scale?: 'linear' | 'log'): AxisUnit {
    // a log length axis across the metre/kilometre line names each tick in its own unit
    // (10 m, 1 km, 100 km), not 0.001 km at the bottom
    if (unit === 'm' && scale === 'log' && e.min < 1000 && e.max >= 1e4)
      return { div: 1, unit: '', mixed: true };
    // the localized axis label names the unit more exactly than the kernel's (°/day, not deg; g;
    // hours) and in the reader's language; only a prefixed big unit (kN, t, above) overrides it
    const named = /\(([^)]*)\)\s*$/.exec(t(labelKey))?.[1];
    const top = Math.max(Math.abs(e.min), Math.abs(e.max));
    if (unit === 'N' && top >= 1e7) return { div: 1e6, unit: 'MN' };
    if (unit === 'N' && top >= 1e4) return { div: 1e3, unit: 'kN' };
    if (unit === 'kg' && top >= 1e4) return { div: 1e3, unit: 't' };
    if (unit === 'm' && top >= 1e5) return { div: 1e3, unit: 'km' };
    if (named) return { div: 1, unit: named };
    if (unit === 'deg') return { div: 1, unit: '°' };
    if (unit === 'day') return { div: 1, unit: 'd' };
    return { div: 1, unit: prettyUnit(unit) };
  }
  // An axis label that already names its unit ("Δv (km/s)") keeps it; otherwise the unit is added.
  function axisTitle(labelKey: string, unit: AxisUnit): string {
    const label = t(labelKey);
    if (!unit.unit) return label;
    if (/\(.*\)/.test(label))
      return unit.div === 1 ? label : label.replace(/\(([^)]*)\)/, `(${unit.unit})`);
    return `${label} (${unit.unit})`;
  }
  const plainLabel = (key: string): string => t(key).replace(/\s*\([^)]*\)\s*$/, '');

  const register = $derived(fidelityStyle(figure.provenance.fidelity));
  const xScale = $derived(figure.x.scale);
  const yScale = $derived(figure.y.scale);
  const pts = $derived(figure.series.flatMap((s) => s.points));
  // every point the figure must show: the series, its marks (the operating point included)
  const markPts = $derived((figure.marks ?? []).map((m) => m.at));
  const xExt = $derived(
    axisExtent(
      [
        ...pts.map((p) => p.x),
        ...markPts.map((p) => p.x),
        ...(figure.regions ?? []).filter((r) => r.axis === 'x').flatMap((r) => [r.from, r.to]),
        ...(figure.refs ?? []).flatMap((r) => (r.x !== undefined ? [r.x] : [])),
      ],
      xScale,
    ),
  );
  // a count (engines, boosters, stages) is plotted on whole-number ticks from zero
  const yCount = $derived(
    figure.y.units === '' && pts.length > 0 && pts.every((p) => Number.isInteger(p.y)),
  );
  const yExt = $derived.by(() => {
    const e = axisExtent(
      [
        ...pts.map((p) => p.y),
        ...markPts.map((p) => p.y),
        ...(figure.refs ?? []).flatMap((r) => (r.y !== undefined ? [r.y] : [])),
      ],
      yScale,
    );
    if (yCount) return { min: 0, max: Math.max(2, Math.ceil(e.max) + 1) };
    // a linear axis whose data starts near zero starts at zero, so heights compare honestly
    if (yScale !== 'log' && e.min > 0 && e.min < (e.max - e.min) * 0.5) e.min = 0;
    // a ruled-out band just under the data (below the horizon under an altitude that touches
    // zero) gets room to be seen and named: at least 14% of the axis
    if (yScale !== 'log')
      for (const reg of figure.regions ?? []) {
        const band = (e.max - e.min) * 0.14;
        if (reg.axis === 'y' && reg.from < e.min && reg.to >= e.min - 1e-9 && reg.to < e.min + band)
          e.min = Math.max(reg.from, reg.to - band);
      }
    // headroom over the highest point, for its marker and label
    if (yScale !== 'log') e.max += (e.max - e.min) * 0.08;
    return e;
  });
  const xUnit = $derived(axisUnit(figure.x.units, xExt, figure.x.labelKey, xScale));
  const yUnit = $derived(axisUnit(figure.y.units, yExt, figure.y.labelKey, yScale));

  const opMark = $derived((figure.marks ?? []).find((m) => OPERATING.has(m.labelKey)));
  const otherMarks = $derived((figure.marks ?? []).filter((m) => !OPERATING.has(m.labelKey)));

  const dragField = $derived(
    figure.drag
      ? fields.find((f) => f.key === figure.drag!.inputKey && f.kind === 'number')
      : undefined,
  );
  const editable = $derived(
    !!(figure.drag && onInput && dragField && opMark && !lockedKeys.includes(figure.drag.inputKey)),
  );

  // a degree sign hugs its number (51.6°); every other unit is spaced (7.79 km/s)
  const sep = (u: string): string => (!u ? '' : u === '°' ? u : ` ${u}`);
  // a tick's number (a mixed metre/kilometre axis names its unit on every tick)
  const tickText = (v: number, u: AxisUnit): string =>
    u.mixed
      ? Math.abs(v) >= 1000
        ? `${fmtNumber(v / 1000, locale)} km`
        : `${fmtNumber(v, locale)} m`
      : fmtNumber(v / u.div, locale);
  const xText = (v: number): string =>
    xUnit.mixed ? tickText(v, xUnit) : `${tickText(v, xUnit)}${sep(xUnit.unit)}`;
  const yText = (v: number): string =>
    yUnit.mixed ? tickText(v, yUnit) : `${tickText(v, yUnit)}${sep(yUnit.unit)}`;

  const title = $derived(
    t('lab.fig.curve-title', {
      y: plainLabel(figure.y.labelKey),
      x: plainLabel(figure.x.labelKey),
    }),
  );
  const sources = $derived([...new Set((figure.refs ?? []).map((r) => r.source))]);
  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}` +
      sources.map((s) => ` · ${t('lab.fig.reference', { source: REF_SOURCES[s].title })}`).join(''),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  // The operating point, then each flown case: in the DOM, so a crowded plot never hides one.
  const readouts = $derived([
    ...(opMark
      ? [
          { label: plainLabel(figure.x.labelKey), value: ltr(xText(opMark.at.x)) },
          { label: plainLabel(figure.y.labelKey), value: ltr(yText(opMark.at.y)) },
        ]
      : []),
    ...(figure.refs ?? []).map((r) => ({
      label: t(r.labelKey),
      value: ltr(r.y !== undefined ? yText(r.y) : r.x !== undefined ? xText(r.x) : '—'),
    })),
  ]);
  const refText = (r: NonNullable<Curve['refs']>[number]): string =>
    r.y !== undefined && r.x === undefined
      ? `${t(r.labelKey)} ${yText(r.y)}`
      : r.x !== undefined && r.y === undefined
        ? `${t(r.labelKey)} ${xText(r.x)}`
        : t(r.labelKey);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          ...(opMark
            ? [`${t(opMark.labelKey)}: ${xText(opMark.at.x)}, ${yText(opMark.at.y)}`]
            : []),
          ...otherMarks.map((m) => `${t(m.labelKey)}: ${xText(m.at.x)}, ${yText(m.at.y)}`),
          ...(figure.refs ?? []).map(refText),
          ...(figure.regions ?? []).map((r) => t(r.labelKey)),
        ].join('. '),
  );

  // ─── drawing ──────────────────────────────────────────────────────────────────────────────
  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  // What the draw uses (plain, so a redraw never re-triggers itself) and what the handle overlay
  // reads (state, written only when the layout actually changes).
  let plot = { left: 0, right: 0, top: 0, bottom: 0 };
  let size = $state({ w: 0, h: 0, left: 0, right: 0, top: 0, bottom: 0 });
  let hover = $state('');

  const X = (v: number): number =>
    plot.left + axisPos(v, xExt.min, xExt.max, plot.right - plot.left, xScale === 'log');
  const Y = (v: number): number =>
    plot.bottom - axisPos(v, yExt.min, yExt.max, plot.bottom - plot.top, yScale === 'log');
  const invX = (px: number): number => {
    const u = (px - plot.left) / (plot.right - plot.left);
    return xScale === 'log'
      ? 10 ** (Math.log10(xExt.min) + u * (Math.log10(xExt.max) - Math.log10(xExt.min)))
      : xExt.min + u * (xExt.max - xExt.min);
  };

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.font = sceneFont(11);
    const xTicks = axisTicks(xExt, xScale, w, 70);
    const yTicks = axisTicks(yExt, yScale, h, 34).filter((v) => !yCount || Number.isInteger(v));
    const yLabelW = Math.max(...yTicks.map((v) => ctx.measureText(tickText(v, yUnit)).width), 10);
    const left = Math.ceil(yLabelW) + 12;
    const right = w - 12;
    const top = 22; // the y-axis title sits above the plot
    const bottom = h - 40; // x tick labels, then the x-axis title
    plot = { left, right, top, bottom };
    const s = untrack(() => size);
    if (
      s.w !== w ||
      s.h !== h ||
      s.left !== left ||
      s.right !== right ||
      s.top !== top ||
      s.bottom !== bottom
    )
      untrack(() => (size = { w, h, left, right, top, bottom }));
    const pw = right - left;
    const ph = bottom - top;

    // Ruled-out bands, hatched and named.
    const taken: Box[] = [];
    ctx.save();
    for (const reg of figure.regions ?? []) {
      const a = reg.axis === 'x' ? X(Math.max(reg.from, xExt.min)) : Y(Math.min(reg.to, yExt.max));
      const b = reg.axis === 'x' ? X(Math.min(reg.to, xExt.max)) : Y(Math.max(reg.from, yExt.min));
      const box =
        reg.axis === 'x'
          ? { x: Math.min(a, b), y: top, w: Math.abs(b - a), h: ph }
          : { x: left, y: Math.min(a, b), w: pw, h: Math.abs(b - a) };
      if (box.w < 2 || box.h < 2) continue;
      ctx.fillStyle = `rgba(${rgbOf(r.danger)},0.10)`;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.strokeStyle = `rgba(${rgbOf(r.danger)},0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let s = -ph; s < pw + ph; s += 8) {
        ctx.moveTo(left + s, bottom);
        ctx.lineTo(left + s + ph, top);
      }
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = r.danger;
      ctx.font = sceneFont(11);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      // inside the band when it fits; otherwise across the plot top from the band's edge
      const text = fitLabel(ctx, t(reg.labelKey), pw - 4);
      const tw = ctx.measureText(text).width;
      const fits = tw <= box.w - 8;
      const onRight = box.x + box.w / 2 > left + pw / 2;
      const lx = fits
        ? box.x + 4
        : onRight
          ? Math.max(left + 2, box.x + box.w - 4 - tw)
          : Math.min(box.x + 4, right - tw - 2);
      const ly = reg.axis === 'x' ? top + 4 : box.h >= 18 ? box.y + 4 : Math.max(top, box.y - 16);
      ctx.fillStyle = 'rgba(4,4,12,0.75)'; // a3-keep: Lab figure ground under a region name
      ctx.fillRect(lx - 2, ly - 1, tw + 4, 14);
      ctx.fillStyle = r.danger;
      ctx.fillText(text, lx, ly);
      taken.push({ x: lx - 2, y: ly - 1, w: tw + 4, h: 14 });
    }
    ctx.restore();

    // Grid and axes.
    ctx.strokeStyle = r.grid;
    ctx.lineWidth = 1;
    for (const v of xTicks) {
      ctx.beginPath();
      ctx.moveTo(X(v) + 0.5, top);
      ctx.lineTo(X(v) + 0.5, bottom);
      ctx.stroke();
    }
    for (const v of yTicks) {
      ctx.beginPath();
      ctx.moveTo(left, Y(v) + 0.5);
      ctx.lineTo(right, Y(v) + 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = r.axis;
    ctx.beginPath();
    ctx.moveTo(left + 0.5, top);
    ctx.lineTo(left + 0.5, bottom + 0.5);
    ctx.lineTo(right, bottom + 0.5);
    ctx.stroke();
    ctx.fillStyle = r.textDim;
    ctx.font = sceneFont(11);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const v of yTicks) ctx.fillText(tickText(v, yUnit), left - 6, Y(v));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let lastRight = -Infinity;
    for (const v of xTicks) {
      const text = tickText(v, xUnit);
      const tw = ctx.measureText(text).width;
      const cx = Math.max(left + tw / 2, Math.min(right - tw / 2, X(v)));
      if (cx - tw / 2 < lastRight + 6) continue; // never two tick labels on top of each other
      ctx.fillText(text, cx, bottom + 5);
      lastRight = cx + tw / 2;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(fitLabel(ctx, axisTitle(figure.x.labelKey, xUnit), pw), left, h - 4);
    ctx.fillText(fitLabel(ctx, `↑ ${axisTitle(figure.y.labelKey, yUnit)}`, w - 8), 4, 13);

    // The series: the first solid ink, the rest dashed; drawn in left to right on first view.
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top - 2, pw * progress, ph + 4);
    ctx.clip();
    figure.series.forEach((s, i) => {
      const good = s.points.filter(
        (p) =>
          Number.isFinite(p.x) &&
          Number.isFinite(p.y) &&
          (xScale !== 'log' || p.x > 0) &&
          (yScale !== 'log' || p.y > 0),
      );
      // the first series in its fidelity register: computed solid ink; geometric or replayed
      // data in that register's colour and dash, never mistaken for kernel output
      ctx.strokeStyle =
        i === 0 ? (register.dasharray === 'none' ? r.ink : register.stroke) : r.warm;
      ctx.lineWidth = i === 0 ? 2 : 1.5;
      ctx.setLineDash(
        i === 0
          ? register.dasharray === 'none'
            ? []
            : register.dasharray.split(' ').map(Number)
          : [6, 4],
      );
      ctx.beginPath();
      good.forEach((p, k) => (k === 0 ? ctx.moveTo(X(p.x), Y(p.y)) : ctx.lineTo(X(p.x), Y(p.y))));
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();
    if (progress < 1) return;

    const bounds = { x: left + 2, y: top, w: pw - 2, h: ph };
    const paint = (b: Box, text: string, color: string): void => {
      ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + 3, b.y + b.h / 2);
    };
    const label = (
      text: string,
      at: { x: number; y: number },
      color: string,
      prefer: 'side' | 'up' = 'side',
    ): boolean => {
      const b = placeLabel(at, ctx.measureText(text).width + 6, 15, bounds, taken, prefer);
      if (b) paint(b, text, color);
      return !!b;
    };
    const diamond = (x: number, y: number): void => {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 6, y);
      ctx.closePath();
      ctx.fillStyle = '#04040c'; // a3-keep: Lab figure ground inside a hollow marker
      ctx.fill();
      ctx.stroke();
    };
    ctx.font = sceneFont(11);

    // Points are reserved before any label is placed, so no label covers a marker; the operating
    // point's label is placed first, so it is never the one crowded out. A named mark that sits on
    // the operating point (the default site is Kourou) lends it its name instead of a second label.
    const opAt = opMark ? { x: X(opMark.at.x), y: Y(opMark.at.y) } : null;
    const near = (m: { at: { x: number; y: number } }): boolean =>
      !!opAt && Math.hypot(X(m.at.x) - opAt.x, Y(m.at.y) - opAt.y) < 6;
    if (opAt) taken.push({ x: opAt.x - 8, y: opAt.y - 8, w: 16, h: 16 });
    // each x tick's name runs up a column right of its guide: held free of every other label
    const columns: Box[] = (figure.refs ?? [])
      .filter((r) => r.x !== undefined && r.y === undefined)
      .map((r) => ({ x: X(r.x!) + 3, y: top, w: 15, h: ph }));
    taken.push(...columns);
    for (const m of otherMarks) taken.push({ x: X(m.at.x) - 6, y: Y(m.at.y) - 6, w: 12, h: 12 });
    const opName = otherMarks.find(near);
    const opText = opMark
      ? `${opName ? `${t(opName.labelKey)} · ` : ''}${xText(opMark.at.x)}, ${yText(opMark.at.y)}`
      : '';
    // the values alone when the name and values do not fit (the readouts carry both)
    const opBox = opAt
      ? (placeLabel(opAt, ctx.measureText(opText).width + 6, 15, bounds, taken) ??
        placeLabel(
          opAt,
          ctx.measureText(`${xText(opMark!.at.x)}, ${yText(opMark!.at.y)}`).width + 6,
          15,
          bounds,
          taken,
        ))
      : null;
    const opShown =
      opBox && opMark && opBox.w < ctx.measureText(opText).width + 6
        ? `${xText(opMark.at.x)}, ${yText(opMark.at.y)}`
        : opText;

    // Series names at their right ends.
    figure.series.forEach((s, i) => {
      if (!s.labelKey || s.points.length === 0) return;
      const end = s.points[s.points.length - 1];
      label(t(s.labelKey), { x: X(end.x) - 40, y: Y(end.y) }, i === 0 ? r.ink : r.warm);
    });

    // Flown cases: every rule, guide and diamond first, then the names, so no line crosses a name.
    const refLabels: {
      text: string;
      at: { x: number; y: number };
      color: string;
      up: boolean;
      rule?: boolean;
    }[] = [];
    ctx.lineWidth = 1.5;
    for (const ref of figure.refs ?? []) {
      ctx.strokeStyle = r.text;
      if (ref.y !== undefined && ref.x === undefined) {
        const y = Y(ref.y);
        ctx.save();
        ctx.strokeStyle = `rgba(${rgbOf(r.cool)},0.8)`;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        ctx.restore();
        diamond(right - 6, y);
        taken.push({ x: right - 12, y: y - 6, w: 12, h: 12 });
        refLabels.push({
          text: refText(ref),
          at: { x: right - 6, y },
          color: r.cool,
          up: false,
          rule: true,
        });
      } else if (ref.x !== undefined && ref.y === undefined) {
        // a tick on the x axis with a dotted guide up the plot; names stack upward from it
        const x = X(ref.x);
        ctx.save();
        ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.35)`;
        ctx.setLineDash([2, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, bottom - 6);
        ctx.lineTo(x, top);
        ctx.stroke();
        ctx.restore();
        diamond(x, bottom);
        taken.push({ x: x - 6, y: bottom - 6, w: 12, h: 12 });
        refLabels.push({ text: refText(ref), at: { x, y: bottom - 4 }, color: r.text, up: true });
      } else if (ref.x !== undefined && ref.y !== undefined) {
        const x = X(ref.x);
        const y = Y(ref.y);
        diamond(x, y);
        taken.push({ x: x - 6, y: y - 6, w: 12, h: 12 });
        refLabels.push({ text: refText(ref), at: { x, y }, color: r.text, up: false });
      }
    }
    // rules from the lowest up, so stacked names read in the rules' order
    const ordered = [
      ...refLabels.filter((l) => !l.rule),
      ...refLabels.filter((l) => l.rule).sort((p, q) => q.at.y - p.at.y),
    ];
    for (const l of ordered) {
      if (l.up) {
        // an x tick's name runs up its own guide, on its right: no width to find, no neighbour to mistake
        const tw = ctx.measureText(l.text).width;
        const text = fitLabel(ctx, l.text, Math.min(tw, bottom - top - 14));
        const tw2 = ctx.measureText(text).width;
        // start at the axis; step up past anything already placed (the operating point's label)
        let base = bottom - 10;
        const boxAt = (b0: number): Box => ({ x: l.at.x + 3, y: b0 - tw2 - 2, w: 15, h: tw2 + 4 });
        while (
          base - tw2 > top &&
          taken.some((o) => !columns.includes(o) && overlaps(o, boxAt(base)))
        )
          base -= 6;
        if (base - tw2 <= top) continue; // no room: the readouts below the plot carry it
        ctx.save();
        ctx.translate(l.at.x + 4, base);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = 'rgba(4,4,12,0.78)'; // a3-keep: Lab figure ground under a direct label
        ctx.fillRect(-2, 0, tw2 + 4, 14);
        ctx.fillStyle = l.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(text, 0, 1);
        ctx.restore();
        taken.push(boxAt(base));
      } else if (l.rule) {
        // along its own rule, above or below it, sliding left past a crowded right end
        const b = placeOnRule(
          l.at.y,
          ctx.measureText(l.text).width + 6,
          15,
          bounds,
          taken,
          ordered.filter((o) => o.rule && o !== l).map((o) => o.at.y),
        );
        if (b) paint(b, l.text, l.color);
      } else label(l.text, l.at, l.color);
    }

    // Other named points: hollow rings.
    for (const m of otherMarks) {
      const x = X(m.at.x);
      const y = Y(m.at.y);
      ctx.strokeStyle = r.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      if (!near(m)) label(t(m.labelKey), { x, y }, r.textDim);
    }

    // The operating point last, on top: filled, with its values as its label.
    if (opMark && opAt) {
      ctx.fillStyle = `rgba(${rgbOf(r.input)},0.25)`;
      ctx.beginPath();
      ctx.arc(opAt.x, opAt.y, editable ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.input;
      ctx.beginPath();
      ctx.arc(opAt.x, opAt.y, 5, 0, Math.PI * 2);
      ctx.fill();
      if (opBox) paint(opBox, opShown, r.input);
    }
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
    untrack(() => scene?.redraw());
  });

  // ─── pointer readout and the draggable operating point ───────────────────────────────────
  function local(e: PointerEvent): { x: number; y: number } | null {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onHover(e: PointerEvent): void {
    const p = local(e);
    if (!p || p.x < plot.left || p.x > plot.right || p.y < plot.top || p.y > plot.bottom) {
      hover = '';
      return;
    }
    const x = invX(p.x);
    const y = figure.series[0] ? valueAt(figure.series[0].points, x, xScale, yScale) : null;
    hover = y === null ? '' : `${xText(x)}, ${yText(y)}`;
  }

  let dragging = false;
  let pendingX: number | null = null;
  let moveRaf = 0;

  function applyMove(): void {
    moveRaf = 0;
    if (pendingX === null || !dragging || !figure.drag || !onInput || !dragField) return;
    onInput(figure.drag.inputKey, snapInput(invX(pendingX), dragField));
    pendingX = null;
  }
  function onDown(e: PointerEvent): void {
    if (!editable) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragging = true;
    e.preventDefault();
  }
  function onMove(e: PointerEvent): void {
    if (!dragging) return;
    const p = local(e);
    if (!p) return;
    // along the curve only: never into a ruled-out band past its ends
    const xs = (figure.series[0]?.points ?? []).map((q) => q.x).filter(Number.isFinite);
    const lo = xs.length ? Math.max(plot.left, X(Math.min(...xs))) : plot.left;
    const hi = xs.length ? Math.min(plot.right, X(Math.max(...xs))) : plot.right;
    pendingX = Math.max(lo, Math.min(hi, p.x));
    if (!moveRaf) moveRaf = requestAnimationFrame(applyMove);
  }
  function onUp(): void {
    if (moveRaf) cancelAnimationFrame(moveRaf);
    applyMove();
    dragging = false;
  }
  $effect(() => () => {
    if (moveRaf) cancelAnimationFrame(moveRaf);
  });

  function onKey(e: KeyboardEvent): void {
    if (!editable || !opMark || !figure.drag || !onInput || !dragField) return;
    const lo = dragField.min ?? xExt.min;
    const hi = dragField.max ?? xExt.max;
    const step = dragField.step ?? (hi - lo) / 100;
    const now = opMark.at.x;
    const k = e.shiftKey ? 10 : 1;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = now + step * k;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = now - step * k;
    else if (e.key === 'Home') next = lo;
    else if (e.key === 'End') next = hi;
    if (next === null) return;
    e.preventDefault();
    onInput(figure.drag.inputKey, snapInput(next, dragField));
  }

  const handlePos = $derived(
    opMark && size.w > 0 && size.right > size.left
      ? { x: X(opMark.at.x), y: Y(opMark.at.y) }
      : null,
  );
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={hover || (editable ? t('lab.fig.curve-drag-hint') : '')}
  aspect={1.45}
>
  {#snippet plot()}
    <canvas
      bind:this={canvas}
      class="cv-canvas {register.registerClass}"
      onpointermove={onHover}
      onpointerleave={() => (hover = '')}
    ></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if editable && handlePos && opMark && dragField}
      <!-- a 44 px target over the operating point; the Card's field stays the primary control -->
      <div
        class="cv-handle"
        role="slider"
        tabindex="0"
        aria-label={t('lab.fig.curve-handle-aria', { name: plainLabel(figure.x.labelKey) })}
        aria-orientation="horizontal"
        aria-valuemin={dragField.min ?? xExt.min}
        aria-valuemax={dragField.max ?? xExt.max}
        aria-valuenow={opMark.at.x}
        aria-valuetext={xText(opMark.at.x)}
        style:left="{Math.min(Math.max(handlePos.x, 22), size.w - 22)}px"
        style:top="{Math.min(Math.max(handlePos.y, 22), size.h - 22)}px"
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
  .cv-canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
  }
  .cv-handle {
    position: absolute;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    touch-action: none;
    cursor: grab;
  }
  .cv-handle:active {
    cursor: grabbing;
  }
  .cv-handle:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }
</style>

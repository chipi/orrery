<!--
  AssistStaircaseCanvas: a gravity-assist tour as speed around the Sun against distance from the
  Sun (log AU). The spacecraft's speed falls along each coast (vis-viva) and steps up at each
  flyby; the dashed line is the Sun's escape speed √(2µ☉/r). Above it the orbit is unbound.
  Replaced the "N flybys × 2 v∞" staircase (2026-12-07), whose 80 km/s headline was about twice
  the escape speed at 1 AU. The kernel (mechanics/assist-tour) computes every point; this draws.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { AXIS_X_H, AXIS_Y_W, axisPos, drawXAxis, drawYAxis } from './figure-axes';
  import { fmtQuantity, ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type AS = Extract<FigureSpec, { kind: 'assist-staircase' }>;
  type Props = {
    figure: AS;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const R_MIN = 1;
  const R_MAX = 40;
  const AU_TICKS = [1, 2, 5, 10, 20, 40];

  const provenanceText = $derived(
    [
      ...(figure.voyager2 ? [t('lab.fig.voyager2-flown'), t('lab.fig.voyager2-soi')] : []),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const kms = (v: number): string => fmtQuantity(v, 'km/s', locale);
  const gained = $derived(figure.flybys.reduce((a, f) => a + f.gainKms, 0));
  const finalKms = $derived(figure.flybys.at(-1)?.vOutKms ?? figure.departKms);
  const outcome = $derived(
    figure.stoppedAtLabelKey
      ? t('lab.fig.tour-stopped', { planet: t(figure.stoppedAtLabelKey) })
      : figure.escapes
        ? t('lab.fig.tour-escapes')
        : t('lab.fig.tour-bound'),
  );
  const readouts = $derived([
    { label: t('lab.fig.tour-depart'), value: ltr(kms(figure.departKms)) },
    { label: t('lab.f.assistchain.total'), value: ltr(kms(gained)) },
    { label: t('lab.f.assistchain.final'), value: ltr(kms(finalKms)) },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          t('lab.fig.title-tour'),
          `${t('lab.fig.tour-depart')} ${kms(figure.departKms)}`,
          ...figure.flybys.map(
            (f) => `${t(f.planetLabelKey)}: ${kms(f.vInKms)} → ${kms(f.vOutKms)}`,
          ),
          outcome,
          ...(figure.voyager2 ?? []).map(
            (f) =>
              `${t('lab.fig.voyager2-at', { planet: t(f.planetLabelKey) })}: ${kms(f.vInKms)} → ${kms(f.vOutKms)}`,
          ),
        ].join('. '),
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  // A phone-width plot gets more height: the four outer planets crowd the log axis.
  let narrow = $state(false);

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    const yMax = Math.max(45, Math.ceil((Math.max(...figure.trace.map((p) => p[1])) + 3) / 5) * 5);
    const left = AXIS_Y_W + 8;
    const top = 22;
    const right = w - 12;
    const plotW = Math.max(40, right - left);
    // a phone keeps a line under the axis for the Voyager 2 legend
    const legendBelow = narrow && !!figure.voyager2;
    const axisY = h - AXIS_X_H - 16 - (legendBelow ? 18 : 0);
    const plotH = Math.max(40, axisY - top);
    const X = (au: number): number => left + axisPos(au, R_MIN, R_MAX, plotW, true);
    const Y = (v: number): number => axisY - axisPos(v, 0, yMax, plotH);

    drawYAxis(ctx, left, top, plotH, {
      min: 0,
      max: yMax,
      locale,
      roles: r,
      gridSpanX: plotW,
    });
    drawXAxis(ctx, left, axisY, plotW, {
      min: R_MIN,
      max: R_MAX,
      scale: 'log',
      ticks: AU_TICKS,
      locale,
      roles: r,
      gridSpan: plotH,
      clipRight: w - 4,
    });
    ctx.font = sceneFont(11);
    ctx.fillStyle = r.textDim;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText(t('lab.fig.axis-speed-sun'), 4, 12);
    ctx.textAlign = 'right';
    ctx.fillText(t('lab.fig.axis-au'), right, h - 4);

    // The Sun's escape speed, dashed: above it the orbit is unbound.
    ctx.save();
    ctx.strokeStyle = r.warm;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 60; i += 1) {
      const au = R_MIN * (R_MAX / R_MIN) ** (i / 60);
      const v = figure.escapeAt1AuKms / Math.sqrt(au);
      if (i === 0) ctx.moveTo(X(au), Y(v));
      else ctx.lineTo(X(au), Y(v));
    }
    ctx.stroke();
    ctx.restore();
    // Its label wraps rather than running off the plot (German: "Fluchtgeschwindigkeit aus dem
    // Sonnensystem").
    ctx.fillStyle = r.warm;
    ctx.textAlign = 'left';
    ctx.font = sceneFont(11);
    const ex = X(1.12);
    const lines: string[] = [];
    for (const word of t('lab.fig.escape-speed').split(' ')) {
      const last = lines.at(-1);
      if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= right - ex - 4)
        lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const ey = Y(figure.escapeAt1AuKms / Math.sqrt(1.12)) - 6;
    lines.forEach((line, i) => ctx.fillText(line, ex, Math.max(top + 10, ey) + i * 13));

    // The spacecraft: coasts fall, flybys step up. Drawn in along its length.
    const pts = figure.trace.filter(([au]) => au <= R_MAX);
    const shown = Math.max(2, Math.ceil(pts.length * progress));
    ctx.strokeStyle = r.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.slice(0, shown).forEach(([au, v], i) => {
      if (i === 0) ctx.moveTo(X(au), Y(v));
      else ctx.lineTo(X(au), Y(v));
    });
    ctx.stroke();

    // Voyager 2 as flown (JPL Horizons): its speed before and after each flyby, a hollow
    // diamond joined to a filled one, under the model's tour. Neptune slowed it (it passed over
    // the pole to reach Triton), which a best-turn tour cannot show.
    const v2Boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
    if (figure.voyager2 && progress >= 1) {
      const diamond = (x: number, y: number, fill: boolean): void => {
        ctx.beginPath();
        ctx.moveTo(x, y - 4.5);
        ctx.lineTo(x + 4.5, y);
        ctx.lineTo(x, y + 4.5);
        ctx.lineTo(x - 4.5, y);
        ctx.closePath();
        if (fill) ctx.fill();
        ctx.stroke();
      };
      ctx.strokeStyle = r.cool;
      ctx.fillStyle = r.cool;
      ctx.lineWidth = 1.4;
      for (const f of figure.voyager2) {
        const x = X(f.rAu) + 7;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(x, Y(f.vInKms));
        ctx.lineTo(x, Y(f.vOutKms));
        ctx.stroke();
        ctx.setLineDash([]);
        diamond(x, Y(f.vInKms), false);
        diamond(x, Y(f.vOutKms), true);
        for (const v of [f.vInKms, f.vOutKms])
          v2Boxes.push({ x0: x - 6, x1: x + 6, y0: Y(v) - 6, y1: Y(v) + 6 });
      }
      // legend: bottom right on a wide plot, under the escape curve where it is empty; on a
      // phone the gains stack down to the axis, so it takes its own line under the plot
      ctx.font = sceneFont(11);
      const label = t('lab.fig.voyager2-flown');
      const lw = ctx.measureText(label).width;
      const lx = legendBelow ? 18 : right - lw - 4;
      const ly = legendBelow ? axisY + 34 : axisY - 8;
      diamond(lx - 10, ly - 4, true);
      ctx.fillStyle = r.cool;
      ctx.textAlign = 'left';
      ctx.fillText(label, lx, ly);
    }

    // Each flyby: a dot at the top of its step, the planet's name above it and the gain below the
    // step. The outer planets sit close on a phone, so a label that would overlap one already
    // placed moves a line further out (names up, gains down) until it is clear.
    const rgbOk = rgbOf(r.ok);
    ctx.font = sceneFont(11);
    ctx.textAlign = 'center';
    const LINE = 13;
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [...v2Boxes];
    const place = (text: string, x: number, baseY: number, dir: 1 | -1): [number, number] => {
      const w2 = ctx.measureText(text).width / 2;
      const cx = Math.min(Math.max(x, left + w2), right - w2);
      let y = baseY;
      for (let k = 0; k < 8; k += 1) {
        const box = { x0: cx - w2 - 2, x1: cx + w2 + 2, y0: y - 11, y1: y + 2 };
        if (!placed.some((b) => b.x0 < box.x1 && box.x0 < b.x1 && b.y0 < box.y1 && box.y0 < b.y1)) {
          placed.push(box);
          return [cx, y];
        }
        y += dir * LINE;
      }
      return [cx, y];
    };
    figure.flybys.forEach((f, i) => {
      if (progress < (i + 1) / (figure.flybys.length + 1)) return;
      const x = X(f.rAu);
      ctx.fillStyle = `rgba(${rgbOk},0.95)`;
      ctx.beginPath();
      ctx.arc(x, Y(f.vOutKms), 3.5, 0, Math.PI * 2);
      ctx.fill();
      const name = t(f.planetLabelKey);
      const [nx, ny] = place(name, x, Y(f.vOutKms) - 10, -1);
      ctx.fillStyle = r.text;
      ctx.fillText(name, nx, ny);
    });
    figure.flybys.forEach((f, i) => {
      if (progress < (i + 1) / (figure.flybys.length + 1)) return;
      const gain = `+${fmtQuantity(f.gainKms, 'km/s', locale)}`;
      const [gx, gy] = place(gain, X(f.rAu), Y(f.vInKms) + 16, 1);
      ctx.fillStyle = r.textDim;
      ctx.fillText(gain, gx, Math.min(axisY - 4, gy));
    });
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, {
        draw,
        drawIn: !hasAnimated,
        duration: 1.2,
        onSize: (s) => (narrow = s.w < 480),
      });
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
  title={t('lab.fig.title-tour')}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  aspect={narrow ? (figure.voyager2 ? 0.96 : 1.05) : 1.5}
  hint={outcome}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="as-canvas"></canvas>
  {/snippet}
</FigureFrame>

<style>
  .as-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

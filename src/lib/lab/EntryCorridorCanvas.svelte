<!--
  EntryCorridorCanvas — the canvas "hero" for the entry-corridor figure (v0.9 phase 2, M-return).
  A re-entry side-view (the entry ray hitting the atmosphere: skips off if too shallow, digs in
  if too steep) over a quantitative angle band that shades the skip / corridor / over-g zones and
  marks the chosen angle. When the corridor closes (fast lunar return, ballistic), there is no
  green band — the honest "you need a lifting entry" verdict.
-->
<script lang="ts">
  import { fmtFixed, fmtNumber } from './figure-format';
  import { getLocale } from '$lib/paraglide/runtime';
  import type { FigureSpec } from '$lib/physics/spec';
  import { fidelityLabel } from './figure-style';
  import {
    HERO_W as W,
    HERO_H as H,
    HERO_DPR as DPR,
    heroBackground,
    heroVignette,
    heroGlow,
    drawHonestyLine,
    heroDrawIn,
  } from './hero-canvas';

  type EntryCorridor = Extract<FigureSpec, { kind: 'entry-corridor' }>;
  type Props = {
    figure: EntryCorridor;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
  };
  let { figure, t, ariaLabelKey }: Props = $props();
  const locale = getLocale();

  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const ariaLabel = $derived(ariaLabelKey ? t(ariaLabelKey) : `Entry corridor · ${provenanceText}`);

  const TEAL = '136,159,231'; // a3-keep: Lab figure art, palette review at the end
  const ORANGE = '255,170,70';
  const RED = '210,70,50';

  const hasCorridor = $derived(figure.skipBoundaryDeg < figure.gLimitBoundaryDeg);
  const verdict = $derived(
    figure.entryDeg < figure.skipBoundaryDeg
      ? 'skip'
      : figure.entryDeg > figure.gLimitBoundaryDeg
        ? 'overg'
        : 'ok',
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let hasAnimated = false;

  function draw(ctx: CanvasRenderingContext2D, progress: number): void {
    heroBackground(ctx, W / 2, H / 2);

    // ── Side view: the entry ray meeting the atmosphere ──────────────────────
    const atmY = 70; // atmosphere-top line
    const surfY = 150; // surface line
    const originX = 60;
    ctx.strokeStyle = 'rgba(136,159,231,0.3)'; // a3-keep: Lab figure art, palette review at the end
    ctx.lineWidth = 1;
    ctx.beginPath(); // atmosphere top (dashed)
    ctx.setLineDash([5, 4]);
    ctx.moveTo(20, atmY);
    ctx.lineTo(W - 20, atmY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(136,159,231,0.5)'; // surface // a3-keep: Lab figure art, palette review at the end
    ctx.beginPath();
    ctx.moveTo(20, surfY);
    ctx.lineTo(W - 20, surfY);
    ctx.stroke();
    // faint atmosphere fill
    ctx.fillStyle = 'rgba(136,159,231,0.05)'; // a3-keep: Lab figure art, palette review at the end
    ctx.fillRect(20, atmY, W - 40, surfY - atmY);
    ctx.fillStyle = 'rgba(136,159,231,0.5)'; // a3-keep: Lab figure art, palette review at the end
    ctx.font = "7px 'Space Mono', monospace";
    ctx.textAlign = 'left';
    ctx.fillText(t('lab.cv.atmosphere'), 24, atmY - 4);
    ctx.fillText(t('lab.cv.surface'), 24, surfY + 10);

    // Entry ray hits the atmosphere top at the chosen angle below horizontal.
    const g = (figure.entryDeg * Math.PI) / 180;
    const hitX = originX + 150;
    const rayLen = 150 * progress;
    const rx0 = hitX - rayLen * Math.cos(g);
    const ry0 = atmY - rayLen * Math.sin(g);
    const rgb = verdict === 'ok' ? TEAL : verdict === 'skip' ? ORANGE : RED; // a3-keep: Lab figure art, palette review at the end

    // The corridor IN the side view (clarity, FB4): both boundary angles as dashed
    // ghost rays through the same entry point — too shallow skips back out, too
    // steep digs in hard — so the picture itself shows the band the ray must fit.
    const ghostRay = (
      deg: number,
      colour: string,
      curveOut: boolean,
      label: string,
      labelDy: number,
    ): void => {
      const a = (deg * Math.PI) / 180;
      ctx.save();
      ctx.strokeStyle = `rgba(${colour},0.55)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hitX - 130 * Math.cos(a), atmY - 130 * Math.sin(a));
      ctx.lineTo(hitX, atmY);
      if (curveOut) {
        // grazes and leaves again
        ctx.quadraticCurveTo(
          hitX + 40,
          atmY + 12,
          hitX + 120 * Math.cos(a * 0.6),
          atmY - 110 * Math.sin(a * 0.6),
        );
      } else {
        const depth = Math.min(surfY - atmY - 4, 120 * Math.sin(a) + 6);
        ctx.lineTo(hitX + depth / Math.tan(Math.max(0.2, a)), atmY + depth);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // Label at the ray's OUTCOME end — where skipping/digging is visible — so the
      // entry corner stays uncluttered for the chosen ray's γ readout.
      ctx.fillStyle = `rgba(${colour},0.85)`;
      ctx.font = "7px 'Space Mono', monospace";
      ctx.textAlign = 'left';
      if (curveOut) {
        ctx.fillText(
          label,
          hitX + 120 * Math.cos(a * 0.6) + 5,
          atmY - 110 * Math.sin(a * 0.6) + labelDy,
        );
      } else {
        const depth = Math.min(surfY - atmY - 4, 120 * Math.sin(a) + 6);
        ctx.fillText(label, hitX + depth / Math.tan(Math.max(0.2, a)) + 6, atmY + depth + labelDy);
      }
      ctx.restore();
    };
    // Drawn for closed corridors too — the two crossed boundaries ARE the story then.
    if (progress > 0.7) {
      ghostRay(
        Math.max(0.8, figure.skipBoundaryDeg),
        ORANGE,
        true,
        `< ${figure.skipBoundaryDeg.toFixed(1)}° skips out`,
        -4,
      );
      ghostRay(
        figure.gLimitBoundaryDeg,
        RED,
        false,
        `> ${figure.gLimitBoundaryDeg.toFixed(1)}° over-g`,
        10,
      );
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${rgb},0.35)`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx0, ry0);
    ctx.lineTo(hitX, atmY);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = `rgb(${rgb})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx0, ry0);
    ctx.lineTo(hitX, atmY);
    ctx.stroke();
    // Name the chosen angle right on the ray — the number the band marks below.
    if (progress > 0.5) {
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.font = "700 8px 'Space Mono', monospace";
      ctx.textAlign = 'left';
      ctx.fillText(`γ = ${fmtFixed(figure.entryDeg, 1, locale)}°`, rx0 + 6, ry0 + 12);
    }

    if (progress > 0.55) {
      const tail = (progress - 0.55) / 0.45;
      ctx.strokeStyle = `rgb(${rgb})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (verdict === 'skip') {
        // grazes the top and skips back out
        const ex = hitX + 130 * tail * Math.cos(g * 0.6);
        const ey = atmY - 130 * tail * Math.sin(g * 0.6);
        ctx.moveTo(hitX, atmY);
        ctx.quadraticCurveTo(hitX + 40, atmY + 14, ex, ey);
      } else {
        // digs in toward the surface (steeper for over-g)
        const dg = verdict === 'overg' ? g * 1.15 : g;
        const depth = Math.min(surfY - atmY, 120 * tail * Math.sin(dg) + 6);
        ctx.moveTo(hitX, atmY);
        ctx.lineTo(hitX + depth / Math.tan(Math.max(0.15, dg)), atmY + depth);
      }
      ctx.stroke();
    }
    heroGlow(ctx, hitX, atmY, 8, rgb, 0.6);

    // ── Angle band: skip | corridor | over-g ─────────────────────────────────
    const bandY = 210;
    const bandH = 22;
    const bx0 = 40;
    const bx1 = W - 40;
    const maxA = Math.ceil(
      Math.max(figure.entryDeg, figure.gLimitBoundaryDeg, figure.skipBoundaryDeg, 8) + 1,
    );
    const aToX = (a: number): number => bx0 + (a / maxA) * (bx1 - bx0);
    const skipX = aToX(Math.max(0, figure.skipBoundaryDeg));
    const gX = aToX(Math.min(maxA, figure.gLimitBoundaryDeg));

    // skip zone (0..skip) orange; corridor (skip..g) green if any; over-g (g..max) red.
    ctx.fillStyle = `rgba(${ORANGE},0.28)`;
    ctx.fillRect(bx0, bandY, Math.max(0, skipX - bx0), bandH);
    ctx.fillStyle = `rgba(${RED},0.28)`;
    ctx.fillRect(gX, bandY, Math.max(0, bx1 - gX), bandH);
    if (hasCorridor) {
      ctx.fillStyle = `rgba(${TEAL},0.34)`; // a3-keep: Lab figure art, palette review at the end
      ctx.fillRect(skipX, bandY, gX - skipX, bandH);
    } else {
      // the boundaries crossed — the closed corridor is a red overlap band.
      ctx.fillStyle = `rgba(${RED},0.42)`;
      ctx.fillRect(gX, bandY, skipX - gX, bandH);
    }
    ctx.strokeStyle = 'rgba(136,159,231,0.35)'; // a3-keep: Lab figure art, palette review at the end
    ctx.lineWidth = 1;
    ctx.strokeRect(bx0, bandY, bx1 - bx0, bandH);

    // Name the zones inside the band — the abstract strip reads without a legend.
    ctx.font = "700 7px 'Space Mono', monospace";
    ctx.textAlign = 'center';
    const zoneLabel = (x0: number, x1: number, colour: string, text: string): void => {
      if (x1 - x0 < 46) return; // too narrow to label
      ctx.fillStyle = `rgba(${colour},0.95)`;
      ctx.fillText(text, (x0 + x1) / 2, bandY + bandH / 2 + 2.5);
    };
    zoneLabel(bx0, skipX, ORANGE, 'SKIPS OUT');
    if (hasCorridor) zoneLabel(skipX, gX, TEAL, 'CORRIDOR'); // a3-keep: Lab figure art, palette review at the end
    zoneLabel(gX, bx1, RED, 'OVER-G');

    // chosen-angle marker
    const mxc = Math.min(bx1, Math.max(bx0, aToX(figure.entryDeg)));
    ctx.strokeStyle = `rgb(${rgb})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mxc, bandY - 6);
    ctx.lineTo(mxc, bandY + bandH + 6);
    ctx.stroke();

    // band ticks
    ctx.fillStyle = 'rgba(136,159,231,0.5)'; // a3-keep: Lab figure art, palette review at the end
    ctx.font = "7px 'Space Mono', monospace";
    ctx.textAlign = 'center';
    for (let a = 0; a <= maxA; a += Math.ceil(maxA / 6))
      ctx.fillText(`${fmtNumber(a, locale)}°`, aToX(a), bandY + bandH + 16);
    ctx.textAlign = 'left';
    ctx.fillText(t('lab.cv.flight-path-angle'), bx0, bandY - 12);

    // ── Readouts + verdict ───────────────────────────────────────────────────
    ctx.font = "8px 'Space Mono', monospace";
    ctx.fillStyle = 'rgba(136,159,231,0.85)'; // a3-keep: Lab figure art, palette review at the end
    ctx.textAlign = 'right';
    ctx.fillText(
      t('lab.cv.perigee-km', { km: fmtFixed(figure.perigeeAltKm, 0, locale) }),
      W - 24,
      bandY - 24,
    );
    ctx.fillText(
      t('lab.cv.peak-g', { g: fmtFixed(figure.peakGeeAtEntry, 1, locale) }),
      W - 24,
      bandY - 12,
    );

    ctx.textAlign = 'center';
    ctx.font = "9px 'Space Mono', monospace";
    const msg = !hasCorridor
      ? 'no ballistic corridor — lifting entry required'
      : verdict === 'skip'
        ? 'too shallow → skips back out'
        : verdict === 'overg'
          ? 'too steep → over-g / burn-up'
          : `in corridor (${(figure.gLimitBoundaryDeg - figure.skipBoundaryDeg).toFixed(1)}° wide)`;
    ctx.fillStyle = verdict === 'ok' && hasCorridor ? `rgb(${TEAL})` : `rgb(${RED})`; // a3-keep: Lab figure art, palette review at the end
    ctx.fillText(msg, W / 2, H - 30);

    heroVignette(ctx, W / 2, H / 2);
    drawHonestyLine(ctx, provenanceText, assumptionsText);
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    void figure;
    const cleanup = heroDrawIn(ctx, (p) => draw(ctx, p), { animate: !hasAnimated, duration: 1.1 });
    hasAnimated = true;
    return cleanup;
  });
</script>

<div role="img" aria-label={ariaLabel}>
  <canvas bind:this={canvas} width={W * DPR} height={H * DPR} class="ec-canvas"></canvas>
</div>

<style>
  .ec-canvas {
    display: block;
    width: 100%;
    height: auto;
    background: #04040c;
  }
</style>

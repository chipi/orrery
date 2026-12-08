<!--
  AssistTurnCanvas — the hero for the gravity-assist figure. The velocity triangle: the incoming
  v∞ and the outgoing v∞ (SAME speed in the planet frame) separated by the turn angle, with the
  heliocentric Δv the flyby banks drawn as the closing vector. The ceiling is 2·v∞ (a 180° turn).
-->
<script lang="ts">
  import { fmtFixed } from './figure-format';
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

  type AT = Extract<FigureSpec, { kind: 'assist-turn' }>;
  type Props = {
    figure: AT;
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
  const ariaLabel = $derived(ariaLabelKey ? t(ariaLabelKey) : `Gravity assist · ${provenanceText}`);

  const TEAL = '136,159,231'; // a3-keep: Lab figure art, palette review at the end
  const GOLD = '255,200,80';
  let canvas = $state<HTMLCanvasElement | null>(null);
  let hasAnimated = false;

  function arrow(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    rgb: string,
    w: number,
  ): void {
    ctx.strokeStyle = `rgb(${rgb})`;
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - 8 * Math.cos(a - 0.4), y1 - 8 * Math.sin(a - 0.4));
    ctx.lineTo(x1 - 8 * Math.cos(a + 0.4), y1 - 8 * Math.sin(a + 0.4));
    ctx.closePath();
    ctx.fill();
  }

  function draw(ctx: CanvasRenderingContext2D, progress: number): void {
    heroBackground(ctx, W / 2, H / 2);

    const ox = 150;
    const oy = 220; // triangle origin
    const L = Math.min(150, figure.vInfKms * 15) * progress;
    const turn = (figure.turnDeg * Math.PI) / 180;

    // planet at the origin (the deflector)
    heroGlow(ctx, ox, oy, 16, TEAL, 0.4); // a3-keep: Lab figure art, palette review at the end
    const g = ctx.createRadialGradient(ox - 3, oy - 3, 1, ox, oy, 9);
    g.addColorStop(0, 'rgba(136,159,231,0.95)'); // a3-keep: Lab figure art, palette review at the end
    g.addColorStop(1, 'rgba(40,90,120,0.7)'); // a3-keep: Lab figure art, palette review at the end
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, Math.PI * 2);
    ctx.fill();

    // v_in (along +x) and v_out (deflected up by turn)
    const inTip: [number, number] = [ox + L, oy];
    const outTip: [number, number] = [ox + L * Math.cos(-turn), oy + L * Math.sin(-turn)];
    arrow(ctx, ox, oy, inTip[0], inTip[1], TEAL, 2); // a3-keep: Lab figure art, palette review at the end
    arrow(ctx, ox, oy, outTip[0], outTip[1], TEAL, 2); // a3-keep: Lab figure art, palette review at the end
    // Δv closing vector (in tip → out tip)
    arrow(ctx, inTip[0], inTip[1], outTip[0], outTip[1], GOLD, 2);

    // turn-angle arc
    ctx.strokeStyle = `rgba(${TEAL},0.5)`; // a3-keep: Lab figure art, palette review at the end
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox, oy, 30, -turn, 0);
    ctx.stroke();

    // labels
    ctx.font = "8px 'Space Mono', monospace";
    ctx.textAlign = 'left';
    ctx.fillStyle = `rgba(${TEAL},0.9)`; // a3-keep: Lab figure art, palette review at the end
    ctx.fillText(t('lab.cv.vinf-in'), inTip[0] + 4, inTip[1] + 4);
    ctx.fillText(t('lab.cv.vinf-out'), outTip[0] + 4, outTip[1]);
    ctx.fillStyle = `rgba(${GOLD},0.95)`;
    const mx = (inTip[0] + outTip[0]) / 2;
    const my = (inTip[1] + outTip[1]) / 2;
    ctx.fillText('Δv', mx + 6, my);

    // readouts (top-right)
    const rx = 320;
    ctx.fillStyle = `rgba(${TEAL},0.85)`; // a3-keep: Lab figure art, palette review at the end
    ctx.font = "700 10px 'Space Mono', monospace";
    ctx.fillText(t('lab.cv.gravity-assist').toUpperCase(), rx, 54);
    ctx.font = "9px 'Space Mono', monospace";
    ctx.fillStyle = 'rgba(200,222,235,0.8)'; // a3-keep: Lab figure art, palette review at the end
    ctx.fillText(`v∞ ${fmtFixed(figure.vInfKms, 1, locale)} km/s`, rx, 76);
    ctx.fillText(t('lab.cv.turn-deg', { d: fmtFixed(figure.turnDeg, 0, locale) }), rx, 92);
    ctx.fillStyle = `rgba(${GOLD},0.9)`;
    ctx.fillText(t('lab.cv.max-dv', { v: fmtFixed(figure.boostKms, 1, locale) }), rx, 108);
    ctx.fillStyle = 'rgba(200,222,235,0.6)'; // a3-keep: Lab figure art, palette review at the end
    ctx.font = "8px 'Space Mono', monospace";
    ctx.fillText(t('lab.cv.assist-ceiling'), rx, 122, W - rx - 4);
    ctx.fillText(t('lab.cv.assist-free'), rx, 136, W - rx - 4);

    heroVignette(ctx, W / 2, H / 2);
    drawHonestyLine(ctx, provenanceText, assumptionsText);
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    void figure;
    const cleanup = heroDrawIn(ctx, (p) => draw(ctx, p), { animate: !hasAnimated, duration: 1.2 });
    hasAnimated = true;
    return cleanup;
  });
</script>

<div role="img" aria-label={ariaLabel}>
  <canvas bind:this={canvas} width={W * DPR} height={H * DPR} class="at-canvas"></canvas>
</div>

<style>
  .at-canvas {
    display: block;
    width: 100%;
    height: auto;
    background: #04040c;
  }
</style>

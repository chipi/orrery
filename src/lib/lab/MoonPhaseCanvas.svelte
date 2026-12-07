<!--
  MoonPhaseCanvas — the moon-phase disc (G8). v0.9.13 Phase 1: a resolution-independent canvas in
  a FigureFrame; the phase name and lit percentage are DOM readouts. The sunlit lune is the exact
  verified `moonPath` geometry (two arcs → Path2D), now clipping the shared Moon glyph so the lit
  part shows the maria, over a dark disc with faint earthshine.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel } from './figure-style';
  import { mountScene, heroGlow, type Scene, type SceneSize } from './hero-canvas';
  import { drawMoon } from './figure-glyphs';
  import { ltr } from './figure-format';
  import FigureFrame from './FigureFrame.svelte';

  type MoonPhase = Extract<FigureSpec, { kind: 'moon-phase' }>;
  type Props = {
    figure: MoonPhase;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    /** The host already shows the assumptions (the Card row), so the frame footer omits them. */
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const k = $derived(Math.max(0, Math.min(1, figure.illuminatedFraction)));
  const pct = $derived(
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(k),
  );

  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((key) => t(key)).join(' · ') : '',
  );
  const title = $derived(`${t('lab.fig.title-moon')}: ${t(figure.phaseLabelKey)}`);
  const readouts = $derived([{ label: t('lab.fig.lit'), value: ltr(pct) }]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : `${t('lab.fig.title-moon')}: ${t(figure.phaseLabelKey)}, ${t('lab.fig.lit')} ${pct}.`,
  );

  // Same terminator geometry as the verified SVG renderer (two arcs → SVG path data).
  function moonPath(cx: number, cy: number, R: number, k2: number, litRight: boolean): string {
    const rx = Math.abs(R * (1 - 2 * k2));
    const limbSweep = litRight ? 1 : 0;
    const termSweep = litRight ? (k2 < 0.5 ? 0 : 1) : k2 < 0.5 ? 1 : 0;
    return `M ${cx} ${cy - R} A ${R} ${R} 0 0 ${limbSweep} ${cx} ${cy + R} A ${rx} ${R} 0 0 ${termSweep} ${cx} ${cy - R} Z`;
  }

  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.38;
    heroGlow(ctx, cx, cy, R * 1.9, '210,225,255', 0.16);

    // Dark disc + earthshine on the unlit side.
    ctx.fillStyle = '#0b0f1c';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const earth = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    earth.addColorStop(0, 'rgba(60,80,130,0.10)');
    earth.addColorStop(1, 'rgba(40,55,95,0.03)');
    ctx.fillStyle = earth;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // The sunlit lune grows to its illuminated fraction on draw-in; the Moon glyph shows through it.
    const kk = k * progress;
    if (kk > 0.001) {
      ctx.save();
      if (kk > 0.995) {
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();
      } else {
        ctx.clip(new Path2D(moonPath(cx, cy, R, kk, figure.waxing)));
      }
      drawMoon(ctx, cx, cy, R);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  }

  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, { draw, drawIn: !hasAnimated, duration: 1 });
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
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  aspect={1.5}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="mp-canvas"></canvas>
  {/snippet}
</FigureFrame>

<style>
  .mp-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

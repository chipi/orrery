<!--
  HorizonCanvas: the planet at civil dusk (or dawn), as you would see it facing the Sun's side of
  the sky. A strip of horizon in azimuth (compass and degree ticks) and altitude, the Sun 6° below
  the line, the Moon and the five bright planets where the JPL-element ephemeris puts them for the
  card's latitude and date, the chosen planet named with its altitude and azimuth. Altitude and
  azimuth share one scale, so the angles read true.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { FigureSpec } from '$lib/physics/spec';
  import { getLocale } from '$lib/paraglide/runtime';
  import { BODY_PALETTE } from '$lib/body-palette';
  import { fidelityLabel, figureRoles, rgbOf } from './figure-style';
  import { mountScene, sceneFont, type Scene, type SceneSize } from './hero-canvas';
  import { drawSun } from './figure-glyphs';
  import { fmtNumber, ltr, ltrNumbers } from './figure-format';
  import { placeLabel, type Box } from './curve-scene';
  import FigureFrame from './FigureFrame.svelte';

  type HV = Extract<FigureSpec, { kind: 'horizon-view' }>;
  type Props = {
    figure: HV;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    hideAssumptions?: boolean;
  };
  let { figure, t, ariaLabelKey, hideAssumptions = false }: Props = $props();

  const locale = getLocale();
  const deg = (v: number): string => `${fmtNumber(Math.round(v), locale)}°`;
  const target = $derived(figure.bodies.find((b) => b.id === figure.target)!);
  const sun = $derived(figure.bodies.find((b) => b.id === 'sun')!);
  const utc = $derived(`${figure.timeIso.slice(11, 16)} UTC`);
  const planetName = $derived(t(`lab.body.${figure.target}`));

  // The window: centred between the Sun and the planet, at least 120° wide, with room either side.
  const view = $derived.by(() => {
    const d = ((target.azDeg - sun.azDeg + 540) % 360) - 180;
    const mid = sun.azDeg + d / 2;
    const half = Math.max(60, Math.abs(d) / 2 + 25);
    return { mid, half };
  });
  const rel = (az: number): number => ((az - view.mid + 540) % 360) - 180;

  const title = $derived(
    t(figure.side === 'evening' ? 'lab.fig.dusk-title' : 'lab.fig.dawn-title', {
      planet: planetName,
    }),
  );
  const provenanceText = $derived(
    [
      t('lab.fig.scale-dusk', { lat: fmtNumber(figure.latitudeDeg, locale) }),
      `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
    ].join(' · '),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );
  const readouts = $derived([
    {
      label: t(figure.side === 'evening' ? 'lab.fig.civil-dusk' : 'lab.fig.civil-dawn'),
      value: ltr(`${figure.timeIso.slice(0, 10)} ${utc}`),
    },
    { label: t('lab.f.dusk.altitude'), value: ltr(deg(target.altDeg)) },
    { label: t('lab.f.dusk.azimuth'), value: ltr(deg(target.azDeg)) },
  ]);
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [title, ...readouts.map((r) => `${r.label} ${r.value.replace(/[⁦-⁩]/g, '')}`)].join('. '),
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let scene: Scene | null = null;
  let hasAnimated = false;
  let aspect = $state(2);

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const { w, h } = sz;
    const r = figureRoles();
    ctx.fillStyle = r.ground;
    ctx.fillRect(0, 0, w, h);
    const narrow = w < 520;
    const L = 16;
    const R = w - 16;
    const top = 16;
    // one scale for both angles; the height follows from it, tall enough for the planet + 8°
    const pxPerDeg = (R - L) / (2 * view.half);
    const belowDeg = 12;
    const need = ((Math.max(20, target.altDeg) + 8 + belowDeg) * pxPerDeg + 50) / w;
    // height over width; the frame's aspect is its inverse
    const hw = Math.round(Math.min(1.4, Math.max(narrow ? 0.6 : 0.45, need)) * 100) / 100;
    if (Math.abs(1 / hw - aspect) > 0.01) aspect = 1 / hw;
    if (progress < 1) ctx.globalAlpha = progress;
    ctx.font = sceneFont(11);
    const bottom = h - 34;
    const horizonY = bottom - belowDeg * pxPerDeg;
    const X = (az: number): number => L + (rel(az) + view.half) * pxPerDeg;
    const Y = (a: number): number => horizonY - a * pxPerDeg;
    // twilight sky above, ground below (translucent, so what is under the horizon still shows)
    const sky = ctx.createLinearGradient(0, top, 0, horizonY);
    sky.addColorStop(0, `rgba(${rgbOf(r.cool)},0.04)`);
    sky.addColorStop(1, `rgba(${rgbOf(r.warm)},0.18)`);
    ctx.fillStyle = sky;
    ctx.fillRect(L, top, R - L, horizonY - top);
    ctx.fillStyle = `rgba(${rgbOf(r.text)},0.08)`;
    ctx.fillRect(L, horizonY, R - L, bottom - horizonY);
    ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.6)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L, horizonY);
    ctx.lineTo(R, horizonY);
    ctx.stroke();
    // altitude rings every 10°
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    for (let a = 10; Y(a) > top + 10; a += 10) {
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.1)`;
      ctx.beginPath();
      ctx.moveTo(L, Y(a));
      ctx.lineTo(R, Y(a));
      ctx.stroke();
      ctx.fillText(ltrNumbers(deg(a)), L + 2, Y(a) - 1);
    }
    // azimuth ticks every 10°, numbered every 30°, the cardinal points named
    const cardinal: Record<number, string> = {
      0: t('lab.cv.north-short'),
      90: t('lab.cv.east-short'),
      180: t('lab.cv.south-short'),
      270: t('lab.cv.west-short'),
    };
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const a0 = Math.ceil((view.mid - view.half) / 10) * 10;
    for (let az = a0; az <= view.mid + view.half; az += 10) {
      const n = ((az % 360) + 360) % 360;
      const x = X(n);
      ctx.strokeStyle = `rgba(${rgbOf(r.text)},0.5)`;
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x, bottom + (n % 30 === 0 ? 5 : 3));
      ctx.stroke();
      if (cardinal[n] !== undefined) {
        ctx.fillStyle = r.text;
        ctx.fillText(cardinal[n], x, bottom + 6);
      } else if (n % 30 === 0 && !narrow) {
        ctx.fillStyle = r.textDim;
        ctx.fillText(ltrNumbers(deg(n)), x, bottom + 6);
      }
    }
    // the bodies in the window: the Sun, the Moon, the planets; the chosen one last, named
    const taken: Box[] = [];
    const bounds = { x: L, y: top, w: R - L, h: bottom - top };
    const inView = figure.bodies.filter((b) => Math.abs(rel(b.azDeg)) <= view.half);
    const order = [...inView.filter((b) => b.id !== figure.target), target];
    for (const b of order) {
      const x = X(b.azDeg);
      const y = Y(b.altDeg);
      if (y > bottom + 4 || y < top - 4) continue;
      const below = b.altDeg < 0;
      ctx.globalAlpha = (progress < 1 ? progress : 1) * (below ? 0.45 : 1);
      if (b.id === 'sun') drawSun(ctx, x, y, 7);
      else {
        ctx.fillStyle =
          b.id === 'moon'
            ? r.text
            : b.id === figure.target
              ? r.input
              : (BODY_PALETTE[b.id]?.bright ?? r.text);
        ctx.beginPath();
        ctx.arc(x, y, b.id === figure.target ? 5 : b.id === 'moon' ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const name = ltrNumbers(
        b.id === figure.target ? `${planetName} ${deg(b.altDeg)}` : t(`lab.body.${b.id}`),
      );
      const tw = ctx.measureText(name).width + 4;
      const box = placeLabel({ x, y }, tw, 14, bounds, taken);
      if (box) {
        ctx.fillStyle = b.id === figure.target ? r.input : r.textDim;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, box.x + 2, box.y + 7);
      }
      taken.push({ x: x - 6, y: y - 6, w: 12, h: 12 });
    }
    ctx.globalAlpha = progress < 1 ? progress : 1;
    // the horizon's name, under the line at the left
    ctx.fillStyle = r.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t('lab.fig.horizon'), L + 2, horizonY + 3);
    ctx.globalAlpha = 1;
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
    untrack(() => scene?.redraw());
  });
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={t('lab.fig.dusk-hint')}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="hz-canvas"></canvas>
  {/snippet}
</FigureFrame>

<style>
  .hz-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

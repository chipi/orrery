<!--
  FigureRenderer — renderer for FigureSpec (S2a #509).
  Routes every figure kind to its canvas (the curve too, since 2026-12-08: CurveCanvas); only the
  unknown-kind fallback is drawn here, in SVG. Curve, force diagram and Δv budget load with the
  page; the other canvases load on first use (Lab plan step 5).
  The honesty line (fidelity · module + assumptions) is always visible in every path.

  Props:
    figure      — FigureSpec from a FormulaResult
    t           — i18n resolver injected by the Lab route (paraglide-free here
                  because the Lab message keys don't exist yet at S2a)
    ariaLabelKey — optional; resolved via t(); falls back to an honest default

  Design tokens: UXS-015 §"The figure language" + docs/prototypes/lab/focus.html
-->
<script lang="ts">
  import type { FieldSpec, FigureSpec } from '$lib/physics/spec';
  import type { RefCaseId } from '$lib/physics/reference-cases';
  import DvWaterfallCanvas from './DvWaterfallCanvas.svelte';
  import ForceDiagramCanvas from './ForceDiagramCanvas.svelte';
  import CurveCanvas from './CurveCanvas.svelte';
  // The first goal's figures (curve, force diagram, Δv budget) ship with the page; every other
  // canvas loads when a card first shows it, which keeps /lab's own JS inside its budget.
  import { fidelityLabel, GOLD, GRID, GRID_STEP } from './figure-style';
  // Every figure kind has its own canvas; this file routes to it and keeps the honest SVG
  // fallback for a kind it does not know (an older or newer document).

  type Props = {
    figure: FigureSpec;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    /** Writes a Card input (the force-diagram's drag handle); absent = read-only, e.g. the Ask transcript. */
    onInput?: (key: string, value: number | string) => void;
    /** Inputs fed by a wire, which a figure handle must not override. */
    lockedKeys?: string[];
    /** The host shows the assumptions itself (Card row, Ask rows); converted figures then drop the footer copy. */
    hideAssumptions?: boolean;
    /** A flown mission drawn beside the result (dv-waterfall: its burn ledger). */
    referenceCase?: RefCaseId;
    /** false: leave out a curve's own flown cases (they belong to another world). */
    flownCases?: false;
    /** The Card's input fields (a curve's dragged point reads its bounds and step). */
    fields?: FieldSpec[];
  };
  let {
    figure,
    t,
    ariaLabelKey,
    onInput,
    lockedKeys,
    hideAssumptions = false,
    referenceCase,
    flownCases,
    fields,
  }: Props = $props();

  // ─── Layout constants ───────────────────────────────────────────────────────
  const W = 480;
  const H = 320;
  const PAD = { top: 24, right: 16, bottom: 40, left: 52 };

  // ─── Honesty line ───────────────────────────────────────────────────────────
  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}`,
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );

  const ariaLabel = $derived(ariaLabelKey ? t(ariaLabelKey) : `Physics figure · ${provenanceText}`);
</script>

{#if figure.kind === 'transfer-ellipse'}
  {#await import('./TransferEllipseCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'moon-phase'}
  {#await import('./MoonPhaseCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} />
  {/await}
{:else if figure.kind === 'dv-waterfall'}
  <DvWaterfallCanvas {figure} {t} {ariaLabelKey} {hideAssumptions} {referenceCase} />
{:else if figure.kind === 'force-diagram'}
  <ForceDiagramCanvas {figure} {t} {ariaLabelKey} {onInput} {lockedKeys} {hideAssumptions} />
{:else if figure.kind === 'orbit'}
  {#await import('./OrbitDiagramCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} {fields} />
  {/await}
{:else if figure.kind === 'ground-track' && figure.track}
  {#await import('./TrackMapCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'ground-track'}
  <!-- an older document: the earlier sketch -->
  {#await import('./GroundTrackCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'free-return'}
  {#await import('./FreeReturnCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'horizon-view'}
  {#await import('./HorizonCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'sky-chart' && figure.planetXY}
  {#await import('./ElongationCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} />
  {/await}
{:else if figure.kind === 'sky-chart'}
  <!-- an older document without the planets' positions: the dome sketch -->
  {#await import('./SkyChartCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'entry-corridor' && figure.paths}
  {#await import('./CorridorCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} />
  {/await}
{:else if figure.kind === 'entry-corridor'}
  <!-- an older document without the paths: the earlier sketch -->
  {#await import('./EntryCorridorCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'porkchop'}
  {#await import('./PorkchopCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'cislunar-eci'}
  {#await import('./CislunarEciCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if (figure.kind === 'ascent-trajectory' && figure.states) || figure.kind === 'guidance-timeline'}
  {#await import('./AscentStripCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'ascent-trajectory'}
  <!-- an older document without the flight against time: the downrange × altitude sketch -->
  {#await import('./AscentTrajectoryCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'descent-guidance' && figure.samples[0]?.tS !== undefined}
  {#await import('./DescentCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'descent-guidance'}
  <!-- an older document: the earlier sketch -->
  {#await import('./DescentGuidanceCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'entry-steering' && figure.trajectory[0]?.tS !== undefined}
  {#await import('./SteerCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} />
  {/await}
{:else if figure.kind === 'entry-steering'}
  <!-- an older document: the earlier sketch -->
  {#await import('./EntrySteeringCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'entry-range' && figure.reference}
  {#await import('./RangeCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} />
  {/await}
{:else if figure.kind === 'entry-range'}
  <!-- an older document: the earlier sketch -->
  {#await import('./EntryRangeCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'launch-window'}
  {#await import('./LaunchWindowCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else if figure.kind === 'assist-turn' && figure.helioIn}
  {#await import('./FlybyCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} {onInput} {lockedKeys} />
  {/await}
{:else if figure.kind === 'assist-turn'}
  <!-- an older document without the computed flyby: the vector sketch -->
  {#await import('./AssistTurnCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} />
  {/await}
{:else if figure.kind === 'curve'}
  <CurveCanvas
    figure={flownCases === false ? { ...figure, refs: undefined } : figure}
    {t}
    {ariaLabelKey}
    {hideAssumptions}
    {onInput}
    {lockedKeys}
    {fields}
  />
{:else if figure.kind === 'assist-staircase'}
  {#await import('./AssistStaircaseCanvas.svelte')}
    <div class="figure-loading" aria-hidden="true"></div>
  {:then { default: Fig }}
    <Fig {figure} {t} {ariaLabelKey} {hideAssumptions} />
  {/await}
{:else}
  <svg
    role="img"
    aria-label={ariaLabel}
    viewBox="0 0 {W} {H}"
    width="100%"
    class="figure-root"
    xmlns="http://www.w3.org/2000/svg"
  >
    <!-- Lab-bench background: graph paper (minor + major grid) + a soft radial
       bench-glow (center feels lit) + a vignette (edges fall off). Operator-
       approved 2026-08-29 — "makes you think lab, not void-black". -->
    <defs>
      <radialGradient id="fig-bg" cx="40%" cy="34%" r="95%">
        <stop offset="0%" stop-color="#0b0f1c" />
        <stop offset="52%" stop-color="#070810" />
        <stop offset="100%" stop-color="#030307" />
      </radialGradient>
      <radialGradient id="fig-benchglow" cx="42%" cy="40%" r="55%">
        <!-- a3-keep: Lab figure art, palette review at the end -->
        <stop offset="0%" stop-color="rgba(136,159,231,0.06)" />
        <stop offset="100%" stop-color="rgba(136,159,231,0)" />
      </radialGradient>
      <radialGradient id="fig-vignette" cx="50%" cy="46%" r="72%">
        <stop offset="60%" stop-color="rgba(0,0,0,0)" />
        <stop offset="100%" stop-color="rgba(0,0,0,0.42)" />
      </radialGradient>
      <pattern id="fig-grid-minor" width="8" height="8" patternUnits="userSpaceOnUse">
        <!-- a3-keep: Lab figure art, palette review at the end -->
        <path d="M8 0H0V8" fill="none" stroke="rgba(136,159,231,0.032)" stroke-width="1" />
      </pattern>
      <pattern
        id="fig-grid"
        x="0"
        y="0"
        width={GRID_STEP}
        height={GRID_STEP}
        patternUnits="userSpaceOnUse"
      >
        <line x1="0" y1="0" x2={GRID_STEP} y2="0" stroke={GRID} stroke-width="1" />
        <line x1="0" y1="0" x2="0" y2={GRID_STEP} stroke={GRID} stroke-width="1" />
      </pattern>
      <!-- Curve chrome (v0.9 lift): a soft glow for data strokes/marks + a fade for the
         area under the curve, so a plotted line reads as lit signal, not a flat stroke. -->
      <filter id="fig-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <linearGradient id="fig-area" x1="0" y1="0" x2="0" y2="1">
        <!-- a3-keep: Lab figure art, palette review at the end -->
        <stop offset="0%" stop-color="rgba(136,159,231,0.22)" />
        <stop offset="100%" stop-color="rgba(136,159,231,0)" />
      </linearGradient>
    </defs>
    <rect width={W} height={H} fill="url(#fig-bg)" />
    <rect width={W} height={H} fill="url(#fig-benchglow)" />
    <rect width={W} height={H} fill="url(#fig-grid-minor)" />
    <rect width={W} height={H} fill="url(#fig-grid)" />

    <!-- Unknown-kind fallback: honest, never throws -->
    <rect
      x={PAD.left}
      y={PAD.top}
      width={W - PAD.left - PAD.right}
      height={H - PAD.top - 28}
      fill="rgba(255,255,255,0.03)"
      stroke={GOLD}
      stroke-width="1"
      stroke-dasharray="4 4"
    />
    <text x={W / 2} y={H / 2 - 10} class="fallback-label" text-anchor="middle">
      {t('lab.figure.unsupported')}
    </text>
    <text x={W / 2} y={H / 2 + 10} class="fallback-prov" text-anchor="middle">
      {provenanceText}
    </text>

    <!-- Vignette overlay — darkens the edges to focus the figure; drawn above the
       plot but below the honesty text so the trust line stays crisp. -->
    <rect width={W} height={H} fill="url(#fig-vignette)" pointer-events="none" />

    <!-- Honesty line — always visible, always at the bottom -->
    <text x={8} y={H - 16} class="honesty-prov">{provenanceText}</text>
    {#if assumptionsText}
      <text x={8} y={H - 6} class="honesty-assumptions" style="max-width:{W - 16}px">
        {assumptionsText}
      </text>
    {/if}
  </svg>
{/if}

<style>
  /* the space a lazily loaded figure takes while its canvas arrives, so the card does not jump */
  .figure-loading {
    min-height: 280px;
    background: #04040c; /* a3-keep: Lab figure ground */
  }
  .figure-root {
    display: block;
    background: #04040c;
    font-family: 'Space Mono', monospace;
  }

  .fallback-label {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 14px;
    fill: #ffc850;
    letter-spacing: 2px;
  }

  .fallback-prov {
    font-family: 'Space Mono', monospace;
    font-size: var(--size-label);
    fill: rgba(255, 200, 80, 0.6);
  }

  /* Honesty line — always rendered, 8px Space Mono, matches ImageCredit convention */
  .honesty-prov {
    font-family: 'Space Mono', monospace;
    font-size: var(--size-label);
    fill: rgba(136, 159, 231, 0.5); /* a3-keep: Lab figure art, palette review at the end */
    letter-spacing: 0.5px;
  }

  .honesty-assumptions {
    font-family: 'Space Mono', monospace;
    font-size: var(--size-label);
    fill: rgba(255, 200, 80, 0.4);
    letter-spacing: 0.3px;
  }
</style>

<!--
  FigureFrame — the one container for a converted Lab figure (v0.9.13 Phase 1): a title row (what
  you are looking at), the plot (a canvas, sized by this box's width x `aspect`), an optional
  readout strip, and the honesty footer (fidelity · module + assumptions) as DOM text at the 11 px
  floor. Moving the footer out of the bitmap is what stops the plot and its trust line colliding.

  The canvas sits inside role="img" (an image's descendants are presentational), so interactive
  overlays (a drag handle) go in the separate `overlay` snippet, a sibling over the plot.
  No aria-live here: the Card announces results once.
  Titles, readouts and the footer inherit `dir` and mirror in RTL; the plot itself stays LTR.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  type Readout = { label: string; value: string };
  type Props = {
    title: string;
    ariaLabel: string;
    provenance: string;
    assumptions?: string;
    readouts?: Readout[];
    hint?: string;
    /** width / height of the plot box */
    aspect?: number;
    plot: Snippet;
    overlay?: Snippet;
  };
  let {
    title,
    ariaLabel,
    provenance,
    assumptions = '',
    readouts = [],
    hint = '',
    aspect = 4 / 3,
    plot,
    overlay,
  }: Props = $props();
</script>

<figure class="ff">
  <figcaption class="ff__title">{title}</figcaption>
  <div class="ff__plot" style:aspect-ratio={aspect}>
    <div class="ff__img" role="img" aria-label={ariaLabel}>
      {@render plot()}
    </div>
    {#if overlay}{@render overlay()}{/if}
  </div>
  {#if readouts.length > 0}
    <dl class="ff__readouts">
      {#each readouts as r, i (i)}
        <div class="ff__readout">
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      {/each}
    </dl>
  {/if}
  {#if hint}<p class="ff__hint">{hint}</p>{/if}
  <p class="ff__foot">
    <span class="ff__prov">{provenance}</span>
    {#if assumptions}<span class="ff__assume">{assumptions}</span>{/if}
  </p>
</figure>

<style>
  .ff {
    margin: 0;
    display: flex;
    flex-direction: column;
    background: #04040c; /* a3-keep: Lab figure ground, palette review at the end */
    color: var(--color-text-label);
    font-family: var(--font-mono);
  }
  .ff__title {
    padding: 0.5rem 0.65rem 0.35rem;
    font-size: var(--size-label);
    letter-spacing: 0.04em;
    color: var(--color-text-label);
    text-align: start;
  }
  .ff__plot {
    position: relative;
    width: 100%;
    direction: ltr; /* the chart is not mirrored; the overlay shares its coordinate space */
    /* The lit bench ground and the edge vignette are static CSS gradients (the compositor holds
       them), not per-frame canvas fills: a drag redraws only the arrows and labels. */
    background: radial-gradient(
      ellipse 75% 75% at 46% 44%,
      #0b0f1c 0%,
      #070810 55%,
      #030307 100%
    ); /* a3-keep: Lab figure ground, palette review at the end */
  }
  .ff__plot::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(
      ellipse 78% 78% at 50% 50%,
      transparent 58%,
      rgba(0, 0, 0, 0.42) 100%
    );
  }
  .ff__img {
    position: absolute;
    inset: 0;
  }
  .ff__img :global(canvas) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .ff__readouts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0;
    padding: 0.4rem 0.65rem 0;
  }
  .ff__readout {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }
  .ff__readout dt {
    font-size: var(--size-label);
    color: var(--color-text-label);
  }
  .ff__readout dd {
    margin: 0;
    font-size: var(--size-body);
    color: rgba(232, 236, 248, 0.95);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .ff__hint {
    margin: 0;
    padding: 0.35rem 0.65rem 0;
    font-size: var(--size-label);
    color: var(--color-text-label);
  }
  .ff__foot {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    margin: 0;
    padding: 0.45rem 0.65rem 0.55rem;
    font-size: var(--size-label);
    line-height: 1.35;
    text-align: start;
  }
  .ff__prov {
    color: rgba(136, 159, 231, 0.85); /* a3-keep: the register colour, text >= 0.58 alpha */
  }
  .ff__assume {
    color: var(--color-text-label);
    overflow-wrap: anywhere;
  }
</style>

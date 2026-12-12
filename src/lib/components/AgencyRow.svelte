<script lang="ts">
  /**
   * AgencyRow — the shared top-row treatment for every detail panel
   * (missions, fleet, station modules, surface sites, explore iconic).
   * Renders the agency badge + a slot for the trailing chips (status,
   * quality, regime…). Canonical styling lifted from MissionPanel so all
   * panels read identically. Badge text is the agency only — callers drop
   * any nation/extra prefix before passing it in.
   */
  import AgencyBadge from './AgencyBadge.svelte';
  import type { Snippet } from 'svelte';

  interface Props {
    agency: string | null | undefined;
    /** Badge background. Defaults to the agency's brand colour. */
    color?: string | null;
    /** Trailing chips: <span class="status …">, <span class="quality">, <RegimeChip /> … */
    children?: Snippet;
  }

  let { agency, color = null, children }: Props = $props();
</script>

<div class="agency-row">
  {#if agency}<AgencyBadge {agency} {color} />{/if}
  {@render children?.()}
</div>

<style>
  .agency-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-bottom: 8px;
  }
  /* The slotted chips take the badge's Space Mono pill treatment (AgencyBadge `md`). */
  .agency-row :global(.status),
  .agency-row :global(.quality) {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    font-weight: 700;
    padding: 3px 8px;
    border-radius: 3px;
  }
  /* width + style only — leave border-color to each panel's .status-* /
     inline tone so their overrides (lower specificity) still win. */
  .agency-row :global(.status) {
    border-width: 1px;
    border-style: solid;
  }
  /* PLANNED shares ACTIVE's blue; the dashed outline tells them apart. */
  .agency-row :global(.status-planned) {
    border-style: dashed;
  }
</style>

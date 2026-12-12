<script lang="ts">
  import Chip from '$lib/components/Chip.svelte';
  import ExploreScalePicker from '$lib/components/ExploreScalePicker.svelte';
  import LevelContextCard from '$lib/components/LevelContextCard.svelte';
  import ResetViewButton from '$lib/components/ResetViewButton.svelte';
  import type { ShellId } from '$lib/explore/scale-shell-controller';
  import * as m from '$lib/paraglide/messages';
  import { cue } from '$lib/sensory/feedback';

  let {
    atSolar,
    back,
    showPicker,
    activeShell,
    pickerDisabled,
    onJump,
    resetEnabled,
    onReset,
    onLevelMore,
    width = $bindable(0),
  }: {
    atSolar: boolean;
    back: { run: () => void; label: string } | null;
    showPicker: boolean;
    activeShell: ShellId;
    pickerDisabled: boolean;
    onJump: (shell: ShellId) => void;
    /** Drawn at the seven outer scales, disabled while there is nothing to reset. At the solar
     *  system the HUD row's RESET VIEW is the one Reset, so the navigator draws none. */
    resetEnabled: boolean;
    onReset: () => void;
    /** Read more at the foot of the picker's ladder: open the level card's side panel. */
    onLevelMore: () => void;
    /** The row's measured width: at the solar system the HUD row starts right of it. */
    width?: number;
  } = $props();
</script>

<nav class="scale-nav" bind:clientWidth={width} aria-label={m.explore_location_aria()}>
  {#if back}
    <Chip
      kind="action"
      onclick={() => {
        cue('select');
        back.run();
      }}
      aria-label={back.label}
      title={back.label}
      data-testid="explore-scale-back"
    >
      {#snippet icon()}‹{/snippet}
    </Chip>
  {/if}

  {#if showPicker}
    <ExploreScalePicker
      {activeShell}
      disabled={pickerDisabled}
      compact={atSolar}
      onJump={(shell) => {
        cue('select');
        onJump(shell);
      }}
    >
      {#snippet footer(close: () => void)}<LevelContextCard
          shell={activeShell}
          variant="summary"
          onMore={() => {
            cue('select');
            close();
            onLevelMore();
          }}
        />{/snippet}
    </ExploreScalePicker>
    {#if !atSolar}
      <ResetViewButton
        onclick={onReset}
        disabled={!resetEnabled}
        data-testid="explore-scale-reset"
      />
    {/if}
  {/if}
</nav>

<style>
  /* #45 top scale-navigator — one row under the nav: back · scale chip · reset (always
     drawn at the seven outer scales, disabled while there is nothing to reset, so the row never
     shifts; the solar system's Reset is the HUD row's, UXD-021).
     Flush LEFT at every scale (operator 2026-11-25, F1: one fixed place). At the solar system
     the HUD row (2D / RESET VIEW + layer chips) starts right of it (HudControls clearLeftPx).
     `top: 8px` lines it up with the mobile control row (.hud-top-mobile, top nav+8)
     so they share a baseline. */
  .scale-nav {
    position: absolute;
    top: 8px;
    left: 8px;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: calc(100vw - 16px);
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  /* While the scale ladder is open it sits above the INDEX rail (z 45), which otherwise covers
     it and swallows the clicks; closed, the row stays under the panels (z 30) so it never
     covers a panel's bar at the solar scale. */
  .scale-nav:has(:global(.scale-picker [aria-expanded='true'])) {
    z-index: 46;
  }
  /* The zoom hint ("through the 8 scales") read through and beside the open ladder on a phone,
     and peeked out behind the level panel: either one open is that hint answered, so it steps
     aside until they close. */
  :global(html:has(.scale-nav .scale-picker [aria-expanded='true']) [data-testid='explore-hint']),
  :global(html:has([data-testid='explore-level-card']) [data-testid='explore-hint']) {
    visibility: hidden;
  }
  /* Landscape phone: the left-edge pull tabs sit near the back button;
     the row starts past them. */
  @media ((hover: none) or (pointer: coarse)) and (max-height: 520px) {
    .scale-nav {
      left: 40px;
    }
  }
</style>

<!-- Reset view: the one button for every "put the camera back" site (E8). On touch it is a ↺ icon
     (the label is its name and tooltip): the word, ZURÜCKSETZEN in German, pushed the phone's
     scene row onto a second line (operator 2026-12-07: one row on every screen). -->
<script lang="ts">
  import * as m from '$lib/paraglide/messages';
  import Chip from './Chip.svelte';

  let { ...rest }: { [key: string]: unknown } = $props();
</script>

<Chip
  kind="action"
  class="ui-chip--wrap reset-view"
  aria-label={m.ui_reset_view()}
  title={m.ui_reset_view()}
  {...rest}
>
  <span class="reset-word">{m.ui_reset_view()}</span>
  <svg class="reset-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path
      d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
    />
    <path
      d="M3.6 2.2v3.2h3.2"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</Chip>

<style>
  .reset-icon {
    display: none;
  }
  @media (hover: none), (pointer: coarse) {
    .reset-word {
      display: none;
    }
    .reset-icon {
      display: block;
    }
  }
</style>

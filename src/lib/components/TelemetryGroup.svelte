<!--
  One group of the /fly telemetry column (TelemetryConsole): a header line, a chip after it when
  given, then the group's strips and rows.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { heading, chip, children }: { heading: string; chip?: Snippet; children: Snippet } =
    $props();
</script>

<section class="group">
  <header class="ghead">{heading}{@render chip?.()}</header>
  {@render children()}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .ghead {
    display: flex;
    align-items: baseline;
    font-size: 12px;
    letter-spacing: 2px;
    color: #cfe0f2;
  }
</style>

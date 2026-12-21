<!--
  The /fly telemetry column's frame (the launch console's look, LaunchTelemetry): no panel, no rail,
  a soft dark halo; a title, then groups. The descent and arrival acts lay their strips out in it.
  Each group is a <section> with a <header class="ghead"> (TelemetryGroup).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, testid, children }: { title: string; testid?: string; children: Snippet } = $props();
</script>

<div class="console" data-testid={testid}>
  <div class="console-title">{title}</div>
  {@render children()}
</div>

<style>
  .console {
    display: flex;
    flex-direction: column;
    gap: 11px;
    width: 250px;
    padding: 2px 0 2px 14px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    color: #eaf3ff;
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
  }
  .console-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 15px;
    letter-spacing: 2px;
    color: var(--color-state);
    padding-bottom: 8px;
    border-bottom: 1px solid color-mix(in srgb, var(--color-state) 20%, transparent);
  }
</style>

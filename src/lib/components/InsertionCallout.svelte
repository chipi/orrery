<!--
  The orbit-insertion callout (RFC-034 §12): an orbiter's capture burn at arrival, top centre, in
  amber, pulsing while the engine fires. The cruise's insertion beat and the arrival act (RFC-044
  step 6) both show it. `status` is the line under the name; a snippet adds a chip after it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    tag,
    label,
    status,
    firing = false,
    top = 74,
    after,
  }: {
    tag: string;
    label: string;
    status: string;
    firing?: boolean;
    /** Distance from the top of the viewport (px): an act with a clock there sets it lower. */
    top?: number;
    after?: Snippet;
  } = $props();
</script>

<div class="oi-callout" class:firing data-testid="oi-callout" style="top:{top}px">
  <div class="oi-tag">{tag}</div>
  <div class="oi-label">{label}</div>
  <div class="oi-status">{status}{@render after?.()}</div>
</div>

<style>
  .oi-callout {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    z-index: 60;
    text-align: center;
    padding: 8px 20px;
    border: 1px solid rgba(255, 190, 74, 0.45);
    border-radius: 6px;
    background: rgba(20, 12, 4, 0.6);
    backdrop-filter: blur(6px);
    pointer-events: none;
    transition: opacity 0.3s ease;
  }
  .oi-callout.firing {
    border-color: rgba(255, 190, 74, 0.9);
    box-shadow: 0 0 24px rgba(255, 160, 40, 0.4);
    animation: oi-pulse 1.1s ease-in-out infinite;
  }
  @keyframes oi-pulse {
    0%,
    100% {
      box-shadow: 0 0 18px rgba(255, 160, 40, 0.3);
    }
    50% {
      box-shadow: 0 0 30px rgba(255, 180, 60, 0.55);
    }
  }
  .oi-tag {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 22px;
    letter-spacing: 4px;
    color: #ffcf6a;
    line-height: 1;
  }
  .oi-label {
    font-size: 11px;
    letter-spacing: 2px;
    color: #ffe0b0;
    margin-top: 3px;
  }
  .oi-status {
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: #ffbe7a;
    margin-top: 3px;
  }
</style>

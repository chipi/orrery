<!--
  A film's subtitle on /fly: the lower third, kept when the HUD is hidden. A bold label line over
  the note. The cruise's flyby beats and the arrival act (RFC-044 step 6) both speak through it.
-->
<script lang="ts">
  let { label = null, note }: { label?: string | null; note: string } = $props();
</script>

<p class="beat-caption" data-testid="fly-beat-caption">
  {#if label}<b>{label}</b>{/if}
  {note}
</p>

<style>
  .beat-caption {
    position: fixed;
    left: 50%;
    /* Above the phone tabs where /fly sets it (fly/+page.svelte, --fly-caption-bottom). */
    bottom: var(--fly-caption-bottom, 96px);
    transform: translateX(-50%);
    width: min(560px, calc(100vw - 32px));
    margin: 0;
    padding: 6px 12px;
    border-radius: 6px;
    background: rgba(3, 8, 18, 0.55);
    font-size: 13px;
    line-height: 1.45;
    text-align: center;
    color: rgba(234, 250, 255, 0.88);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
    pointer-events: none;
    z-index: 200;
    animation: beat-in 1.2s ease both;
  }
  .beat-caption b {
    display: block;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 2px;
    color: #d8f59a;
  }
  @keyframes beat-in {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .beat-caption {
      animation: none;
    }
  }
</style>

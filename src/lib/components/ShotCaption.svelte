<script lang="ts">
  import { captionTagLabel, type ShotCaption } from '$lib/fly/shot-captions';

  let { caption }: { caption: ShotCaption | null } = $props();
</script>

{#if caption}
  <span class="shot-caption" data-testid="shot-caption" data-tag={caption.tag}
    ><b>{captionTagLabel(caption.tag)}</b> {caption.text()}</span
  >
{/if}

<style>
  .shot-caption {
    max-width: min(560px, calc(100vw - 32px));
    padding: 3px 8px;
    border-radius: 6px;
    /* Over a bright sky the text needs its own ground, as the phone HUD chips have. */
    background: rgba(3, 8, 18, 0.55);
    font-size: 10px;
    letter-spacing: 1px;
    line-height: 1.4;
    text-align: center;
    color: rgba(234, 250, 255, 0.78);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
  }
  b {
    font-weight: 600;
    letter-spacing: 2px;
    color: #ffcf6a;
  }
  .shot-caption[data-tag='after'] b {
    color: #9fd4ff;
  }
</style>

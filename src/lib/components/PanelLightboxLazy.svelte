<!--
  PanelLightbox, loaded when it first opens. Every detail panel carries a lightbox, so importing it
  directly put its 3.6 KB in the first load of each page with a panel (/explore among them); the
  overlay only matters once an image is tapped. Same props as PanelLightbox.
-->
<script lang="ts">
  import type { Component } from 'svelte';

  type Props = { src: string | null; images?: readonly string[]; onClose: () => void };
  let props: Props = $props();

  let Lightbox = $state<Component<Props> | null>(null);
  $effect(() => {
    if (props.src && !Lightbox)
      void import('./PanelLightbox.svelte').then((m) => (Lightbox = m.default));
  });
</script>

{#if Lightbox}<Lightbox {...props} />{/if}

<!-- The drawing inside ScaleGlyphIcon: the route's RouteGlyph or the scale level's ScaleGlyph.
     Its own module so the nav loads the drawings on demand instead of with every page (see
     glyph-icon-body.ts). -->
<svelte:options namespace="svg" />

<script lang="ts">
  import ScaleGlyph from './ScaleGlyph.svelte';
  import RouteGlyph, { ROUTE_GLYPHS } from './RouteGlyph.svelte';

  let { glyph, idSuffix }: { glyph: string; idSuffix: string } = $props();
</script>

{#if ROUTE_GLYPHS.has(glyph)}<RouteGlyph {glyph} variant="hub" />{:else}<ScaleGlyph
    {glyph}
    {idSuffix}
  />{/if}

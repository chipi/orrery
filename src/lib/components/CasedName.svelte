<!--
  CasedName — a name set in the capitals-only display face (Bebas Neue) that keeps the lowercase
  of a mixed-case name readable: "SPHEREx" would otherwise read "SPHEREX". The lowercase runs get
  `.lc`, which the caller sizes (`.page-title .lc` in page-shell.css). Same split as the cards
  (`$lib/cards/card-title`).
-->
<script lang="ts">
  import { titleRuns } from '$lib/cards/card-title';

  let { text }: { text: string } = $props();
</script>

{#each titleRuns(text) as run, i (i)}{#if run.lower}<span class="lc">{run.text}</span
    >{:else}{run.text}{/if}{/each}

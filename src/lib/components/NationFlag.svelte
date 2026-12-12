<!--
  A nation's flag in a circle, where the Nations legend drew a solid colour dot (operator
  2026-12-07). Drawn here, simplified to read at 12–20 px: national flags are public domain, and
  as inline SVG they are not image assets (no provenance row, nothing fetched). Keys are the
  legend's (`nation-palette.ts` NATION_COLORS); an unknown key falls back to the colour dot.
  USSR/Russia is one legend key (one programme lineage): it draws today's Russian tricolour.
  Decorative: the name beside it is the accessible text.
-->
<script lang="ts" module>
  export const FLAG_NATIONS = new Set([
    'USA',
    'USSR/Russia',
    'Europe',
    'China',
    'India',
    'Japan',
    'UAE',
    'Israel',
    'New Zealand',
    'South Korea',
    'North Korea',
    'Iran',
    'Australia',
    'Brazil',
  ]);
</script>

<script lang="ts">
  let {
    nation,
    size = 14,
    fallback = '#888',
    dim = false,
  }: { nation: string; size?: number; fallback?: string; dim?: boolean } = $props();
  const uid = $props.id();
  const clip = `flag-${uid}`;
  const star = (cx: number, cy: number, r: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.42 : r;
      pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
    }
    return pts.join(' ');
  };
</script>

{#snippet unionJack()}
  <rect x="0" y="0" width="10" height="10" fill="#012169" />
  <path d="M0 0 L10 10 M10 0 L0 10" stroke="#fff" stroke-width="2" />
  <path d="M0 0 L10 10 M10 0 L0 10" stroke="#C8102E" stroke-width="0.8" />
  <path d="M5 0 V10 M0 5 H10" stroke="#fff" stroke-width="3" />
  <path d="M5 0 V10 M0 5 H10" stroke="#C8102E" stroke-width="1.6" />
{/snippet}

<svg
  class="nation-flag"
  class:dim
  viewBox="0 0 20 20"
  width={size}
  height={size}
  aria-hidden="true"
  focusable="false"
>
  <defs><clipPath id={clip}><circle cx="10" cy="10" r="10" /></clipPath></defs>
  <g clip-path="url(#{clip})">
    {#if nation === 'USA'}
      <rect width="20" height="20" fill="#fff" />
      {#each [0, 2, 4, 6, 8, 10, 12, 14, 16, 18] as y (y)}
        {#if y % 4 === 0}<rect x="0" {y} width="20" height="1.6" fill="#B22234" />{/if}
      {/each}
      {#each [0, 3.1, 6.2, 9.3, 12.4, 15.5, 18.6] as y (y)}
        <rect x="0" {y} width="20" height="1.55" fill="#B22234" />
      {/each}
      <rect x="0" y="0" width="10" height="10.8" fill="#3C3B6E" />
      {#each [2, 5, 8] as x (x)}
        {#each [2.2, 5.2, 8.2] as y (y)}<circle cx={x} cy={y} r="0.6" fill="#fff" />{/each}
      {/each}
    {:else if nation === 'USSR/Russia'}
      <rect y="0" width="20" height="6.7" fill="#fff" />
      <rect y="6.7" width="20" height="6.7" fill="#0039A6" />
      <rect y="13.3" width="20" height="6.7" fill="#D52B1E" />
    {:else if nation === 'Europe'}
      <rect width="20" height="20" fill="#003399" />
      {#each Array.from({ length: 12 }, (_, i) => i) as i (i)}
        <polygon
          points={star(
            10 + 6 * Math.cos((i * Math.PI) / 6),
            10 + 6 * Math.sin((i * Math.PI) / 6),
            1.1,
          )}
          fill="#FFCC00"
        />
      {/each}
    {:else if nation === 'China'}
      <rect width="20" height="20" fill="#DE2910" />
      <polygon points={star(6, 7, 3.4)} fill="#FFDE00" />
      <polygon points={star(11, 3.4, 0.9)} fill="#FFDE00" />
      <polygon points={star(12.6, 5.8, 0.9)} fill="#FFDE00" />
      <polygon points={star(12.6, 8.8, 0.9)} fill="#FFDE00" />
      <polygon points={star(11, 11, 0.9)} fill="#FFDE00" />
    {:else if nation === 'India'}
      <rect y="0" width="20" height="6.7" fill="#FF9933" />
      <rect y="6.7" width="20" height="6.7" fill="#fff" />
      <rect y="13.3" width="20" height="6.7" fill="#138808" />
      <circle cx="10" cy="10" r="2.4" fill="none" stroke="#000080" stroke-width="0.6" />
      <circle cx="10" cy="10" r="0.6" fill="#000080" />
    {:else if nation === 'Japan'}
      <rect width="20" height="20" fill="#fff" />
      <circle cx="10" cy="10" r="5.2" fill="#BC002D" />
    {:else if nation === 'UAE'}
      <rect y="0" width="20" height="6.7" fill="#00732F" />
      <rect y="6.7" width="20" height="6.7" fill="#fff" />
      <rect y="13.3" width="20" height="6.7" fill="#000" />
      <rect x="0" y="0" width="6" height="20" fill="#FF0000" />
    {:else if nation === 'Israel'}
      <rect width="20" height="20" fill="#fff" />
      <rect y="3" width="20" height="2.2" fill="#0038B8" />
      <rect y="14.8" width="20" height="2.2" fill="#0038B8" />
      <path
        d="M10 6.6 L13 11.8 L7 11.8Z M10 13.4 L7 8.2 L13 8.2Z"
        fill="none"
        stroke="#0038B8"
        stroke-width="0.8"
      />
    {:else if nation === 'New Zealand'}
      <rect width="20" height="20" fill="#012169" />
      {@render unionJack()}
      {#each [[15, 5, 1.3], [12.5, 10, 1.3], [17, 9, 1.1], [15, 15.5, 1.5]] as [x, y, r] (`${x},${y}`)}
        <polygon points={star(x, y, r + 0.4)} fill="#fff" />
        <polygon points={star(x, y, r)} fill="#C8102E" />
      {/each}
    {:else if nation === 'South Korea'}
      <rect width="20" height="20" fill="#fff" />
      <path d="M5.2 10 A4.8 4.8 0 0 1 14.8 10Z" fill="#CD2E3A" />
      <path d="M5.2 10 A4.8 4.8 0 0 0 14.8 10Z" fill="#0047A0" />
      <path d="M5.2 10 A2.4 2.4 0 0 0 10 10 A2.4 2.4 0 0 1 14.8 10" fill="#CD2E3A" />
      <path d="M5.2 10 A2.4 2.4 0 0 0 10 10Z" fill="#CD2E3A" />
      <path d="M10 10 A2.4 2.4 0 0 0 14.8 10Z" fill="#0047A0" />
      {#each [[3, 3], [17, 3], [3, 17], [17, 17]] as [x, y] (`${x},${y}`)}
        <rect x={x - 1.6} y={y - 1.2} width="3.2" height="2.4" fill="#000" opacity="0.85" />
      {/each}
    {:else if nation === 'North Korea'}
      <rect width="20" height="20" fill="#024FA2" />
      <rect y="4.4" width="20" height="11.2" fill="#fff" />
      <rect y="5.2" width="20" height="9.6" fill="#ED1C27" />
      <circle cx="7.4" cy="10" r="3.2" fill="#fff" />
      <polygon points={star(7.4, 10, 2.9)} fill="#ED1C27" />
    {:else if nation === 'Iran'}
      <rect y="0" width="20" height="6.7" fill="#239F40" />
      <rect y="6.7" width="20" height="6.7" fill="#fff" />
      <rect y="13.3" width="20" height="6.7" fill="#DA0000" />
      <circle cx="10" cy="10" r="1.8" fill="none" stroke="#DA0000" stroke-width="0.7" />
    {:else if nation === 'Australia'}
      <rect width="20" height="20" fill="#012169" />
      {@render unionJack()}
      <polygon points={star(5, 15.2, 2)} fill="#fff" />
      {#each [[15, 4, 1.1], [12.4, 9.6, 1.1], [17.4, 8.8, 1.1], [15, 16, 1.3]] as [x, y, r] (`${x},${y}`)}
        <polygon points={star(x, y, r)} fill="#fff" />
      {/each}
    {:else if nation === 'Brazil'}
      <rect width="20" height="20" fill="#009C3B" />
      <polygon points="10,2.5 18.5,10 10,17.5 1.5,10" fill="#FFDF00" />
      <circle cx="10" cy="10" r="4" fill="#002776" />
      <path d="M6.2 9.2 Q10 8 13.9 10.6" fill="none" stroke="#fff" stroke-width="0.7" />
    {:else}
      <rect width="20" height="20" fill={fallback} />
    {/if}
  </g>
  <circle cx="10" cy="10" r="9.6" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="0.8" />
</svg>

<style>
  .nation-flag {
    flex: none;
    display: block;
    border-radius: 50%;
  }
  .nation-flag.dim {
    opacity: 0.45;
    filter: saturate(0.6);
  }
</style>

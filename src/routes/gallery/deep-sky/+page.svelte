<script lang="ts">
  // DEEP-SKY — the universe's greatest hits, from the great observatories.
  // A single filterable stream of publicly-licensed telescope imagery. Each
  // tile opens a lightbox with the full-resolution view, caption, and credit.
  import { base } from '$app/paths';
  import { metaDescription } from '$lib/seo';
  import { localHref } from '$lib/locale';
  import AgencyBadge from '$lib/components/AgencyBadge.svelte';
  import Chip from '$lib/components/Chip.svelte';
  import ChipGroup from '$lib/components/ChipGroup.svelte';
  import { localizeHref } from '$lib/paraglide/runtime';
  import { assetOrigin } from '$lib/asset-url';
  import * as m from '$lib/paraglide/messages';
  import type { DeepSkyImage } from '$lib/deep-sky';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();

  // Designations placed in the /explore sky (Slice 4) — gates the "Show in the
  // sky" CTA so only immersible objects link across.
  let skyDesignations = $derived(new Set(data.skyDesignations ?? []));

  // Group each image for the filter bar. Space telescopes get their own chip;
  // the interplanetary observatories (Voyager/Cassini/New Horizons/Juno/SDO)
  // collapse under one "Spacecraft" chip.
  const GROUP: Record<string, string> = {
    JWST: 'JWST',
    Hubble: 'Hubble',
    Chandra: 'Chandra',
    Spitzer: 'Spitzer',
    ESA: 'ESA',
    Voyager: 'Spacecraft',
    Cassini: 'Spacecraft',
    'New Horizons': 'Spacecraft',
    Juno: 'Spacecraft',
    SDO: 'Spacecraft',
  };
  const groupOf = (t: string) => GROUP[t] ?? 'Other';

  const CHIP_ORDER = ['All', 'JWST', 'Hubble', 'Chandra', 'Spitzer', 'ESA', 'Spacecraft'];
  const counts = $derived.by(() => {
    const c: Record<string, number> = { All: data.images.length };
    for (const img of data.images) c[groupOf(img.telescope)] = (c[groupOf(img.telescope)] ?? 0) + 1;
    return c;
  });

  let filter = $state('All');
  // The observatory chips sit in a FILTERS panel, closed by default, as on /missions and
  // /programs: always open they took 3 rows (144 px) of a phone above the first image.
  let filtersOpen = $state(false);
  // The chips are keys; two of them are words, not observatory names, and are translated.
  const chipLabel = (chip: string): string =>
    chip === 'All'
      ? m.deepsky_filter_all()
      : chip === 'Spacecraft'
        ? m.deepsky_filter_spacecraft()
        : chip;

  // Spread similar images out: distribute each telescope's frames evenly across
  // the stream (by fractional position within its group) so we don't get a
  // block of Hubble then a block of JWST.
  function interleave(list: DeepSkyImage[]): DeepSkyImage[] {
    const groups = new Map<string, DeepSkyImage[]>();
    for (const x of list) {
      const g = groups.get(x.telescope) ?? groups.set(x.telescope, []).get(x.telescope)!;
      g.push(x);
    }
    const withPos: Array<[number, DeepSkyImage]> = [];
    for (const arr of groups.values())
      arr.forEach((x, i) => withPos.push([(i + 0.5) / arr.length, x]));
    return withPos.sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  }

  // Feature tiles (2×2) — square-ish showpieces that earn the extra real estate.
  const FEATURE = new Set([
    'jwst-cartwheel',
    'hst-whirlpool',
    'jwst-rho-ophiuchi',
    'hst-cosmic-reef',
    'jwst-stephans',
    'hst-westerlund2',
    'jwst-casa',
    'hst-antennae',
  ]);
  // Stable per-key hash (FNV-1a) → an irregular but deterministic 0–99. Drives
  // the size sprinkle so it survives SSR/hydration and never shifts on reload,
  // yet reads as random (no periodic rhythm).
  function keyHash(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 100;
  }
  // Brick span. Curated showpieces are always 2×2 (keeps the top of the wall
  // fixed). Everything else gets a size by aspect + hash so feature/wide/tall
  // tiles are scattered through the *whole* stream — no long runs of uniform
  // 1×1s, no repeating pattern. Spans stay aspect-appropriate to limit cropping.
  function span(img: DeepSkyImage): string {
    if (FEATURE.has(img.key)) return 'feature';
    const r = img.w / img.h;
    const h = keyHash(img.key);
    if (r >= 2.1) return 'wide'; // panoramas must run wide
    if (r <= 0.6) return 'tall'; // very tall must run tall
    if (r >= 1.35) {
      // landscape
      if (r <= 1.7 && h < 22) return 'feature';
      if (h < 62) return 'wide';
      return '';
    }
    if (r <= 0.85) {
      // portrait
      if (h < 46) return 'tall';
      return '';
    }
    // square-ish — the richest pool for variety
    if (h < 18) return 'feature';
    if (h < 34) return 'tall';
    if (h < 50) return 'wide';
    return '';
  }

  const shown = $derived(
    interleave(
      filter === 'All' ? data.images : data.images.filter((i) => groupOf(i.telescope) === filter),
    ),
  );

  // Lightbox state — index into the *currently shown* list.
  let openIndex = $state<number | null>(null);
  const current = $derived(openIndex === null ? null : (shown[openIndex] ?? null));

  function open(i: number) {
    openIndex = i;
  }
  function close() {
    openIndex = null;
  }
  function step(delta: number) {
    if (openIndex === null) return;
    openIndex = (openIndex + delta + shown.length) % shown.length;
  }
  function onKey(e: KeyboardEvent) {
    if (openIndex === null) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  }
</script>

<svelte:window onkeydown={onKey} />

<svelte:head>
  <title>{m.deepsky_name()} · {m.layout_footer_gallery()} · Orrery</title>
  <meta name="description" content={metaDescription(m.deepsky_meta_description())} />
</svelte:head>

<article class="gallery entity-browse-page page-shell page-shell--wide" data-route-ready="true">
  <header>
    <nav class="crumb page-crumb">
      <a href="{base}{localizeHref('/gallery')}">{m.layout_footer_gallery()}</a><span class="sep"
        >›</span
      ><span>{m.deepsky_name()}</span>
    </nav>
    <h1 class="page-title">{m.deepsky_h1()}</h1>
    <p class="lede page-lead">{m.deepsky_lede({ count: data.images.length })}</p>
  </header>

  <div class="filters-bar">
    <Chip
      kind="action"
      class="filters-strip"
      aria-expanded={filtersOpen}
      aria-controls="deepsky-filters"
      onclick={() => (filtersOpen = !filtersOpen)}
    >
      {m.filters_eyebrow()}
      {#if filter !== 'All'}
        <span class="filters-count count-fraction" aria-hidden="true"
          >{shown.length} / {data.images.length}</span
        >
        <span class="filters-count-sr"
          >{m.filters_count_of({ shown: shown.length, total: data.images.length })}</span
        >
      {:else}
        <span class="filters-count count-total-only">{data.images.length}</span>
      {/if}
      <span class="filters-chevron" aria-hidden="true">{filtersOpen ? '▾' : '▸'}</span>
    </Chip>
  </div>

  {#if filtersOpen}
    <div class="filters" id="deepsky-filters">
      <ChipGroup role="radiogroup" class="filter-group" label={m.deepsky_filter_observatory()}>
        <span class="filter-label">{m.fleet_cat_observatory()}</span>
        {#each CHIP_ORDER as chip (chip)}
          {#if counts[chip]}
            <Chip
              kind="choice"
              active={filter === chip}
              count={counts[chip]}
              onclick={() => (filter = chip)}
            >
              {chipLabel(chip)}
            </Chip>
          {/if}
        {/each}
      </ChipGroup>
    </div>
  {/if}

  <div class="masonry">
    {#each shown as img, i (img.key)}
      <figure class="tile {span(img)}">
        <button
          type="button"
          onclick={() => open(i)}
          aria-label={m.deepsky_view_aria({ title: img.title, caption: img.caption || img.type })}
        >
          <img
            src="{assetOrigin}/images/deep-sky/{img.key}.thumb.jpg"
            alt="{img.title} — {img.subject}"
            width={img.w}
            height={img.h}
            loading="lazy"
          />
          <span class="t-cap">
            <span class="t-title">{img.title}</span>
            <span class="t-scope">
              {img.telescope}
              {#if img.agency}<AgencyBadge agency={img.agency} size="sm" />{/if}
            </span>
            {#if img.designation}<span class="t-desig">{img.designation}</span>{/if}
          </span>
        </button>
      </figure>
    {/each}
  </div>

  <footer class="page-note">
    <p>
      <strong>{m.deepsky_footer_obs_title()}</strong>
      {m.deepsky_footer_obs_body()}
    </p>
    <p>
      <strong>{m.deepsky_footer_lic_title()}</strong>
      {m.deepsky_footer_lic_body()}
    </p>
  </footer>
</article>

{#if current}
  <div class="lightbox" role="dialog" aria-modal="true" aria-label={current.title} tabindex="-1">
    <!-- Full-area backdrop; a real <button> so click-to-close is keyboard-accessible. -->
    <button class="lb-backdrop" onclick={close} aria-label={m.deepsky_close()}></button>
    <Chip
      kind="action"
      class="lb-close ui-chip--close"
      onclick={close}
      aria-label={m.deepsky_close()}>×</Chip
    >
    <button class="lb-nav lb-prev" onclick={() => step(-1)} aria-label={m.deepsky_prev()}>‹</button>
    <figure class="lb-figure">
      <img src="{assetOrigin}/images/deep-sky/{current.key}.jpg" alt={current.title} />
      <figcaption>
        <div class="lb-scope">
          <span class="lb-obs">{current.fullscope}</span>
          {#if current.agency}<AgencyBadge agency={current.agency} />{/if}
        </div>
        <h2>{current.title}</h2>
        {#if current.designation}
          <div class="lb-desig">
            {current.designation}{#if current.constellation && current.constellation !== '—'}<span
                class="lb-desig-sep">·</span
              >{current.constellation}{/if}
          </div>
        {/if}
        {#if current.caption}<p class="lb-caption">{current.caption}</p>{/if}
        <dl class="lb-facts">
          <div>
            <dt>{m.deepsky_fact_object()}</dt>
            <dd>{current.type}</dd>
          </div>
          {#if current.constellation && current.constellation !== '—'}
            <div>
              <dt>{m.explore_ds_constellation()}</dt>
              <dd>{current.constellation}</dd>
            </div>
          {/if}
          {#if current.distance}
            <div>
              <dt>{m.explore_ds_distance()}</dt>
              <dd>{current.distance}</dd>
            </div>
          {/if}
          {#if current.taken}
            <div>
              <dt>{m.deepsky_fact_captured()}</dt>
              <dd>{current.taken}</dd>
            </div>
          {/if}
          {#if current.instrument}
            <div>
              <dt>{m.deepsky_fact_instrument()}</dt>
              <dd>{current.instrument}</dd>
            </div>
          {/if}
        </dl>
        <p class="lb-meta">
          <span class="lb-credit">{current.credit}</span>
          <a class="lb-src" href={current.source} target="_blank" rel="noopener noreferrer"
            >{current.licence} · {m.link_source()}</a
          >
        </p>
        {#if current.designation && skyDesignations.has(current.designation)}
          <a
            class="lb-sky"
            href={localHref(`/explore?deepsky=${encodeURIComponent(current.designation)}`)}
          >
            {m.deepsky_show_in_sky()}
          </a>
        {/if}
      </figcaption>
    </figure>
    <button class="lb-nav lb-next" onclick={() => step(1)} aria-label={m.deepsky_next()}>›</button>
  </div>
{/if}

<style>
  header {
    margin-bottom: 26px;
  }
  .crumb a {
    text-decoration: underline;
  }
  .crumb .sep {
    margin: 0 8px;
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    /* Left-aligned under the page title (UXD-012 page shell). */
    justify-content: flex-start;
    gap: 10px;
    margin: 0 0 30px;
    max-width: 900px;
  }

  /* Brick mosaic — a dense spanning grid. Feature tiles (2×2) and panorama /
     tall tiles vary the size + rhythm; grid-auto-flow:dense back-fills the gaps
     the big tiles leave, so the wall reads as an interesting, spread-out mosaic
     rather than a uniform ledger. Cells crop (object-fit:cover) but spans are
     matched to each frame's aspect, so the crop is slight; the lightbox shows
     the full uncropped frame. */
  .masonry {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    grid-auto-rows: 230px;
    grid-auto-flow: dense;
    gap: 12px;
  }
  .tile {
    margin: 0;
    grid-column: span 1;
    grid-row: span 1;
    min-width: 0;
  }
  .tile.feature {
    grid-column: span 2;
    grid-row: span 2;
  }
  .tile.wide {
    grid-column: span 2;
  }
  .tile.tall {
    grid-row: span 2;
  }
  .tile button {
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 6px;
    overflow: hidden;
    background: #05060d;
    cursor: pointer;
    position: relative;
    transition:
      border-color 0.2s,
      transform 0.2s;
  }
  .tile button:hover {
    border-color: rgba(127, 176, 224, 0.55);
    transform: translateY(-2px);
    z-index: 2;
  }
  .tile img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .tile .t-cap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 3px 7px;
    padding: 24px 12px 9px;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.88), rgba(0, 0, 0, 0));
    opacity: 0;
    transition: opacity 0.2s;
    text-align: left;
  }
  .tile button:hover .t-cap,
  .tile button:focus-visible .t-cap {
    opacity: 1;
  }
  .t-title {
    font-family: var(--font-display);
    font-size: 15px;
    letter-spacing: 0.5px;
    color: #fff;
    line-height: 1.1;
  }
  /* Matches /fly's .opening-agency: Space Mono, uppercase, wide tracking. */
  /* The telescope and its agency badge wrap inside a narrow tile: on one nowrap line "HUBBLE ·
     NASA / ESA" ran past a phone tile's edge (2026-12-10). */
  .t-scope {
    display: inline-flex;
    flex-wrap: wrap;
    max-inline-size: 100%;
    align-items: center;
    gap: 4px 6px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2.5px;
    text-transform: uppercase;
    color: #9fc4ea;
  }
  .t-scope::before {
    content: '·';
    margin-right: 2px;
    letter-spacing: 0;
    color: var(--color-text-label);
  }
  .t-desig {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--color-text-label);
  }
  .t-desig::before {
    content: '·';
    margin-right: 5px;
    color: var(--color-text-label);
  }

  /* Lightbox */
  .lightbox {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px;
    background: rgba(2, 4, 10, 0.92);
    backdrop-filter: blur(6px);
  }
  .lb-backdrop {
    position: absolute;
    inset: 0;
    z-index: 0;
    background: none;
    border: 0;
    padding: 0;
    cursor: default;
  }
  .lb-figure {
    position: relative;
    z-index: 1;
    margin: 0;
    /* G6 (UXD-009): the image takes the height the caption stack leaves, so the facts, the
       credit and the button always show. The 200px floor stops a short window (a phone in
       landscape) from shrinking the picture to nothing: there the figure scrolls instead. */
    display: grid;
    grid-template-rows: minmax(200px, 1fr) auto;
    justify-items: center;
    max-width: min(1200px, 92vw);
    max-height: calc(100svh - 80px);
    overflow: hidden auto;
  }
  .lb-figure > img {
    min-height: 0;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    border-radius: 4px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
  }
  .lb-figure figcaption {
    text-align: center;
    margin-top: 12px;
    max-width: 680px;
  }
  /* a2-keep: lightbox figure title, not a page section heading */
  .lb-figure h2 {
    font-family: var(--font-display);
    font-size: 26px;
    letter-spacing: 2px;
    margin: 0 0 6px;
    color: #fff;
  }
  .lb-scope {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin-bottom: 10px;
  }
  .lb-obs {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #e9c46a;
  }
  .lb-desig {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #9fc4ea;
    margin: -2px 0 12px;
  }
  .lb-desig-sep {
    margin: 0 8px;
    color: var(--color-text-label);
  }
  .lb-caption {
    font-family: var(--font-reading);
    font-style: italic; /* a1-keep: caption */
    font-size: var(--size-caption);
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.82);
    margin: 0 0 10px;
  }
  .lb-facts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px 22px;
    margin: 0 0 10px;
    padding: 10px 0;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  }
  .lb-facts div {
    text-align: center;
  }
  .lb-facts dt {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--color-text-label);
    margin-bottom: 3px;
  }
  .lb-facts dd {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.9);
    margin: 0;
  }
  .lb-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px 16px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: var(--color-text-label);
  }
  .lb-scope {
    color: #9fc4ea;
  }
  .lb-src {
    color: rgba(255, 255, 255, 0.7);
    text-decoration: none;
  }
  .lb-src:hover {
    color: #fff;
    text-decoration: underline;
  }
  .lb-sky {
    display: inline-block;
    margin-top: 0.6rem;
    padding: 0.45rem 0.85rem;
    border-radius: 6px;
    background: linear-gradient(135deg, var(--color-accent), var(--color-accent-hover));
    color: var(--color-bg);
    font-weight: 700;
    font-size: 0.85rem;
    text-decoration: none;
  }
  .lb-sky:hover {
    filter: brightness(1.08);
  }
  :global(.lb-close) {
    position: fixed;
    top: 18px;
    right: 22px;
    z-index: 2;
  }
  .lb-nav {
    position: fixed;
    top: 50%;
    z-index: 2;
    transform: translateY(-50%);
    font-size: 44px;
    line-height: 1;
    color: rgba(255, 255, 255, 0.7);
    background: none;
    border: none;
    cursor: pointer;
    padding: 12px;
  }
  .lb-nav:hover {
    color: #fff;
  }
  .lb-prev {
    left: 12px;
  }
  .lb-next {
    right: 12px;
  }

  @media (max-width: 1200px) {
    .masonry {
      grid-template-columns: repeat(3, 1fr);
      grid-auto-rows: 210px;
    }
  }
  @media (max-width: 800px) {
    .masonry {
      grid-template-columns: repeat(2, 1fr);
      grid-auto-rows: 190px;
      gap: 10px;
    }
    /* On two columns a 2×2 feature would swallow the whole row — keep the
       size variety but cap features to a wide 2×1 band instead. */
    .tile.feature {
      grid-row: span 1;
    }
  }
  @media (max-width: 480px) {
    .masonry {
      grid-auto-rows: 150px;
    }
    .lightbox {
      padding: 16px;
    }
    .lb-nav {
      font-size: 32px;
    }
  }
</style>

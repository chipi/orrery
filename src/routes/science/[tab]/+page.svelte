<!--
  /science/[tab] — tab landing page.

  The right rail (in /science/+layout.svelte) lists every section in
  this tab and persists across the section reading view, so this page
  can focus on the editorial 101 lead-in. A "pick a section to begin"
  hint anchors the eye to the rail when there's no further content.
-->
<script lang="ts">
  import { base } from '$app/paths';
  import { localHref } from '$lib/locale';
  import { assetOrigin } from '$lib/asset-url';
  import * as m from '$lib/paraglide/messages';
  import { scienceTabLabel, scienceTabTitle } from '$lib/science-tab-label';
  import { seoDescription, seoPageTitle } from '$lib/seo';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  let { data }: Props = $props();

  const tabLabel = scienceTabLabel;
  let pageTitleText = $derived(
    seoPageTitle(data.intro?.seo_title, `${scienceTabTitle(data.tab)} · ${m.science_page_title()}`),
  );

  // Tabs whose covers were re-done in the flat-family style ship as raster
  // webp under /images/science-covers-v2/; the rest keep their original
  // hand-authored SVG cover. Mirrors scripts/build-original-work.mjs.
  const COVER_V2 = new Set([
    'history',
    'mission-phases',
    'propulsion',
    'space-stations',
    'observation',
    'life-in-space',
  ]);
  function coverSrc(tab: string): string {
    return COVER_V2.has(tab)
      ? `${assetOrigin}/images/science-covers-v2/_cover-${tab}.webp`
      : `${base}/diagrams/science/_cover-${tab}.svg`;
  }
</script>

<svelte:head>
  <title>{pageTitleText}</title>
  {#if data.intro}
    <meta
      name="description"
      content={seoDescription(
        data.intro.seo_description,
        `${data.intro.headline} ${data.intro.paragraphs[0] ?? ''}`,
      )}
    />
  {/if}
</svelte:head>

<nav class="crumb page-crumb">
  <a href={localHref(`/science`)}>{m.science_heading()}</a>
  <span class="sep">›</span>
  <span>{tabLabel(data.tab)}</span>
</nav>

<header class="tab-hero">
  <h1 class="page-title">{tabLabel(data.tab)}</h1>
</header>

<figure class="tab-cover">
  <img src={coverSrc(data.tab)} alt="" loading="lazy" decoding="async" />
</figure>

{#if data.intro}
  <section class="tab-intro" aria-label={m.science_focused_101_tab_aria()}>
    <p class="badge">{m.science_101_badge()}</p>
    <p class="headline">{data.intro.headline}</p>
    {#each data.intro.paragraphs as para (para)}
      <p>{para}</p>
    {/each}
  </section>
{/if}

<p class="hint">{m.science_pick_section()}</p>

<style>
  .crumb {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: var(--color-text-label);
    margin-bottom: 12px;
  }
  .crumb a {
    color: rgba(255, 255, 255, 0.7);
    text-decoration: none;
  }
  .crumb a:hover {
    color: var(--color-accent);
  }
  .sep {
    margin: 0 8px;
    opacity: 0.6;
  }
  .tab-hero {
    margin-bottom: 16px;
  }
  .tab-cover {
    margin: 0 0 24px;
    padding: 0;
    text-align: center;
  }
  .tab-cover img {
    max-width: 100%;
    height: auto;
    max-height: 260px;
    opacity: 0.95;
  }
  /* a2-keep: the boxed 101 intro card with its own tiers, not the page lead */
  .tab-intro {
    margin: 0 0 24px;
    padding: 18px 20px;
    background: color-mix(in srgb, var(--color-accent) 5%, transparent);
    border-left: 3px solid var(--color-accent-strong);
    border-radius: 4px;
  }
  .tab-intro .badge {
    font-family: var(--font-display);
    font-size: var(--size-label);
    letter-spacing: 3px;
    text-transform: uppercase;
    color: var(--color-accent);
    margin: 0 0 10px;
  }
  .tab-intro .headline {
    font-size: var(--size-lead);
    color: rgba(255, 255, 255, 0.95);
    margin: 0 0 14px;
  }
  .tab-intro p:not(.badge):not(.headline) {
    font-size: var(--size-lead);
    line-height: 1.7;
    color: rgba(255, 255, 255, 0.85);
    margin: 0 0 12px;
  }
  .tab-intro p:not(.badge):not(.headline):last-child {
    margin-bottom: 0;
  }
  .hint {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 1px;
    color: var(--color-text-label);
    margin: 8px 0 0;
  }
  @media (max-width: 768px) {
    .hint {
      display: none;
    }
  }
</style>

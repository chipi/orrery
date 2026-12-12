<!--
  /science/[tab]/[section] — full reading view of one section.

  Renders headline + intro + body + (optional) formula + (optional)
  diagram + see-in-app cross-links + learn-more tiered links. KaTeX
  is server-rendered at build (ADR-034); the formulaHtml prop is
  plain HTML, no client-side math library.
-->
<script lang="ts">
  import { responsive } from '$lib/responsive-image.svelte';
  import { localHref } from '$lib/locale';
  import { parseInline } from '$lib/science-inline';
  import { IMAGE_SIZES } from '$lib/image-sizes';
  import { onMount } from 'svelte';
  import { base } from '$app/paths';
  import { assetUrl } from '$lib/asset-url';
  import * as m from '$lib/paraglide/messages';
  import { scienceTabLabel, scienceTabTitle } from '$lib/science-tab-label';
  import JsonLd from '$lib/components/JsonLd.svelte';
  import { article, breadcrumbList, absoluteUrl } from '$lib/json-ld';
  import { canonicalUrl, pageTitle, seoDescription, seoPageTitle } from '$lib/seo';
  import { ogTitle } from '$lib/social-meta';
  import { getLocale } from '$lib/paraglide/runtime';
  import ObservatoryShowcase from '$lib/components/ObservatoryShowcase.svelte';
  import MuseumsForObject from '$lib/components/MuseumsForObject.svelte';
  import ObservatoriesForArticle from '$lib/components/ObservatoriesForArticle.svelte';
  import { page } from '$app/state';
  import { track, arrivedFromRoute, trackScienceToApp, once } from '$lib/analytics';
  import { readDepthPct } from '$lib/read-depth';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  let { data }: Props = $props();

  let section = $derived(data.section);
  let jsonLd = $derived.by(() => {
    const loc = getLocale();
    const url = canonicalUrl(`/science/${section.tab}/${section.id}`, loc);
    return [
      article({
        headline: section.title,
        description: section.intro_sentence,
        url,
        inLanguage: loc,
        image: section.diagram ? absoluteUrl(`/diagrams/science/${section.diagram}`) : undefined,
      }),
      breadcrumbList([
        { name: ogTitle(m.science_page_title()), url: canonicalUrl('/science', loc) },
        { name: scienceTabTitle(section.tab), url: canonicalUrl(`/science/${section.tab}`, loc) },
        { name: section.title, url },
      ]),
    ];
  });

  // Umami custom event: which sections out of 85 earn the read.
  // Standard pageview already fires per URL; this carries structured
  // tab + section props that are easier to aggregate in the dashboard.
  onMount(() => {
    // `source` is the route the visitor came FROM — the provenance that makes
    // "did exploring Mars lead to reading about it" answerable. Null on a cold
    // entry (search / direct link), which is itself the signal that this
    // section is an organic landing page rather than a journey destination.
    //
    // arrivedFromRoute(), NOT sourceRoute(): SvelteKit runs a page's onMount
    // BEFORE the layout's afterNavigate for that same navigation, so at this
    // instant the route-enter for this page has not fired yet. sourceRoute()
    // would be off by one and report the route before the one we just left.
    // Fires on load, so it waits for engagement (analytics.ts PASSIVE_EVENTS).
    track(
      'science-section-view',
      { tab: section.tab, section: section.id, source: arrivedFromRoute() },
      { passive: true },
    );
  });

  // Read-depth (#521): do visitors READ the article (science is the #2
  // acquisition vector) or bounce? An $effect (not onMount) so a client-side
  // [section]→[section] nav — which reuses this component instance — re-runs it:
  // the old listener tears down, a fresh one attaches, and the initial measure()
  // runs for the NEW section (short/fully-visible articles fire pct=100 that a
  // mount-only handler would miss). Dedup via the module-level once() keyed by
  // section.id → each threshold fires once per section per page-load.
  $effect(() => {
    const sec = section;
    if (typeof window === 'undefined') return;
    // /science scrolls inside .science-root (science/+layout.svelte), not the window:
    // measuring the window reported 100% on every visit (prod 2026-10-16).
    const scroller =
      document.querySelector<HTMLElement>('.science-root') ??
      (document.scrollingElement as HTMLElement | null);
    if (!scroller) return;
    // The first measure runs before any scroll — what is visible on load is not
    // engagement, so those thresholds wait for it (passive); scrolled ones count.
    const measure = (passive = false) => {
      const pct = readDepthPct(scroller);
      for (const t of [25, 50, 75, 100]) {
        if (pct >= t)
          once(`read-depth:${sec.id}:${t}`, () =>
            track('science-read-depth', { tab: sec.tab, section: sec.id, pct: t }, { passive }),
          );
      }
    };
    const onScroll = () => measure();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    measure(true);
    return () => scroller.removeEventListener('scroll', onScroll);
  });
  // The space-photography section embeds the ObservatoryShowcase strip
  // (one hero image per observatory in /fleet, deep-link into each
  // fleet panel). Other sections render the standard body only.
  let showObservatoryShowcase = $derived(
    section.tab === 'observation' && section.id === 'space-photography',
  );

  const tabLabel = scienceTabLabel;
  let pageTitleText = $derived(
    seoPageTitle(section.seo_title, pageTitle(section.title, ogTitle(m.science_page_title()))),
  );
</script>

<svelte:head>
  <title>{pageTitleText}</title>
  <meta
    name="description"
    content={seoDescription(section.seo_description, section.intro_sentence)}
  />
</svelte:head>
<JsonLd data={jsonLd} />

<article class="reading">
  <nav class="crumb page-crumb">
    <a href={localHref(`/science`)}>{m.science_heading()}</a>
    <span class="sep">›</span>
    <a href={localHref(`/science/${section.tab}`)}>{tabLabel(section.tab)}</a>
    <span class="sep">›</span>
    <span>{section.title}</span>
  </nav>

  <header>
    <h1 class="page-title">{section.title}</h1>
    <p class="lede page-lead">{section.intro_sentence}</p>
  </header>

  {#if section.diagram}
    <figure class="hero-diagram">
      <img
        {...responsive(`${base}/diagrams/science/${section.diagram}`, IMAGE_SIZES.column)}
        alt={section.diagram_caption ?? ''}
        loading="lazy"
        decoding="async"
      />
      {#if section.diagram_caption}
        <figcaption>{section.diagram_caption}</figcaption>
      {/if}
    </figure>
  {/if}

  {#if section.narrative_101 && section.narrative_101.length > 0}
    <section class="narrative-101" aria-label={m.science_focused_101_aria()}>
      <p class="badge">{m.science_101_badge()}</p>
      {#each section.narrative_101 as para, i (para)}
        <p>
          {#each parseInline(para, data.termLinks[`narrative_101.${i}`]) as seg, k (k)}{#if seg.kind === 'link'}<a
                href={seg.href}>{seg.text}</a
              >{:else if seg.kind === 'term'}<a class="term" href={seg.href}>{seg.text}</a
              >{:else}{seg.value}{/if}{/each}
        </p>
      {/each}
    </section>
  {/if}

  {#if data.formulaHtml}
    <figure class="formula">
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- KaTeX server-rendered HTML, ADR-034 -->
      {@html data.formulaHtml}
      {#if section.formula_caption}
        <figcaption>{section.formula_caption}</figcaption>
      {/if}
    </figure>
  {/if}

  <div class="body">
    {#each section.body_paragraphs as para, i (para)}
      <p>
        {#each parseInline(para, data.termLinks[`body_paragraphs.${i}`]) as seg, k (k)}{#if seg.kind === 'link'}<a
              href={seg.href}>{seg.text}</a
            >{:else if seg.kind === 'term'}<a class="term" href={seg.href}>{seg.text}</a
            >{:else}{seg.value}{/if}{/each}
      </p>
    {/each}
  </div>

  {#if section.photo}
    <figure class="section-photo">
      <img
        src={assetUrl(section.photo.src)}
        alt={section.photo.alt_key ?? ''}
        loading="lazy"
        decoding="async"
      />
      <figcaption>{section.photo.credit}</figcaption>
    </figure>
  {/if}

  {#if showObservatoryShowcase}
    <ObservatoryShowcase />
  {/if}

  {#if section.see_in_app && section.see_in_app.length > 0}
    <section class="see-in-app">
      <h2 class="page-section-label">{m.science_see_in_app()}</h2>
      <ul>
        {#each section.see_in_app as link (link.route + link.context_key)}
          <li>
            <!-- Learning → experimentation: the visitor is leaving explanatory
                 content for an interactive tool. The other half of the loop
                 that `science-section-view.source` opens. -->
            <a
              href={localHref(`${link.route}${link.query ?? ''}`)}
              onclick={() => trackScienceToApp(section.id, link.route)}>{link.route}</a
            >
            <span class="ctx">{link.context_key}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <MuseumsForObject objectRef="/science/{page.params.tab}/{section.id}" />
  <ObservatoriesForArticle articlePath="/science/{page.params.tab}/{section.id}" />

  {#if data.tryInLab.cards.length > 0 || data.tryInLab.goals.length > 0}
    <section class="try-in-lab">
      <h2 class="page-section-label">{m.science_try_in_lab()}</h2>
      <ul>
        {#each data.tryInLab.goals as goal (goal.id)}
          <!-- A goal is a whole notebook, a card one calculator: the goal says so, as the source
               tier does under Learn more. -->
          <li>
            <span class="tier">{m.lab_ui_goal()}</span>
            <a href={localHref(`/lab?goal=${goal.id}`)}>{goal.title}</a>
          </li>
        {/each}
        {#each data.tryInLab.cards as card (card.id)}
          <li>
            <span class="tier tier-blank" aria-hidden="true"></span>
            <a href={localHref(`/lab/${card.id}`)}>{card.title}</a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if section.links.length > 0}
    <section class="learn-more">
      <h2 class="page-section-label">{m.science_learn_more()}</h2>
      <ul>
        {#each section.links as link (link.u)}
          <li>
            <span class="tier tier-{link.t}" class:ui-chip-label={link.t === 'core'}>{link.t}</span>
            <a href={link.u} target="_blank" rel="noopener noreferrer external">{link.l}</a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</article>

<style>
  /* a2-keep: the reading measure inside the science host column */
  .reading {
    max-width: 720px;
  }
  .crumb {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: rgba(255, 255, 255, 0.6);
    margin-bottom: 12px;
  }
  /* Glossary term links (PRD-038 §5): the word keeps the body colour with a dotted underline,
     so it reads as "defined in the glossary", not as a link to another article. */
  .term {
    color: inherit;
    text-decoration: underline dotted;
    text-decoration-color: var(--color-accent-strong);
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
  }
  .term:hover,
  .term:focus-visible {
    color: var(--color-state);
    text-decoration-style: solid;
  }
  .crumb a {
    color: rgba(255, 255, 255, 0.7);
    text-decoration: underline;
  }
  .crumb a:hover {
    color: var(--color-accent);
  }
  .sep {
    margin: 0 8px;
    opacity: 0.6;
  }
  header {
    margin-bottom: 24px;
  }
  .hero-diagram {
    margin: 0 0 24px;
    padding: 24px 16px 16px;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 6px;
    text-align: center;
  }
  .hero-diagram img {
    max-width: 100%;
    height: auto;
    max-height: 320px;
    opacity: 0.95;
  }
  .section-photo {
    margin: 24px 0 32px;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 6px;
    overflow: hidden;
    background: rgba(0, 0, 0, 0.25);
  }
  .section-photo img {
    display: block;
    width: auto;
    max-width: 100%;
    height: auto;
    max-height: 540px;
    margin: 0 auto;
  }
  .section-photo figcaption {
    padding: 8px 12px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.2px;
    color: var(--color-text-label);
    background: rgba(255, 255, 255, 0.02);
    border-top: 1px solid rgba(255, 255, 255, 0.06);
  }
  .hero-diagram figcaption {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: var(--color-text-label);
    margin-top: 12px;
  }
  .narrative-101 {
    margin: 24px 0;
    padding: 18px 20px;
    background: color-mix(in srgb, var(--color-accent) 5%, transparent);
    border-left: 3px solid var(--color-accent-strong);
    border-radius: 4px;
  }
  .narrative-101 .badge {
    font-family: var(--font-display);
    font-size: var(--size-label);
    letter-spacing: 3px;
    text-transform: uppercase;
    color: var(--color-accent);
    margin: 0 0 10px;
  }
  .narrative-101 p:not(.badge) {
    font-family: var(--font-reading);
    font-size: 16px;
    line-height: 1.6;
    color: rgba(255, 255, 255, 0.88);
    margin: 0 0 12px;
  }
  .narrative-101 p:not(.badge):last-child {
    margin-bottom: 0;
  }
  .formula {
    margin: 24px 0;
    padding: 16px;
    background: color-mix(in srgb, var(--color-accent) 6%, transparent);
    border: 1px solid color-mix(in srgb, var(--color-accent) 20%, transparent);
    border-radius: 6px;
    text-align: center;
    overflow-x: auto;
  }
  .formula figcaption {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: var(--color-text-label);
    margin-top: 8px;
  }
  .body {
    font-family: var(--font-reading);
    font-size: 16px;
    line-height: 1.6;
    color: rgba(255, 255, 255, 0.85);
  }
  .body p {
    margin: 0 0 16px;
  }
  .see-in-app,
  .try-in-lab,
  .learn-more {
    margin-top: 32px;
    padding-top: 16px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }
  .see-in-app .page-section-label,
  .try-in-lab .page-section-label,
  .learn-more .page-section-label {
    margin: 0 0 12px;
  }
  .see-in-app ul,
  .try-in-lab ul,
  .learn-more ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .see-in-app li,
  .try-in-lab li,
  .learn-more li {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 13px;
  }
  .see-in-app a,
  .try-in-lab a,
  .learn-more a {
    color: var(--color-accent);
    text-decoration: underline;
  }
  .see-in-app a:hover,
  .try-in-lab a:hover,
  .learn-more a:hover {
    text-decoration: underline;
  }
  .ctx {
    color: var(--color-text-label);
    margin-left: 8px;
  }
  .tier {
    display: inline-block;
    width: 56px;
    padding: 2px 6px;
    margin-right: 8px;
    font-size: var(--size-label);
    letter-spacing: 1px;
    text-transform: uppercase;
    text-align: center;
  }
  /* A Lab card's row keeps the goal rows' indent: the tag's box, empty and unseen. */
  .tier.tier-blank {
    visibility: hidden;
  }
  .tier:not(.ui-chip-label) {
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 2px;
    color: rgba(255, 255, 255, 0.6);
  }
  .tier-intro {
    border-color: color-mix(in srgb, var(--color-accent) 50%, transparent);
    color: var(--color-state);
  }
  .tier-deep {
    border-color: rgba(255, 200, 80, 0.5);
    color: #ffc850;
  }
</style>

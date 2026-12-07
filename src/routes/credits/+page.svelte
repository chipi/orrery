<!--
  /credits — public bill of materials for every image and reused
  text fragment in Orrery (ADR-046 + ADR-047 Milestone D).

  Loads three manifests through `$lib/data`:
    static/data/source-logos.json     — source names + license summaries
    static/data/image-provenance.json — per-image TASL
    static/data/text-sources.json     — editorial text BoM

  Mobile-first, fully Paraglide-localised, runtime-only state (no
  localStorage / sessionStorage). The page is intentionally plain
  HTML — long lists, native scrolling, lazy-loaded thumbnails.
-->
<script lang="ts">
  import { metaDescription } from '$lib/seo';
  import { responsive } from '$lib/responsive-image.svelte';
  import { localHref } from '$lib/locale';
  import { IMAGE_SIZES } from '$lib/image-sizes';
  import { dataLoadFailed, get } from '$lib/data/core';

  // A " · " inside one string (an agency list, "spacecraft · instrument", the totals line) is glued to
  // both neighbours with no-break spaces: a wrapped line then never starts or ends with the dot.
  const glue = (s: string) => s.split(' · ').join('\u00a0·\u00a0');

  // Substitute a sentinel, not the rendered word: `.replace(word, link)` would
  // link the FIRST occurrence of that word in the sentence, which is correct in
  // en-US by luck and wrong the moment a translation uses it earlier.
  const PRIVACY_LINK_TOKEN = '\u0000privacy-link\u0000';
  import {
    getSourceLogos,
    getImageProvenanceManifest,
    getTextSources,
    getAudioSourceProvenanceManifest,
    getBadgeProvenance,
    getDataSources,
    type ImageProvenanceManifest,
    type SourceLogosManifest,
    type TextSourcesManifest,
    type AudioSourceProvenanceManifest,
    type BadgeProvenance,
    type DataSourcesManifest,
  } from '$lib/data';
  import {
    creditDisplayPath,
    groupBySource,
    pathToRouteKey,
    type CreditsGroup,
  } from '$lib/credits-grouping';
  import { assetOrigin, assetUrl } from '$lib/asset-url';
  import {
    getVideoManifest,
    posterUrlFor,
    type VideoProvenanceManifest,
  } from '$lib/video-provenance';
  import * as m from '$lib/paraglide/messages';
  import { getLocale } from '$lib/paraglide/runtime';
  import { licenseLabel } from '$lib/license-label';
  import { plural } from '$lib/plural';
  import ShowAll from '$lib/components/ShowAll.svelte';
  import { previewList } from '$lib/preview-list';
  import { scrollToHash } from '$lib/scroll-to-hash';
  import { tick } from 'svelte';

  // Every list shows its first PREVIEW rows and a "Show all N" chip ($lib/preview-list); source
  // headers stay open, so a contents link lands on its header with the first rows below it.
  let expanded = $state<Record<string, boolean>>({});
  const expand = (key: string) => (expanded = { ...expanded, [key]: true });

  // Counts in the locale's plural form (1 photo; sr 2–4 фотографије; ar dual …); the plain key is "other".
  const photosLabel = plural(m.credits_count_photos, {
    one: m.credits_count_photos_one,
    two: m.credits_count_photos_two,
    few: m.credits_count_photos_few,
    many: m.credits_count_photos_many,
  });
  const textsLabel = plural(m.credits_count_text, {
    one: m.credits_count_text_one,
    two: m.credits_count_text_two,
    few: m.credits_count_text_few,
    many: m.credits_count_text_many,
  });

  let logos = $state<SourceLogosManifest | null>(null);
  let provenance = $state<ImageProvenanceManifest | null>(null);
  let textSources = $state<TextSourcesManifest | null>(null);
  let audioProv = $state<AudioSourceProvenanceManifest | null>(null);
  let badgeProv = $state<BadgeProvenance[] | null>(null);
  let dataSources = $state<DataSourcesManifest | null>(null);
  let videoProv = $state<VideoProvenanceManifest | null>(null);
  let loaded = $state(false);

  // Credited images with no WebP ladder (hotspot tiles, textures, deep-sky JPEGs,
  // .1x1 crops) have a 192 px thumb in /credit-thumbs (scripts/vision/
  // build-credit-thumbs.mjs, #482) — without it a full scroll fetched ~300 MB.
  // Built through assetUrl: the mobile bundle prunes /credit-thumbs (6.9 MB) and
  // streams it like /images; on the web it resolves to the local path.
  let creditThumbs = $state<Set<string>>(new Set());
  $effect(() => {
    void get<string[]>('credit-thumbs.json')
      .then((list) => (creditThumbs = new Set(list)))
      .catch(dataLoadFailed);
  });
  function thumbAttrs(rowPath: string): { src?: string; srcset?: string; sizes?: string } {
    const path = creditDisplayPath(rowPath);
    if (creditThumbs.has(path))
      return { src: assetUrl(`/credit-thumbs${path.replace(/\.[^.]+$/, '.webp')}`) };
    return responsive(assetUrl(path), IMAGE_SIZES.creditThumb);
  }

  // Audio narration / tour-script attribution moved to /colophon (it's our
  // ORIGINAL content). /credits keeps only reused third-party material.
  $effect(() => {
    void Promise.all([
      getSourceLogos(getLocale()),
      getImageProvenanceManifest(),
      getTextSources(),
      getAudioSourceProvenanceManifest(),
      getBadgeProvenance(),
      getDataSources(getLocale()),
      getVideoManifest(),
    ])
      .then(([s, p, t, a, b, d, v]) => {
        logos = s;
        provenance = p;
        textSources = t;
        audioProv = a;
        badgeProv = b;
        dataSources = d;
        videoProv = v;
        loaded = true;
      })
      .catch(dataLoadFailed);
  });

  // The sources draw after the fetch above; the browser's load-time hash scroll found nothing.
  $effect(() => {
    if (loaded) void tick().then(scrollToHash);
  });

  // Our OWN assets are not third-party imagery and must not appear in the
  // third-party credits: self-made anatomy diagrams, everything on the colophon
  // page (including its 3D spaceship-model screenshots, /colophon/model-*.webp),
  // section covers, the app landing hero, and curated reference cards.
  const OWN_ASSET_SURFACES = new Set(['anatomy', 'colophon', 'science-covers-v2', 'rockets']);
  const isThirdParty = (e: { path: string }): boolean => {
    const surface = e.path?.split('/')[2] ?? '';
    return !OWN_ASSET_SURFACES.has(surface) && !e.path?.startsWith('/images/app-landing-hero');
  };

  let groups = $derived<CreditsGroup[]>(
    logos && provenance && textSources
      ? groupBySource(logos.sources, provenance.entries.filter(isThirdParty), textSources.entries)
      : [],
  );

  let totals = $derived({
    photos: groups.reduce((n, g) => n + g.bundles.length, 0),
    texts: textSources?.entries.length ?? 0,
    sources: groups.length,
  });

  // Insignia — every program / mission / fleet badge, credited here as well as
  // inline on /patches. Sorted by name; the display name drops the " insignia"
  // suffix fetch-badges appends to each provenance title.
  let badges = $derived(
    (badgeProv ?? [])
      .map((e) => ({ ...e, name: e.title.replace(/\s+insignia$/i, '') }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
  );

  function routeLabel(key: string): string {
    switch (key) {
      case 'missions':
        return m.credits_used_route_missions();
      case 'iss':
        return m.credits_used_route_iss();
      case 'moon':
        return m.credits_used_route_moon();
      case 'earth':
        return m.credits_used_route_earth();
      case 'mars':
        return m.credits_used_route_mars();
      case 'explore':
        return m.credits_used_route_explore();
      case 'rockets':
        return m.credits_used_route_rockets();
      case 'textures':
        return m.credits_used_route_textures();
      case 'lab':
        return m.credits_used_route_lab();
      case 'fleet':
        return m.credits_used_route_fleet();
      default:
        return key;
    }
  }

  function categoryLabel(c: string): string {
    switch (c) {
      case 'mission':
        return m.credits_category_mission();
      case 'planet':
        return m.credits_category_planet();
      case 'sun':
        return m.credits_category_sun();
      case 'small-body':
        return m.credits_category_small_body();
      case 'moon-site':
        return m.credits_category_moon_site();
      case 'earth-object':
        return m.credits_category_earth_object();
      case 'iss-module':
        return m.credits_category_iss_module();
      case 'rocket':
        return m.credits_category_rocket();
      case 'fleet':
        return m.credits_category_fleet();
      case 'ui':
        return m.credits_category_ui();
      case 'credits':
        return m.credits_category_credits();
      // The deep-level entity pages' text sources (0.9.9); labels shared with the library and Explore.
      case 'star':
        return m.library_category_star();
      case 'exoplanet':
        return m.science_tab_exoplanets_title();
      case 'black-hole':
        return m.star_index_black_holes();
      case 'deep-sky':
        return m.deepsky_name();
      case 'galaxy':
        return m.library_category_galaxy();
      case 'structure':
        return m.library_category_structure();
      default:
        return c;
    }
  }

  /** Distinct app-route labels covered by a bundle's stems, in stem-sort
   *  order. A single-stem bundle returns one route; a cross-route bundle
   *  (e.g. missions ∪ moon-sites) returns two. */
  function bundleRoutes(stems: string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of stems) {
      const r = pathToRouteKey(s);
      if (!seen.has(r)) {
        seen.add(r);
        out.push(r);
      }
    }
    return out;
  }

  /** Does this stem have aspect-ratio crop siblings emitted (e.g.
   *  `/images/missions/apollo11/01.{16x9,1x1,4x3,jpg}`)? Drives the
   *  `.*` glob suffix on the per-stem code path display. */
  function stemIsMultiVariant(stem: string, paths: string[]): boolean {
    let n = 0;
    for (const p of paths) {
      if (p.startsWith(stem + '.')) {
        n++;
        if (n > 1) return true;
      }
    }
    return false;
  }

  function relationshipLabel(r: string): string {
    switch (r) {
      case 'original':
        return m.credits_relationship_original();
      case 'paraphrased-from':
        return m.credits_relationship_paraphrased();
      case 'quoted-from':
        return m.credits_relationship_quoted();
      case 'translated-from':
        return m.credits_relationship_translated();
      case 'adapted-from':
        return m.credits_relationship_adapted();
      default:
        return r;
    }
  }
</script>

<svelte:head>
  <title>{m.credits_title()} — Orrery</title>
  <meta name="description" content={metaDescription(m.credits_intro_body_2())} />
</svelte:head>

<!-- The distinct licenses of a section as items with drawn separators (see .dots), not one
     " · "-joined string: a wrapped line never starts or ends with a separator. -->
{#snippet licenseSummary(labels: string[])}
  <p class="src-license">
    <span class="lbl">{m.credits_license_summary_label()}:</span>
    <span class="dots">
      {#each labels as label, i (i)}
        {#if i > 0}<span class="sep"></span>{/if}
        <span>{label}</span>
      {/each}
    </span>
  </p>
{/snippet}

<section class="credits page-shell" aria-labelledby="credits-title" data-route-ready="true">
  <header class="head">
    <h1 id="credits-title" class="page-title">{m.credits_title()}</h1>
    <h2 class="page-section-label">{m.credits_intro_heading()}</h2>
    <p class="intro page-lead">{m.credits_intro_body_1()}</p>
    <p class="intro page-lead">{m.credits_intro_body_2()}</p>
    <p class="totals">
      {glue(
        m.credits_totals({
          photos: totals.photos,
          texts: totals.texts,
          sources: totals.sources,
        }),
      )}
    </p>
    <p class="disclaimer">{m.no_endorsement_disclaimer()}</p>
  </header>

  <!-- Data & catalogues (PRD-030 / RFC-032), first on the page since 2026-12-04: JPL Horizons and
       the Keplerian elements lead it, the systems that place everything in /explore and /fly. — the structured public datasets
       Orrery ingests: star catalogues, launch catalogues, and more as they land.
       Distinct from the per-image + per-text BoM above. -->
  <!-- The anchor /explore and /fly link to: here even before the manifest loads (and in the prerender). -->
  <div id="src-data-catalogues">
    {#if dataSources && dataSources.entries.length > 0}
      <article class="source-block data-block">
        <header class="head-row">
          <h2>{m.credits_section_data()}</h2>
        </header>
        {@render licenseSummary([
          ...new Set(dataSources.entries.map((d) => licenseLabel(d.license_short))),
        ])}
        <p class="storage-blurb">{m.credits_data_intro()}</p>
        <ul class="data-list">
          {#each previewList(dataSources.entries, expanded['data']) as d, i (d.id)}
            {#if d.category === 'model-reference' && dataSources.entries[i - 1]?.category !== 'model-reference'}
              <li class="data-note">{m.credits_data_models_note()}</li>
            {/if}
            <li class="data-entry">
              <p class="d-name">
                <a href={d.source_url} target="_blank" rel="noopener noreferrer">{glue(d.name)}</a>
                {#if !d.references}<span class="d-catalog">{d.catalog}</span>{/if}
              </p>
              <p class="d-desc">{d.description}</p>
              {#if d.acknowledgement}<p class="d-ack">{d.acknowledgement}</p>{/if}
              {#if d.references}
                <details class="d-refs">
                  <summary class="ui-hit"
                    >{m.credits_data_references({ count: d.references.length })}</summary
                  >
                  <ul>
                    {#each d.references as r (r.u)}
                      <li><a href={r.u} target="_blank" rel="noopener noreferrer">{r.l}</a></li>
                    {/each}
                  </ul>
                </details>
              {/if}
              <p class="d-row dots">
                <span class="pair"
                  ><span class="lbl">{m.credits_license_summary_label()}:</span>
                  <a href={d.license_url} target="_blank" rel="noopener noreferrer"
                    >{licenseLabel(d.license_short)}</a
                  ></span
                >
                <span class="sep"></span>
                <span class="pair"
                  ><span class="lbl">{m.credits_used_on()}:</span>
                  <span class="dots">
                    {#each d.used_on as route, i (i)}
                      {#if i > 0}<span class="sep"></span>{/if}
                      <span>{routeLabel(route)}</span>
                    {/each}
                  </span></span
                >
              </p>
            </li>
          {/each}
        </ul>
        <ShowAll
          count={dataSources.entries.length}
          expanded={expanded['data']}
          onexpand={() => expand('data')}
          list="data"
        />
      </article>
    {/if}
  </div>

  {#if !loaded}
    <p class="loading">{m.credits_loading()}</p>
  {:else}
    <nav class="toc" aria-label={m.credits_toc_label()}>
      <h3>{m.credits_toc_label()}</h3>
      <ul class="preview-narrow" class:is-open={expanded['toc']}>
        {#each groups as group (group)}
          <li class="dots">
            <a href="#src-{group.source.id}">{glue(group.source.name)}</a>
            <span class="sep"></span>
            <span class="counts">{photosLabel(group.bundles.length)}</span>
            <span class="sep"></span>
            <span class="counts">{textsLabel(group.texts.length)}</span>
          </li>
        {/each}
      </ul>
      <ShowAll
        narrow
        count={groups.length}
        expanded={expanded['toc']}
        onexpand={() => expand('toc')}
        list="toc"
      />
    </nav>

    {#each groups as group (group)}
      <article class="source-block" id="src-{group.source.id}">
        <header class="src-head">
          <div class="src-meta">
            <h2 class="page-section-title">
              <a href={group.source.url} target="_blank" rel="noopener noreferrer">
                {glue(group.source.name)}
              </a>
            </h2>
            <p class="src-license">
              <span class="lbl">{m.credits_license_summary_label()}:</span>
              {group.source.license_summary}
            </p>
          </div>
        </header>

        {#if group.bundles.length > 0}
          <h3 class="bom-heading">
            {m.credits_section_photos()}
            <span class="bom-count">{photosLabel(group.bundles.length)}</span>
          </h3>
          <ul class="photo-list">
            {#each previewList(group.bundles, expanded[`${group.source.id}:photos`]) as bundle (bundle)}
              {@const photo = bundle.representative}
              <li class="photo">
                <a
                  class="thumb"
                  href={photo.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={photo.title}
                >
                  <img
                    {...thumbAttrs(photo.path)}
                    alt=""
                    width="64"
                    height="64"
                    loading="lazy"
                    decoding="async"
                  />
                </a>
                <div class="photo-meta">
                  <p class="ph-title">{photo.title}</p>
                  <p class="ph-row dots">
                    <span class="ph-author">{glue(photo.author ?? photo.agency)}</span>
                    <span class="sep"></span>
                    <a
                      class="ph-source"
                      href={photo.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {m.credits_view_original()}
                    </a>
                    <span class="sep"></span>
                    {#if photo.license_url}
                      <a
                        class="ph-license"
                        href={photo.license_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {licenseLabel(photo.license_short)}
                      </a>
                    {:else}
                      <span class="ph-license">{licenseLabel(photo.license_short)}</span>
                    {/if}
                  </p>
                  {#if photo.spacecraft_name && photo.spacecraft_id}
                    <p class="ph-row sat">
                      <a
                        class="ph-sat"
                        href={localHref(
                          `/${
                            photo.path.includes('/moon/') ? 'moon' : 'mars'
                          }?site=${photo.spacecraft_id}`,
                        )}
                      >
                        <span aria-hidden="true">📡</span>
                        {glue(
                          photo.spacecraft_name +
                            (photo.instrument ? ` · ${photo.instrument}` : ''),
                        )}
                      </a>
                    </p>
                  {/if}
                  <p class="ph-row used">
                    <span class="lbl">{m.credits_used_on()}:</span>
                    <span class="dots used-routes">
                      {#each bundleRoutes(bundle.stems) as route, i (i)}
                        {#if i > 0}<span class="sep"></span>{/if}
                        <span>{routeLabel(route)}</span>
                      {/each}
                    </span>
                    {#if bundle.variants.length > 1 || bundle.stems.length > 1}
                      <span class="variants" aria-label={m.credits_variants_aria()}>
                        {#each bundle.variants as v (v)}
                          <span class="variant-chip">{v}</span>
                        {/each}
                      </span>
                    {/if}
                  </p>
                  <p class="ph-row stems">
                    {#each bundle.stems as s, i (i)}
                      <span class="stem"
                        ><code class="path"
                          >{s}{stemIsMultiVariant(s, bundle.paths) ? '.*' : ''}</code
                        >{#if i < bundle.stems.length - 1},{/if}</span
                      >
                    {/each}
                  </p>
                  {#if photo.modifications.length > 0}
                    <p class="ph-row mods">{m.image_credit_modifications()}</p>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
          <ShowAll
            count={group.bundles.length}
            expanded={expanded[`${group.source.id}:photos`]}
            onexpand={() => expand(`${group.source.id}:photos`)}
            list="{group.source.id}:photos"
          />
        {/if}

        {#if group.texts.length > 0}
          <h3 class="bom-heading">
            {m.credits_section_text()}
            <span class="bom-count">{textsLabel(group.texts.length)}</span>
          </h3>
          <ul class="text-list">
            {#each previewList(group.texts, expanded[`${group.source.id}:texts`]) as t (t)}
              <li class="text-entry">
                <p class="t-row dots">
                  <span class="t-cat">{categoryLabel(t.category)}</span>
                  <span class="sep"></span>
                  <span class="t-rel">{relationshipLabel(t.relationship)}</span>
                  <span class="sep"></span>
                  {#if t.license_url}
                    <a
                      class="t-license"
                      href={t.license_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {licenseLabel(t.license_short)}
                    </a>
                  {:else}
                    <span class="t-license">{licenseLabel(t.license_short)}</span>
                  {/if}
                  {#if t.source_url}
                    <span class="sep"></span>
                    <a
                      class="t-source"
                      href={t.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {m.credits_view_original()}
                    </a>
                  {/if}
                </p>
                {#if t.snippet}
                  <p class="t-snippet">{t.snippet}</p>
                {/if}
                <p class="t-loc">
                  <code
                    >{t.location.file}{t.location.json_path ? ` ${t.location.json_path}` : ''}{t
                      .location.i18n_key
                      ? ` (${t.location.i18n_key})`
                      : ''}</code
                  >
                </p>
              </li>
            {/each}
          </ul>
          <ShowAll
            count={group.texts.length}
            expanded={expanded[`${group.source.id}:texts`]}
            onexpand={() => expand(`${group.source.id}:texts`)}
            list="{group.source.id}:texts"
          />
        {/if}
      </article>
    {/each}
  {/if}

  <!-- Atmosphere audio (#385) — real recordings played by the surface
       "atmosphere's voice" tiles. English chrome for now; i18n keys
       tracked in #385 (en-US-first, like PRD-023 Slice E). -->
  {#if audioProv && audioProv.entries.length > 0}
    <article class="source-block" id="src-atmosphere-audio">
      <header class="head-row">
        <h2>{m.credits_audio_heading()}</h2>
      </header>
      <!-- Block-level license summary per ADR-047 §B (honesty surface): the
           recordings carry mixed licenses, so summarise the distinct set —
           each row below still links its own license. -->
      {@render licenseSummary([
        ...new Set(audioProv.entries.map((e) => licenseLabel(e.license_short))),
      ])}
      <p class="storage-blurb">{m.credits_audio_intro()}</p>
      <ul class="audio-list">
        {#each previewList(audioProv.entries, expanded['audio']) as a (a.id)}
          <li class="audio-row">
            <span class="audio-body">{a.body}</span>
            <span class="audio-text">
              <span class="audio-title">{a.title}</span>
              <span class="audio-meta dots">
                <span>{a.author ?? a.agency}</span>
                {#if a.instrument}<span class="sep"></span><span>{a.instrument}</span>{/if}
                <span class="sep"></span>
                <a href={a.license_url ?? a.source_url} target="_blank" rel="noopener noreferrer"
                  >{licenseLabel(a.license_short)}</a
                >
                <span class="sep"></span>
                <a href={a.source_url} target="_blank" rel="noopener noreferrer"
                  >{m.credits_audio_source_label()}</a
                >
              </span>
            </span>
          </li>
        {/each}
      </ul>
      <ShowAll
        count={audioProv.entries.length}
        expanded={expanded['audio']}
        onexpand={() => expand('audio')}
        list="audio"
      />
    </article>
  {/if}

  <!-- Video (PRD-031 / RFC-033) — linked, never hosted. Each row credits the
       official channel + agency + the fair-use/license basis and links the
       canonical source. -->
  {#if videoProv && videoProv.entries.length > 0}
    <article class="source-block" id="src-video">
      <header class="head-row">
        <h2>{m.credits_video_heading()}</h2>
      </header>
      <p class="src-license">
        <span class="lbl">{m.credits_license_summary_label()}:</span>
        {m.credits_video_license_summary()}
      </p>
      <p class="storage-blurb">{m.credits_video_intro()}</p>
      <ul class="photo-list">
        {#each previewList(videoProv.entries, expanded['video']) as v (v.id)}
          {@const poster = posterUrlFor(v)}
          <li class="photo">
            <a
              class="thumb video-credit-thumb"
              href={v.source_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={v.title}
            >
              {#if poster}
                <img
                  src={poster}
                  alt=""
                  width="64"
                  height="64"
                  loading="lazy"
                  decoding="async"
                  onerror={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
                />
              {/if}
              <span class="video-credit-play" aria-hidden="true">▶</span>
            </a>
            <div class="photo-meta">
              <p class="ph-title">{v.title}</p>
              <p class="ph-row dots">
                <span>{v.channel}</span>
                {#if v.agency !== v.channel}<span class="sep"></span><span>{v.agency}</span>{/if}
                <span class="sep"></span>
                <span>{v.license_or_fair_use}</span>
                <span class="sep"></span>
                <a href={v.source_url} target="_blank" rel="noopener noreferrer"
                  >{m.credits_video_source_label()}</a
                >
              </p>
            </div>
          </li>
        {/each}
      </ul>
      <ShowAll
        count={videoProv.entries.length}
        expanded={expanded['video']}
        onexpand={() => expand('video')}
        list="video"
      />
    </article>
  {/if}

  <!-- Insignia — program / mission / fleet patches. Sourced PD/CC via
       scripts/fetch-badges.ts; also shown as a gallery on /patches. Each
       row links its own source + license. -->
  {#if badges.length > 0}
    <article class="source-block" id="src-insignia">
      <header class="head-row">
        <h2>{m.patches_crumb()}</h2>
      </header>
      {@render licenseSummary([...new Set(badges.map((b) => licenseLabel(b.license_short)))])}
      <ul class="insignia-list">
        {#each previewList(badges, expanded['insignia']) as bdg (bdg.path)}
          <li class="insignia-row">
            <img
              class="insignia-thumb"
              src="{assetOrigin}{bdg.path}"
              alt={m.patches_alt({ name: bdg.name })}
              loading="lazy"
              decoding="async"
            />
            <span class="insignia-text">
              <span class="insignia-title">{bdg.name}</span>
              <span class="insignia-meta dots">
                <span>{bdg.author || bdg.agency}</span>
                <span class="sep"></span>
                <a
                  href={bdg.license_url ?? bdg.source_url}
                  target="_blank"
                  rel="noopener noreferrer">{licenseLabel(bdg.license_short)}</a
                >
                <span class="sep"></span>
                <a href={bdg.source_url} target="_blank" rel="noopener noreferrer"
                  >{m.credits_audio_source_label()}</a
                >
              </span>
            </span>
          </li>
        {/each}
      </ul>
      <ShowAll
        count={badges.length}
        expanded={expanded['insignia']}
        onexpand={() => expand('insignia')}
        list="insignia"
      />
    </article>
  {/if}

  <article class="storage-card" aria-labelledby="storage-title">
    <header class="head-row">
      <h3 id="storage-title">{m.credits_storage_heading()}</h3>
    </header>
    <p class="storage-blurb">
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- safe: m.*() output + a localHref path, no user input -->
      {@html m
        .credits_storage_intro({ privacy: PRIVACY_LINK_TOKEN })
        .replace(
          PRIVACY_LINK_TOKEN,
          `<a href="${localHref('/privacy')}">${m.credits_storage_privacy_link()}</a>`,
        )}
    </p>
    <ul class="storage-list">
      <!-- Translations expand the {code} placeholder inline; wrap it
           visually as <code> via a post-render replace so future locales
           pick up the typography for free. -->
      <li>
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- safe: m.*() output with a fixed literal wrapped in <code> -->
        {@html m
          .credits_storage_locale_item({ code: 'orrery_locale' })
          .replace('orrery_locale', '<code>orrery_locale</code>')}
      </li>
      <li>
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- safe: m.*() output with a fixed literal wrapped in <code> -->
        {@html m
          .credits_storage_tour_item({ code: 'orrery_tour' })
          .replace('orrery_tour', '<code>orrery_tour</code>')}
      </li>
      <li>
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- safe: m.*() output with a fixed literal wrapped in <code> -->
        {@html m
          .credits_storage_optout_item({ code: 'orrery_analytics_optout' })
          .replace('orrery_analytics_optout', '<code>orrery_analytics_optout</code>')}
      </li>
    </ul>
    <p class="storage-blurb storage-fine">
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- safe: m.*() output with fixed literals wrapped in <code> -->
      {@html m
        .credits_storage_fine({ localStorage: 'localStorage', sessionStorage: 'sessionStorage' })
        .replace('localStorage', '<code>localStorage</code>')
        .replace('sessionStorage', '<code>sessionStorage</code>')}
    </p>
  </article>
</section>

<style>
  .audio-list {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .audio-row {
    display: flex;
    gap: 10px;
    align-items: baseline;
  }
  .audio-body {
    flex: 0 0 auto;
    min-width: 46px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--color-text-label);
  }
  .audio-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .audio-title {
    font-size: 13px;
  }
  .audio-meta {
    font-size: 11px;
    color: var(--color-text-label);
  }
  .audio-meta a {
    color: inherit;
    text-decoration: underline;
  }
  .insignia-list {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 10px 18px;
  }
  .insignia-row {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .insignia-thumb {
    flex: 0 0 auto;
    width: 34px;
    height: 34px;
    object-fit: contain;
    background: rgba(255, 255, 255, 0.9);
    border-radius: 4px;
    padding: 2px;
  }
  .insignia-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .insignia-title {
    font-size: 12.5px;
  }
  .insignia-meta {
    font-size: var(--size-label);
    color: var(--color-text-label);
  }
  .insignia-meta a {
    color: inherit;
    text-decoration: underline;
  }
  .data-list {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
    display: grid;
    gap: 10px;
  }
  .data-entry {
    padding: 12px;
    background: rgba(255, 255, 255, 0.02);
    border-radius: 4px;
  }
  .d-name {
    margin: 0 0 4px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: baseline;
  }
  .d-name a {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 20px;
    letter-spacing: 1px;
    color: #fff;
    text-decoration: none;
    border-bottom: 1px dotted rgba(255, 255, 255, 0.4);
  }
  .d-catalog {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: var(--color-text-label);
  }
  .data-note {
    padding: 4px 2px 0;
    font-family: var(--font-reading);
    font-size: 13px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.78);
  }
  .d-refs {
    margin: 0 0 8px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
  }
  .d-refs summary {
    cursor: pointer;
    color: rgba(255, 255, 255, 0.6);
  }
  .d-refs ul {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    columns: 2 260px;
    column-gap: 20px;
  }
  .d-refs li {
    break-inside: avoid;
    padding: 2px 0;
    line-height: 1.4;
  }
  .d-refs a {
    color: rgba(255, 255, 255, 0.72);
    text-decoration: none;
    border-bottom: 1px dotted rgba(255, 255, 255, 0.3);
    overflow-wrap: anywhere;
  }
  .d-desc {
    font-family: var(--font-reading);
    font-size: 13px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.78);
    margin: 0 0 6px;
  }
  .d-ack {
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-label);
    margin: 0 0 6px;
    padding-left: 10px;
    border-left: 2px solid var(--color-border);
  }
  .d-row {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    line-height: 1.5;
    color: var(--color-text-label);
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: baseline;
  }
  .d-row .lbl {
    color: var(--color-text-label);
  }
  .d-row a {
    color: var(--color-accent);
    text-decoration: none;
    border-bottom: 1px dotted var(--color-accent-edge);
  }

  .storage-card {
    margin-top: 32px;
    padding: 18px 20px;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 4px;
  }
  .storage-card h3 {
    margin: 0 0 10px;
    font-size: 16px;
  }
  .storage-blurb {
    font-size: 13px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.72);
    margin: 0 0 10px;
  }
  .storage-blurb :global(code) {
    font-family: var(--font-mono, 'Space Mono', monospace);
    background: rgba(0, 0, 0, 0.3);
    padding: 1px 5px;
    border-radius: 2px;
    color: rgba(255, 255, 255, 0.85);
  }
  .storage-list {
    margin: 0 0 12px;
    padding-left: 18px;
    color: rgba(255, 255, 255, 0.72);
    font-size: 13px;
    line-height: 1.55;
  }
  .storage-list li {
    margin-bottom: 6px;
  }
  .storage-list :global(code) {
    font-family: var(--font-mono, 'Space Mono', monospace);
    background: rgba(0, 0, 0, 0.3);
    padding: 1px 5px;
    border-radius: 2px;
    color: rgba(201, 170, 111, 0.85);
  }
  .storage-fine {
    color: var(--color-text-label);
    font-size: 12px;
  }

  /* The section label sits right under the title here. */
  .head .page-section-label {
    margin-top: 0;
  }
  .totals,
  .disclaimer {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: var(--color-text-label);
    margin: 8px 0 0;
  }
  .disclaimer {
    margin-top: 4px;
  }

  .loading {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    color: rgba(255, 255, 255, 0.6);
    padding: 32px 0;
  }

  .toc {
    margin: 28px 0 16px;
    padding: 16px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 4px;
  }
  .toc h3 {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: var(--color-text-label);
    margin: 0 0 12px;
  }
  .toc ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 8px;
  }
  .toc li {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    line-height: 1.5;
  }
  .toc a {
    color: var(--color-accent);
    text-decoration: none;
    border-bottom: 1px dotted var(--color-accent-edge);
  }
  .toc a:hover,
  .toc a:focus-visible {
    color: var(--color-accent);
    outline: none;
  }
  .counts {
    /* Was 0.4 — bumped to 0.65 (F3) for AA on the ToC count chips. */
    color: rgba(255, 255, 255, 0.65);
  }

  .source-block {
    margin-top: 32px;
    padding-top: 16px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    /* W4 (GH #274) — per-source blocks can carry many photos + texts;
     * content-visibility lets the browser skip layout + paint for
     * off-screen source groups while preserving DOM presence for the
     * #src-<id> anchor TOC + axe scans. */
    content-visibility: auto;
    contain-intrinsic-size: auto 600px;
  }
  .src-head {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }
  .src-meta .page-section-title {
    margin-bottom: 4px;
  }
  .src-meta a {
    color: #fff;
    text-decoration: none;
    border-bottom: 1px dotted rgba(255, 255, 255, 0.4);
  }
  .src-license {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    line-height: 1.6;
    color: var(--color-text-label);
    margin: 0;
    max-width: 720px;
    display: flex;
    align-items: baseline;
  }
  .src-license > .dots {
    flex: 1 1 0;
    min-width: 0;
  }
  .src-license .lbl {
    /* Was 0.4 — bumped to 0.6 (F3) for AA on 11 px caption. */
    color: rgba(255, 255, 255, 0.6);
    margin-right: 6px;
  }

  .bom-heading {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.6);
    margin: 24px 0 8px;
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .bom-count {
    color: var(--color-text-label);
    font-size: var(--size-label);
  }

  .photo-list,
  .text-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 8px;
  }
  .video-credit-thumb {
    position: relative;
    display: block;
  }
  .video-credit-play {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 14px;
    padding-left: 2px;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
    pointer-events: none;
  }
  .photo {
    display: grid;
    /* minmax(0, 1fr): a long file name or path wraps inside the card instead of pushing it past the
       screen's edge (Blue Origin's New Shepard entries at 360 px). */
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 12px;
    padding: 8px;
    background: rgba(255, 255, 255, 0.02);
    border-radius: 4px;
  }
  .thumb img {
    width: 64px;
    height: 64px;
    object-fit: cover;
    border-radius: 3px;
    background: #04040c;
  }

  .ph-title {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    line-height: 1.4;
    color: rgba(255, 255, 255, 0.85);
    margin: 0 0 4px;
    overflow-wrap: anywhere;
  }
  .ph-row,
  .t-row {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    line-height: 1.5;
    color: var(--color-text-label);
    margin: 0 0 2px;
    min-width: 0;
    overflow-wrap: anywhere;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: baseline;
  }
  .ph-row .lbl {
    color: var(--color-text-label);
  }
  .ph-row a,
  .t-row a {
    color: var(--color-accent);
    text-decoration: none;
    border-bottom: 1px dotted var(--color-accent-edge);
  }
  /* A row of items with a "·" between them, drawn so a wrapped line never starts or ends with one.
     The separator is an empty span; the item after it draws the dot in the gap before it. An item
     that starts a line has its dot to the left of the row, where overflow-x: clip hides it, and a
     dot is never drawn after the last item of a line. */
  .dots {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 18px;
    row-gap: 2px;
    min-width: 0;
    overflow-x: clip;
  }
  .dots > .sep {
    display: none;
  }
  .dots > .sep + :global(*) {
    position: relative;
  }
  .dots > .sep + :global(*)::before {
    content: '·';
    position: absolute;
    left: -9px;
    transform: translateX(-50%);
    color: rgba(255, 255, 255, 0.3);
  }
  .pair {
    display: flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
  }
  .pair > .dots {
    flex: 1 1 0;
  }
  .ph-row > .used-routes {
    flex: 1 1 8em;
  }
  .stem {
    color: var(--color-text-label);
  }
  .path {
    overflow-wrap: anywhere;
    background: rgba(0, 0, 0, 0.3);
    padding: 1px 4px;
    border-radius: 2px;
    color: var(--color-text-label);
  }
  .ph-row.mods {
    color: var(--color-text-label);
  }
  /* Satellite attribution chip — links surface imagery to the spacecraft
     that captured it (#360). */
  .ph-row.sat {
    margin-top: 1px;
  }
  .ph-sat {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: max(var(--size-label), 0.85em);
    color: #ffd479 !important;
    border-bottom: 1px dotted rgba(255, 212, 121, 0.45) !important;
  }
  .ph-sat:hover {
    color: #ffe4a8 !important;
  }
  .ph-row .variants {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: baseline;
  }
  .variant-chip {
    background: var(--color-accent-soft);
    color: var(--color-state);
    padding: 1px 5px;
    border-radius: 2px;
    font-size: var(--size-label);
    letter-spacing: 0.5px;
    text-transform: uppercase;
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  .ph-row.stems {
    margin-top: 2px;
    color: var(--color-text-label);
    gap: 4px;
  }

  .text-entry {
    padding: 8px;
    background: rgba(255, 255, 255, 0.02);
    border-radius: 4px;
  }
  .t-cat {
    background: var(--color-accent-soft);
    color: var(--color-state);
    padding: 1px 6px;
    border-radius: 2px;
    font-size: var(--size-label);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .t-rel {
    color: var(--color-text-label);
  }
  .t-snippet {
    font-family: var(--font-reading);
    font-style: italic; /* a1-keep: quote */
    font-size: 14px;
    line-height: 1.6;
    color: rgba(255, 255, 255, 0.75);
    margin: 6px 0 4px;
  }
  .t-loc {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    color: var(--color-text-label);
    margin: 0;
  }
  .t-loc code {
    background: rgba(0, 0, 0, 0.3);
    padding: 1px 4px;
    border-radius: 2px;
    color: rgba(255, 255, 255, 0.6);
  }

  @media (min-width: 768px) {
    .toc ul {
      grid-template-columns: 1fr 1fr;
    }
    .photo {
      grid-template-columns: 96px minmax(0, 1fr);
    }
    .thumb img {
      width: 96px;
      height: 96px;
    }
  }
</style>

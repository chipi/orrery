<!--
  CollectibleCard — template 01 'cinematic' (#547, design locked from the
  Higgsfield consultation round 7B, 2026-09-12).

  Pure presentational HTML/CSS over a CardSpec: full-bleed hero dissolving
  into black, display title at the seam, bold kicker, editorial-serif story,
  a stat grid whose VALUES carry the weight, the computed figure rendered
  monochrome, and a footer with collection number · credit · slug.

  Style rules from the consultation: strictly monochrome chrome (the only
  colour on the card is the photograph itself) — no accent blues, no gold,
  no ornamental frames. Luxury = weight, hierarchy, precision.

  Templates are the restyle surface: edit here (or add template variants)
  and every card updates. Nothing per-entity is ever generated.
-->
<script lang="ts">
  import { assetUrl } from '$lib/asset-url';
  import { getImageProvenance } from '$lib/data';
  import * as m from '$lib/paraglide/messages';
  import type { CardSpec } from './card-spec';
  import { heroPositionFor } from '$lib/image-hero';
  import { says } from '$lib/image-depiction';
  import { titleRuns } from './card-title';

  type Props = { spec: CardSpec };
  let { spec }: Props = $props();

  // The figure is speculative (cardForMission points at a trajectory
  // thumbnail that ~50 missions don't have) — collapse it on load error
  // instead of rendering the browser's broken-image glyph.
  let figFailed = $state(false);
  $effect(() => {
    void spec.figureUrl;
    figFailed = false;
  });

  // The hero's OWN photo credit (ADR-047 TASL) — 72 of the 407 heroes are
  // CC-BY/-SA where attribution is a license condition, and the card JPEG
  // leaves the site. Resolved from image-provenance; entity-level
  // spec.creditLine is the fallback when no row exists (fallback-gallery
  // heroes). `creditResolved` gates the generator's screenshot so a card
  // is never captured before its credit rendered.
  // Defense-in-depth: the fetch pipeline has historically left URLs /
  // Commons boilerplate in `author` — never let a non-name reach a shipped
  // JPEG's attribution line; fall back to the agency (the 2026-09-12 sweep
  // corrected the known rows, this guards recurrence).
  const junkAuthor = (a: string) =>
    /^https?:\/\//.test(a) ||
    /^(flickr|wikimedia commons|commons|youtube)$/i.test(a.trim()) ||
    /extracted from another file|released by the United States|\(image link\)/i.test(a);
  const decodeEntities = (s: string) =>
    s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");

  let heroCredit = $state<string | null>(null);
  // A render, an artist's impression or a drawing is credited as an image, not a photo (ADR-053).
  let heroIsConcept = $state(false);
  let creditResolved = $state(false);
  $effect(() => {
    const hero = spec.heroUrl;
    heroCredit = null;
    heroIsConcept = false;
    creditResolved = !hero;
    if (!hero) return;
    getImageProvenance(hero)
      .then((e) => {
        if (spec.heroUrl !== hero) return;
        if (e) {
          const author = e.author && !junkAuthor(e.author) ? e.author : e.agency;
          heroCredit = `${decodeEntities(author)} · ${e.license_short}`;
          heroIsConcept = says(e.title);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (spec.heroUrl === hero) creditResolved = true;
      });
  });
</script>

<article class="card" aria-label={spec.title} data-credit-resolved={creditResolved}>
  <header class="head">
    <span class="wordmark">ORRERY</span>
    <span class="collection">{spec.collection} · №{spec.number}</span>
  </header>

  <div class="hero">
    {#if spec.heroUrl}
      <img
        class="hero-img"
        src={spec.heroUrl}
        alt=""
        loading="lazy"
        decoding="async"
        style:object-position={heroPositionFor(spec.heroUrl)}
      />
    {/if}
    <div class="hero-fade"></div>
    <h2 class="title" class:long={spec.title.length > 12} class:longer={spec.title.length > 20}>
      {#each titleRuns(spec.title) as run, ri (ri)}{#if run.lower}<span class="lc">{run.text}</span
          >{:else}{run.text}{/if}{/each}
    </h2>
  </div>

  <div class="body">
    <p class="kicker">{spec.kicker}</p>
    {#if spec.story}
      <p class="story">{spec.story}</p>
    {/if}

    <div class="lower">
      <dl class="stats">
        {#each spec.stats as s, ki (ki + ':' + s.label)}
          <div class="stat">
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        {/each}
      </dl>
      {#if spec.figureUrl && !figFailed}
        <figure class="fig" class:anatomy={spec.figureKind === 'anatomy'}>
          <img
            src={assetUrl(spec.figureUrl)}
            alt=""
            loading="lazy"
            decoding="async"
            onerror={() => (figFailed = true)}
          />
        </figure>
      {/if}
    </div>

    {#if spec.crew}
      <p class="fact crew" data-testid="card-crew">
        <span class="fact-label">{spec.crewLabel}</span>
        {spec.crew}
      </p>
    {/if}
    {#if spec.fact}
      <p class="fact">
        <span class="fact-label">{spec.factLabel ?? 'FACT'}</span>
        {spec.fact}
      </p>
    {/if}
  </div>

  <footer class="foot">
    <div class="foot-row">
      <span class="foot-num">№ {spec.number}</span>
      <span class="foot-slug"
        >{#each spec.slug.split('/') as part, pi (pi)}{#if pi > 0}/<wbr />{/if}{part}{/each}</span
      >
    </div>
    {#if heroCredit || spec.creditLine}
      <div class="foot-credit">
        {heroCredit
          ? `${heroIsConcept ? m.card_label_image() : m.card_label_photo()}: ${heroCredit}`
          : spec.creditLine}
      </div>
    {/if}
  </footer>
</article>

<style>
  .card {
    /* The template's design tokens — the restyle surface. */
    --card-bg: #04040c;
    --card-ink: #ffffff;
    --card-grey: rgba(255, 255, 255, 0.55);
    --card-faint: rgba(255, 255, 255, 0.28);
    --card-hairline: rgba(255, 255, 255, 0.14);

    width: 360px;
    /* 3:4 at least; a long body makes the card taller instead of squeezing the hero (plan D12). */
    min-height: 480px;
    display: flex;
    flex-direction: column;
    background: var(--card-bg);
    color: var(--card-ink);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
  }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px 10px;
  }
  .wordmark {
    font-family: var(--font-display, 'Bebas Neue', sans-serif);
    font-size: 14px;
    letter-spacing: 4px;
  }
  .collection {
    text-transform: uppercase;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: var(--card-grey);
    border: 1px solid var(--card-hairline);
    border-radius: 999px;
    padding: 3px 9px;
  }

  .hero {
    position: relative;
    flex: 1 1 46%;
    /* The image keeps room for itself and the title (plan D12): with a long body the hero
       collapsed to a strip and the title rose into the wordmark; the card grows instead. */
    min-height: 150px;
  }
  .hero-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .hero-fade {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, transparent 45%, var(--card-bg) 96%);
  }
  .title {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 0;
    margin: 0;
    font-family: var(--font-display, 'Bebas Neue', sans-serif);
    font-size: 44px;
    line-height: 0.92;
    letter-spacing: 1px;
    text-shadow: 0 2px 18px rgba(0, 0, 0, 0.75);
  }
  /* A long name steps down so it stays on the image and clear of the wordmark (plan D12). */
  .title.long {
    font-size: 34px;
  }
  .title.longer {
    font-size: 26px;
  }
  /* The display face has capitals only: the lowercase of a mixed-case name ("SPHEREx",
     "NuSTAR") is set smaller, so the name still reads as it is spelled. */
  .title .lc {
    font-size: 0.72em;
  }

  .body {
    padding: 8px 16px 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .kicker {
    margin: 0;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-weight: 700;
    font-size: 11px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .story {
    margin: 0;
    font-size: 15px;
    line-height: 1.35;
    color: rgba(255, 255, 255, 0.88);
  }

  .lower {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }
  .stats {
    margin: 0;
    flex: 0 1 auto;
    min-width: 0;
    display: grid;
    /* Columns as wide as their values up to 96 px (longer values end in an ellipsis), so the
       figure gets the rest of the row. */
    grid-template-columns: repeat(2, fit-content(96px));
    gap: 7px 12px;
  }
  .stat {
    min-width: 0;
    overflow: hidden;
  }
  .stat dt {
    text-transform: uppercase;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.2px;
    color: var(--card-grey);
  }
  .stat dd {
    margin: 1px 0 0;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    /* Data values are LTR technical tokens ('46,782 KG', '~6 km/s') —
       isolate them so RTL locales don't bidi-scramble sign/unit order. */
    direction: ltr;
    unicode-bidi: isolate;
  }
  .fig {
    margin: 0;
    flex: 1 1 0;
    min-width: 96px;
    min-height: 96px;
    align-self: stretch;
    display: flex;
    text-align: center;
  }
  /* The figure takes the full height of the stats block beside it. */
  .fig img {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    width: 100%;
    object-fit: contain;
    /* Monochrome register — the figure is drafted, not decorative.
       screen-blend sinks the thumbnail's dark background into the card
       and leaves the path reading as white linework. */
    mix-blend-mode: screen;
    filter: grayscale(1) brightness(1.9) contrast(1.15);
  }
  /* Anatomy drawings are black linework on a white sheet: inverted, the sheet becomes the card's
     black and the drawing reads white. */
  /* The img box is the drawing itself (no letterbox), so the edge fade lands on the sheet's
     edge and hides its grey border. */
  .fig.anatomy {
    align-items: center;
    justify-content: center;
  }
  .fig.anatomy img {
    flex: none;
    width: auto;
    height: auto;
    max-width: 100%;
    /* About the stats block's height: a tall drawing (a launcher) must not grow the card. */
    max-height: 112px;
    filter: invert(1) grayscale(1) contrast(1.15);
    mask-image:
      linear-gradient(to right, transparent, #000 10%, #000 90%, transparent),
      linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent);
    mask-composite: intersect;
  }

  .fact {
    margin: 2px 0 0;
    padding-top: 8px;
    border-top: 1px solid var(--card-hairline);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.82);
  }
  .fact-label {
    text-transform: uppercase;
    font-weight: 700;
    color: var(--card-ink);
    margin-right: 6px;
  }

  .foot {
    margin-top: auto;
    padding: 8px 16px 12px;
    border-top: 1px solid var(--card-hairline);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 0.8px;
    color: var(--card-faint);
    /* №/slug/credit are LTR tokens — keep internal order in RTL locales. */
    direction: ltr;
    unicode-bidi: isolate;
  }
  .foot-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
  }
  .foot-num {
    flex: none;
    white-space: nowrap;
    font-weight: 700;
    color: var(--card-grey);
  }
  /* A slug with no hyphen ("spherex") has nowhere to wrap and ran off the card. */
  .foot-slug {
    min-width: 0;
    overflow-wrap: anywhere;
    text-align: right;
  }
  .foot-credit {
    margin-top: 3px;
    font-size: var(--size-label);
    letter-spacing: 0.6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>

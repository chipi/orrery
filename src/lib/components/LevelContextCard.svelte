<!--
  "What you are looking at" on /explore (E9, UXD-027): one card per scale level. What the level is
  (the home-grid text), the story the Science Lens used to carry, and up to five /science sections
  to read next (`SCALE_SHELLS[level].science`, titles from the science index).
  Two parts (operator 2026-12-07; its ⓘ chip beside the picker split the phone's top row in two,
  and the whole card in the picker's ladder pushed the levels down):
  - `summary`: the level's line, three lines at most, at the foot of the picker's ladder, with
    Read more;
  - `panel`: the whole card in a side panel that opens from Read more and closes on its ×, as the
    INDEX does.
-->
<script lang="ts">
  import { page } from '$app/state';
  import * as m from '$lib/paraglide/messages';
  import { loadScienceTitles } from '$lib/explore/science-titles';
  import { SCALE_SHELLS } from '$lib/explore/scale-shells';
  import type { ShellId } from '$lib/explore/scale-shell-controller';
  import { pickScienceLinks, refsFromSlugs } from '$lib/science-links';
  import { localeFromPage, localHref } from '$lib/locale';

  let {
    shell,
    variant,
    onMore,
    onClose,
  }: {
    shell: ShellId;
    variant: 'summary' | 'panel';
    /** summary: open the panel. */
    onMore?: () => void;
    /** panel: close it. */
    onClose?: () => void;
  } = $props();

  const s = $derived(SCALE_SHELLS[shell]);
  const links = $derived(pickScienceLinks(refsFromSlugs(s.science)));
  const locale = $derived(localeFromPage(page));

  // Section titles in the reader's language. The links are drawn once the index has answered (no
  // flash of English slugs); if it cannot be read at all they read as their slugs.
  let titles = $state(new Map<string, string>());
  let titlesLoaded = $state(false);
  $effect(() => {
    if (variant !== 'panel') return;
    let live = true;
    titlesLoaded = false;
    void loadScienceTitles(locale).then((t) => {
      if (!live) return;
      titles = t;
      titlesLoaded = true;
    });
    return () => {
      live = false;
    };
  });
  const titleOf = (tab: string, section: string) =>
    titles.get(`${tab}/${section}`) ?? section.replace(/-/g, ' ');
</script>

<svelte:window
  onkeydown={(e) => {
    if (variant === 'panel' && e.key === 'Escape') onClose?.();
  }}
/>

{#if variant === 'summary'}
  <div class="level-summary" data-testid="explore-level-summary">
    <p class="summary-lead">{s.desc()}</p>
    <button
      type="button"
      class="more"
      aria-label={m.explore_level_card_expand_aria()}
      data-testid="explore-level-more"
      onclick={() => onMore?.()}>{m.glossary_read_more()} ›</button
    >
  </div>
{:else}
  <section class="level-card" aria-label={s.name()} data-testid="explore-level-card">
    <header class="head">
      <h2 class="name">{s.name()}</h2>
      <button
        type="button"
        class="close"
        aria-label={m.panel_close()}
        title={m.panel_close()}
        data-testid="explore-level-card-close"
        onclick={() => onClose?.()}>×</button
      >
    </header>
    <div class="body">
      <p class="lead" data-testid="explore-level-card-lead">{s.desc()}</p>
      <p class="story">{s.storyBody()}</p>
      {#if links.length && titlesLoaded}
        <ul class="links" data-testid="explore-level-card-links">
          {#each links as r (r.tab + '/' + r.section)}
            <li>
              <a href={localHref(`/science/${r.tab}/${r.section}`)}>{titleOf(r.tab, r.section)}</a>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </section>
{/if}

<style>
  .level-summary {
    padding: 2px 4px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    line-height: 1.5;
  }
  .summary-lead {
    margin: 0;
    color: rgba(255, 255, 255, 0.8);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }
  /* 24 px target with a mouse, 44 px on touch: the small-control rule of AGENTS.md. */
  .more {
    all: unset;
    display: inline-flex;
    align-items: center;
    min-block-size: 24px;
    margin-block-start: 2px;
    color: var(--color-state);
    cursor: pointer;
  }
  @media (pointer: coarse) {
    .more {
      min-block-size: 44px;
    }
  }
  .more:hover {
    text-decoration: underline;
  }
  .more:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }

  /* The INDEX's panel (index-panel.css): the left side right of the tab column, under the navigator
     row, over the scene. */
  .level-card {
    position: fixed;
    left: 40px;
    top: calc(var(--nav-height, 56px) + 60px);
    z-index: 45;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    inline-size: min(320px, calc(100vw - 52px));
    max-block-size: calc(100dvh - var(--nav-height, 56px) - 72px);
    padding: 12px;
    background: var(--color-panel-bg);
    border: 1px solid var(--color-border);
    border-radius: 10px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(8px);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.85);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-block-end: 8px;
  }
  .name {
    margin: 0;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-text);
  }
  .close {
    all: unset;
    display: grid;
    place-items: center;
    inline-size: 32px;
    block-size: 32px;
    font-size: 20px;
    line-height: 1;
    color: rgba(255, 255, 255, 0.7);
    border-radius: 6px;
    cursor: pointer;
  }
  @media (pointer: coarse) {
    .close {
      inline-size: 44px;
      block-size: 44px;
    }
  }
  .close:hover {
    color: #fff;
    background: rgba(255, 255, 255, 0.06);
  }
  .close:focus-visible {
    outline: 2px solid var(--color-focus);
  }
  .body {
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .lead {
    margin: 0;
    color: rgba(255, 255, 255, 0.9);
  }
  .story {
    margin: 8px 0 0;
    color: var(--color-text-label);
  }
  .links {
    margin: 10px 0 0;
    padding: 8px 0 0;
    list-style: none;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  /* A link is a 24 px target (44 px on touch): the small-control rule of AGENTS.md. */
  .links a {
    display: flex;
    align-items: center;
    min-block-size: 24px;
    padding: 3px 0;
    color: var(--color-state);
    text-decoration: none;
  }
  /* Touch: the 44 px target makes each link a row, so the rows are drawn as rows (hairlines)
     instead of links floating 44 px apart. */
  @media (pointer: coarse) {
    .links {
      gap: 0;
    }
    .links a {
      min-block-size: 44px;
    }
    .links li + li {
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }
  }
  .links a:hover,
  .links a:focus-visible {
    text-decoration: underline;
  }
</style>

<!--
  /science layout: the topic and section navigation (UXD-058, direction C).

  Phone and touch: a topic banner card under the nav (the topic's glyph, its name, its section count,
  a TOPICS chip) opens a full-screen sheet of topic tiles; the sections are an underline tab strip
  under the banner (scroll-snap, the current one scrolled into view, numbered).

  Desktop (fine pointer, wide): the topics are a 64 px icon rail on the left (tooltips; it expands over
  the page to show labels on a hover that stays, or on keyboard focus) and the sections an "On this
  topic" card on the right (sticky, numbered, the current one marked). The section list is ONE <ul>
  restyled between the two; the topic list is the rail on desktop and the sheet on a phone, so a
  link is never in the DOM twice. RTL mirrors by logical properties (rail on the right, card on the left).

  Content in the centre: the editorial story on /science, the 101 on /science/[tab], the reading
  view on /science/[tab]/[section].

  KaTeX CSS is imported here once for the whole route tree (ADR-034).
-->
<script lang="ts">
  import 'katex/dist/katex.min.css';
  import { localHref } from '$lib/locale';
  import { onDestroy, onMount, tick } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { SCIENCE_TABS } from '$lib/data';
  import * as m from '$lib/paraglide/messages';
  import { scienceTabLabel } from '$lib/science-tab-label';
  import Chip from '$lib/components/Chip.svelte';
  import ScienceSearch from '$lib/components/ScienceSearch.svelte';
  import ScienceTopicGlyph from '$lib/components/ScienceTopicGlyph.svelte';
  import type { Snippet } from 'svelte';
  import type { LayoutData } from './$types';

  type Props = { children: Snippet; data: LayoutData };
  let { children, data }: Props = $props();

  let searchEl = $state<ScienceSearch | undefined>(undefined);

  // The topic glyphs draw after hydration: inlined, the rail's 17 glyphs cost ~20 KB on each of
  // the ~194 prerendered pages, ~3.8 MB of the offline mobile bundle (2026-12-08). The empty
  // 48x48 boxes keep the layout; the glyphs are aria-hidden, so the HTML loses no meaning.
  let glyphsDrawn = $state(false);

  // /science scrolls inside .science-root, and SvelteKit resets only the window on a navigation:
  // a section or topic opened from far down a page opened as far down. Every navigation shows the
  // page from its start (operator 2026-12-07); a link to an anchor scrolls to the anchor itself.
  let rootEl = $state<HTMLElement | undefined>(undefined);
  let sectionListEl = $state<HTMLUListElement | undefined>(undefined);
  afterNavigate(({ to }) => {
    sheetOpen = false;
    if (!to?.url.hash) rootEl?.scrollTo(0, 0);
    void tick().then(revealActiveSection);
  });

  // ─── Mobile Cmd-K bridge (issue #137) ───────────────────────────
  // Nav.svelte's hamburger drawer dispatches `orrery-cmd-k-open` when
  // the mobile user taps its Search row. We listen here because this
  // layout owns the dialog mount (`searchEl`). The search button in the
  // rail / banner row calls `searchEl?.open_()` directly; both paths
  // converge on the same dialog instance.
  function onCmdKOpen(): void {
    searchEl?.open_();
  }
  // The sheet is a phone surface: crossing into the desktop layout closes it.
  const DESKTOP_QUERY =
    '(min-width: 769px) and (min-height: 600px) and (hover: hover) and (pointer: fine)';
  let desktopMq: MediaQueryList | undefined;
  function onDesktopChange(e: MediaQueryListEvent): void {
    if (e.matches) sheetOpen = false;
  }
  onMount(() => {
    glyphsDrawn = true;
    document.addEventListener('orrery-cmd-k-open', onCmdKOpen);
    desktopMq = window.matchMedia(DESKTOP_QUERY);
    desktopMq.addEventListener('change', onDesktopChange);
    revealActiveSection();
  });
  onDestroy(() => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('orrery-cmd-k-open', onCmdKOpen);
    }
    desktopMq?.removeEventListener('change', onDesktopChange);
    clearTimeout(hoverTimer);
  });

  const tabLabel = scienceTabLabel;

  // Active state + section list come from /science/+layout.ts which
  // inspects the URL and loads the right tab's sections (null on landing).
  const activeTab = $derived(data.railTab);
  const activeSection = $derived(data.railSection);
  const tabSections = $derived(data.railSections);
  const tabCounts = $derived(data.tabCounts);
  const showRightRail = $derived(
    activeTab !== null && tabSections !== null && tabSections.length > 0,
  );
  const bannerGlyph = $derived(activeTab ?? 'science');
  const bannerName = $derived(activeTab ? tabLabel(activeTab) : m.nav_science());
  const bannerMeta = $derived.by(() => {
    if (!activeTab) return m.science_nav_topics_count({ count: SCIENCE_TABS.length });
    const n = tabCounts[activeTab];
    return n > 0 ? m.science_nav_sections_count({ count: n }) : '';
  });

  // The topic name sits beside the TOPICS chip, whose width differs per locale (nl ONDERWERPEN):
  // a long single word (AANDRIJVING, KOSMOLOGIE) must shrink to fit rather than break mid-word.
  // The CSS sizes the name from the longest word's length (--chars) and the face's average glyph
  // width (--cw: Cyrillic falls back to a wider face than the Latin display font).
  // A name that fits on ONE line at 16 px or more is sized to fit as a whole (READING LIST beside the
  // chip); a longer one is sized by its longest word and wraps (the box width is measured, so this
  // follows the viewport and the locale's chip).
  let bannerBoxW = $state(0);
  const bannerFit = $derived.by(() => {
    const cyr = /\p{Script=Cyrillic}/u.test(bannerName);
    const cw = cyr ? 0.75 : 0.45;
    const whole = bannerName.length;
    const oneLine = bannerBoxW > 0 && (bannerBoxW - whole) / (whole * cw) >= 16;
    return {
      chars: oneLine ? whole : Math.max(...bannerName.split(/\s+/).map((w) => w.length)),
      cw,
      max: cyr ? 18 : 26,
    };
  });

  /** Two-digit section number; the digits stay left-to-right in every locale. */
  const num = (i: number): string => String(i + 1).padStart(2, '0');

  // The current section is scrolled into view inside its list: sideways in the phone tab strip,
  // down in the desktop card. Only that list scrolls, never the page.
  function revealActiveSection(): void {
    const ul = sectionListEl;
    const el = ul?.querySelector<HTMLElement>('.section-row.active');
    if (!ul || !el) return;
    const u = ul.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(ul).direction === 'rtl';
    if (ul.scrollWidth > ul.clientWidth + 1) {
      ul.scrollBy({ left: rtl ? r.right - u.right : r.left - u.left, behavior: 'instant' });
    }
    if (ul.scrollHeight > ul.clientHeight + 1) {
      ul.scrollBy({
        top: r.top - u.top - (u.height - r.height) / 2,
        behavior: 'instant',
      });
    }
  }

  // ─── Desktop rail: expand on a hover that stays, or on keyboard focus ────────────
  // A quick pass over the icons shows each one's tooltip; resting on the rail (or tabbing into it)
  // opens it to labels, over the page, without moving the content. Pointer type is checked so a
  // touch tap never leaves it open.
  let railOpen = $state(false);
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  function onRailPointerEnter(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => (railOpen = true), 450);
  }
  function onRailPointerLeave(): void {
    clearTimeout(hoverTimer);
    railOpen = false;
  }
  function onRailFocusIn(e: FocusEvent): void {
    if ((e.target as HTMLElement).matches(':focus-visible')) railOpen = true;
  }
  function onRailFocusOut(e: FocusEvent): void {
    const next = e.relatedTarget as Node | null;
    if (!next || !(e.currentTarget as HTMLElement).contains(next)) railOpen = false;
  }
  function onRailKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') railOpen = false;
  }

  // ─── Phone topic sheet ──────────────────────────────────────────
  let sheetOpen = $state(false);
  let sheetEl = $state<HTMLElement | undefined>(undefined);
  let chipEl = $state<HTMLElement | undefined>(undefined);
  async function openSheet(): Promise<void> {
    sheetOpen = true;
    await tick();
    const current = sheetEl?.querySelector<HTMLElement>('.topic-tile.active');
    (current ?? sheetEl?.querySelector<HTMLElement>('a, button'))?.focus();
  }
  // The page is inert while the sheet is open: focus returns only after the DOM has dropped that.
  async function closeSheet(): Promise<void> {
    sheetOpen = false;
    await tick();
    chipEl?.focus();
  }
  // Focus stays inside the open sheet: Tab and Shift+Tab wrap, Escape closes.
  function onSheetKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSheet();
      return;
    }
    if (e.key !== 'Tab' || !sheetEl) return;
    const items = Array.from(
      sheetEl.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // ─── Roving keyboard nav for the rail and the section list ──────
  // Same focus-only model as the /missions + /fleet grids. On desktop: ↑/↓ move within a list
  // (wrapping); the arrow that points from the rail toward the card (→ in LTR, ← in RTL) jumps
  // from the topic rail into the section card, the opposite one jumps back. In the phone tab strip
  // ←/→ move along the strip. Enter/Space activate the focused <a> natively, which navigates and
  // swaps the centre content. Nav order is read live from the DOM.
  function railLinks(side: 'left' | 'right'): HTMLAnchorElement[] {
    const sel = side === 'left' ? '.rail-left .tab-card' : '.rail-right .section-row';
    return Array.from(document.querySelectorAll<HTMLAnchorElement>(sel));
  }
  function moveWithin(links: HTMLAnchorElement[], current: EventTarget | null, dir: 1 | -1): void {
    const i = links.indexOf(current as HTMLAnchorElement);
    if (i === -1) return;
    const n = links.length;
    links[(i + dir + n) % n]?.focus();
  }
  /** Focus a rail's active item (or its first) when crossing into it. */
  function focusRail(side: 'left' | 'right'): boolean {
    const links = railLinks(side);
    if (links.length === 0) return false;
    (links.find((l) => l.classList.contains('active')) ?? links[0]).focus();
    return true;
  }
  const isRtl = (el: Element): boolean => getComputedStyle(el).direction === 'rtl';
  function onTabKeydown(e: KeyboardEvent): void {
    const toCard = isRtl(e.currentTarget as Element) ? 'ArrowLeft' : 'ArrowRight';
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveWithin(railLinks('left'), e.currentTarget, 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveWithin(railLinks('left'), e.currentTarget, -1);
    } else if (e.key === toCard) {
      // Jump into the section card, if this tab has one rendered.
      if (focusRail('right')) e.preventDefault();
    }
  }
  function onSectionKeydown(e: KeyboardEvent): void {
    const rtl = isRtl(e.currentTarget as Element);
    const toRail = rtl ? 'ArrowRight' : 'ArrowLeft';
    const listStyle = sectionListEl ? getComputedStyle(sectionListEl) : null;
    const strip = listStyle?.display === 'flex' && listStyle.flexDirection === 'row';
    if (strip) {
      const next = rtl ? 'ArrowLeft' : 'ArrowRight';
      const prev = rtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === next || e.key === prev) {
        e.preventDefault();
        moveWithin(railLinks('right'), e.currentTarget, e.key === next ? 1 : -1);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveWithin(railLinks('right'), e.currentTarget, 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveWithin(railLinks('right'), e.currentTarget, -1);
    } else if (e.key === toRail) {
      e.preventDefault();
      focusRail('left');
    }
  }
</script>

{#snippet glyph(id: string)}
  <svg class="glyph" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    {#if glyphsDrawn}<ScienceTopicGlyph glyph={id} />{/if}
  </svg>
{/snippet}

<div class="science-root" bind:this={rootEl}>
  <div class="page" class:has-right-rail={showRightRail} inert={sheetOpen || undefined}>
    <div class="layout">
      <aside
        class="rail rail-left"
        class:open={railOpen}
        aria-label={m.science_tabs_aria()}
        data-audio-stage="science-tabs"
      >
        <div class="topic-banner" data-testid="topic-banner">
          <span class="banner-glyph">{@render glyph(bannerGlyph)}</span>
          <span class="banner-text" bind:clientWidth={bannerBoxW}>
            <span
              class="banner-name"
              style:--chars={bannerFit.chars}
              style:--cw={bannerFit.cw}
              style:--bn-max="{bannerFit.max}px">{bannerName}</span
            >
            {#if bannerMeta}<span class="banner-meta">{bannerMeta}</span>{/if}
          </span>
          <Chip
            kind="action"
            class="topics-chip"
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            data-testid="topics-chip"
            bind:ref={chipEl}
            onclick={openSheet}
          >
            {m.science_nav_topics()}
            <span class="caret" aria-hidden="true">▾</span>
          </Chip>
        </div>
        <div
          class="rail-panel"
          role="presentation"
          onpointerenter={onRailPointerEnter}
          onpointerleave={onRailPointerLeave}
          onfocusin={onRailFocusIn}
          onfocusout={onRailFocusOut}
          onkeydown={onRailKeydown}
        >
          <button
            type="button"
            class="search-button"
            data-audio-stage="science-search-button"
            aria-label={m.science_search_kbd_aria()}
            onclick={() => searchEl?.open_()}
          >
            <span class="search-icon" aria-hidden="true">⌕</span>
            <span class="search-label">{m.science_rail_search()}</span>
            <kbd class="search-hint" dir="ltr">⌘K</kbd>
            <span class="tip" aria-hidden="true">
              <span class="tip-name">{m.science_rail_search()}</span>
              <span class="tip-meta">⌘K</span>
            </span>
          </button>
          <ul class="tab-list">
            {#each SCIENCE_TABS as tab (tab)}
              <li>
                <a
                  class="tab-card"
                  class:active={tab === activeTab}
                  data-audio-stage="science-tab-{tab}"
                  data-audio-fallback="[data-testid=topic-banner]"
                  href={localHref(`/science/${tab}`)}
                  aria-label={tabLabel(tab)}
                  aria-current={tab === activeTab ? 'page' : undefined}
                  onkeydown={onTabKeydown}
                  data-sveltekit-keepfocus
                >
                  {@render glyph(tab)}
                  <span class="tab-name">{tabLabel(tab)}</span>
                  {#if tabCounts[tab] > 0}<span class="tab-count" dir="ltr">{tabCounts[tab]}</span
                    >{/if}
                  <span class="tip" aria-hidden="true">
                    <span class="tip-name">{tabLabel(tab)}</span>
                    {#if tabCounts[tab] > 0}<span class="tip-meta"
                        >{m.science_nav_sections_count({ count: tabCounts[tab] })}</span
                      >{/if}
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        </div>
      </aside>

      <div class="content">
        {@render children?.()}
      </div>

      {#if showRightRail && tabSections && activeTab}
        <aside class="rail rail-right" aria-label={m.science_sections_tab_aria()}>
          <div class="card-head">
            <span class="card-glyph">{@render glyph(activeTab)}</span>
            <span class="card-head-text">
              <h2 class="card-title">{m.science_nav_on_this_topic()}</h2>
              <span class="card-meta"
                >{tabLabel(activeTab)} · {m.science_nav_sections_count({
                  count: tabSections.length,
                })}</span
              >
            </span>
          </div>
          <ul class="section-list" bind:this={sectionListEl}>
            {#each tabSections as section, i (section.id)}
              <li>
                <a
                  class="section-row"
                  class:active={section.id === activeSection}
                  data-audio-stage="science-section-{section.id}"
                  href={localHref(`/science/${activeTab}/${section.id}`)}
                  aria-current={section.id === activeSection ? 'page' : undefined}
                  onkeydown={onSectionKeydown}
                  data-sveltekit-keepfocus
                >
                  <span class="section-num" dir="ltr" aria-hidden="true">{num(i)}</span>
                  <span class="section-name">{section.title}</span>
                </a>
              </li>
            {/each}
          </ul>
        </aside>
      {/if}
    </div>
  </div>

  {#if sheetOpen}
    <div
      class="topic-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="topic-sheet-title"
      tabindex="-1"
      data-testid="topic-sheet"
      bind:this={sheetEl}
      onkeydown={onSheetKeydown}
    >
      <div class="sheet-head">
        <div class="sheet-head-text">
          <h2 class="sheet-title" id="topic-sheet-title">{m.science_nav_topics_title()}</h2>
          <span class="sheet-meta"
            >{m.science_nav_topics_count({ count: SCIENCE_TABS.length })}</span
          >
        </div>
        <Chip
          kind="action"
          class="ui-chip--close"
          aria-label={m.science_nav_topics_close_aria()}
          data-testid="topic-sheet-close"
          onclick={closeSheet}>×</Chip
        >
      </div>
      <ul class="sheet-grid">
        {#each SCIENCE_TABS as tab (tab)}
          <li>
            <a
              class="topic-tile"
              class:active={tab === activeTab}
              href={localHref(`/science/${tab}`)}
              aria-current={tab === activeTab ? 'page' : undefined}
              data-sveltekit-keepfocus
            >
              {@render glyph(tab)}
              <span class="tile-name">{tabLabel(tab)}</span>
              {#if tabCounts[tab] > 0}
                <span class="tile-meta"
                  >{m.science_nav_sections_count({ count: tabCounts[tab] })}</span
                >
              {/if}
            </a>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
  <ScienceSearch bind:this={searchEl} />
</div>

<style>
  .science-root {
    position: absolute;
    inset: var(--nav-height) 0 0 0;
    overflow-y: auto;
    background: var(--color-bg);
    color: var(--color-text);
    -webkit-overflow-scrolling: touch;
  }
  .page {
    /* 1440 px gives wide screens room without stretching prose past the readable measure (the
     * article column is still constrained by its grid track). Issue #226. */
    max-width: 1440px;
    margin: 0 auto;
    padding: 24px 16px 48px;
  }
  /* TV / 10-foot (RFC-031 S6): trim the centred gutters on a wide screen. */
  @media (hover: none) and (pointer: coarse) and (min-width: 1100px) and (max-resolution: 1.5dppx) {
    .page {
      max-width: min(1760px, 100vw);
      padding-left: var(--safe-area-inset-left, 48px);
      padding-right: var(--safe-area-inset-right, 48px);
    }
  }

  .glyph {
    display: block;
    flex: 0 0 auto;
    width: 24px;
    height: 24px;
    overflow: visible;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  a:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }

  /* ─── Phone and touch (the base) ─────────────────────────────────────────── */
  .layout {
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: stretch;
  }
  .rail-left {
    display: flex;
    flex-wrap: nowrap;
    align-items: stretch;
    gap: 6px;
  }
  /* The rail's children (the search button) join the banner row on a phone. */
  .rail-panel {
    display: contents;
  }
  .tab-list {
    display: none;
  }
  .tip,
  .search-label,
  .search-hint {
    display: none;
  }

  .topic-banner {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 6px;
  }
  .banner-glyph,
  .card-glyph {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    background: var(--color-accent-soft);
    border: 1px solid var(--color-accent-edge);
    border-radius: 4px;
  }
  .banner-glyph .glyph,
  .card-glyph .glyph {
    width: 30px;
    height: 30px;
  }
  .banner-text {
    flex: 1 1 0;
    min-width: 0;
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .banner-name {
    font-family: var(--font-display);
    font-size: min(
      var(--bn-max, 26px),
      calc((100cqi - var(--chars, 1) * 1px) / (var(--chars, 1) * var(--cw, 0.45)))
    );
    line-height: 1;
    letter-spacing: 1px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .banner-meta,
  .card-meta,
  .sheet-meta,
  .tile-meta,
  .tip-meta {
    font-family: var(--font-mono);
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--color-text-label);
  }
  /* The count wraps ("18" / "ABSCHNITTE" in a narrow German banner) rather than ending in an ellipsis. */
  .banner-meta {
    overflow-wrap: anywhere;
  }
  .topic-banner :global(.topics-chip) {
    flex: 0 0 auto;
  }

  .search-button {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    width: 44px;
    min-height: 44px;
    padding: 0;
    margin: 0;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 6px;
    color: rgba(255, 255, 255, 0.75);
    font-family: var(--font-mono);
    font-size: 12px;
    letter-spacing: 1px;
    cursor: pointer;
    transition:
      border-color 120ms,
      background 120ms;
  }
  .search-button:hover,
  .search-button:focus-visible {
    border-color: color-mix(in srgb, var(--color-accent) 55%, transparent);
    background: color-mix(in srgb, var(--color-accent) 8%, transparent);
    color: #fff;
  }
  .search-icon {
    font-size: 22px;
    line-height: 1;
  }

  /* Sections: the underline tab strip. */
  .card-head {
    display: none;
  }
  .rail-right {
    min-width: 0;
  }
  .section-list {
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  }
  .section-list::-webkit-scrollbar {
    display: none;
  }
  .section-list li {
    flex: 0 0 auto;
    scroll-snap-align: start;
  }
  .section-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 14px;
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
    color: rgba(255, 255, 255, 0.65);
    text-decoration: none;
    white-space: nowrap;
  }
  .section-row.active {
    color: #fff;
    border-bottom-color: var(--color-accent);
  }
  .section-num {
    font-family: var(--font-mono);
    font-size: var(--size-label);
    font-weight: 700;
    letter-spacing: 1px;
    color: var(--color-state);
    unicode-bidi: isolate;
  }
  .section-name {
    font-family: var(--font-reading);
    font-size: 15px;
    line-height: 1.2;
  }
  .content {
    min-width: 0;
    order: 1;
  }

  /* The topic sheet. */
  .topic-sheet {
    position: fixed;
    inset: var(--nav-height) 0 0 0;
    z-index: 30;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 16px 16px 32px;
    background: var(--color-bg);
  }
  .topic-sheet:focus {
    outline: none;
  }
  .sheet-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    max-width: 960px;
    margin: 0 auto 14px;
  }
  .sheet-head-text {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .sheet-title {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 400;
    font-size: clamp(24px, 6.6vw, 36px);
    overflow-wrap: anywhere;
    line-height: 1;
    letter-spacing: 1px;
  }
  .sheet-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    max-width: 960px;
    margin: 0 auto;
  }
  @media (min-width: 640px) {
    .sheet-grid {
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    }
  }
  .topic-tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    box-sizing: border-box;
    height: 100%;
    min-height: 112px;
    padding: 14px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 6px;
    color: var(--color-text);
    text-decoration: none;
  }
  .topic-tile .glyph {
    width: 40px;
    height: 40px;
  }
  .topic-tile.active {
    background: var(--color-accent-soft);
    border-color: var(--color-accent-strong);
  }
  .tile-name {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 1.05;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  /* Cyrillic falls back to a wide sans (the display face has no Cyrillic): at the Latin sizes a
   * word like ЭКЗОПЛАНЕТЫ or КОСМИЧЕСКИЕ split mid-word or was clipped in a 2-up tile. */
  :global(:lang(ru)) .tile-name,
  :global(:lang(sr)) .tile-name {
    font-size: 16px;
    letter-spacing: 0.5px;
    overflow-wrap: break-word;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  :global(:lang(ru)) .banner-name,
  :global(:lang(sr)) .banner-name {
    letter-spacing: 0.5px;
    overflow-wrap: break-word;
  }

  /* ─── Desktop: fine pointer, wide and tall ──────────────────────────────────
     Gated on min-height as before: a landscape phone is wide but short and keeps the stacked
     layout. A wide touch screen (tablet, TV) keeps the banner and sheet. */
  @media (min-width: 769px) and (min-height: 600px) and (hover: hover) and (pointer: fine) {
    .layout {
      display: grid;
      grid-template-columns: 64px minmax(0, 1fr);
      gap: 28px;
      align-items: start;
    }
    .topic-sheet {
      display: none;
    }
    .topic-banner {
      display: none;
    }
    .rail-left {
      display: block;
      position: sticky;
      top: 16px;
      z-index: 6;
      width: 64px;
    }
    .rail-panel {
      display: flex;
      flex-direction: column;
      gap: 2px;
      box-sizing: border-box;
      width: 64px;
      padding: 6px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
    }
    .rail-left.open .rail-panel {
      width: 264px;
      background: #0b0b16;
      border-color: var(--color-accent-edge);
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.6);
    }
    .tab-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .search-button,
    .tab-card {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      box-sizing: border-box;
      width: 100%;
      min-height: 38px;
      padding: 6px 12px;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 6px;
      color: rgba(255, 255, 255, 0.8);
      text-decoration: none;
      justify-content: flex-start;
    }
    .search-button {
      margin-bottom: 6px;
      border-color: rgba(255, 255, 255, 0.1);
    }
    .search-icon {
      flex: 0 0 24px;
      width: 24px;
      text-align: center;
      font-size: 20px;
    }
    .tab-card:hover,
    .tab-card:focus-visible {
      background: rgba(255, 255, 255, 0.06);
      color: #fff;
    }
    .tab-card.active {
      background: var(--color-accent-soft);
      border-color: var(--color-accent-strong);
      color: #fff;
    }
    .tab-card.active::before {
      content: '';
      position: absolute;
      inset-block: 8px;
      inset-inline-start: -7px;
      width: 3px;
      border-radius: 2px;
      background: var(--color-accent);
    }
    .tab-name,
    .tab-count,
    .search-label,
    .search-hint {
      display: none;
    }
    .rail-left.open .tab-name,
    .rail-left.open .search-label {
      display: -webkit-box;
      flex: 1 1 0;
      min-width: 0;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      text-align: start;
      overflow-wrap: anywhere;
    }
    .rail-left.open .tab-count {
      display: block;
      font-family: var(--font-mono);
      font-size: var(--size-label);
      color: var(--color-text-label);
    }
    .rail-left.open .search-hint {
      display: block;
      padding: 1px 4px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 2px;
      font-family: var(--font-mono);
      font-size: var(--size-label);
      color: rgba(255, 255, 255, 0.6);
    }
    /* The tooltip: the topic's name and section count, beside the icon, while the rail is closed. */
    .tip {
      position: absolute;
      inset-inline-start: calc(100% + 18px);
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 7px 11px;
      background: #14142a;
      border: 1px solid var(--color-accent-edge);
      border-radius: 6px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      visibility: hidden;
      transition: opacity 100ms;
    }
    .tip-name {
      font-family: var(--font-display);
      font-size: 18px;
      line-height: 1;
      letter-spacing: 1px;
      color: #fff;
    }
    .rail-left:not(.open) .search-button:hover .tip,
    .rail-left:not(.open) .tab-card:hover .tip {
      opacity: 1;
      visibility: visible;
    }

    .content {
      order: 0;
    }

    /* The card: under the article until the third column fits (≥ 1025 px). */
    .has-right-rail .rail-right {
      grid-column: 1 / -1;
      padding: 0;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      overflow: hidden;
    }
    .card-head {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .card-head-text {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .card-title {
      margin: 0;
      font-family: var(--font-display);
      font-weight: 400;
      font-size: 26px;
      line-height: 1;
      letter-spacing: 1px;
    }
    .card-meta {
      overflow-wrap: anywhere;
    }
    .section-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      overflow: visible;
      scroll-snap-type: none;
      border-bottom: 0;
    }
    .section-list li {
      scroll-snap-align: none;
    }
    .section-row {
      gap: 14px;
      min-height: 44px;
      padding: 8px 14px;
      margin-bottom: 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      border-inline-start: 3px solid transparent;
      white-space: normal;
    }
    .section-row:hover,
    .section-row:focus-visible {
      background: rgba(255, 255, 255, 0.05);
      color: #fff;
    }
    .section-row.active {
      background: var(--color-accent-soft);
      border-bottom-color: rgba(255, 255, 255, 0.06);
      border-inline-start-color: var(--color-accent);
    }
    .section-num {
      flex: 0 0 auto;
      min-width: 28px;
      font-family: var(--font-display);
      font-size: 22px;
      font-weight: 400;
      letter-spacing: 1px;
      color: var(--color-text-label);
    }
    .section-row.active .section-num {
      color: var(--color-state);
    }
    .section-name {
      font-size: 14px;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }

  /* A desktop window too short for the whole rail lets it scroll with the page. */
  @media (min-width: 769px) and (min-height: 600px) and (max-height: 780px) and (hover: hover) and (pointer: fine) {
    .rail-left {
      position: static;
    }
  }

  /* ≥ 1025 px: the card takes its own sticky column, scrolling inside itself. */
  @media (min-width: 1025px) and (min-height: 600px) and (hover: hover) and (pointer: fine) {
    .has-right-rail .layout {
      grid-template-columns: 64px minmax(0, 1fr) minmax(260px, 340px);
    }
    .has-right-rail .rail-right {
      grid-column: auto;
      position: sticky;
      top: 16px;
      display: flex;
      flex-direction: column;
      max-height: calc(100dvh - var(--nav-height) - 32px);
    }
    .has-right-rail .section-list {
      display: block;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
  }
</style>

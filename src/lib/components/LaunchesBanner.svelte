<script lang="ts">
  /**
   * /missions banner — next 1–3 T1 (FEATURED) launches with T-0 countdown.
   * One line per launch: four across on desktop, a sideways-scrolling row below 960 px.
   *
   * PRD-020 M7 / US-1 · RFC-023 §8.2.
   */

  import { onMount } from 'svelte';
  import { localHref } from '$lib/locale';
  import AgencyBadge from './AgencyBadge.svelte';
  import { agencyShortName } from '$lib/agencies';
  import * as m from '$lib/paraglide/messages';
  import {
    loadUpcoming,
    formatCountdown,
    feedText,
    type LaunchEntry,
  } from '$lib/launches/manifest.js';
  import { deriveLaunchFeedState } from '$lib/live-feeds';
  import { nativeCompound } from '$lib/name-origins.js';
  import { getLocale } from '$lib/paraglide/runtime';

  // Origin-language rule, as in LaunchRow: native form in the origin locale, English elsewhere.
  const native = (name: string): string => nativeCompound(getLocale(), name) ?? name;

  let entries: LaunchEntry[] = $state([]);
  let allEntries: LaunchEntry[] = $state([]);
  let now = $state(new Date());
  let loaded = $state(false);

  onMount(() => {
    void (async () => {
      const m = await loadUpcoming();
      allEntries = Object.values(m.entries);
      entries = allEntries
        .filter((e) => e.tier === 'T1')
        .sort((a, b) => a.net.localeCompare(b.net))
        .slice(0, 4);
      loaded = true;
    })();
    const t = setInterval(() => (now = new Date()), 60_000);
    return () => clearInterval(t);
  });

  // Cross-correlate with /live: any launch live-or-imminent right now → pill.
  const liveOrImminent = $derived(
    allEntries.some((e) => deriveLaunchFeedState(e.net, now) !== null),
  );
</script>

{#if loaded && entries.length > 0}
  <aside class="banner" aria-label={m.launches_banner_aria()}>
    <header class="banner-header">
      <h2 class="eyebrow">{m.launches_banner_eyebrow()}</h2>
      <span class="header-links">
        {#if liveOrImminent}
          <a class="live-pill" href={localHref(`/live`)} data-testid="launches-live-pill">
            <span class="live-dot" aria-hidden="true"></span>{m.live_badge_live()}
          </a>
        {/if}
        <a class="all-link" href={localHref(`/missions/launches`)}>{m.launches_banner_all()}</a>
      </span>
    </header>
    <div class="cards">
      {#each entries as e (e.id)}
        <!-- One line per launch (operator 2026-12-02: a thin strip); the agency, pad and the
             editorial note stay one tap away on the launches page and in the tooltip. -->
        <a
          class="card"
          href={localHref(`/missions/launches?id=${e.id}`)}
          data-launch-id={e.id}
          title={[e.agency_name, e.pad_name ? feedText(e.pad_name) : '', e.editorial_note ?? '']
            .filter(Boolean)
            .join(' · ')}
        >
          <!-- The feed names the provider in full (China Aerospace Science and Technology
               Corporation): the badge shows the registry's short name (CASC), the full one as
               its title. -->
          {#if e.agency_name}<AgencyBadge agency={agencyShortName(e.agency_name)} size="sm" />{/if}
          <!-- Only a launch still ahead gets its countdown here; "in flight" on every card said
               nothing (operator 2026-12-02) and stays on the launches page. -->
          {#if new Date(e.net).getTime() > now.getTime()}
            <span class="countdown">{formatCountdown(e.net, now)}</span>
          {/if}
          <span class="card-title">{native(e.rocket_config_name)}</span>
          <span class="mission">{feedText(native(e.mission_name ?? e.name))}</span>
        </a>
      {/each}
    </div>
  </aside>
{/if}

<style>
  /* No outer frame — content flows transparently within the page,
     only per-card borders remain. */
  /* Sits inside the page's own column, so no width or gutter of its own. */
  .banner {
    margin: 0 0 14px;
  }

  .banner-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 6px;
  }

  .eyebrow {
    margin: 0;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: var(--color-accent);
    text-transform: uppercase;
    letter-spacing: 1px;
    font-weight: 700;
  }

  .header-links {
    display: inline-flex;
    align-items: center;
    gap: 12px;
  }
  .live-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.5px;
    color: #fff;
    background: #c62f2f;
    padding: 2px 8px;
    border-radius: 4px;
    text-decoration: none;
  }
  .live-pill .live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #fff;
  }
  .all-link {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: var(--color-state);
    text-decoration: none;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    /* Keep the link clear of the sticky nav when it's scrolled into view
       (anchor scroll + Playwright's scrollIntoView both align it to the
       viewport top, where the stuck nav would otherwise intercept the click). */
    scroll-margin-top: calc(var(--nav-height) + 12px);
  }

  .all-link:hover {
    text-decoration: underline;
  }
  /* On touch the 16 px link line is tapped through a 44 px strip around it (no layout change). */
  @media (hover: none), (pointer: coarse) {
    .all-link {
      position: relative;
    }
    .all-link::after {
      content: '';
      position: absolute;
      inset: -14px -8px;
    }
  }

  /* Four one-line cards across on desktop; below that a row that scrolls sideways, so the strip
     stays one line tall on a phone too. */
  .cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  @media (max-width: 959px) {
    .cards {
      grid-template-columns: none;
      grid-auto-flow: column;
      grid-auto-columns: minmax(280px, 1fr);
      overflow-x: auto;
      scrollbar-width: none;
    }
  }

  .card {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 0 10px;
    min-height: 44px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 4px;
    color: #e6e8ee;
    text-decoration: none;
    white-space: nowrap;
    transition:
      background-color 120ms,
      border-color 120ms;
  }

  .card:hover {
    background: color-mix(in srgb, var(--color-accent) 8%, transparent);
    border-color: var(--color-accent-edge);
  }

  .countdown {
    flex: none;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: #ffc850;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .card-title {
    flex: none;
    font-family: 'Bebas Neue', sans-serif;
    font-size: 17px;
    line-height: 1;
    color: #fff;
    letter-spacing: 0.5px;
  }

  .mission {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    color: var(--color-state);
  }
</style>

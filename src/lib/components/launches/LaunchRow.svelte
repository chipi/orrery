<script lang="ts">
  /**
   * Per-launch row component for /missions/launches Timeline.
   * Shows: T-0 countdown (upcoming) or formatted date (historic), vehicle,
   * payload, agency, tier chip, status chip, optional editorial note,
   * optional webcast-live indicator.
   *
   * PRD-020 M8 + M18 + M20.
   */

  import { localHref } from '$lib/locale';
  import {
    formatCountdown,
    formatNet,
    feedText,
    type LaunchEntry,
  } from '$lib/launches/manifest.js';
  import * as m from '$lib/paraglide/messages';
  import ProvenanceChip from './ProvenanceChip.svelte';
  import { launchStatusLabel } from '$lib/launches/status-label';
  import { nativeCompound } from '$lib/name-origins.js';
  import { getLocale } from '$lib/paraglide/runtime';

  let { entry, mode }: { entry: LaunchEntry; mode: 'upcoming' | 'historic' } = $props();

  // Tick once per minute for the T-0 countdown — cheap, no animation frame.
  let now = $state(new Date());
  $effect(() => {
    if (mode !== 'upcoming') return;
    const t = setInterval(() => (now = new Date()), 60_000);
    return () => clearInterval(t);
  });

  let timeLabel = $derived(
    mode === 'upcoming'
      ? formatCountdown(entry.net, now)
      : formatNet(entry.net, entry.net_precision),
  );

  // Origin-language rule: a vehicle/mission name shows in its native form in its
  // origin locale (ru: Протон-М/Бриз-М, zh-CN: 长征五号), English elsewhere.
  const locale = getLocale();
  function nativeOr(name: string): string {
    return nativeCompound(locale, name) ?? name;
  }

  function tierChipClass(t: string): string {
    if (t === 'T1') return 'tier tier-featured';
    if (t === 'T2') return 'tier tier-notable';
    if (t === 'T4') return 'tier tier-routine';
    return 'tier';
  }
</script>

<article class="launch-row" data-tier={entry.tier} data-launch-id={entry.id}>
  <div class="time-col">
    <time datetime={entry.net} class="net">{timeLabel}</time>
    {#if entry.webcast_live}
      <span class="live-chip" title={m.launches_row_live_chip_title()}
        ><span class="dot"></span>{m.launches_live_badge()}</span
      >
    {/if}
  </div>
  <div class="main-col">
    <h3 class="title">
      {nativeOr(entry.rocket_config_name)}
      <span class="separator">·</span>
      <span class="mission">{feedText(nativeOr(entry.mission_name ?? entry.name))}</span>
    </h3>
    {#if entry.editorial_note}
      <p class="editorial-note">{entry.editorial_note}</p>
    {/if}
    {#if entry.orrery_mission_ref}
      <a
        class="catalog-link"
        href={localHref(`/missions?id=${entry.orrery_mission_ref}`)}
        data-sveltekit-preload-data="hover"
      >
        {m.launches_open_in_orrery()}
      </a>
    {/if}
    <p class="meta">
      <span class="agency">{entry.agency_name}</span>
      {#if entry.orbit_name || entry.orbit_abbrev}
        <span class="separator">·</span>
        <span class="orbit">{entry.orbit_name ?? entry.orbit_abbrev}</span>
      {/if}
      {#if entry.pad_name}
        <span class="separator">·</span>
        <span class="pad">{feedText(entry.pad_name)}</span>
      {/if}
    </p>
  </div>
  <div class="badges-col">
    {#if entry.tier === 'T1'}
      <span class={tierChipClass(entry.tier)}>{m.launches_tier_featured()}</span>
    {:else if entry.tier === 'T4'}
      <span class={tierChipClass(entry.tier)}>{m.launches_tier_routine()}</span>
    {/if}
    <span class="status status-{entry.status.code.toLowerCase()}" title={entry.status.label}
      >{launchStatusLabel(entry.status)}</span
    >
    {#if entry.provenance_chain && entry.provenance_chain.length > 0}
      <ProvenanceChip chain={entry.provenance_chain} />
    {/if}
  </div>
</article>

<style>
  .launch-row {
    display: grid;
    /* A phone row: the date and state on a line of their own, then the name beside the badges (three
       columns left the name 110 px, and a long German badge pushed the row past the screen). */
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 12px;
    padding: 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    align-items: start;
    min-height: 60px;
    /* W4 (GH #274) — /missions/launches paints ~346 rows. content-visibility
     * lets the browser skip layout + paint for off-screen rows (the last of the
     * four long-list routes to get this; /fleet, /library, /credits already do).
     * intrinsic-size ≈ a row's height so the scrollbar + anchor offsets stay
     * stable while rows are culled. */
    content-visibility: auto;
    contain-intrinsic-size: auto 72px;
  }

  .time-col {
    display: flex;
    grid-column: 1 / -1;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
  }

  @media (min-width: 600px) {
    .launch-row {
      grid-template-columns: 100px minmax(0, 1fr) auto;
      gap: 12px;
    }
    .time-col {
      grid-column: auto;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
    }
  }

  @media (min-width: 768px) {
    .launch-row {
      grid-template-columns: 160px minmax(0, 1fr) auto;
      padding: 14px 18px;
    }
  }

  .net {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: #ffc850;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .live-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: var(--size-label);
    color: #ff5252;
    font-family: var(--font-mono, 'Space Mono', monospace);
    text-transform: uppercase;
  }

  .live-chip .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #ff5252;
    animation: pulse 1.5s ease-in-out infinite;
  }

  @keyframes pulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.4;
    }
  }

  .title {
    margin: 0;
    font-family: 'Bebas Neue', sans-serif;
    font-size: 18px;
    font-weight: 400;
    color: #fff;
    letter-spacing: 0.5px;
    line-height: 1.2;
  }

  .mission {
    color: var(--color-state);
  }

  .separator {
    color: var(--color-text-label);
    margin: 0 4px;
  }

  .editorial-note {
    margin: 4px 0 0;
    font-size: var(--size-body);
    color: rgba(230, 232, 238, 0.85);
  }

  .catalog-link {
    display: inline-block;
    margin-top: 6px;
    padding: 3px 8px;
    background: var(--color-accent-soft);
    border: 1px solid var(--color-accent-edge);
    border-radius: 2px;
    color: var(--color-state);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    text-decoration: none;
    transition: background-color 120ms;
  }
  .catalog-link:hover {
    background: color-mix(in srgb, var(--color-accent) 22%, transparent);
  }

  .meta {
    margin: 4px 0 0;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: rgba(230, 232, 238, 0.7);
  }

  .badges-col {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
  }

  .tier {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    padding: 3px 8px;
    border-radius: 2px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 700;
  }

  .tier-featured {
    background: rgba(255, 200, 80, 0.18);
    color: #ffc850;
    border: 1px solid rgba(255, 200, 80, 0.5);
  }

  .tier-routine {
    background: rgba(255, 255, 255, 0.04);
    color: rgba(230, 232, 238, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .status {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    color: rgba(230, 232, 238, 0.7);
  }

  .status-success {
    color: var(--color-state);
  }
  .status-failure {
    color: #ff5252;
  }
  .status-go {
    color: var(--color-state);
  }
</style>

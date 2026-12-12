<script lang="ts">
  import {
    contextLabel,
    distanceUnitLabel,
    distanceWithUnit,
    fmtScale,
    lightUnitLabel,
  } from '$lib/explore/format';
  import {
    NEIGHBORHOOD_CREDIT,
    SCHEMATIC_EXTENT,
    fmtExtent,
    isSchematicLevel,
  } from '$lib/explore/scale-extent';
  import Chip from '$lib/components/Chip.svelte';
  import { activeLocale, localHref } from '$lib/locale';
  import * as m from '$lib/paraglide/messages';
  import type { ExploreContextId } from '$lib/three/explore-scene-host';
  import { RUNG_LADDER, type ScaleReadout } from '$lib/universe/scale-readout';

  let {
    readout,
    contextId,
    blackHole,
    bodyHostName,
    panelCoverPx = 0,
    dockBelow = true,
  }: {
    readout: ScaleReadout | null;
    contextId: ExploreContextId;
    blackHole: boolean;
    bodyHostName: string;
    /** Width a docked side panel covers at the right edge; the strip sits left of it. */
    panelCoverPx?: number;
    /** The time dock is drawn under the strip (solar system only); without it the strip sits at
     *  the bottom edge. */
    dockBelow?: boolean;
  } = $props();

  const rightOffset = $derived(panelCoverPx > 0 ? `${12 + panelCoverPx}px` : undefined);

  // The six schematic levels have no live readout (their positions are drawn, not measured): the
  // level's real size across stands in its place, from one table (scale-extent.ts).
  const extent = $derived(
    !blackHole && isSchematicLevel(contextId) ? SCHEMATIC_EXTENT[contextId] : null,
  );
  const toScale = $derived(contextId === 'solar-system' || contextId === 'neighborhood');
  const credit = $derived(contextId === 'neighborhood' ? NEIGHBORHOOD_CREDIT : extent?.credit);
  const loc = $derived(activeLocale());

  // How long light took, one line per level where the figure has a published source (operator
  // 2026-12-10). Sources: the galactic centre at 8.178 kpc (GRAVITY 2019, A&A 625, L10) and the
  // disc's 100,000 ly (NASA Imagine); Andromeda at 783 kpc (McConnachie 2012) and Homo sapiens at
  // about 300,000 years (Hublin et al. 2017, Nature 546, 289); the Local Sheet's 10.4 Mpc (McCall
  // 2014) and the Oligocene's start at 33.9 Ma (ICS chart); the Virgo Cluster at 16.5 ± 1.1 Mpc
  // (Mei et al. 2007) and the Eocene's start at 56 Ma (ICS chart); Laniakea's 160 Mpc (Tully et
  // al. 2014), the Cambrian at 538.8 to 485.4 Ma (ICS chart) and the first trilobites near 521 Ma.
  // The Cosmic Web has none: its lookback time would be our own integration, not a published one.
  const LIGHT_LINE: Partial<Record<ExploreContextId, () => string>> = {
    'milky-way': m.explore_scale_light_line_milky_way,
    'local-group': m.explore_scale_light_line_local_group,
    'local-sheet': m.explore_scale_light_line_local_sheet,
    virgo: m.explore_scale_light_line_virgo,
    laniakea: m.explore_scale_light_line_laniakea,
  };
  const lightLine = $derived(extent ? LIGHT_LINE[contextId] : undefined);

  // On a phone the panel is a chip until tapped (operator 2026-12-10: always open, it took up to
  // 365 px of a small screen); from 600 px it is the open panel, as before.
  let open = $state(false);
  const chipValue = $derived(
    extent
      ? distanceWithUnit(fmtExtent(extent.ly, loc), 'ly')
      : readout
        ? distanceWithUnit(fmtScale(readout.primary.value), readout.primary.unit)
        : '',
  );
</script>

{#if (toScale && readout) || extent}
  <div class="scale-dock" class:no-dock={!dockBelow} style:right={rightOffset}>
    <div
      class="scale-strip"
      class:collapsed={!open}
      class:neighborhood={contextId === 'neighborhood'}
      class:schematic={!!extent}
      id="scale-panel"
    >
      <div class="scale-ladder" aria-hidden="true">
        {#each RUNG_LADDER as rung (rung)}
          <span
            class="rung"
            class:active={extent
              ? rung === 'ly' || rung === 'pc'
              : readout?.rung === rung || (readout?.rung === 'ly' && rung === 'pc')}
          >
            {distanceUnitLabel(rung === 'au' ? 'AU' : rung)}
          </span>
        {/each}
      </div>
      <!-- One structure on every level (operator 2026-12-07), only the information differs: units,
         distance ≈ companion, light time, level name, Data, then a small last row (to scale, or
         schematic and not to scale). A to-scale
         level reads the live view; a schematic level shows its real size across, fixed. -->
      {#if extent}
        <div class="scale-readout">
          <span class="primary">{distanceWithUnit(fmtExtent(extent.ly, loc), 'ly')}</span>
          <span class="companion"
            >≈ {distanceWithUnit(fmtExtent(extent.across.value, loc), extent.across.unit)}</span
          >
        </div>
        <div class="scale-light">
          {m.explore_scale_light_prefix()}: {fmtExtent(extent.ly, loc)}
          {lightUnitLabel('light-years')}
        </div>
        {#if lightLine}
          <p class="scale-light-line" data-testid="scale-light-line">{lightLine()}</p>
        {/if}
      {:else if readout}
        <div class="scale-readout" aria-hidden="true">
          <span class="primary"
            >{distanceWithUnit(fmtScale(readout.primary.value), readout.primary.unit)}</span
          >
          {#if readout.companion}
            <span class="companion"
              >≈ {distanceWithUnit(fmtScale(readout.companion.value), readout.companion.unit)}</span
            >
          {/if}
        </div>
        <div class="scale-light" aria-hidden="true">
          {m.explore_scale_light_prefix()}: {fmtScale(readout.lightTravel.value)}
          {lightUnitLabel(readout.lightTravel.unit)}
        </div>
      {/if}
      <div class="scale-context" aria-hidden="true">{contextLabel(contextId, bodyHostName)}</div>
      {#if contextId === 'solar-system'}
        <!-- One short "Data: …" row on every level (operator 2026-12-07); the detail (planets from
           JPL's orbital elements, mission paths from JPL Horizons) is on /credits and in the title. -->
        <a
          class="scale-source"
          href={localHref('/credits#src-data-catalogues')}
          title={m.explore_jpl_source()}>{m.jpl_source_short()}</a
        >
      {:else if credit}
        <!-- The catalogue behind the level's distances, where the repo documents one; a level with
           none shows no row. -->
        <a class="scale-source" href={localHref('/credits#src-data-catalogues')}
          >{m.explore_scale_credit_data({ source: credit.name })}</a
        >
      {/if}
      <!-- Last row, small, on every level: how the picture relates to the number. One number per
         panel (operator 2026-12-07): the scale bar's own length was a second, different distance.
         The level's article is the scale picker's Read more. -->
      <div class="scale-schematic-note" class:to-scale={!extent}>
        <span>{extent ? m.explore_scale_not_to_scale() : m.explore_scale_to_scale()}</span>
      </div>
    </div>
    <div class="scale-toggle">
      <Chip
        kind="toggle"
        active={open}
        aria-expanded={open}
        aria-controls="scale-panel"
        data-testid="scale-toggle"
        onclick={() => (open = !open)}>{m.explore_scale_short()} · {chipValue}</Chip
      >
    </div>
  </div>
{/if}

<style>
  /* v2 scale ruler HUD (PRD-030 / RFC-032). Bottom-left, unobtrusive. */
  /* #45 unified scale strip — one bottom-right box on every shell. Same slot the
     old .scale-hud used (proven not to overlap the bottom control stack); the
     picker no longer shares this corner, so nothing collides here now. */
  /* The dock holds the panel's place; on a phone the chip sits there and the panel opens above it. */
  .scale-dock {
    position: absolute;
    right: 12px;
    /* The bottom-left column's 14 px on every scale (operator 2026-12-07): on a wide desktop the
       solar system's time dock sits bottom-left, clear of this box; narrower windows lift it below. */
    bottom: 14px;
    z-index: 6;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    pointer-events: none;
  }
  .scale-toggle {
    display: none;
    pointer-events: auto;
  }
  .scale-strip {
    padding: 9px 11px;
    background: rgba(6, 10, 22, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 6px;
    backdrop-filter: blur(5px);
    font-family: var(--font-mono, 'Space Mono', monospace);
    color: #dde4ff;
    pointer-events: none;
    box-sizing: border-box;
  }
  /* Fixed box, the same on all eight levels: the strip never resizes with its text (UXD-021).
     232 px holds the longest size row and level name; under 600 px, 190 px (the rows wrap). */
  .scale-strip {
    inline-size: 232px;
  }
  /* The last row on every level (to scale / not to scale) reads quieter than the rows above it by
     case and spacing, not size: the type floor is 11 px (AGENTS.md). */
  .scale-schematic-note {
    margin-top: 7px;
    font-size: var(--size-label);
    line-height: 1.4;
    letter-spacing: 0;
    text-transform: none;
    color: var(--color-text-label);
  }
  .scale-light-line {
    margin: 5px 0 0;
    font-family: var(--font-reading);
    font-size: var(--size-label);
    line-height: 1.4;
    color: var(--color-text-label);
  }
  .scale-ladder {
    display: flex;
    gap: 4px;
    margin-bottom: 6px;
  }
  .scale-ladder .rung {
    font-size: var(--size-label);
    letter-spacing: 1px;
    text-transform: uppercase;
    padding: 1px 5px;
    border-radius: 3px;
    color: var(--color-text-label);
    background: rgba(255, 255, 255, 0.04);
  }
  .scale-ladder .rung.active {
    color: #04121a;
    background: var(--color-accent);
    font-weight: 700;
  }
  .scale-readout {
    display: flex;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
  }
  .scale-readout .primary {
    font-size: 15px;
    color: #fff;
  }
  .scale-readout .companion {
    font-size: 11px;
    color: var(--color-state);
  }
  .scale-light {
    font-size: var(--size-label);
    color: var(--color-text-label);
    margin-top: 2px;
  }
  .scale-context {
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--color-text-label);
    margin-top: 6px;
  }

  .scale-source {
    display: block;
    margin-top: 6px;
    font-size: var(--size-label);
    line-height: 1.35;
    color: var(--color-text-label);
    text-decoration: none;
    pointer-events: auto;
  }

  .scale-source:hover,
  .scale-source:focus-visible {
    color: var(--color-state);
    text-decoration: underline;
  }
  /* Touch: the row itself is 44 px (in flow, so it overlaps none of the rows around it). */
  :global(html[data-touch]) .scale-source {
    display: flex;
    align-items: center;
    min-block-size: 44px;
    margin-top: 0;
  }

  /* Compact the scale strip on phones and lift it ABOVE the two stacked bottom
     bars (the Ruler/Controls/Missions drawer + the Scale/time controls, which
     together occupy ~96px from the bottom edge) so it no longer overlaps them. */
  /* The fixed 232 px box reaches back over the time dock's right end below 900 px (the dock
     ends near x 590), so it lifts above the dock there too. */
  @media (max-width: 899px) {
    .scale-dock {
      bottom: 104px;
    }
  }
  @media (max-width: 767px) {
    .scale-strip {
      padding: 7px 9px;
    }
    .scale-readout .primary {
      font-size: 13px;
    }
  }
  @media (max-width: 599px) {
    .scale-strip {
      inline-size: 190px;
    }
    .scale-toggle {
      display: block;
    }
    .scale-strip.collapsed {
      display: none;
    }
    /* The 170 px inside fits the ladder with no room to spare in es / it / pt-BR / hi and 10 px
       short in de (LICHTJAHRE): tighter tracking and padding give back about 20 px. */
    .scale-ladder {
      gap: 3px;
    }
    .scale-ladder .rung {
      padding: 1px 4px;
      letter-spacing: 0.5px;
    }
  }
  /* No time dock under it (every scale but the solar system) and no footer on a scene page: the
     strip sits at the bottom-left column's 14 px (HudStackBL), and on touch at the safe-area edge. */
  .scale-dock.no-dock {
    bottom: 14px;
  }
  :global(html[data-touch]) .scale-dock.no-dock {
    bottom: max(12px, env(safe-area-inset-bottom, 0px));
  }
  /* Touch portrait at the solar system: the 44 px chips put the tab row's top edge 108 px up
     (measured: dock 56 + 8 + 4 gap + 40 tabs), so the strip clears it by 4 px instead of sitting
     4 px under it (L26). */
  :global(html[data-touch]) .scale-dock:not(.no-dock) {
    bottom: 112px;
  }
  /* Touch landscape at the solar system (phone and iPad, plan D14): the time dock sits bottom-left
     and the drawer's tab row (8 px up, 34 px tall) bottom-right, under the strip; the strip sits
     8 px above the tabs instead of floating at the portrait height. */
  :global(html[data-touch][data-orientation='landscape']) .scale-dock:not(.no-dock) {
    bottom: 50px;
  }
</style>

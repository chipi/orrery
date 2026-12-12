<script lang="ts">
  import Chip from '$lib/components/Chip.svelte';
  let { data } = $props();
  import { metaDescription } from '$lib/seo';
  import { dataLoadFailed } from '$lib/data/core';
  import { ensureHorizonsOrbits } from '$lib/data/horizons-orbits';
  import { onMount, onDestroy, untrack } from 'svelte';
  import { exploreContext } from '$lib/explore-context';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { base } from '$app/paths';
  import * as THREE from 'three';
  import { createExploreRenderStack } from '$lib/three/explore-render-stack';
  import { PLANETS } from '$lib/explore-scene';
  import {
    trackItemClick,
    trackViewToggle,
    trackLayerToggle,
    trackExploreDepth,
  } from '$lib/analytics';
  import {
    resolveQualitySource,
    type QualityConfig,
    type QualityTier,
  } from '$lib/quality/quality-tier';
  import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
  import RenderingDebugRegistrar from '$lib/components/RenderingDebugRegistrar.svelte';
  import QualitySettingsModal from '$lib/components/QualitySettingsModal.svelte';
  import type { QualitySource } from '$lib/components/debug-panel-context';
  import { attachFrameMonitor, type FrameMonitorHandle } from '$lib/quality/frame-monitor';
  import { createRouteLifecycle } from '$lib/three/route-lifecycle';
  // /explore v2 "The Known Universe" (PRD-030 / RFC-032). The neighborhood scene
  // is dynamically imported at the boundary so v1's bundle + first paint stay
  // untouched (RFC C-F).
  import { CTX_ORDER, type ShellId } from '$lib/explore/scale-shell-controller';
  import {
    chipOf,
    isBodyHidden,
    isBodyInScene,
    resolveBodyRef,
    type BodyChip,
    type BodyRef,
    type SceneMembers,
  } from '$lib/explore/body-ref';
  import { INDEX_NEEDS_3D, type ScaleIndexRow } from '$lib/explore/scale-index';
  import { createExploreSolarScene } from '$lib/three/explore-solar-scene';
  import {
    createExploreSceneHost,
    type ExploreContextId,
    type ExploreHoverData,
  } from '$lib/three/explore-scene-host';
  import type { ScaleReadout } from '$lib/universe/scale-readout';
  import { type IconicTrajectoryHandle } from '$lib/three/iconic-trajectory';
  import {
    getPlanets,
    getSun,
    getMissionIndex,
    getMission,
    getLocalGroup,
    type MilkyWayObject,
    type LocalGroupMember,
    type LocalSheetMember,
    type VirgoMember,
    type LaniakeaMember,
    type CosmicWebMember,
    type BlackHole,
    type NamedStar,
    type LocalizedNamedStar,
    type ExoplanetPlanet,
    type ExoplanetSystem,
    type ExoplanetOverlay,
    type LocalizedCultureDoor,
    type DeepSkyObject,
    type DeepSkyTextOverlay,
  } from '$lib/data';
  import { findDeepSkyImage, type DeepSkyImage } from '$lib/deep-sky';
  import { outerOverlay } from '$lib/explore/outer-overlay.svelte';
  import StarPanel from '$lib/components/StarPanel.svelte';
  import ExoplanetPanel from '$lib/components/ExoplanetPanel.svelte';
  import MassPeriodChart from '$lib/components/MassPeriodChart.svelte';
  import DeepSkyPanel from '$lib/components/DeepSkyPanel.svelte';
  import HrDiagram from '$lib/components/HrDiagram.svelte';
  import CausalityMap from '$lib/components/CausalityMap.svelte';
  import MilkyWayPanel from '$lib/components/MilkyWayPanel.svelte';
  import LocalGroupPanel from '$lib/components/LocalGroupPanel.svelte';
  import LocalSheetPanel from '$lib/components/LocalSheetPanel.svelte';
  import VirgoPanel from '$lib/components/VirgoPanel.svelte';
  import LaniakeaPanel from '$lib/components/LaniakeaPanel.svelte';
  import CosmicWebPanel from '$lib/components/CosmicWebPanel.svelte';
  import BlackHolePanel from '$lib/components/BlackHolePanel.svelte';
  import CultureDoorCard from '$lib/components/CultureDoorCard.svelte';
  import ScaleIndex, { indexAriaLabel } from '$lib/components/ScaleIndex.svelte';
  import type { AnonymousStar } from '$lib/universe/anonymous-star';
  import { localeFromPage, localHref } from '$lib/locale';
  import { createIconicSelectionService } from './iconic-selection.svelte';
  import { auToPx } from '$lib/scale';
  import { cue } from '$lib/sensory/feedback';
  import { sensory } from '$lib/sensory/state.svelte';
  import { keplerChord } from '$lib/sensory/sonify/kepler-chord';
  import {
    destinationPos,
    earthPos,
    lambertArc,
    outboundArc,
    type Vec2,
  } from '$lib/physics/transfer/mission-arc';
  import { PLANET_STATS, auLightTime } from '$lib/physics/util/planet-stats';
  import TacticalScan from '$lib/components/TacticalScan.svelte';
  import { missionDestToHeliocentricDestinationId } from '$lib/mission-dest';
  import { dateToSimDay } from '$lib/sim-day';
  import { DESTINATIONS, type DestinationId } from '$lib/physics/transfer/lambert-grid.constants';
  import {
    SMALL_BODIES,
    smallBodyById,
    sampleOrbitPoints,
    smallBodyPosition,
  } from '$lib/explore/small-bodies';
  import { onReducedMotionChange } from '$lib/reduced-motion';
  import type { LocalizedPlanet } from '$types/planet';
  import type { LocalizedSun } from '$types/sun';
  import type { Mission } from '$types/mission';
  import PlanetPanel from '$lib/components/PlanetPanel.svelte';
  import SunPanel from '$lib/components/SunPanel.svelte';
  import SizesOverlay from './SizesOverlay.svelte';
  import HoverTooltip from './HoverTooltip.svelte';
  import BlackHoleNotes from './BlackHoleNotes.svelte';
  import AnonStarTag from './AnonStarTag.svelte';
  import WarpOverlays from './WarpOverlays.svelte';
  import ScaleNav from './ScaleNav.svelte';
  import LevelContextCard from '$lib/components/LevelContextCard.svelte';
  import ExploreHint from '$lib/components/ExploreHint.svelte';
  import SunCompass from './SunCompass.svelte';
  import ScaleStrip from './ScaleStrip.svelte';
  import TimeDock from './TimeDock.svelte';
  import HudControls from './HudControls.svelte';
  import SmallBodyPanel from '$lib/components/SmallBodyPanel.svelte';
  import SatellitePanel from '$lib/components/SatellitePanel.svelte';
  import BeltPanel from '$lib/components/BeltPanel.svelte';
  import MissionPanel from '$lib/components/MissionPanel.svelte';
  import OrbitRuler from '$lib/components/OrbitRuler.svelte';
  import RegimePanel from '$lib/components/RegimePanel.svelte';
  import { getOrbitRegimesExplore } from '$lib/data';
  import type { OrbitRegime } from '$types/orbit-regime';
  import ScienceLayersPanel from '$lib/components/ScienceLayersPanel.svelte';
  import VisuallyHiddenH1 from '$lib/components/VisuallyHiddenH1.svelte';
  import { audio } from '$lib/audio-state.svelte';
  import { onLayerChange, setLayer } from '$lib/science-layers';
  import { onScienceLensChange } from '$lib/science-lens';
  import * as m from '$lib/paraglide/messages';
  import { getLocale } from '$lib/paraglide/runtime';
  import { PATHS_LEGEND } from '$lib/explore/paths-legend';
  import { computeLensPanel, scaleNavBackTarget, type ScaleNavExit } from '$lib/explore/lens-panel';
  import { watchExploreLayers } from '$lib/explore/layer-watchers';
  import { createUrlGuards, setupExploreUrlSync } from '$lib/explore/explore-url-sync.svelte';
  import { SATELLITE_STATS } from '$lib/explore/format';

  // Planet visual config (PlanetVisual / SatelliteDef / PLANETS) now lives in
  // $lib/explore-scene as the single source of truth, shared with the AR
  // renderer — imported at the top of this <script>.

  let container: HTMLDivElement | undefined = $state();
  let canvas2d: HTMLCanvasElement | undefined = $state();
  let view: '3d' | '2d' = $state('3d');
  let localizedPlanets: LocalizedPlanet[] = $state([]);
  let localizedSun: LocalizedSun | null = $state(null);
  let selectedId: string | null = $state(null);

  // The INDEX of the scale on screen (UXD-017): the keyboard / screen-reader / TV way to every
  // selectable object without the pointer-only canvas. One open state for all eight scales; it
  // stays open across a scale jump on a fine pointer and closes on a coarse one.
  let indexOpen = $state(false);
  // The level card's side panel (Read more in the picker's ladder). It and the INDEX share the
  // left side: opening one closes the other.
  let levelOpen = $state(false);
  $effect(() => {
    if (indexOpen) untrack(() => (levelOpen = false));
  });
  // On a desktop the MISSIONS tab's panel (the iconic-missions legend, shown while PATHS is on)
  // takes the same left slot: opening any of the three closes the other two. Touch keeps the
  // legend in its own drawer tab, so nothing is closed there.
  const leftSlotShared = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  $effect(() => {
    if ((indexOpen || levelOpen) && leftSlotShared()) {
      untrack(() => {
        if (layers.paths) {
          layers.paths = false;
          clearSelectionIfHidden('paths');
        }
      });
    }
  });
  $effect(() => {
    if (layers.paths && leftSlotShared())
      untrack(() => {
        indexOpen = false;
        levelOpen = false;
      });
  });
  /** A phone drawer of the solar-system HUD is open: the INDEX handle hides under it. */
  let exploreDrawerOpen = $state(false);
  // The Sun and each planet carry their own colour as the dot of their row (the scene's catalogue);
  // every other solar-system row keeps the default grey dot.
  const SOLAR_DOT: Record<string, string> = {
    sun: '#ffcc33',
    ...Object.fromEntries(PLANETS.map((p) => [p.id, p.css])),
  };
  const indexRows = $derived({
    ...data.scaleIndex,
    'solar-system': data.scaleIndex['solar-system'].map((r) =>
      !SOLAR_DOT[r.id] || (r.kind !== 'sun' && r.kind !== 'planet')
        ? r
        : { ...r, color: SOLAR_DOT[r.id] },
    ),
  });

  // ─── Consolidated panel / layer / camera state (Action 7, #326) ──
  // Replaced 11 standalone $state bools previously scattered between
  // lines 699..1205. Three typed bags + a single reset funnel make
  // the surface easier to scan and impossible to half-reset on
  // route exit or canvas-clear.

  /** Detail-panel toggles — closed all-at-once by `resetExplorePanelState`. */
  let panelState = $state({
    planet: false,
    sun: false,
    sizes: false,
    smallBody: false,
    satellite: false,
    belt: false,
    star: false,
    exoplanet: false,
  });

  // /explore v2 Slice 1 — named-star selection + the anonymous-star tap readout.
  let namedStars = $state<NamedStar[]>([]);
  // Slice 2 — the exoplanet selected inside a BodyScene (drives ExoplanetPanel).
  let selectedExoplanet = $state<{
    planet: ExoplanetPlanet;
    hostName: string;
    overlay: ExoplanetOverlay | null;
  } | null>(null);
  let closeExoplanetFn: (() => void) | null = null;
  let namedStarById = $derived(new Map(namedStars.map((s) => [s.id, s])));
  let selectedStarId = $state<string | null>(null);
  let localizedStar = $state<LocalizedNamedStar | null>(null);
  let anonStar = $state<(AnonymousStar & { shownAt: number }) | null>(null);

  // Heliocentric scale ruler + zone panel state (#357). Mirrors the
  // /earth /moon /mars rulers — Sun → terrestrial → belt → giants →
  // Kuiper → scattered → heliopause → Oort. Residents click → deep-
  // link via `?id=<body-id>` to the existing /explore body resolver.
  let exploreRegimes: OrbitRegime[] = $state([]);
  let exploreRegimePanelOpen = $state(false);
  let selectedExploreRegimeId = $state<string | null>(null);
  // The ruler row under the pointer or keyboard focus, and the host's drawing hook (UXD-024).
  let hoverExploreRegimeId = $state<string | null>(null);
  let setRegimeHighlightFn = $state<((hover: string | null, active: string | null) => void) | null>(
    null,
  );
  // The zones belong to the solar-system scale: leaving it (or a black-hole takeover) clears the
  // drawing even while a zone panel is still open.
  $effect(() => {
    const here = contextId === 'solar-system' && !activeBlackHole;
    setRegimeHighlightFn?.(
      here ? hoverExploreRegimeId : null,
      here && exploreRegimePanelOpen ? selectedExploreRegimeId : null,
    );
  });
  let selectedExploreRegime = $derived(
    selectedExploreRegimeId
      ? (exploreRegimes.find((r) => r.id === selectedExploreRegimeId) ?? null)
      : null,
  );
  // A resident is a link only when the scene has an object for it (UXD-019): Pallas, Hygiea,
  // Quaoar and Sedna list as plain text until they have data.
  function hasSceneObject(id: string): boolean {
    const ref = resolveBodyRef(id, bodyMembership);
    return !!ref && isBodyInScene(ref, sceneMembers);
  }
  let exploreSelectableIds = $derived(
    new Set(
      exploreRegimes.flatMap((r) => r.residents?.map((res) => res.id) ?? []).filter(hasSceneObject),
    ),
  );

  function openExploreRegime(id: string) {
    selectedExploreRegimeId = id;
    exploreRegimePanelOpen = true;
    const url = new URL(window.location.href);
    url.searchParams.set('regime', id);
    goto(url.pathname + url.search, { replaceState: true, noScroll: true, keepFocus: true });
  }
  function closeExploreRegime() {
    exploreRegimePanelOpen = false;
    const url = new URL(window.location.href);
    url.searchParams.delete('regime');
    goto(url.pathname + (url.search ? url.search : ''), {
      replaceState: true,
      noScroll: true,
      keepFocus: true,
    });
  }
  // Load /explore zones — must be browser-only (relative-URL fetch
  // breaks during SSR per @sveltejs/kit; same pattern /moon and /mars
  // use). The deep-link `?regime=` resolver fires once the regimes
  // land.
  onMount(async () => {
    try {
      exploreRegimes = await getOrbitRegimesExplore(getLocale());
    } catch (err) {
      dataLoadFailed(err);
    }
  });
  $effect(() => {
    void exploreRegimes;
    if (exploreRegimes.length === 0) return;
    const id = page.url.searchParams.get('regime');
    if (id && exploreRegimes.some((r) => r.id === id)) {
      selectedExploreRegimeId = id;
      exploreRegimePanelOpen = true;
    }
  });

  // Iconic-mission selection — service factory consolidates the old
  // `pathsLegendSelectedId` / `pathsLegendMission` / `highlightedMissionId`
  // / `panelState.pathsLegend` quartet into a single $state object with
  // action methods. See `./iconic-selection.svelte.ts` for the contract.
  // Idiomatic Svelte 5 pattern (per docs §"$state in classes / modules":
  // mutate-not-reassign on the shared object).
  const iconic = createIconicSelectionService();

  // A mission link in a body panel opens the MissionPanel in place, over the body panel: the
  // body stays selected and closing the mission returns to it. A path mission opened from the
  // legend or a trajectory is the other kind; selecting another body closes only the first.
  let missionFromBodyId = $state<string | null>(null);
  // The mission panel is stacked on a body panel: that one is covered, and the mission's back chip
  // returns to it.
  const missionOverBody = $derived(
    missionFromBodyId !== null &&
      iconic.state.panelOpen &&
      iconic.state.selectedId === missionFromBodyId,
  );
  $effect(() => {
    if (!iconic.state.panelOpen) missionFromBodyId = null;
  });
  function openMissionInPlace(missionId: string): void {
    missionFromBodyId = missionId;
    void iconic.openMission(missionId, localeFromPage(page));
  }

  /** Visibility-layer master toggles (NOT the per-body layer flags —
   *  those live in `layers` further down). */
  let layerState = $state({
    lens: false,
    hover: false,
  });

  /** `focusedOnPlanet` flips true when the camera transition into a
   *  selected planet completes — gates gravity / atmo / temp overlay
   *  rows so they only paint after the camera settles. */
  let cameraState = $state({
    focusedOnPlanet: false,
  });

  /** Close every detail panel in one call. */
  function resetExplorePanelState(): void {
    panelState.planet = false;
    panelState.sun = false;
    panelState.sizes = false;
    panelState.smallBody = false;
    panelState.satellite = false;
    panelState.belt = false;
    // Iconic-mission selection (panel + selectedId + hoveredId + pending
    // debounce timer) is owned by the service — single reset() call.
    iconic.reset();
  }

  // Roving keyboard nav for the iconic-mission legend — mirrors /iss.
  // Up/Down move the highlight (wrapping at both ends), Home/End jump to
  // first/last, Esc clears.
  //
  // Arrows move DOM FOCUS ONLY — the committed selection (is-selected)
  // and the open panel stay put while you traverse. Each focused row's
  // onfocus sets hoveredId so the arc + tagline preview where you are
  // without committing. Enter/Space commit via the native button onclick
  // → selectMission.
  let legendRowEls: HTMLButtonElement[] = [];

  function onLegendKeydown(e: KeyboardEvent, i: number): void {
    if (e.key === 'Escape') {
      iconic.reset();
      return;
    }
    const n = PATHS_LEGEND.length;
    if (n === 0) return;
    let next: number;
    if (e.key === 'ArrowDown') next = (i + 1) % n;
    else if (e.key === 'ArrowUp') next = (i - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    else return;
    e.preventDefault();
    // Focus only — selection is committed on Enter/click, not on move.
    legendRowEls[next]?.focus();
  }

  let selectedSmallBodyId: string | null = $state(null);

  // Tour / single-episode collaboration (PRD-016 §S11 / RFC-019 §12):
  // when a detail panel opens during ACTIVE audio playback (full tour
  // OR a single-episode play), collapse the audio overlay to compact
  // mode so the panel the narrator just opened is fully visible.
  // 2026-06-19 — was gated on `audio.tourActive` only, so single-
  // episode previews (the most common entry point) kept the overlay
  // at full width and the panel sat behind it. User report: "tour does
  // not go to compact mode and overlays details panel".
  $effect(() => {
    if (
      audio.currentEpisode &&
      audio.open &&
      (panelState.planet || panelState.sun || panelState.smallBody) &&
      !audio.compact
    ) {
      audio.compact = true;
    }
  });
  let selectedSmallBody = $derived(
    selectedSmallBodyId ? (smallBodyById.get(selectedSmallBodyId) ?? null) : null,
  );

  // Natural-satellite selection (#304 Slice 1). Each satellite is
  // uniquely keyed by `${parentPlanetId}:${satelliteId}` to keep
  // collisions impossible if two parents ever share a moon name.
  let selectedSatelliteKey: string | null = $state(null);

  // Belt selection (v0.7.x — user feedback 2026-06-06). One of
  // 'asteroid' | 'kuiper'; opens the BeltPanel via the same pickAid
  // raycast path the planets / small bodies use.
  let selectedBeltId: string | null = $state(null);
  // The Sun's selection: its panel has no id of its own to hold.
  let selectedSun = $state(false);

  // ─── Layers (issue #32) ──────────────────────────────────────────
  // Four toggleable visibility layers — Sun is always on (centre of
  // the scene). All default to true so first paint matches today.
  // Runtime-only state per CLAUDE.md (no localStorage).
  let layers = $state({
    planets: true,
    // The orbit lines of planets, dwarfs and comets (2026-12-04): off at first, so the scene opens
    // as the hero shots do (bodies, no rings); a selected body still shows its own orbit.
    orbits: false,
    dwarfs: true,
    comets: true,
    interstellar: true,
    // PATHS — iconic spacecraft trajectories (#306). Default OFF so the
    // heliocentric view doesn't open visually busy; user opts in via
    // the chip, or the Curator Tour toggles it on at the relevant beat.
    paths: false,
  });

  // Analytics: which visibility layers people toggle on /explore. Diff
  // against the prior state so we emit one layer-toggle per actual change.
  const _prevLayers: Record<string, boolean> = { ...layers };
  $effect(() => {
    for (const k of Object.keys(layers) as (keyof typeof layers)[]) {
      if (layers[k] !== _prevLayers[k]) {
        trackLayerToggle('explore', k, layers[k]);
        _prevLayers[k] = layers[k];
      }
    }
  });

  // Iconic-mission legend (#306) — sized in JS so it never overflows the
  // viewport. It hangs off the bottom of the fixed .hud-controls column
  // (position:absolute; top:100%), so its real distance from the viewport
  // top = nav + the dynamic chip-stack height; a static CSS calc can't
  // know that. Measure the legend's actual top and cap its height to the
  // remaining space (16px tail), letting the roster scroll internally.
  let pathsLegendEl: HTMLDivElement | undefined = $state();
  function sizePathsLegend(): void {
    const el = pathsLegendEl;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    // The lower-left stack (the folded orbit ruler, PLANET SCALES, the time dock) stays reachable:
    // the legend ends above its highest member and the list scrolls when that is not enough.
    let stackTop = window.innerHeight - 16;
    for (const sel of [
      '.ruler-desktop-only .ruler',
      '[data-testid="sizes-toggle"]',
      '.time-controls',
    ]) {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      if (r && r.height > 0 && r.top > top) stackTop = Math.min(stackTop, r.top - 8);
    }
    el.style.maxHeight = Math.max(140, stackTop - top) + 'px';
  }
  $effect(() => {
    // Re-measure whenever the legend is shown — after the DOM commits so
    // getBoundingClientRect().top reflects the rendered chip stack.
    void exploreRegimes.length; // the ruler arrives with its data: measure again
    if (layers.paths) requestAnimationFrame(sizePathsLegend);
  });

  // Time playback (#351 Layer 1) — user control over the live `simT`
  // clock that propagates planets, moons, and small bodies. The pills
  // are days-per-second (matching the guide-explore narration: "one day
  // per second, ten days, a hundred"); 1× ≡ 1 day/sec. This layer
  // governs the EXISTING synthetic clock only — real-calendar anchoring
  // (date readout, "Today") is Layer 2. prefers-reduced-motion still
  // wins as the hard freeze (ADR-025), independent of `simPaused`.
  const DAYS_PER_YEAR = 365.25; // simT is in years; pills are days/sec
  let simSpeed = $state(10);
  let simPaused = $state(false);
  // #351 Layer 2-B — give the clock a real calendar meaning WITHOUT
  // touching the (artistic) a0 start angles. Convention: simT=0 ≡ the
  // page-load day. The chip shows the running simulated date; clicking it
  // resets the clock to today. Layer 2-A (real J2000 longitudes) is a
  // separate, revertible swap of the 8 a0 constants on top of this.
  let simDateLabel = $state('');
  let resetSimToToday: (() => void) | null = null;
  // ESC closes the sizes overlay. Using a window listener here (gated
  // by panelState.sizes) so the dialog is keyboard-dismissible without a
  // svelte:window element inside the {#if} block, which prettier
  // doesn't like nested.
  $effect(() => {
    if (!panelState.sizes) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') panelState.sizes = false;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  let hoverData: ExploreHoverData | null = $state(null);
  // Hover-card lens state: when both the master lens AND the 'hover'
  // layer are on, the tooltip expands with click-through chips into
  // /science. When the lens is off, the tooltip behaves as it always
  // did (always-on terse text). When the lens is on but the 'hover'
  // layer is off, the tooltip is hidden — letting users opt for a
  // fully clean view of the scene.
  let stopLensWatch: (() => void) | undefined;
  let stopHoverLayerWatch: (() => void) | undefined;
  let tooltipVisible = $derived(hoverData !== null && (!layerState.lens || layerState.hover));
  let tooltipExpanded = $derived(layerState.lens && layerState.hover);
  let cleanup: (() => void) | undefined;
  // Audio-tour camera-control listener teardown — set inside onMount
  // where camR / camT closures live, called from the main cleanup
  // block at unmount so we don't leak listeners on route change.
  let tourCameraTeardown: (() => void) | undefined;
  // Iconic trajectory handles (#306 Slice A). Populated inside onMount
  // after the scene mounts; exposed at component scope so the layers
  // toggle effect can flip visibility without touching the scene
  // directly.
  let iconicTrajectoryHandles: IconicTrajectoryHandle[] = [];
  // PATHS layer visibility binding.
  $effect(() => {
    const visible = layers.paths;
    for (const h of iconicTrajectoryHandles) h.setVisible(visible);
  });

  // PATHS legend roster — color + display name + mission_id for each
  // iconic trajectory. Hard-coded (mirrors ICONIC_TRAJECTORY_IDS +
  // colors in static/data/trajectories/<id>.json) to avoid a second
  // fetch round-trip just for the legend swatches. The orbiter-tour
  // variants (cassini-tour, galileo-tour, juno-tour) share colors +
  // mission with the main entry, so they don't get separate rows.

  // Arc-highlight effect — pushes the live "highlighted trajectory" id
  // into each iconic-trajectory handle's setHighlight. The id is the
  // hovered mission when one is hovered, falling back to the selected
  // mission so the user always sees which path the open panel is for.
  // setHighlight is a Three.js side effect (third-party library write),
  // which is the canonical $effect use case per the Svelte 5 docs.
  $effect(() => {
    const id = iconic.state.hoveredId ?? iconic.state.selectedId;
    const all = iconic.state.showAll;
    for (const h of iconicTrajectoryHandles) h.setHighlight(h.missionId === id, id != null, all);
  });

  // ─── Mission overlay (Theme A.A1 — v0.1.10 / issue #16) ──────────
  // When `/explore?mission=ID` is loaded, fetch the mission and
  // compute its outbound arc once. Rendered as a 2D Canvas line in
  // draw2d (3D rendering is stretch — deferred to a follow-up).
  let overlayMission: Mission | null = $state(null);
  let overlayArcPx: { x: number; z: number }[] = $state([]);
  let overlayArrivalPx: { x: number; z: number } | null = $state(null);

  // DebugPanel "Rendering" tab bridge (#334). Filled in onMount after
  // the renderer + composer + bloom pass are built; null until then.
  let liveRenderer: THREE.WebGLRenderer | null = $state(null);
  let liveQuality: QualityConfig | null = $state(null);
  let liveQualitySource: QualitySource = $state('fallback');
  let liveBloomPass: UnrealBloomPass | null = $state(null);
  let liveFrameMonitor: FrameMonitorHandle | null = $state(null);
  // QualitySettingsModal bridge (#339). Shown from first paint with a
  // 'medium' default; onMount updates it to the actually-resolved tier.
  let activeQualityTier: QualityTier = $state('medium');
  $effect(() => {
    const id = page.url.searchParams.get('mission');
    if (!id) {
      overlayMission = null;
      overlayArcPx = [];
      overlayArrivalPx = null;
      return;
    }
    let cancelled = false;
    void (async () => {
      const idx = await getMissionIndex();
      const entry = idx.find((m) => m.id === id);
      if (!entry || cancelled) return;
      const mission = await getMission(id, entry.dest, localeFromPage(page));
      if (!mission || cancelled) return;
      const depDay = dateToSimDay(mission.departure_date) ?? 0;
      const earthDep = earthPos(depDay);
      const helioId = missionDestToHeliocentricDestinationId(entry.dest);
      const arcBodyId: DestinationId = helioId ?? 'mars';
      const destA = DESTINATIONS[arcBodyId].a;
      const vInf = mission.flight?.arrival?.v_infinity_km_s;
      // The real transfer between Earth and the target on the mission's dates (Lambert, JPL
      // positions); the Hohmann-shaped arc only when no single-revolution conic fits.
      const arrDay = depDay + (mission.transit_days ?? 0);
      const arc: Vec2[] =
        (mission.transit_days
          ? lambertArc(earthDep, destinationPos(arrDay, arcBodyId), depDay, arrDay, 120)
          : null) ?? outboundArc(earthDep, 120, destA, vInf);
      overlayMission = mission;
      overlayArcPx = arc.map((p) => ({ x: auToPx(p.x), z: auToPx(p.z) }));
      const arr = arc[arc.length - 1];
      overlayArrivalPx = { x: auToPx(arr.x), z: auToPx(arr.z) };
    })();
    return () => {
      cancelled = true;
    };
  });

  // Lookup keyed by id; reactive to localizedPlanets.
  let planetById = $derived(new Map(localizedPlanets.map((p) => [p.id, p])));
  let selectedPlanet = $derived(selectedId ? (planetById.get(selectedId) ?? null) : null);

  // /explore v2 (PRD-030 / RFC-032) — scale-ruler HUD + boundary state, pushed
  // from the render loop. `scaleReadout` is the fitting distance measure for the
  // current zoom; `contextId` which scale-shell we're in (solar system vs stellar neighborhood).
  let scaleReadout = $state<ScaleReadout | null>(null);
  // How far a docked side panel reaches in from the right edge (measured by the host).
  let panelCoverPx = $state(0);
  // The solar system's navigator is flush right (right = panel cover + 8); the HUD row stops
  // 12 px before its left edge, so the two rows never overlap.
  let scaleNavWidth = $state(0);
  let hudMobileRowsHeight = $state(0);
  let contextId = $state<ExploreContextId>('solar-system');
  // Publish the live scale context to the global store so the Nav highlights the
  // active scale-shell menu item (the URL ?context is cleared after the jump, so
  // it can't drive the highlight). Reset on leave.
  $effect(() => {
    exploreContext.set(contextId);
    // Scale-shell depth reached. This effect already runs exactly on a context
    // change (not per frame), and trackExploreDepth dedupes per level, so a
    // visitor who walks out to laniakea and back logs each shell once.
    trackExploreDepth(contextId);
  });
  onDestroy(() => exploreContext.set(null));

  let lensPanel = $derived.by(() =>
    computeLensPanel({
      blackHoleActive: !!activeBlackHole,
      contextId,
      activeBodyHostId,
      exoplanetHostIds,
    }),
  );
  // Slice 2: the exoplanet host whose BodyScene is active (breadcrumb crumb) + the
  // set of host ids that have a system to descend into (drives "Enter system").
  let bodyHostName = $state('');
  let exoplanetHostIds = $state<Set<string>>(new Set());
  // Host-id → full system, for the StarPanel "System" tab summary (planet count,
  // sizes, periods) without re-fetching. Populated alongside exoplanetHostIds.
  let exoplanetSystemsById = $state<Map<string, ExoplanetSystem>>(new Map());
  // A distance caption shown during a Navigator warp into/out of a system.
  let warpCaption = $state('');
  let enterSystemFn: ((hostId: string, planetId?: string) => void) | null = null;
  // The exoplanet host id whose BodyScene is active (for the ?system= URL sync).
  let activeBodyHostId = $state<string | null>(null);
  // Bumped on each boundary crossing to replay the warp-flash overlay.
  let crossingFlashId = $state(0);
  // Constellation-line overlay toggle (neighborhood only).
  let showConstellations = $state(false);
  // Slice 3 — "culture layer": badged fiction / message story cards on objects
  // that have them. Doors are fetched on selection and always render inline at the
  // bottom of the detail panel when present (no separate toggle — they're sparse).
  let starCultureDoors = $state<LocalizedCultureDoor[]>([]);
  let exoCultureDoors = $state<LocalizedCultureDoor[]>([]);
  let setConstellationsFn: ((on: boolean) => void) | null = null;
  // Slice 4 — deep-sky glint layer (off by default). The Messier + gallery
  // objects render as faint glints; a photo blooms only as you approach.
  let showDeepSky = $state(false);
  let setDeepSkyFn: ((on: boolean) => void) | null = null;
  // Slice 7 — the HR-diagram (property-space) lens: re-project the star field.
  let hrLensOpen = $state(false);
  let hrStars = $state<Array<{ bv: number; absMag: number }>>([]);
  let toggleHrFn: (() => void) | null = null;
  // Slice 7 — the causality (light-cone) lens: a top-down light-horizon map.
  let causalityOpen = $state(false);
  let causalityShells = $state<import('$lib/universe/causality').LightShell[]>([]);
  let causalityField = $state<Array<{ x: number; z: number; bv: number }>>([]);
  let causalityNamed = $state<
    Array<{ name: string; distPc: number; x: number; z: number; bv: number }>
  >([]);
  let openCausalityFn: (() => void) | null = null;
  // Slice 7 — the exoplanet mass–period property-space plot (shown inside a system).
  let massPeriodOpen = $state(false);
  let allExoplanetPlanets = $state<
    Array<{ name: string; periodDays: number; massEarth: number; hostId: string }>
  >([]);
  let deepSkyObjects = $state<DeepSkyObject[]>([]);
  let selectedDeepSkyId = $state<string | null>(null);
  // The selected deep-sky object, whose panel is open.
  let deepSkyGallery = $state<DeepSkyImage[]>([]);
  let activeDeepSky = $state<DeepSkyObject | null>(null);
  // #410 — culture door(s) for the selected deep-sky object (M13 ← Arecibo).
  let deepSkyCultureDoors = $state<LocalizedCultureDoor[]>([]);
  let deepSkyOverlay = $state<DeepSkyTextOverlay | null>(null);
  let deepSkyPanelOpen = $state(false);
  let exitDeepSkyFn: (() => void) | null = null;
  let deepSkyGatewayFn: ((hostId: string) => void) | null = null;
  let deepSkyDeepLinkFn: ((designation: string) => void) | null = null;
  // The INDEX row's select: the same function a canvas click on a glint runs.
  let selectDeepSkyFn: ((id: string) => void) | null = null;
  let activeDeepSkyImage = $derived(
    activeDeepSky ? findDeepSkyImage(deepSkyGallery, activeDeepSky.photoKey) : undefined,
  );
  // Sun "compass": the needle angle (deg) toward the Sun's on-screen position,
  // whether it's currently in frame, and camera→Sun distance (ly). Drives the
  // persistent "you are here / home" indicator in the neighborhood (item: never
  // get lost). Updated (throttled) from the render loop.
  let sunCompass = $state<{ ang: number; on: boolean; ly: number } | null>(null);
  // The solar system's "dirty" view: a selection of any kind. The HUD's RESET VIEW (the solar
  // scale's one Reset, UXD-021) reads it and runs `resetSolarView`.
  let solarHasSelection = $derived(
    !!(
      selectedId ||
      selectedSmallBodyId ||
      selectedSatelliteKey ||
      selectedBeltId ||
      selectedSun ||
      iconic.state.panelOpen
    ),
  );
  function resetSolarView(): void {
    resetExplorePanelState();
    // Out of the neighbourhood first: the fly home starts from the solar camera, not from it.
    exitNeighborhoodFn?.();
    clearBodySelection();
  }
  // The navigator's Reset at the seven outer scales (always drawn, UXD-021); it is enabled once
  // the current scale's view is "dirty" (a selection, or the Sun panned out of frame). The solar
  // system has none here: its Reset is the HUD row's.
  let scaleSelection = $derived.by(() => {
    // A black hole's panel open in place is a selection at its scale (B3, UXD-023).
    if (bhPanelOpen && bhPanelHole) return true;
    if (contextId === 'neighborhood') return !!selectedStarId;
    if (contextId === 'milky-way') return !!selectedMwId;
    if (contextId === 'local-group') return !!selectedLgMember;
    if (contextId === 'local-sheet') return !!selectedLsMember;
    if (contextId === 'virgo') return !!selectedVirgoMember;
    if (contextId === 'laniakea') return !!selectedLaniakeaMember;
    if (contextId === 'cosmic-web') return !!selectedCosmicWebMember;
    return false;
  });
  // A member's × closes its panel but keeps the camera on it (UXD-019), so Reset stays live
  // until the view is reset or the scale changes, not only while something is selected.
  let scaleFocusKept = $state(false);
  $effect(() => {
    if (scaleSelection) scaleFocusKept = true;
  });
  $effect(() => {
    void contextId;
    scaleFocusKept = untrack(() => scaleSelection);
  });
  let scaleResetEnabled = $derived(
    scaleSelection ||
      scaleFocusKept ||
      (contextId === 'neighborhood' && !!sunCompass && !sunCompass.on),
  );
  function resetCurrentScale(): void {
    scaleFocusKept = false;
    if (contextId === 'neighborhood') resetNeighborhoodFn?.();
    else if (contextId === 'milky-way') resetMilkyWayFn?.();
    else if (contextId === 'local-group') resetLocalGroupFn?.();
    else if (contextId === 'local-sheet') resetLocalSheetFn?.();
    else if (contextId === 'virgo') resetVirgoFn?.();
    else if (contextId === 'laniakea') resetLaniakeaFn?.();
    else if (contextId === 'cosmic-web') resetCosmicWebFn?.();
  }

  // PRD-023 Slice E.2/E.4 — script-level state for the close-zoom HUD
  // overlays. `cameraState.focusedOnPlanet` is set true when the camera
  // completes a fly-to a planet, false on Reset View / Sun selection.
  // Drives the Earth-comparison ghost (E.2, always-on at focus) and
  // the tactical stats overlay (E.4, lens-gated). See `cameraState`
  // declaration near the top of the script.

  // Per-planet stats + the PlanetStats type now live in
  // `$lib/planet-stats` (single source of truth, shared with the
  // surface Tactical Scan — PRD-023 amendment / #382). Imported above.
  // SATELLITE_STATS below stays local: it feeds the Earth-comparison
  // ghost (E.2), which is /explore-only.
  let focusedStats = $derived(selectedId ? (PLANET_STATS[selectedId] ?? null) : null);

  let focusedSatelliteStats = $derived.by(() => {
    if (!selectedSatelliteKey) return null;
    const satId = selectedSatelliteKey.split(':')[1] ?? '';
    return SATELLITE_STATS[satId] ?? null;
  });
  let focusedRotationHours = $derived(
    selectedId ? (PLANETS.find((p) => p.id === selectedId)?.rotationHours ?? null) : null,
  );
  // PRD-023 Slice E.1 — light-time from Sun + coarse Earth distance,
  // via the shared helper (single source of truth with the surface
  // Tactical Scan, #382). Semi-major axes come from `planetById` (the
  // localised catalogue) — same source the velocity tooltip uses.
  let focusedLightTime = $derived.by(() => {
    if (!selectedId) return null;
    const planet = planetById.get(selectedId);
    if (!planet) return null;
    const earth = planetById.get('earth');
    return auLightTime(planet.a, earth?.a ?? 1);
  });

  // Plumbed into the 3D scene's RAF tween (the host's `focusBody`) once
  // the scene objects are built. Every select* below calls through so
  // the camera flies to the selected body (a planet, moon, small body, belt or the Sun) when
  // the user picks one — without this the camera was stuck looking at
  // the Sun, and per-planet 4K LOD swaps (#287) never fired for
  // anything past Mercury.
  let focusBodyFn: ((ref: BodyRef | null) => void) | null = null;
  // Set in onMount; called by Reset View so resetting while out in the stellar
  // neighborhood first crosses back to the solar system (no-op when already there).
  let exitNeighborhoodFn: (() => void) | null = null;
  // Reset the neighborhood view (pan/zoom/selection) to a stable framed pose,
  // staying in the scale — the neighborhood's own "Reset view".
  let resetNeighborhoodFn: (() => void) | null = null;
  // Same, for the Milky Way + Local Group scales.
  let resetMilkyWayFn: (() => void) | null = null;
  let resetLocalGroupFn: (() => void) | null = null;
  let resetLocalSheetFn: (() => void) | null = null;
  let resetVirgoFn: (() => void) | null = null;
  let resetLaniakeaFn: (() => void) | null = null;
  let resetCosmicWebFn: (() => void) | null = null;
  // #451 (WS-2) — the Milky Way science lens overlays (rotation curve · dark-matter
  // halo · stellar populations). WS-3 (RFC-039 Contract D) promoted these to
  // standard science-layer keys, so they're driven by the ScienceLayersPanel via
  // onLayerChange rather than a bespoke chip row; this pointer reaches the scene.
  let setMwLensFn: ((key: string, on: boolean) => void) | null = null;
  // Slice 2: leave an exoplanet BodyScene back out to the neighborhood.
  let exitBodySceneFn: (() => void) | null = null;
  // Slice 5: leave the Milky Way context back in to the neighborhood.
  let exitMilkyWayFn: (() => void) | null = null;
  // Slice 5: the selected Milky Way pin (Sun / Sag A*) → MilkyWayPanel.
  let mwObjects = $state<MilkyWayObject[]>([]);
  let selectedMwId = $state<string | null>(null);
  let mwPanelOpen = $state(false);
  let closeMwFn: (() => void) | null = null;
  let mwDeepLinkFn: ((id: string) => void) | null = null;
  // Nav shortcuts + `?context=` deep-link + the #258 scale picker: jump straight to
  // a scale-shell context (solar-system | neighborhood | milky-way | local-group),
  // climbing out or in. `$state` so the picker's `disabled` gate flips reactively
  // once onMount wires the host handle (it's null until the scene is ready).
  let contextDeepLinkFn = $state<((ctx: string) => Promise<void>) | null>(null);
  let pickDeepLinkFn: ((scale: string, id: string) => void) | null = null;
  // Slice 8: the Local Group context — leave it back in to the Milky Way; the
  // selected member galaxy → LocalGroupPanel.
  let exitLocalGroupFn: (() => void) | null = null;
  let selectedLgMember = $state<LocalGroupMember | null>(null);
  let lgPanelOpen = $state(false);
  let closeLgFn: (() => void) | null = null;
  let selectLgFn: ((id: string) => void) | null = null;
  // #454 (WS-1) — the Local Sheet shell.
  let exitLocalSheetFn: (() => void) | null = null;
  let selectedLsMember = $state<LocalSheetMember | null>(null);
  let lsPanelOpen = $state(false);
  let lsMembers = $state<LocalSheetMember[]>([]);
  let closeLsFn: (() => void) | null = null;
  let selectLsFn: ((id: string) => void) | null = null;
  // #455 (WS-5b) — the Virgo Supercluster shell.
  let exitVirgoFn: (() => void) | null = null;
  let selectedVirgoMember = $state<VirgoMember | null>(null);
  let virgoPanelOpen = $state(false);
  let virgoMembers = $state<VirgoMember[]>([]);
  let closeVirgoFn: (() => void) | null = null;
  let selectVirgoFn: ((id: string) => void) | null = null;
  // #456 (WS-5c) — the Laniakea Supercluster shell.
  let exitLaniakeaFn: (() => void) | null = null;
  let selectedLaniakeaMember = $state<LaniakeaMember | null>(null);
  let laniakeaPanelOpen = $state(false);
  let laniakeaMembers = $state<LaniakeaMember[]>([]);
  let closeLaniakeaFn: (() => void) | null = null;
  let selectLaniakeaFn: ((id: string) => void) | null = null;
  // #457 (WS-5d) — the Cosmic Web shell (outermost).
  let exitCosmicWebFn: (() => void) | null = null;
  let selectedCosmicWebMember = $state<CosmicWebMember | null>(null);
  let cosmicWebPanelOpen = $state(false);
  let cosmicWebMembers = $state<CosmicWebMember[]>([]);
  let closeCosmicWebFn: (() => void) | null = null;
  let selectCosmicWebFn: ((id: string) => void) | null = null;
  // Slice 6 — the black hole currently rendered full-screen (geodesic lensing).
  let activeBlackHole = $state<BlackHole | null>(null);
  // The level picker and the card under it show in a scale level; not in a takeover (black hole,
  // body scene), where the lens panel keeps the story. A selected deep-sky object is a selection
  // like a star, not a takeover (F3 2026-11-25).
  let showLevelPicker = $derived(!activeBlackHole && contextId !== 'body-scene');
  // The HUD row stops before a docked panel; in 3D it starts right of the scale navigator, which is
  // top-left at every scale (operator 2026-11-25, F1).
  let hudClearRightPx = $derived(panelCoverPx + 16);
  let hudClearLeftPx = $derived(view === '3d' && scaleNavWidth > 0 ? scaleNavWidth + 12 : 0);
  // Applied a frame later: the width comes from a resize observer, and re-wrapping the observed HUD
  // rows inside the same callback raised "ResizeObserver loop completed with undelivered
  // notifications" on phones (an error event every /explore load).
  let hudClearLeftAppliedPx = $state(0);
  $effect(() => {
    const px = hudClearLeftPx;
    const id = requestAnimationFrame(() => (hudClearLeftAppliedPx = px));
    return () => cancelAnimationFrame(id);
  });
  // The welcome hint is shown once per visit: closed, timed out or acted on, it stays gone through
  // a docked panel, a 2D toggle or a takeover.
  let hintDone = $state(false);
  // A docked panel means the visitor is already in: the hint is not drawn beside it, nor after it.
  $effect(() => {
    if (panelCoverPx > 0) hintDone = true;
  });
  let bhPanelOpen = $state(false);
  let bhPanelHole = $state<BlackHole | null>(null);
  let exitBlackHoleFn: (() => void) | null = null;
  let seeBlackHoleLensingFn: (() => void) | null = null;
  let bhDeepLinkFn: ((id: string) => void) | null = null;
  let bhTakeoverFn: ((id: string) => void) | null = null;
  // Slice 6 physics lenses (curvature grid + time-dilation readout), on the BH view.
  let bhCurvatureLens = $state(false);
  let bhTimeLens = $state(false);
  let setBhCurvatureFn: ((on: boolean) => void) | null = null;
  let bhCultureDoors = $state<LocalizedCultureDoor[]>([]);
  let bhLearnHref = $derived.by(() => {
    const hole = activeBlackHole ?? bhPanelHole;
    return hole ? localHref(`/science/observation/${hole.science_section}`) : localHref('/');
  });
  // One name per object (UXD-017): a panel is named as its INDEX row and its page name it. A Milky
  // Way pin keeps the data's name unless it has a page (a globular) or is a Magellanic Cloud; the
  // outer scales' members are all in the glossary.
  const rowName = (scale: keyof typeof data.scaleIndex, id: string): string | undefined =>
    data.scaleIndex[scale].find((r) => r.id === id)?.name;
  let selectedMwObject = $derived.by(() => {
    const o = mwObjects.find((x) => x.id === selectedMwId);
    if (!o) return null;
    const row = data.scaleIndex['milky-way'].find((r) => r.id === o.id);
    return row?.href || row?.kind === 'satellite-galaxy' ? { ...o, name: row.name } : o;
  });
  const lgPanelNamed = (mbr: LocalGroupMember | null | undefined) => {
    const name = mbr && rowName('local-group', mbr.id);
    return mbr && name ? { ...mbr, name } : (mbr ?? null);
  };
  let lgPanelMember = $derived(lgPanelNamed(selectedLgMember));
  // A Magellanic Cloud's numbers and kind are the Local Group census record's (as on its galaxy
  // page), so its Milky Way panel and the page print one string.
  let mwCensus = $state<LocalGroupMember[]>([]);
  $effect(() => {
    if (selectedMwObject?.kind !== 'satellite-galaxy' || mwCensus.length) return;
    void getLocalGroup(fetch).then((d) => (mwCensus = d?.members ?? []));
  });
  let mwPanelMember = $derived(
    selectedMwObject?.kind === 'satellite-galaxy'
      ? lgPanelNamed(mwCensus.find((x) => x.id === selectedMwObject.id))
      : null,
  );
  // The fact and bio the five outer panels show in place of the kind blurb (the files decide which
  // ids have one).
  const galaxyTarget = (id: string | undefined) => (id ? { kind: 'galaxy' as const, id } : null);
  const structureTarget = (id: string | undefined) =>
    id ? { kind: 'structure' as const, id } : null;
  const outerIds = () => data.outerOverlays;
  const mwOverlay = outerOverlay(
    () =>
      galaxyTarget(selectedMwObject?.kind === 'satellite-galaxy' ? selectedMwObject.id : undefined),
    outerIds,
  );
  const lgOverlay = outerOverlay(() => galaxyTarget(selectedLgMember?.id), outerIds);
  const lsOverlay = outerOverlay(() => structureTarget(selectedLsMember?.id), outerIds);
  const virgoOverlay = outerOverlay(() => structureTarget(selectedVirgoMember?.id), outerIds);
  const laniakeaOverlay = outerOverlay(() => structureTarget(selectedLaniakeaMember?.id), outerIds);
  const cosmicWebOverlay = outerOverlay(
    () => structureTarget(selectedCosmicWebMember?.id),
    outerIds,
  );
  let mwLearnHref = $derived(
    selectedMwObject
      ? localHref(`/science/observation/${selectedMwObject.science_section}`)
      : localHref('/'),
  );
  // Set in onMount; lets the star index / ?goto= resolver select a named star.
  let closeStarFn: (() => void) | null = null;
  // Slice 4 — select a deep-sky object (highlight; Part 4 adds warp + panel).
  // ?goto= deep-link (crosses + selects + frames) and index selection (selects + frames).
  let gotoStarFn: ((id: string) => void) | null = null;
  let indexSelectStarFn: ((id: string) => void) | null = null;

  // #45 — the top scale-navigator's back affordance. Walks OUT one shell level,
  // or exits the current full-screen takeover (black-hole / body-scene).
  // Returns null at the solar system (innermost shell — nowhere further in). The
  // returned closure reads the exit-fn pointer at click-time, so the plain `let`
  // pointers above don't need to be reactive; only contextId + the takeover flags
  // (all $state) drive which branch is chosen.
  const SCALE_EXITS: Record<ScaleNavExit, () => (() => void) | null> = {
    'black-hole': () => exitBlackHoleFn,
    'body-scene': () => exitBodySceneFn,
    neighborhood: () => exitNeighborhoodFn,
    'milky-way': () => exitMilkyWayFn,
    'local-group': () => exitLocalGroupFn,
    'local-sheet': () => exitLocalSheetFn,
    virgo: () => exitVirgoFn,
    laniakea: () => exitLaniakeaFn,
    'cosmic-web': () => exitCosmicWebFn,
  };
  let scaleNavBack: { run: () => void; label: string } | null = $derived.by(() => {
    const target = scaleNavBackTarget(contextId, !!activeBlackHole);
    return target && { run: () => SCALE_EXITS[target.exit]()?.(), label: target.label };
  });

  // Select = focus (UXD-019). Selecting a solar-system body is four things: its panel opens (the
  // body panels are a mutex: only one is ever open), the body is the one selection (the ring
  // follows it), the camera focuses it, and, when it came from a list or a link, its chip turns
  // on. Each select* below is one kind's panel + selection + camera; `selectBody` takes a
  // BodyRef to the right one, and every entry point that holds an id (INDEX row, resident, belt
  // member, `?id=`) goes through it. The canvas calls the select* directly.
  // The full `resetExplorePanelState()` funnel is deliberately NOT used here: it would also
  // close the iconic-mission panel and the sizes overlay, which should stay open across a body
  // selection so the user can pick a body while the legend or the overlay stays up.

  const planetIds = new Set(PLANETS.map((p) => p.id));
  const sceneMembers: SceneMembers = {
    planets: planetIds,
    smallBodies: new Set(SMALL_BODIES.map((b) => b.id)),
    moons: new Set(PLANETS.flatMap((p) => (p.satellites ?? []).map((sat) => `${p.id}:${sat.id}`))),
  };
  const bodyMembership = {
    isPlanet: (id: string) => planetIds.has(id),
    isSmallBody: (id: string) => smallBodyById.has(id),
  };
  const smallBodyTypeOf = (id: string) => smallBodyById.get(id)?.type;

  /**
   * The one selection: exactly one of the five (planet, small body, moon, belt, Sun) is set. It
   * is the body's ring, not its panel: × closes the panel and leaves the body selected and
   * ringed, for every kind. Another selection, Reset View or its chip turned off clears it.
   */
  function holdSelection(ref: BodyRef | null): void {
    selectedSun = ref?.kind === 'sun';
    selectedId = ref?.kind === 'planet' ? ref.id : null;
    selectedSmallBodyId = ref?.kind === 'small-body' ? ref.id : null;
    selectedSatelliteKey = ref?.kind === 'moon' ? `${ref.parent}:${ref.id}` : null;
    selectedBeltId = ref?.kind === 'belt' ? ref.id : null;
    // A mission opened in place from the previous body's panel belongs to that body.
    if (missionFromBodyId) {
      if (iconic.state.panelOpen && iconic.state.selectedId === missionFromBodyId) iconic.reset();
      missionFromBodyId = null;
    }
  }

  function showPanel(which: 'planet' | 'sun' | 'smallBody' | 'satellite' | 'belt' | null): void {
    panelState.planet = which === 'planet';
    panelState.sun = which === 'sun';
    panelState.smallBody = which === 'smallBody';
    panelState.satellite = which === 'satellite';
    panelState.belt = which === 'belt';
  }

  /** The ref of the body that is selected now (its ring is drawn), or null. */
  function selectedBodyRef(): BodyRef | null {
    if (selectedSatelliteKey) {
      const [parent, id] = selectedSatelliteKey.split(':');
      return { kind: 'moon', id, parent };
    }
    if (selectedId) return { kind: 'planet', id: selectedId };
    if (selectedSmallBodyId) return { kind: 'small-body', id: selectedSmallBodyId };
    if (selectedBeltId) return { kind: 'belt', id: selectedBeltId };
    if (selectedSun) return { kind: 'sun', id: 'sun' };
    return null;
  }

  /** Clear the selection of every body: ring, panel and camera focus (Reset View, chip off). */
  function clearBodySelection(): void {
    holdSelection(null);
    showPanel(null);
    focusBodyFn?.(null);
  }

  /**
   * A chip turned off clears a selection of its kind: the body is no longer drawn, so its
   * panel, ring and focus go with it. PATHS off closes a mission that was opened from a path.
   */
  function clearSelectionIfHidden(key: keyof typeof layers): void {
    if (key === 'paths') {
      const fromPath = PATHS_LEGEND.some((r) => r.mission_id === iconic.state.selectedId);
      if (!layers.paths && fromPath) iconic.reset();
      return;
    }
    const ref = selectedBodyRef();
    if (ref && !layers[key] && chipOf(ref, smallBodyTypeOf) === key) clearBodySelection();
  }

  /** The reverse: selecting a body whose chip is off turns the chip on, so it is drawn. */
  function showKind(ref: BodyRef): void {
    untrack(() => {
      const chip: BodyChip | null = isBodyHidden(ref, layers, smallBodyTypeOf)
        ? chipOf(ref, smallBodyTypeOf)
        : null;
      if (chip) layers[chip] = true;
    });
  }

  function selectBody(ref: BodyRef): void {
    switch (ref.kind) {
      case 'sun':
        selectSun();
        break;
      case 'planet':
        selectPlanet(ref.id);
        break;
      case 'moon':
        if (ref.parent) selectSatellite(ref.parent, ref.id);
        break;
      case 'belt':
        selectBelt(ref.id);
        break;
      case 'small-body':
        selectSmallBody(ref.id);
        break;
    }
  }

  /** A link, a resident or a belt member: chip on, then the select funnel. No object, no-op. */
  function openBody(ref: BodyRef): void {
    if (!isBodyInScene(ref, sceneMembers)) return;
    showKind(ref);
    untrack(() => selectBody(ref));
  }
  function openBodyById(id: string): void {
    const ref = resolveBodyRef(id, bodyMembership);
    if (ref) openBody(ref);
  }

  function selectPlanet(id: string) {
    // Pluto is one body with one panel, the small-body panel, however it is reached.
    if (resolveBodyRef(id, bodyMembership)?.kind === 'small-body') return selectSmallBody(id);
    cue('select');
    holdSelection({ kind: 'planet', id });
    showPanel('planet');
    focusBodyFn?.({ kind: 'planet', id });
    trackItemClick('planet', id, '/explore');
  }

  // Hero sonification — the Kepler chord (PRD-017). Plays a soft, consonant bed
  // while AUDIO is on, tuned to the planets' orbital order. Ducks under narration
  // via the shared master gain. Stops on leave / when AUDIO is turned off.
  $effect(() => {
    if (sensory.active('audio')) keplerChord.start(PLANETS.map((p) => p.period));
    else keplerChord.stop();
    return () => keplerChord.stop();
  });

  function selectSun() {
    cue('select');
    holdSelection({ kind: 'sun', id: 'sun' });
    showPanel('sun');
    exitNeighborhoodFn?.();
    focusBodyFn?.({ kind: 'sun', id: 'sun' });
  }

  function selectSmallBody(id: string) {
    cue('select');
    holdSelection({ kind: 'small-body', id });
    showPanel('smallBody');
    focusBodyFn?.({ kind: 'small-body', id });
    trackItemClick('small-body', id, '/explore');
  }

  // Natural-satellite selection (#304 Slice 1). Compound key
  // `${parentPlanetId}:${satelliteId}` so e.g. selecting Charon
  // reads as `"pluto:charon"` — the data layer can split on `:`
  // when looking up the parent body. Same panel-mutex pattern as
  // the other select* — only one detail panel is ever open.
  function selectSatellite(parentPlanetId: string, satelliteId: string) {
    cue('select');
    holdSelection({ kind: 'moon', id: satelliteId, parent: parentPlanetId });
    showPanel('satellite');
    focusBodyFn?.({ kind: 'moon', id: satelliteId, parent: parentPlanetId });
    trackItemClick('satellite', `${parentPlanetId}:${satelliteId}`, '/explore');
  }

  // Belt selection (v0.7.x). Same panel-mutex pattern.
  function selectBelt(id: string) {
    cue('select');
    holdSelection({ kind: 'belt', id });
    showPanel('belt');
    focusBodyFn?.({ kind: 'belt', id });
    trackItemClick('belt', id, '/explore');
  }

  // The INDEX rail: shown at every scale but while a takeover owns the screen (black hole, an
  // exoplanet's BodyScene), and, outside the solar system, only in the 3D view.
  const indexAvailable = $derived(
    !activeBlackHole &&
      contextId !== 'body-scene' &&
      (view === '3d' || !INDEX_NEEDS_3D[contextId as ShellId]),
  );
  function selectedSolarIndexId(): string | null {
    if (panelState.planet) return selectedId;
    if (panelState.sun) return 'sun';
    if (panelState.smallBody) return selectedSmallBodyId;
    if (panelState.satellite) return selectedSatelliteKey?.split(':')[1] ?? null;
    if (panelState.belt) return selectedBeltId;
    return null;
  }
  const selectedIndexIds: Record<ShellId, string | null> = $derived({
    'solar-system': selectedSolarIndexId(),
    neighborhood: selectedStarId ?? selectedDeepSkyId,
    'milky-way': selectedMwId,
    'local-group': selectedLgMember?.id ?? null,
    'local-sheet': selectedLsMember?.id ?? null,
    virgo: selectedVirgoMember?.id ?? null,
    laniakea: selectedLaniakeaMember?.id ?? null,
    'cosmic-web': selectedCosmicWebMember?.id ?? null,
  });

  function solarRowRef(row: ScaleIndexRow): BodyRef {
    if (row.kind === 'sun') return { kind: 'sun', id: 'sun' };
    if (row.kind === 'moon' && row.parent) return { kind: 'moon', id: row.id, parent: row.parent };
    if (row.kind === 'belt') return { kind: 'belt', id: row.id };
    if (row.kind === 'planet')
      return resolveBodyRef(row.id, bodyMembership) ?? { kind: 'planet', id: row.id };
    return { kind: 'small-body', id: row.id };
  }

  /** A row does exactly what a click on its object in the canvas does. */
  function selectIndexRow(scale: ShellId, row: ScaleIndexRow) {
    if (row.badges?.includes('black-hole')) {
      indexOpen = false;
      bhDeepLinkFn?.(row.id);
      return;
    }
    switch (scale) {
      case 'solar-system': {
        const ref = solarRowRef(row);
        // A row is listed whether or not its chip is on: selecting it turns the chip on.
        showKind(ref);
        selectBody(ref);
        break;
      }
      case 'neighborhood':
        if (row.section === 'deep-sky') selectDeepSkyFn?.(row.id);
        else indexSelectStarFn?.(row.id);
        break;
      case 'milky-way':
        mwDeepLinkFn?.(row.id);
        break;
      case 'local-group':
        selectLgFn?.(row.id);
        break;
      case 'local-sheet':
        selectLsFn?.(row.id);
        break;
      case 'virgo':
        selectVirgoFn?.(row.id);
        break;
      case 'laniakea':
        selectLaniakeaFn?.(row.id);
        break;
      case 'cosmic-web':
        selectCosmicWebFn?.(row.id);
        break;
    }
  }

  // A scale jump keeps the INDEX open on a fine pointer; on a touch screen the 320 px rail covers
  // most of the width, so it closes.
  let indexContext: ExploreContextId = 'solar-system';
  $effect(() => {
    if (contextId === indexContext) return;
    indexContext = contextId;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) indexOpen = false;
  });

  // Deep-link resolvers + shallow URL mirrors (?id ?goto ?system/?planet ?deepsky
  // ?galaxy ?bh ?context ?paths/?focus) live in explore-url-sync; these deriveds
  // are what the mirrors write.
  let openBodyUrlId = $derived.by(() => {
    if (panelState.planet && selectedId) return selectedId;
    if (panelState.sun) return 'sun';
    if (panelState.smallBody && selectedSmallBodyId) return selectedSmallBodyId;
    if (panelState.satellite && selectedSatelliteKey) return selectedSatelliteKey;
    if (panelState.belt && selectedBeltId)
      return selectedBeltId === 'asteroid'
        ? 'asteroid-belt'
        : selectedBeltId === 'kuiper'
          ? 'kuiper-belt'
          : selectedBeltId;
    return null;
  });
  let openStarUrlId = $derived(panelState.star && selectedStarId ? selectedStarId : null);
  let bodySysUrl = $derived(contextId === 'body-scene' ? activeBodyHostId : null);
  let deepSkyUrlDesignation = $derived(activeDeepSky ? activeDeepSky.designation : null);
  // A Milky Way hole's panel open in place is mirrored too, so it is shareable and reloads to the
  // same panel (?galaxy=sagittarius-a-star opens it in place; ?bh= is the takeover).
  let galaxyUrlId = $derived(
    contextId !== 'milky-way'
      ? null
      : (selectedMwId ??
          (!activeBlackHole &&
          bhPanelOpen &&
          (bhPanelHole?.id === 'sagittarius-a-star' || bhPanelHole?.id === 'cygnus-x-1')
            ? bhPanelHole.id
            : null)),
  );
  let bhUrlId = $derived(activeBlackHole ? activeBlackHole.id : null);
  const urlGuards = createUrlGuards();
  // The five outer scales with no URL parameter of their own (UXD-019): the selected member is
  // mirrored as ?context=<scale>&pick=<id>.
  const PICK_SCALES: readonly string[] = [
    'local-group',
    'local-sheet',
    'virgo',
    'laniakea',
    'cosmic-web',
  ];
  let pickUrl = $derived.by(() => {
    const id = PICK_SCALES.includes(contextId) ? selectedIndexIds[contextId as ShellId] : null;
    return id ? { scale: contextId, id } : null;
  });
  setupExploreUrlSync({
    guards: urlGuards,
    planetById: () => planetById,
    smallBodyById: () => smallBodyById,
    openBody,
    selectPlanet,
    openBodyUrlId: () => openBodyUrlId,
    openStarUrlId: () => openStarUrlId,
    bodySystemUrl: () => ({
      host: bodySysUrl,
      planet: panelState.exoplanet && selectedExoplanet ? selectedExoplanet.planet.id : null,
    }),
    deepSkyUrlDesignation: () => deepSkyUrlDesignation,
    galaxyUrlId: () => galaxyUrlId,
    bhUrlId: () => bhUrlId,
    pickUrl: () => pickUrl,
    pickDeepLink: () => pickDeepLinkFn,
    gotoStar: () => gotoStarFn,
    enterSystem: () => enterSystemFn,
    deepSkyDeepLink: () => deepSkyDeepLinkFn,
    mwDeepLink: () => mwDeepLinkFn,
    bhDeepLink: () => bhTakeoverFn,
    contextDeepLink: () => contextDeepLinkFn,
    showPaths: () => (layers.paths = true),
  });

  function closePanel() {
    panelState.planet = false;
  }

  function closeSunPanel() {
    panelState.sun = false;
  }

  function onPlanMission() {
    if (selectedPlanet?.missionable) {
      goto(localHref(`/plan`));
    }
  }

  function startScene(): void {
    if (!container || !canvas2d) return;

    // Single registry for every listener + disposable this scene
    // owns. The bottom-of-onMount cleanup block drains it LIFO. See
    // $lib/three/route-lifecycle.
    const lifecycle = createRouteLifecycle();

    // Hover-card lens subscriptions. Both signals start in browser only,
    // so they're safe inside onMount. When either flips we re-derive
    // tooltip visibility / expansion via the existing $derived above.
    stopLensWatch = onScienceLensChange((on) => {
      layerState.lens = on;
    });
    stopHoverLayerWatch = onLayerChange('hover', (on) => {
      layerState.hover = on;
    });

    watchExploreLayers(
      {
        setConstellations: (on) => {
          showConstellations = on;
          setConstellationsFn?.(on);
        },
        setDeepSky: (on) => {
          showDeepSky = on;
          setDeepSkyFn?.(on);
        },
        hrOpen: () => hrLensOpen,
        toggleHr: () => toggleHrFn?.(),
        causalityOpen: () => causalityOpen,
        setCausalityOpen: (on) => (causalityOpen = on),
        openCausality: () => openCausalityFn?.(),
        setMwLens: (key, on) => setMwLensFn?.(key, on),
        setMassPeriodOpen: (on) => (massPeriodOpen = on),
        setBhCurvature: (on) => {
          bhCurvatureLens = on;
          setBhCurvatureFn?.(on);
        },
        setBhTimeLens: (on) => (bhTimeLens = on),
      },
      (stop) => lifecycle.add(stop),
    );

    // Async-load localised planet + sun data; safe to run alongside scene setup.
    const initialLocale = localeFromPage(page);
    getPlanets(initialLocale)
      .then((p) => {
        localizedPlanets = p;
      })
      .catch((err) => console.error('Failed to load planets:', err));
    getSun(initialLocale)
      .then((s) => {
        localizedSun = s;
      })
      .catch((err) => console.error('Failed to load sun:', err));

    // ──────────────────────────────────────────────────────────────
    // 3D — Three.js scene
    // ──────────────────────────────────────────────────────────────

    const stack = createExploreRenderStack(container, base);
    if (!stack) return;
    const {
      scene,
      camera,
      url,
      quality,
      tex4kAllowed,
      renderer,
      _orbitUp,
      _velTangent,
      textureLoader,
      loadTexture,
      PLANET_LOD_IN_RATIO,
      PLANET_LOD_OUT_RATIO,
      getSunMap4k,
      sunMesh,
      updateSunLod,
      composer,
      bloomPass,
    } = stack;

    // Expose to the DebugPanel "Rendering" tab (#334) — the template-
    // mounted <RenderingDebugRegistrar> picks these up reactively.
    liveRenderer = renderer;
    liveQuality = quality;
    liveQualitySource = resolveQualitySource(url);
    liveBloomPass = bloomPass;
    activeQualityTier = quality.tier;
    // Drive the DebugPanel Rendering tab's frame-monitor readout uniformly
    // with the other 3D routes (#89). Sustained slow frames give back the small-screen
    // resolution boost (budgetPixelRatio) and fall to the tier's plain cap.
    const frameMonitor = attachFrameMonitor({ onStruggle: () => stack.dropBudgetBoost() });
    liveFrameMonitor = frameMonitor;
    lifecycle.add(() => frameMonitor.stop());
    // A rotated phone or a resized window changes the pixel budget's fit (budgetPixelRatio).
    const onResizeRatio = () => void stack.refreshPixelRatio();
    window.addEventListener('resize', onResizeRatio);
    lifecycle.add(() => window.removeEventListener('resize', onResizeRatio));

    // Solar-system scene layer (RFC-036 WS-C/C2a) — belts, planets + satellites +
    // orbiters + science overlays, small bodies, the selection ring, the science-layer
    // subscriptions, and the per-frame LOD/satellite updaters, all in
    // $lib/three/explore-solar-scene. Construction only; live reads thread as getters.
    const solarScene = createExploreSolarScene({
      scene,
      camera,
      base,
      loadTexture,
      textureLoader,
      tex4kAllowed,
      PLANET_LOD_IN_RATIO,
      PLANET_LOD_OUT_RATIO,
      sampleOrbitPoints,
      SMALL_BODIES,
      DAYS_PER_YEAR,
      getView: () => view,
      getLayers: () => layers,
      getSimSpeed: () => simSpeed,
      getSimPaused: () => simPaused,
      getReducedMotion: () => reducedMotion,
      getSelectedSatelliteKey: () => selectedSatelliteKey,
    });
    const {
      asteroidBelt,
      kuiperBelt,
      asteroidBeltPick,
      kuiperBeltPick,
      localGroup,
      overlayPerPlanet,
      planetObjs,
      planetOrbitLines,
      selHalo,
      selRingMat,
      hoverHalo,
      hoverRingMat,
      smallBodyObjs,
      stopExploreCentripetalLayer,
      stopExploreGalaxiesLayer,
      stopExploreGravityLayer,
      stopExploreHillSphereLayer,
      stopExploreLagrangeLayer,
      stopExploreMagnetosphereLayer,
      stopExploreSubSolarLayer,
      stopExploreVelocityLayer,
      tmpWorldPos,
      updatePlanetLods,
      updateSatellites,
    } = solarScene;

    // Prefers-reduced-motion gate — page-owned so both the solar-scene updaters and
    // the scene host read the live flag (RFC-020 §6 / ADR-025).
    let reducedMotion = false;
    const stopReducedMotionWatch = onReducedMotionChange((r) => {
      reducedMotion = r;
    });
    lifecycle.add(stopReducedMotionWatch);

    // ──────────────────────────────────────────────────────────────
    // 3D scene host (RFC-036 WS-C/C2b) — camera + per-frame loop + draw2d + all
    // pointer/touch/pick input + the scale-shell orchestration (ensure/cross for every
    // shell, the deep-link cold-load resolvers, causality/HR/deep-sky). The frame +
    // handlers read AND write component $state the template binds to, so those thread
    // through `bridge`; every scene ref / helper passes via `deps`; the fn-pointers the
    // template + URL $effects call return on the handle and assign back here.
    // ──────────────────────────────────────────────────────────────
    const bridge = {
      get view() {
        return view;
      },
      set view(v) {
        view = v;
      },
      get namedStars() {
        return namedStars;
      },
      set namedStars(v) {
        namedStars = v;
      },
      get selectedExoplanet() {
        return selectedExoplanet;
      },
      set selectedExoplanet(v) {
        selectedExoplanet = v;
      },
      get selectedStarId() {
        return selectedStarId;
      },
      set selectedStarId(v) {
        selectedStarId = v;
      },
      get localizedStar() {
        return localizedStar;
      },
      set localizedStar(v) {
        localizedStar = v;
      },
      get anonStar() {
        return anonStar;
      },
      set anonStar(v) {
        anonStar = v;
      },
      get simDateLabel() {
        return simDateLabel;
      },
      set simDateLabel(v) {
        simDateLabel = v;
      },
      get scaleReadout() {
        return scaleReadout;
      },
      set scaleReadout(v) {
        scaleReadout = v;
      },
      get panelCoverPx() {
        return panelCoverPx;
      },
      set panelCoverPx(v) {
        panelCoverPx = v;
      },
      get contextId() {
        return contextId;
      },
      set contextId(v) {
        contextId = v;
      },
      get bodyHostName() {
        return bodyHostName;
      },
      set bodyHostName(v) {
        bodyHostName = v;
      },
      get exoplanetHostIds() {
        return exoplanetHostIds;
      },
      set exoplanetHostIds(v) {
        exoplanetHostIds = v;
      },
      get exoplanetSystemsById() {
        return exoplanetSystemsById;
      },
      set exoplanetSystemsById(v) {
        exoplanetSystemsById = v;
      },
      get warpCaption() {
        return warpCaption;
      },
      set warpCaption(v) {
        warpCaption = v;
      },
      get activeBodyHostId() {
        return activeBodyHostId;
      },
      set activeBodyHostId(v) {
        activeBodyHostId = v;
      },
      get crossingFlashId() {
        return crossingFlashId;
      },
      set crossingFlashId(v) {
        crossingFlashId = v;
      },
      get starCultureDoors() {
        return starCultureDoors;
      },
      set starCultureDoors(v) {
        starCultureDoors = v;
      },
      get exoCultureDoors() {
        return exoCultureDoors;
      },
      set exoCultureDoors(v) {
        exoCultureDoors = v;
      },
      get hrLensOpen() {
        return hrLensOpen;
      },
      set hrLensOpen(v) {
        hrLensOpen = v;
      },
      get hrStars() {
        return hrStars;
      },
      set hrStars(v) {
        hrStars = v;
      },
      get causalityShells() {
        return causalityShells;
      },
      set causalityShells(v) {
        causalityShells = v;
      },
      get causalityField() {
        return causalityField;
      },
      set causalityField(v) {
        causalityField = v;
      },
      get causalityNamed() {
        return causalityNamed;
      },
      set causalityNamed(v) {
        causalityNamed = v;
      },
      get massPeriodOpen() {
        return massPeriodOpen;
      },
      set massPeriodOpen(v) {
        massPeriodOpen = v;
        // The lens layer drives this state (2026-09-11) — keep the stored
        // layer preference in sync so a scene-exit reset doesn't leave the
        // panel toggle on with the chart closed.
        setLayer('mass-period', v);
      },
      get allExoplanetPlanets() {
        return allExoplanetPlanets;
      },
      set allExoplanetPlanets(v) {
        allExoplanetPlanets = v;
      },
      get deepSkyObjects() {
        return deepSkyObjects;
      },
      set deepSkyObjects(v) {
        deepSkyObjects = v;
      },
      get selectedDeepSkyId() {
        return selectedDeepSkyId;
      },
      set selectedDeepSkyId(v) {
        selectedDeepSkyId = v;
      },
      get deepSkyGallery() {
        return deepSkyGallery;
      },
      set deepSkyGallery(v) {
        deepSkyGallery = v;
      },
      get activeDeepSky() {
        return activeDeepSky;
      },
      set activeDeepSky(v) {
        activeDeepSky = v;
      },
      get deepSkyPanelOpen() {
        return deepSkyPanelOpen;
      },
      set deepSkyPanelOpen(v) {
        deepSkyPanelOpen = v;
      },
      get sunCompass() {
        return sunCompass;
      },
      set sunCompass(v) {
        sunCompass = v;
      },
      get mwObjects() {
        return mwObjects;
      },
      set mwObjects(v) {
        mwObjects = v;
      },
      get selectedMwId() {
        return selectedMwId;
      },
      set selectedMwId(v) {
        selectedMwId = v;
      },
      get mwPanelOpen() {
        return mwPanelOpen;
      },
      set mwPanelOpen(v) {
        mwPanelOpen = v;
      },
      get selectedLgMember() {
        return selectedLgMember;
      },
      set selectedLgMember(v) {
        selectedLgMember = v;
      },
      get lgPanelOpen() {
        return lgPanelOpen;
      },
      set lgPanelOpen(v) {
        lgPanelOpen = v;
      },
      get selectedLsMember() {
        return selectedLsMember;
      },
      set selectedLsMember(v) {
        selectedLsMember = v;
      },
      get lsPanelOpen() {
        return lsPanelOpen;
      },
      set lsPanelOpen(v) {
        lsPanelOpen = v;
      },
      get lsMembers() {
        return lsMembers;
      },
      set lsMembers(v) {
        lsMembers = v;
      },
      get selectedVirgoMember() {
        return selectedVirgoMember;
      },
      set selectedVirgoMember(v) {
        selectedVirgoMember = v;
      },
      get virgoPanelOpen() {
        return virgoPanelOpen;
      },
      set virgoPanelOpen(v) {
        virgoPanelOpen = v;
      },
      get virgoMembers() {
        return virgoMembers;
      },
      set virgoMembers(v) {
        virgoMembers = v;
      },
      get selectedLaniakeaMember() {
        return selectedLaniakeaMember;
      },
      set selectedLaniakeaMember(v) {
        selectedLaniakeaMember = v;
      },
      get laniakeaPanelOpen() {
        return laniakeaPanelOpen;
      },
      set laniakeaPanelOpen(v) {
        laniakeaPanelOpen = v;
      },
      get laniakeaMembers() {
        return laniakeaMembers;
      },
      set laniakeaMembers(v) {
        laniakeaMembers = v;
      },
      get selectedCosmicWebMember() {
        return selectedCosmicWebMember;
      },
      set selectedCosmicWebMember(v) {
        selectedCosmicWebMember = v;
      },
      get cosmicWebPanelOpen() {
        return cosmicWebPanelOpen;
      },
      set cosmicWebPanelOpen(v) {
        cosmicWebPanelOpen = v;
      },
      get cosmicWebMembers() {
        return cosmicWebMembers;
      },
      set cosmicWebMembers(v) {
        cosmicWebMembers = v;
      },
      get activeBlackHole() {
        return activeBlackHole;
      },
      set activeBlackHole(v) {
        activeBlackHole = v;
      },
      get bhPanelOpen() {
        return bhPanelOpen;
      },
      set bhPanelOpen(v) {
        bhPanelOpen = v;
      },
      get bhPanelHole() {
        return bhPanelHole;
      },
      set bhPanelHole(v) {
        bhPanelHole = v;
      },
      get bhCurvatureLens() {
        return bhCurvatureLens;
      },
      set bhCurvatureLens(v) {
        bhCurvatureLens = v;
      },
      get bhTimeLens() {
        return bhTimeLens;
      },
      set bhTimeLens(v) {
        bhTimeLens = v;
      },
      get bhCultureDoors() {
        return bhCultureDoors;
      },
      set bhCultureDoors(v) {
        bhCultureDoors = v;
      },
      get deepSkyOverlay() {
        return deepSkyOverlay;
      },
      set deepSkyOverlay(v) {
        deepSkyOverlay = v;
      },
      get deepSkyCultureDoors() {
        return deepSkyCultureDoors;
      },
      set deepSkyCultureDoors(v) {
        deepSkyCultureDoors = v;
      },
      get hoverData() {
        return hoverData;
      },
      set hoverData(v) {
        hoverData = v;
      },
      get lastGoto() {
        return urlGuards.lastGoto;
      },
      set lastGoto(v) {
        urlGuards.lastGoto = v;
      },
      get lastSystem() {
        return urlGuards.lastSystem;
      },
      set lastSystem(v) {
        urlGuards.lastSystem = v;
      },
      get lastDeepSky() {
        return urlGuards.lastDeepSky;
      },
      set lastDeepSky(v) {
        urlGuards.lastDeepSky = v;
      },
      get lastGalaxy() {
        return urlGuards.lastGalaxy;
      },
      set lastGalaxy(v) {
        urlGuards.lastGalaxy = v;
      },
      get lastBh() {
        return urlGuards.lastBh;
      },
      set lastBh(v) {
        urlGuards.lastBh = v;
      },
      get lastContextJump() {
        return urlGuards.lastContextJump;
      },
      set lastContextJump(v) {
        urlGuards.lastContextJump = v;
      },
      get container() {
        return container;
      },
      get canvas2d() {
        return canvas2d;
      },
      get selectedId() {
        return selectedId;
      },
      get selectedSmallBodyId() {
        return selectedSmallBodyId;
      },
      get selectedBeltId() {
        return selectedBeltId;
      },
      get selectedSun() {
        return selectedSun;
      },
      get panelState() {
        return panelState;
      },
      get namedStarById() {
        return namedStarById;
      },
      get cameraState() {
        return cameraState;
      },
      get selectedSatelliteKey() {
        return selectedSatelliteKey;
      },
      get layers() {
        return layers;
      },
      get iconicShowAll() {
        return iconic.state.showAll;
      },
      get simSpeed() {
        return simSpeed;
      },
      get simPaused() {
        return simPaused;
      },
      get overlayMission() {
        return overlayMission;
      },
      get overlayArcPx() {
        return overlayArcPx;
      },
      get overlayArrivalPx() {
        return overlayArrivalPx;
      },
      get planetById() {
        return planetById;
      },
      get showConstellations() {
        return showConstellations;
      },
      get showDeepSky() {
        return showDeepSky;
      },
    };
    const deps = {
      scene,
      camera,
      renderer,
      composer,
      lifecycle,
      quality,
      base,
      _orbitUp,
      _velTangent,
      bloomPass,
      getSunMap4k,
      sunMesh,
      updateSunLod,
      PLANET_LOD_IN_RATIO,
      PLANET_LOD_OUT_RATIO,
      frameMonitor,
      SMALL_BODIES,
      sampleOrbitPoints,
      smallBodyById,
      smallBodyPosition,
      DAYS_PER_YEAR,
      iconic,
      sizePathsLegend,
      selectSun,
      selectPlanet,
      selectSmallBody,
      selectSatellite,
      selectBelt,
      asteroidBelt,
      kuiperBelt,
      asteroidBeltPick,
      kuiperBeltPick,
      localGroup,
      overlayPerPlanet,
      planetObjs,
      planetOrbitLines,
      selHalo,
      selRingMat,
      hoverHalo,
      hoverRingMat,
      smallBodyObjs,
      tmpWorldPos,
      updatePlanetLods,
      updateSatellites,
      stopExploreCentripetalLayer,
      stopExploreGalaxiesLayer,
      stopExploreGravityLayer,
      stopExploreHillSphereLayer,
      stopExploreLagrangeLayer,
      stopExploreMagnetosphereLayer,
      stopExploreSubSolarLayer,
      stopExploreVelocityLayer,
      stopLensWatch,
      stopHoverLayerWatch,
      getReducedMotion: () => reducedMotion,
      getPage: () => page,
    };
    const exploreHost = createExploreSceneHost(bridge, deps);
    closeExoplanetFn = exploreHost.closeExoplanetFn;
    resetSimToToday = exploreHost.resetSimToToday;
    enterSystemFn = exploreHost.enterSystemFn;
    setConstellationsFn = exploreHost.setConstellationsFn;
    setDeepSkyFn = exploreHost.setDeepSkyFn;
    toggleHrFn = exploreHost.toggleHrFn;
    openCausalityFn = exploreHost.openCausalityFn;
    exitDeepSkyFn = exploreHost.exitDeepSkyFn;
    deepSkyGatewayFn = exploreHost.deepSkyGatewayFn;
    deepSkyDeepLinkFn = exploreHost.deepSkyDeepLinkFn;
    selectDeepSkyFn = exploreHost.selectDeepSkyFn;
    focusBodyFn = exploreHost.focusBodyFn;
    setRegimeHighlightFn = exploreHost.setRegimeHighlightFn;
    exitNeighborhoodFn = exploreHost.exitNeighborhoodFn;
    resetNeighborhoodFn = exploreHost.resetNeighborhoodFn;
    resetMilkyWayFn = exploreHost.resetMilkyWayFn;
    setMwLensFn = exploreHost.setMilkyWayLens;
    resetLocalGroupFn = exploreHost.resetLocalGroupFn;
    resetLocalSheetFn = exploreHost.resetLocalSheetFn;
    resetVirgoFn = exploreHost.resetVirgoFn;
    resetLaniakeaFn = exploreHost.resetLaniakeaFn;
    resetCosmicWebFn = exploreHost.resetCosmicWebFn;
    exitBodySceneFn = exploreHost.exitBodySceneFn;
    exitMilkyWayFn = exploreHost.exitMilkyWayFn;
    closeMwFn = exploreHost.closeMwFn;
    mwDeepLinkFn = exploreHost.mwDeepLinkFn;
    contextDeepLinkFn = exploreHost.contextDeepLinkFn;
    pickDeepLinkFn = exploreHost.pickDeepLinkFn;
    exitLocalGroupFn = exploreHost.exitLocalGroupFn;
    closeLgFn = exploreHost.closeLgFn;
    selectLgFn = exploreHost.selectLgFn;
    exitLocalSheetFn = exploreHost.exitLocalSheetFn;
    closeLsFn = exploreHost.closeLsFn;
    selectLsFn = exploreHost.selectLsFn;
    exitVirgoFn = exploreHost.exitVirgoFn;
    closeVirgoFn = exploreHost.closeVirgoFn;
    selectVirgoFn = exploreHost.selectVirgoFn;
    exitLaniakeaFn = exploreHost.exitLaniakeaFn;
    closeLaniakeaFn = exploreHost.closeLaniakeaFn;
    selectLaniakeaFn = exploreHost.selectLaniakeaFn;
    exitCosmicWebFn = exploreHost.exitCosmicWebFn;
    closeCosmicWebFn = exploreHost.closeCosmicWebFn;
    selectCosmicWebFn = exploreHost.selectCosmicWebFn;
    exitBlackHoleFn = exploreHost.exitBlackHoleFn;
    seeBlackHoleLensingFn = exploreHost.seeBlackHoleLensingFn;
    bhDeepLinkFn = exploreHost.bhDeepLinkFn;
    bhTakeoverFn = exploreHost.bhTakeoverFn;
    setBhCurvatureFn = exploreHost.setBhCurvatureFn;
    closeStarFn = exploreHost.closeStarFn;
    gotoStarFn = exploreHost.gotoStarFn;
    indexSelectStarFn = exploreHost.indexSelectStarFn;
    tourCameraTeardown = exploreHost.tourCameraTeardown;
    iconicTrajectoryHandles = exploreHost.iconicTrajectoryHandles;
    cleanup = () => lifecycle.cleanup();
  }

  // Pluto and the small bodies sit on JPL Horizons orbits, fetched before the scene is built.
  let unmounted = false;
  onMount(() => {
    ensureHorizonsOrbits()
      .then(() => {
        if (!unmounted) startScene();
      })
      .catch(dataLoadFailed);
    return () => {
      unmounted = true;
    };
  });

  onDestroy(() => {
    cleanup?.();
    tourCameraTeardown?.();
    for (const h of iconicTrajectoryHandles) h.dispose();
    iconicTrajectoryHandles = [];
  });

  function toggleView() {
    view = view === '3d' ? '2d' : '3d';
    trackViewToggle('explore', view);
  }
</script>

<svelte:head>
  <title>{m.explore_page_title()}</title>
  <meta name="description" content={metaDescription(m.landing_card_explore_desc())} />
</svelte:head>
<VisuallyHiddenH1 title={m.explore_page_title()} />

{#if liveRenderer && liveQuality}
  <RenderingDebugRegistrar
    renderer={liveRenderer}
    quality={liveQuality}
    qualitySource={liveQualitySource}
    bloomPass={liveBloomPass}
    frameMonitor={liveFrameMonitor}
  />
{/if}
<QualitySettingsModal {activeQualityTier} />

<div class="explore" data-audio-stage="explore-scene">
  <div
    class="layer"
    bind:this={container}
    class:hidden={view !== '3d'}
    role="region"
    aria-label={m.explore_canvas_aria_3d()}
  ></div>
  <!-- A lens vignette over every scale (shot language T7). CSS, not a composer pass: five of the
       eight scales draw without a composer, and an overlay costs no GPU time. -->
  <div class="vignette" class:hidden={view !== '3d'} aria-hidden="true"></div>
  <canvas
    class="layer"
    bind:this={canvas2d}
    class:hidden={view !== '2d'}
    aria-label={m.explore_canvas_aria_2d()}
  ></canvas>

  <!-- #45 top scale-navigator (replaces the old bottom-right picker; UXS-014 "you always know
       where you are"). One row under the nav: `‹ back` (out one shell, or exit a takeover) ·
       the level chip (glyph + name, jump to ANY shell) · `⟲ reset`. In a full-screen takeover
       (black-hole / body-scene / deep-sky) only the back arrow shows — the ladder isn't
       meaningful there. C8: under the row hangs the level card ("what you are looking at"),
       shown wherever the picker is. -->
  {#if view === '3d'}
    <ScaleNav
      atSolar={contextId === 'solar-system' && !activeBlackHole}
      back={scaleNavBack}
      showPicker={showLevelPicker}
      activeShell={contextId as ShellId}
      pickerDisabled={!contextDeepLinkFn}
      onJump={(shell) => void contextDeepLinkFn?.(shell)}
      resetEnabled={scaleResetEnabled}
      bind:width={scaleNavWidth}
      onReset={resetCurrentScale}
      onLevelMore={() => {
        indexOpen = false;
        levelOpen = true;
      }}
    />
    {#if showLevelPicker && levelOpen}
      <LevelContextCard
        shell={contextId as ShellId}
        variant="panel"
        onClose={() => (levelOpen = false)}
      />
    {/if}
    {#if !hintDone && panelCoverPx === 0}
      <ExploreHint
        text={m.explore_hint_zoom()}
        topOnTouch
        touchTopPx={hudMobileRowsHeight > 0 ? hudMobileRowsHeight + 16 : undefined}
        ondismiss={() => (hintDone = true)}
      />
    {/if}
  {/if}

  <!-- Slice 5/8 honesty badges (Milky Way … Cosmic Web are labelled schematics,
       PRD-030 principle 2) now live in the unified `.scale-strip` below, so the
       scale readout sits in one consistent place on every shell (#45). -->

  <!-- Slice 6: the black-hole render is a geodesic GR ray-trace — label it. -->
  {#if view === '3d' && activeBlackHole}
    <BlackHoleNotes curvature={bhCurvatureLens} time={bhTimeLens} />
  {/if}

  <!-- Slice 7's mass–period plot moved from a bespoke chip here into the
       science-lens layer panel (2026-09-11) — see lensPanel's 'body-scene'
       case + the 'mass-period' layer watch. -->

  <!-- Sun compass — a "find your way home" cue that appears ONLY when the Sun has
       been panned off-screen (when it's in frame, the gold marker + distance rings
       are the reference; showing a needle then just reads as pointing at a Sun
       that's plainly centred). The needle points toward the off-screen Sun. -->
  {#if view === '3d' && contextId === 'neighborhood' && !activeBlackHole && sunCompass && !sunCompass.on}
    <SunCompass ang={sunCompass.ang} ly={sunCompass.ly} />
  {/if}

  <!-- WS-3 (RFC-039 Contract D) retired the bespoke .nb-hud chip row: constellations,
       deep-sky, the H–R diagram and light-cones are standard science layers, surfaced
       uniformly through the ScienceLayersPanel lens (see lensPanel derived + onLayerChange
       subscriptions). The INDEX rail of every scale is mounted below, with its handle. -->

  <!-- #451 (WS-2) — the Milky Way science lens (rotation curve / dark-matter halo /
       stellar populations) now lives in the unified ScienceLayersPanel, like every
       other shell's teaching layers. WS-3 (RFC-039 Contract D). -->

  <!-- #45 unified scale strip (PRD-030 / RFC-032): ONE readout in ONE place on
       every shell. Solar System + Neighborhood show the km → AU → ly → pc ruler
       (distance + light-time + map-scale bar); Milky Way … Cosmic Web show the
       schematic honesty note (+ a Learn-more link where an article exists). The
       old bottom-right `.scale-hud` and the scattered `.mw-badge` / `.mw-scale`
       floats collapsed into this single box, so it never fights the picker (now
       up top) and reads the same on every zoom. -->
  {#if view === '3d'}
    <ScaleStrip
      readout={scaleReadout}
      {contextId}
      blackHole={!!activeBlackHole}
      {bodyHostName}
      {panelCoverPx}
      dockBelow={contextId === 'solar-system' && !activeBlackHole}
    />
  {/if}

  <!-- v2 anonymous-star tag (Slice 1 Hybrid): tapping a background star shows the
       honest facts from the catalogue — no Panel, no invented name. -->
  {#if view === '3d' && contextId === 'neighborhood' && anonStar}
    <AnonStarTag star={anonStar} onDismiss={() => (anonStar = null)} />
  {/if}

  <!-- Slice 7: the HR-diagram (property-space) lens overlay — the real star field
       re-projected onto temperature/luminosity axes. -->
  {#if view === '3d'}
    <!-- The three property-space charts are screen-space overlays — since the
         2026-09-11 region-wide lens unification they open from ANYWHERE in the
         stellar-neighbourhood region (the neighbourhood field or inside an
         exoplanet system), not just their birth context. Every close button
         writes the layer off so the lens toggles never desync. -->
    <HrDiagram
      stars={hrStars}
      open={hrLensOpen && (contextId === 'neighborhood' || contextId === 'body-scene')}
      onClose={() => {
        hrLensOpen = false;
        setLayer('hr-diagram', false);
      }}
    />
    <CausalityMap
      field={causalityField}
      named={causalityNamed}
      shells={causalityShells}
      open={causalityOpen && (contextId === 'neighborhood' || contextId === 'body-scene')}
      onClose={() => {
        causalityOpen = false;
        setLayer('light-cones', false);
      }}
    />
    <MassPeriodChart
      planets={allExoplanetPlanets}
      activeHostId={activeBodyHostId}
      open={massPeriodOpen && (contextId === 'neighborhood' || contextId === 'body-scene')}
      onClose={() => {
        massPeriodOpen = false;
        setLayer('mass-period', false);
      }}
    />
  {/if}

  <!-- Warp flash — masks the scene cut at a boundary crossing. Replays whenever
       crossingFlashId changes (skipped under reduced motion, which never bumps it). -->
  {#if view === '3d'}
    <WarpOverlays flashId={crossingFlashId} caption={warpCaption} />
  {/if}

  <TimeDock
    hidden={contextId !== 'solar-system' || !!activeBlackHole}
    onToggleSizes={() => (panelState.sizes = !panelState.sizes)}
    planetRatio={cameraState.focusedOnPlanet && selectedId && selectedId !== 'earth' && focusedStats
      ? focusedStats.diameterRatioEarth
      : null}
    satelliteRatio={focusedSatelliteStats ? focusedSatelliteStats.diameterRatioEarth : null}
    bind:simSpeed
    bind:simPaused
    {simDateLabel}
    onResetToday={() => resetSimToToday?.()}
  />

  <!-- PRD-023 Slice E.4 — Tactical Scan overlay (shared component,
       #382). Self-gates on the 'planet-stats' lens layer; `focusGate`
       additionally requires the camera to have settled on a planet. -->
  <TacticalScan
    stats={focusedStats}
    bodyLabel={selectedId?.toUpperCase() ?? ''}
    rotationHours={focusedRotationHours}
    lightTime={focusedLightTime}
    focusGate={cameraState.focusedOnPlanet}
  />

  <HudControls
    onDrawer={(open) => (exploreDrawerOpen = open)}
    hidden={contextId !== 'solar-system' || !!activeBlackHole}
    drawerUnderPanel={panelCoverPx > 0}
    {view}
    {toggleView}
    hasSelection={solarHasSelection}
    onResetView={resetSolarView}
    clearRightPx={hudClearRightPx}
    clearLeftPx={hudClearLeftAppliedPx}
    bind:mobileRowsHeight={hudMobileRowsHeight}
    {layers}
    onToggleLayer={(key) => {
      layers[key] = !layers[key];
      clearSelectionIfHidden(key);
    }}
    onShowPaths={() => (layers.paths = true)}
    bind:pathsLegendEl
    {legendRowEls}
    {iconic}
    {onLegendKeydown}
    {exploreRegimes}
    {openExploreRegime}
    {focusedStats}
    scanLabel={selectedId?.toUpperCase() ?? ''}
    {focusedRotationHours}
    {focusedLightTime}
    focusedOnPlanet={cameraState.focusedOnPlanet}
  />

  {#if panelState.sizes}
    <SizesOverlay highlightId={selectedId} onClose={() => (panelState.sizes = false)} />
  {/if}

  {#if hoverData && view === '3d' && tooltipVisible}
    <HoverTooltip {hoverData} expanded={tooltipExpanded} {container} />
  {/if}
</div>

<PlanetPanel
  planet={selectedPlanet}
  open={panelState.planet}
  onClose={closePanel}
  onMissionOpen={openMissionInPlace}
  covered={missionOverBody}
  onPlanMission={selectedPlanet?.missionable ? onPlanMission : undefined}
/>

<SunPanel
  sun={localizedSun}
  open={panelState.sun}
  onClose={closeSunPanel}
  onMissionOpen={openMissionInPlace}
  covered={missionOverBody}
/>

<!-- v2 named-star detail (Slice 1). closeStarFn set in onMount. -->
<StarPanel
  star={localizedStar}
  open={panelState.star}
  hasSystem={selectedStarId ? exoplanetHostIds.has(selectedStarId) : false}
  system={selectedStarId ? (exoplanetSystemsById.get(selectedStarId) ?? null) : null}
  onEnterSystem={() => selectedStarId && enterSystemFn?.(selectedStarId)}
  cultureDoors={starCultureDoors}
  onClose={() => closeStarFn?.()}
/>

<ExoplanetPanel
  planet={selectedExoplanet?.planet ?? null}
  hostName={selectedExoplanet?.hostName ?? ''}
  overlay={selectedExoplanet?.overlay ?? null}
  cultureDoors={exoCultureDoors}
  open={panelState.exoplanet}
  onClose={() => closeExoplanetFn?.()}
/>

<DeepSkyPanel
  object={activeDeepSky}
  image={activeDeepSkyImage}
  overlay={deepSkyOverlay}
  galleryHref={localHref(`/gallery/deep-sky`)}
  open={deepSkyPanelOpen}
  onClose={() => exitDeepSkyFn?.()}
  onGateway={(hostId) => deepSkyGatewayFn?.(hostId)}
>
  {#each deepSkyCultureDoors as door (door.id)}
    <CultureDoorCard {door} />
  {/each}
</DeepSkyPanel>

<MilkyWayPanel
  object={selectedMwObject}
  overlay={mwOverlay.current}
  member={mwPanelMember}
  learnHref={mwLearnHref}
  open={mwPanelOpen}
  onClose={() => closeMwFn?.()}
  covered={bhPanelOpen}
/>

<LocalGroupPanel
  member={lgPanelMember}
  overlay={lgOverlay.current}
  open={lgPanelOpen}
  onClose={() => closeLgFn?.()}
  covered={bhPanelOpen}
/>

<LocalSheetPanel
  member={selectedLsMember}
  overlay={lsOverlay.current}
  name={selectedLsMember ? rowName('local-sheet', selectedLsMember.id) : undefined}
  open={lsPanelOpen}
  onClose={() => closeLsFn?.()}
  covered={bhPanelOpen}
/>
<VirgoPanel
  member={selectedVirgoMember}
  overlay={virgoOverlay.current}
  name={selectedVirgoMember ? rowName('virgo', selectedVirgoMember.id) : undefined}
  open={virgoPanelOpen}
  onClose={() => closeVirgoFn?.()}
  covered={bhPanelOpen}
/>
<CosmicWebPanel
  member={selectedCosmicWebMember}
  overlay={cosmicWebOverlay.current}
  name={selectedCosmicWebMember ? rowName('cosmic-web', selectedCosmicWebMember.id) : undefined}
  open={cosmicWebPanelOpen}
  onClose={() => closeCosmicWebFn?.()}
  covered={bhPanelOpen}
/>
<LaniakeaPanel
  member={selectedLaniakeaMember}
  overlay={laniakeaOverlay.current}
  name={selectedLaniakeaMember ? rowName('laniakea', selectedLaniakeaMember.id) : undefined}
  open={laniakeaPanelOpen}
  onClose={() => closeLaniakeaFn?.()}
  covered={bhPanelOpen}
/>

<BlackHolePanel
  hole={activeBlackHole ?? bhPanelHole}
  learnHref={bhLearnHref}
  open={bhPanelOpen}
  onClose={() => exitBlackHoleFn?.()}
  onSeeLensing={activeBlackHole ? undefined : () => seeBlackHoleLensingFn?.()}
>
  {#each bhCultureDoors as door (door.id)}
    <CultureDoorCard {door} />
  {/each}
</BlackHolePanel>

<SmallBodyPanel
  body={selectedSmallBody}
  open={panelState.smallBody}
  onClose={() => (panelState.smallBody = false)}
  onMissionOpen={openMissionInPlace}
  covered={missionOverBody}
/>

<SatellitePanel
  satelliteKey={selectedSatelliteKey}
  open={panelState.satellite}
  onClose={() => (panelState.satellite = false)}
  onMissionOpen={openMissionInPlace}
  covered={missionOverBody}
/>

<BeltPanel
  beltId={selectedBeltId}
  open={panelState.belt}
  onClose={() => (panelState.belt = false)}
  onMissionOpen={openMissionInPlace}
  covered={missionOverBody}
  bodyInScene={hasSceneObject}
  onSelectBody={openBodyById}
/>

<MissionPanel
  mission={iconic.state.mission}
  open={iconic.state.panelOpen}
  onClose={() => iconic.reset()}
  onFly={(id) => goto(localHref(`/fly?mission=${id}`))}
  onBack={missionOverBody ? () => iconic.reset() : undefined}
/>

<!-- Heliocentric scale ruler + zone panel (#357). Lower-left, always
     visible. Bands run from the Sun out to the Oort cloud; click a
     band to teach the zone, click a resident body to deep-link via
     ?id=<body-id> (the existing /explore deep-link resolver picks it
     up). RegimePanel sits at zIndex=28 so any body panel that opens
     stacks on top — closing the body panel reveals the zone panel. -->
<!-- Solar-system regime ruler — hidden past the boundary (its AU regimes are
     meaningless in the stellar neighborhood, which has its own scale ruler). -->
{#if exploreRegimes.length > 0 && contextId === 'solar-system' && !activeBlackHole}
  <div class="ruler-desktop-only">
    <OrbitRuler
      regimes={exploreRegimes}
      highlightRegime={null}
      activeRegime={exploreRegimePanelOpen ? selectedExploreRegimeId : null}
      onSelect={openExploreRegime}
      onPreview={(id) => (hoverExploreRegimeId = id)}
      surfaceAnchor={null}
      forceFolded={layers.paths}
    />
  </div>
{/if}

<RegimePanel
  bundle="orbit-regimes-explore"
  regime={selectedExploreRegime}
  open={exploreRegimePanelOpen}
  onClose={closeExploreRegime}
  onMissionOpen={(id) => void iconic.openMission(id, localeFromPage(page))}
  selectableIds={exploreSelectableIds}
  onResidentClick={openBodyById}
/>

<!-- The INDEX of each scale (UXD-017, RFC-031 S2): a left-edge pull-out tab toggles the searchable
     side panel of the scale on screen, master → detail, staying open on select. One instance per
     scale, hidden unless it is the scale on screen, so the prerendered page links every entity
     page. The accessible counterpart to canvas picking. -->
{#if indexAvailable}
  <div class="scale-index-handle" class:under-drawer={exploreDrawerOpen || indexOpen}>
    <!-- MISSIONS (operator 2026-12-07): the iconic missions are their own pull tab under INDEX on
         a desktop, not a layer chip. First in the DOM: the rotated tab column reads bottom-up. The
         phone keeps its MISSIONS drawer tab. -->
    {#if contextId === 'solar-system' && !activeBlackHole}
      <Chip
        kind="toggle"
        class="missions-tab"
        active={layers.paths}
        data-testid="explore-missions-tab"
        data-audio-stage="explore-layer-paths"
        title={m.explore_layer_tip_paths()}
        onclick={() => {
          layers.paths = !layers.paths;
          clearSelectionIfHidden('paths');
        }}
      >
        {m.ui_layer_paths()}
      </Chip>
    {/if}
    <Chip
      kind="toggle"
      active={indexOpen}
      data-testid="scale-index-toggle"
      aria-label={indexAriaLabel(contextId as ShellId)}
      title={indexAriaLabel(contextId as ShellId)}
      onclick={() => (indexOpen = !indexOpen)}
    >
      {m.explore_body_index_toggle()}
    </Chip>
  </div>
{/if}
{#each CTX_ORDER as scale (scale)}
  <ScaleIndex
    {scale}
    rows={indexRows[scale]}
    selectedId={selectedIndexIds[scale]}
    open={indexOpen && indexAvailable && contextId === scale}
    onClose={() => (indexOpen = false)}
    onSelect={(row) => selectIndexRow(scale, row)}
  />
{/each}

<!-- Hidden tour anchors (PRD-016 §S11 / RFC-019 §12). Programmatic
     triggers used by the audio executor's `click` action so the tour
     can demonstrate planet-selection on a canvas-driven scene where
     there's no clickable DOM element for a planet. These buttons are
     visually offscreen but click()-able. -->
<div class="tour-anchors" aria-hidden="true">
  {#each ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as planetId (planetId)}
    <button
      type="button"
      data-audio-stage="explore-select-{planetId}"
      tabindex="-1"
      onclick={() => selectPlanet(planetId)}>select {planetId}</button
    >
  {/each}
  <button
    type="button"
    data-audio-stage="explore-select-sun"
    tabindex="-1"
    onclick={() => selectSun()}>select sun</button
  >
</div>

<!-- Unified Science Lens panel — one lens surface for every scale shell (WS-3,
     RFC-039 Contract D). The story + teaching layers are derived from the active
     shell (see `lensPanel`): solar-system keeps its Kepler/Newton foundations;
     the neighbourhood surfaces constellations / deep-sky / H–R / light-cones; the
     Milky Way its rotation-curve / dark-matter / stellar-population overlays; the
     Local Group + Local Sheet carry the lens-story + → science link ahead of their
     per-tier overlays (WS-5). Service chips (planets/dwarfs/comets/…) stay in the
     HUD; only teaching layers live here. -->
<!-- 3D only (2026-09-11 consistency audit): every layer consumer + the three
     property-space charts live in the 3D scenes — in the 2D schematic the
     panel's toggles were dead switches. -->
{#if view === '3d'}
  <ScienceLayersPanel
    title={showLevelPicker ? undefined : lensPanel.title}
    body={showLevelPicker ? undefined : lensPanel.body}
    tab={showLevelPicker ? undefined : lensPanel.tab}
    section={showLevelPicker ? undefined : lensPanel.section}
    available={lensPanel.available}
    historicalFoundations={lensPanel.historicalFoundations}
  />
{/if}

<style>
  .explore {
    position: absolute;
    inset: var(--nav-height) 0 0 0;
    overflow: hidden;
  }
  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    /* Disable native touch gestures (scroll, pinch-zoom of the page) so
       the canvas owns single-finger orbit + two-finger pinch. */
    touch-action: none;
  }
  .layer.hidden {
    display: none;
  }
  .vignette {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(
      ellipse 75% 70% at 50% 50%,
      transparent 55%,
      rgb(0 0 0 / 0.28) 85%,
      rgb(0 0 0 / 0.5) 100%
    );
  }
  .vignette.hidden {
    display: none;
  }

  /* .nb-hud chip-row styles removed 2026-09-11 — the last bespoke chip
     (mass–period) moved into the science-lens layer panel; WS-3 had
     already retired the rest. */
  /* .nb-controls/.nb-chip removed 2026-09-11 — the black-hole curvature/time
     chips (their last consumer) moved into the science-lens layer panel. */

  :global(.explore canvas) {
    display: block;
  }
  /* Tactical Scan overlay styles now live in TacticalScan.svelte
     (shared with the surface routes, #382). */

  /* Hidden tour-anchor buttons (PRD-016 §S11 / RFC-019 §12). Visually
     offscreen but click()-able so the audio executor can drive planet
     selection without a DOM hit on the 3D canvas. */
  .tour-anchors {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    clip-path: inset(50%);
    white-space: nowrap;
    pointer-events: none;
  }
  .tour-anchors button {
    pointer-events: auto;
  }

  /* Desktop ruler wrapper — hidden on mobile (drawer replaces it). */
  .ruler-desktop-only {
    display: contents;
  }
  /* The layer chip row (PLANETS…PATHS, one line, to about 140 px from the top) and the
     ruler must not share pixels: --ruler-top-clear caps the ruler's height below it.
     Up to 600 px wide the time dock is 96 px tall, so the ruler clears it (--ruler-clear). */
  .ruler-desktop-only {
    --ruler-top-clear: 150px;
  }
  /* The ruler keeps its left edge; on short windows the left-edge INDEX tab (z 44) simply lies
     over it (the ruler is z 1). Operator 2026-11-12: the tab must not push the ruler inward. */
  @media (max-width: 600px) {
    .ruler-desktop-only {
      --ruler-clear: 104px;
    }
    /* The scale panel is 190 px wide at the right here (ScaleStrip): the ruler stops 8 px short of
       it and cuts a name with an ellipsis (its title carries the full name) rather than run under
       it. */
    .ruler-desktop-only :global(.ruler) {
      min-width: 0;
      max-width: calc(100vw - 12px - 190px - 12px - 8px);
    }
  }
  @media (hover: none), (pointer: coarse) {
    .ruler-desktop-only {
      display: none;
    }
    /* OrbitRuler inside the left drawer: static flow, full width.
       Overrides OrbitRuler's own position:absolute which is only
       meaningful when rendered standalone on desktop. */
    :global(.mdg-body .ruler) {
      position: static;
      width: 100%;
      min-width: 0;
      max-width: none;
      max-height: 32vh;
      left: auto;
      bottom: auto;
      box-sizing: border-box;
      /* FB4 — flush inside the drawer: no box-in-a-box card chrome. */
      background: none;
      border: none;
      border-radius: 0;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      padding: 0;
    }
    /* FB4 — the drawer tab already reads ORBIT RULER; drop the inner title. */
    :global(.mdg-body .ruler-title) {
      display: none;
    }
  }
</style>

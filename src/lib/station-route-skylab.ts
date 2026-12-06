import { getSkylabModules, getSkylabVisitors, getSkylabModuleGallery } from '$lib/data';
import { buildSkylabPage, skylabPageLayout } from '$lib/three/skylab-station';
import { SKYLAB_DOCK_EVENTS } from '$lib/skylab-assembly-phases';
import type { BlueprintModule } from '$lib/station-blueprint';
import type { StationModule, StationRouteConfig } from '$lib/station-route';
import * as m from '$lib/paraglide/messages';

// Computed from the station model's own constants (skylab-station.ts), so the blueprint draws the
// 3D model's layout. Names come from the loaded modules so they are localised.
function buildSkylabBlueprint(
  modules: StationModule[],
  visitors: StationModule[],
): BlueprintModule[] {
  if (modules.length === 0) return [] as BlueprintModule[];
  const nameById = new Map([...modules, ...visitors].map((x) => [x.id, x.name]));
  return skylabPageLayout()
    .filter((it) => visitors.length > 0 || it.kind !== 'visitor')
    .map((it) => ({
      ...it,
      name: it.kind === 'solar' ? '' : (nameById.get(it.id) ?? it.id),
      kind: it.kind === 'solar' ? 'solar-gold' : it.kind,
    }));
}

export const skylabRouteConfig: StationRouteConfig = {
  id: 'skylab',
  stationName: 'Skylab',
  msg: {
    pageTitle: m.skylab_page_title,
    metaDescription: m.landing_card_skylab_desc,
    loadFailed: m.skylab_load_failed,
    a11yModulesList: m.a11y_skylab_modules_list_aria,
    canvasAria: m.skylab_canvas_aria,
    listHeading: m.skylab_list_heading,
    indexClose: m.skylab_index_close,
    visitorsHeading: m.skylab_visitors_heading,
    btnModulesTitle: m.skylab_btn_modules_title,
    toggleTimelineAria: m.skylab_toggle_timeline_aria,
    timelineTitle: m.skylab_timeline_title,
    hudAria: m.skylab_hud_aria,
    btnBlueprintTitle: m.skylab_btn_blueprint_title,
    blueprintLabel3d: m.skylab_blueprint_label_3d,
    blueprintLabelTop: m.skylab_blueprint_label_top,
    blueprintLabelSide: m.skylab_blueprint_label_side,
    blueprintLabelFront: m.skylab_blueprint_label_front,
    btnSpinTitle: m.skylab_btn_spin_title,
    btnSpin: m.skylab_btn_spin,
    fallbackPerf: m.skylab_fallback_perf,
    fallbackMemory: m.skylab_fallback_memory,
    hudHint: m.skylab_hud_hint,
    dockedLegend: m.skylab_docked_legend,
    blueprintViewTop: m.skylab_blueprint_view_top,
    blueprintViewSide: m.skylab_blueprint_view_side,
    blueprintViewFront: m.skylab_blueprint_view_front,
    btnResetTitle: m.skylab_btn_reset_title,
    watchAssemblyTitle: m.skylab_watch_assembly_title,
  },
  loadModules: getSkylabModules,
  loadVisitors: getSkylabVisitors,
  loadGallery: getSkylabModuleGallery,
  buildStation: buildSkylabPage,
  blueprint: { build: buildSkylabBlueprint },
  // Mir's framing: the page unit is the same, and the cluster with its CSM about Mir's length.
  camera: {
    position: [4.2, 5.2, 14.4],
    target: [0, 0, 0],
    portraitMaxScale: 1.5,
    portraitMinAspect: 0.55,
  },
  assembly: {
    durationMs: 16_000,
    // The cluster flew up whole; the replay is its launch, then the three crews' arrivals, each
    // highlighting the one CSM drawn on the axial port.
    dockEvents: SKYLAB_DOCK_EVENTS,
    trussPhases: [],
    dockPickableId: () => 'apollo-csm',
    beforeSunTracking: true,
  },
  // 434 x 442 km at 50.0 deg (Wikipedia, Skylab); the period follows for a circular orbit at 438 km.
  orbit: { altitudeKm: 438, inclinationDeg: 50, periodMin: 93.2 },
  tourAnchors: [
    'orbital-workshop',
    'airlock-module',
    'docking-adapter',
    'telescope-mount',
    'apollo-csm',
  ],
  tourAssemblyAnchor: true,
  srListIncludesVisitors: true,
  timelineOverlayHoverSyncsSelection: true,
};

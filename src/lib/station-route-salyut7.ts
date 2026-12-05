import { getSalyut7Modules, getSalyut7Visitors, getSalyut7ModuleGallery } from '$lib/data';
import { buildSalyut7Page, salyut7PageLayout } from '$lib/three/salyut7-station';
import { SALYUT7_DOCK_EVENTS } from '$lib/salyut7-assembly-phases';
import type { BlueprintModule } from '$lib/station-blueprint';
import type { StationModule, StationRouteConfig } from '$lib/station-route';
import * as m from '$lib/paraglide/messages';

// Computed from the station model's own constants (salyut7-station.ts), so the blueprint draws the
// 3D model's layout. Names come from the loaded modules so they are localised.
function buildSalyut7Blueprint(
  modules: StationModule[],
  visitors: StationModule[],
): BlueprintModule[] {
  if (modules.length === 0) return [] as BlueprintModule[];
  const nameById = new Map([...modules, ...visitors].map((x) => [x.id, x.name]));
  return salyut7PageLayout()
    .filter((it) => visitors.length > 0 || it.kind !== 'visitor')
    .map((it) => ({
      ...it,
      name: it.kind === 'solar' ? '' : (nameById.get(it.id) ?? it.id),
      kind: it.kind === 'solar' ? 'solar-gold' : it.kind,
    }));
}

export const salyut7RouteConfig: StationRouteConfig = {
  id: 'salyut-7',
  stationName: 'Salyut 7',
  msg: {
    pageTitle: m.salyut7_page_title,
    metaDescription: m.landing_card_salyut7_desc,
    loadFailed: m.salyut7_load_failed,
    a11yModulesList: m.a11y_salyut7_modules_list_aria,
    canvasAria: m.salyut7_canvas_aria,
    listHeading: m.salyut7_list_heading,
    indexClose: m.salyut7_index_close,
    visitorsHeading: m.salyut7_visitors_heading,
    btnModulesTitle: m.salyut7_btn_modules_title,
    toggleTimelineAria: m.salyut7_toggle_timeline_aria,
    timelineTitle: m.salyut7_timeline_title,
    hudAria: m.salyut7_hud_aria,
    btnBlueprintTitle: m.salyut7_btn_blueprint_title,
    blueprintLabel3d: m.salyut7_blueprint_label_3d,
    blueprintLabelTop: m.salyut7_blueprint_label_top,
    blueprintLabelSide: m.salyut7_blueprint_label_side,
    blueprintLabelFront: m.salyut7_blueprint_label_front,
    btnSpinTitle: m.salyut7_btn_spin_title,
    btnSpin: m.salyut7_btn_spin,
    fallbackPerf: m.salyut7_fallback_perf,
    fallbackMemory: m.salyut7_fallback_memory,
    hudHint: m.salyut7_hud_hint,
    dockedLegend: m.salyut7_docked_legend,
    blueprintViewTop: m.salyut7_blueprint_view_top,
    blueprintViewSide: m.salyut7_blueprint_view_side,
    blueprintViewFront: m.salyut7_blueprint_view_front,
    btnResetTitle: m.salyut7_btn_reset_title,
    watchAssemblyTitle: m.salyut7_watch_assembly_title,
  },
  loadModules: getSalyut7Modules,
  loadVisitors: getSalyut7Visitors,
  loadGallery: getSalyut7ModuleGallery,
  buildStation: buildSalyut7Page,
  blueprint: { build: buildSalyut7Blueprint },
  // Mir's framing: the page unit is the same, and the complex (38 m with Kosmos 1686 and Soyuz T-14)
  // about Mir's length.
  camera: {
    position: [4.2, 5.2, 14.4],
    target: [0, 0, 0],
    portraitMaxScale: 1.5,
    portraitMinAspect: 0.55,
  },
  assembly: {
    durationMs: 16_000,
    // The station flew up whole; the replay is its launch, the ten Soyuz T crews' arrivals (each
    // highlighting the one Soyuz T drawn on the aft port) and Kosmos 1686 in October 1985.
    dockEvents: SALYUT7_DOCK_EVENTS,
    trussPhases: [],
    dockPickableId: () => 'soyuz-t',
    beforeSunTracking: true,
  },
  // 219 x 278 km at 51.6 deg, 89.21 min (Wikipedia, Salyut 7, its first orbit); the crews' visits
  // raised it, and Kosmos 1686 took the empty complex to a mean altitude of 475 km in August 1986
  // (RP-1357).
  orbit: { altitudeKm: 249, inclinationDeg: 51.6, periodMin: 89.2 },
  tourAnchors: ['salyut-7', 'kosmos-1686', 'soyuz-t'],
  tourAssemblyAnchor: true,
  srListIncludesVisitors: true,
  timelineOverlayHoverSyncsSelection: true,
};

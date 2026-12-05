import { getIssModules, getIssVisitors, getIssModuleGallery } from '$lib/data';
import { issPageLayout } from '$lib/three/iss-geometry';
import { ISS_DOCK_EVENTS, ISS_TRUSS_PHASES } from '$lib/iss-assembly-phases';
import type { BlueprintModule } from '$lib/station-blueprint';
import type { StationModule, StationRouteConfig } from '$lib/station-route';
import * as m from '$lib/paraglide/messages';

// Computed from the station model's own constants (three/iss-geometry.ts), so the blueprint draws
// the 3D model's layout. Names come from the loaded modules and visitors so they are localised;
// PMAs carry their own short names, the truss, arrays and radiators none.
const PMA_NAMES: Record<string, string> = { pma1: 'PMA-1', pma2: 'PMA-2', pma3: 'PMA-3' };
function buildIssBlueprint(modules: StationModule[], visitors: StationModule[]): BlueprintModule[] {
  if (modules.length === 0) return [] as BlueprintModule[];
  const nameById = new Map([...modules, ...visitors].map((x) => [x.id, x.name]));
  const visitorIds = new Set(visitors.map((v) => v.id));
  return issPageLayout()
    .filter((it) => it.kind !== 'visitor' || visitorIds.has(it.id))
    .map((it) => ({
      ...it,
      name:
        it.kind === 'module' || it.kind === 'visitor'
          ? (nameById.get(it.id) ?? it.id)
          : it.kind === 'truss'
            ? 'TRUSS'
            : (PMA_NAMES[it.id] ?? ''),
    }));
}

export const issRouteConfig: StationRouteConfig = {
  id: 'iss',
  stationName: 'ISS',
  msg: {
    pageTitle: m.iss_page_title,
    metaDescription: m.landing_card_iss_desc,
    loadFailed: m.iss_load_failed,
    a11yModulesList: m.a11y_iss_modules_list_aria,
    canvasAria: m.iss_canvas_aria,
    listHeading: m.iss_list_heading,
    indexClose: m.iss_index_close,
    visitorsHeading: m.iss_visitors_heading,
    btnModulesTitle: m.iss_btn_modules_title,
    toggleTimelineAria: m.iss_toggle_timeline_aria,
    timelineTitle: m.iss_timeline_title,
    hudAria: m.iss_hud_aria,
    btnBlueprintTitle: m.iss_btn_blueprint_title,
    blueprintLabel3d: m.iss_blueprint_label_3d,
    blueprintLabelTop: m.iss_blueprint_label_top,
    blueprintLabelSide: m.iss_blueprint_label_side,
    blueprintLabelFront: m.iss_blueprint_label_front,
    btnSpinTitle: m.iss_btn_spin_title,
    btnSpin: m.iss_btn_spin,
    fallbackPerf: m.iss_fallback_perf,
    fallbackMemory: m.iss_fallback_memory,
    hudHint: m.iss_hud_hint,
    dockedLegend: m.iss_docked_legend,
    blueprintViewTop: m.iss_blueprint_view_top,
    blueprintViewSide: m.iss_blueprint_view_side,
    blueprintViewFront: m.iss_blueprint_view_front,
    btnResetTitle: m.iss_btn_reset_title,
    watchAssemblyTitle: m.iss_watch_assembly_title,
  },
  loadModules: getIssModules,
  loadVisitors: getIssVisitors,
  loadGallery: getIssModuleGallery,
  // the model loads with the 3D view, not with the route (the /iss JS budget)
  buildStation: () => import('$lib/three/iss-station').then((mod) => mod.buildIssPage()),
  blueprint: { build: buildIssBlueprint },
  camera: {
    position: [2.0, -3.0, 13.0],
    target: [0, 0.1, 0],
    portraitMaxScale: 1.7,
    portraitMinAspect: 0.5,
  },
  assembly: {
    durationMs: 50_000,
    dockEvents: ISS_DOCK_EVENTS,
    trussPhases: ISS_TRUSS_PHASES,
    // dock-soyuz_ms → soyuz_ms; dock-crew_dragon → crew_dragon; etc.
    dockPickableId: (dockEventId) => dockEventId.replace(/^dock-/, ''),
    beforeSunTracking: false,
  },
  orbit: { altitudeKm: 408, inclinationDeg: 51.6, periodMin: 92.7 },
  tourAnchors: ['zarya', 'unity', 'destiny', 'kibo', 'columbus'],
  tourAssemblyAnchor: false,
  srListIncludesVisitors: false,
  timelineOverlayHoverSyncsSelection: false,
  liveLinkLabel: m.live_iss_watch,
};

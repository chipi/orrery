import { getMirModules, getMirVisitors, getMirModuleGallery } from '$lib/data';
import { buildMirPage, mirPageLayout } from '$lib/three/mir-station';
import { MIR_DOCK_EVENTS } from '$lib/mir-assembly-phases';
import type { BlueprintModule } from '$lib/station-blueprint';
import type { StationModule, StationRouteConfig } from '$lib/station-route';
import * as m from '$lib/paraglide/messages';

/** The dock events' visitor panels (mir-assembly-phases.ts → mir-visitors.json ids). */
const DOCK_VISITOR: Record<string, string> = {
  'dock-soyuz-tm-2': 'soyuz-tm',
  'dock-progress-m-1': 'progress-m',
  'dock-sts-74': 'space-shuttle',
};

// Computed from the station model's own constants (mir-station.ts), so the blueprint draws the
// 3D model's layout. Names come from the loaded modules so they are localised.
function buildMirBlueprint(modules: StationModule[], visitors: StationModule[]): BlueprintModule[] {
  if (modules.length === 0) return [] as BlueprintModule[];
  const nameById = new Map([...modules, ...visitors].map((x) => [x.id, x.name]));
  return mirPageLayout()
    .filter((it) => visitors.length > 0 || it.kind !== 'visitor')
    .map((it) => ({
      ...it,
      name: it.kind === 'solar' ? '' : (nameById.get(it.id) ?? it.id),
      kind: it.kind === 'solar' ? 'solar-gold' : it.kind,
    }));
}

export const mirRouteConfig: StationRouteConfig = {
  id: 'mir',
  stationName: 'Mir',
  msg: {
    pageTitle: m.mir_page_title,
    metaDescription: m.landing_card_mir_desc,
    loadFailed: m.mir_load_failed,
    a11yModulesList: m.a11y_mir_modules_list_aria,
    canvasAria: m.mir_canvas_aria,
    listHeading: m.mir_list_heading,
    indexClose: m.mir_index_close,
    visitorsHeading: m.mir_visitors_heading,
    btnModulesTitle: m.mir_btn_modules_title,
    toggleTimelineAria: m.mir_toggle_timeline_aria,
    timelineTitle: m.mir_timeline_title,
    hudAria: m.mir_hud_aria,
    btnBlueprintTitle: m.mir_btn_blueprint_title,
    blueprintLabel3d: m.mir_blueprint_label_3d,
    blueprintLabelTop: m.mir_blueprint_label_top,
    blueprintLabelSide: m.mir_blueprint_label_side,
    blueprintLabelFront: m.mir_blueprint_label_front,
    btnSpinTitle: m.mir_btn_spin_title,
    btnSpin: m.mir_btn_spin,
    fallbackPerf: m.mir_fallback_perf,
    fallbackMemory: m.mir_fallback_memory,
    hudHint: m.mir_hud_hint,
    dockedLegend: m.mir_docked_legend,
    blueprintViewTop: m.mir_blueprint_view_top,
    blueprintViewSide: m.mir_blueprint_view_side,
    blueprintViewFront: m.mir_blueprint_view_front,
    btnResetTitle: m.mir_btn_reset_title,
    watchAssemblyTitle: m.mir_watch_assembly_title,
  },
  loadModules: getMirModules,
  loadVisitors: getMirVisitors,
  loadGallery: getMirModuleGallery,
  buildStation: buildMirPage,
  blueprint: { build: buildMirBlueprint },
  // The same framing as /tiangong: the complete station is about the same size in page units.
  camera: {
    position: [4.2, 5.2, 14.4],
    target: [0, 0, 0],
    portraitMaxScale: 1.5,
    portraitMinAspect: 0.55,
  },
  assembly: {
    durationMs: 28_000,
    // The visitors fly in on their first-of-kind dock events; the data lives in
    // $lib/mir-assembly-phases so the AR replay shares it.
    dockEvents: MIR_DOCK_EVENTS,
    trussPhases: [],
    dockPickableId: (dockEventId) => DOCK_VISITOR[dockEventId] ?? dockEventId,
    beforeSunTracking: true,
  },
  // Inclination 51.6 deg; 400 km is the altitude at STS-71's docking (216 nmi, NASA's Shuttle-Mir
  // chronicle); the period follows from it for a circular orbit. Mir's altitude changed over 15 years.
  orbit: { altitudeKm: 400, inclinationDeg: 51.6, periodMin: 92.6 },
  tourAnchors: ['mir-core', 'kvant-1', 'kvant-2', 'kristall', 'spektr', 'priroda', 'soyuz-tm'],
  tourAssemblyAnchor: true,
  srListIncludesVisitors: true,
  timelineOverlayHoverSyncsSelection: true,
};

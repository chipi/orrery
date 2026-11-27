import { getTiangongModules, getTiangongVisitors, getTiangongModuleGallery } from '$lib/data';
import { buildTiangongPage, tiangongPageLayout } from '$lib/three/tiangong-station';
import { TIANGONG_DOCK_EVENTS } from '$lib/tiangong-assembly-phases';
import type { BlueprintModule } from '$lib/station-blueprint';
import type { StationModule, StationRouteConfig } from '$lib/station-route';
import * as m from '$lib/paraglide/messages';

// Tiangong blueprint module list — hardcoded canonical positions
// (Tianhe along X, Wentian +Y, Mengtian -Y, branches off forward node).
// Names come from the loaded modules + visitors so they're localised.
function buildTiangongBlueprint(
  modules: StationModule[],
  visitors: StationModule[],
): BlueprintModule[] {
  if (modules.length === 0) return [] as BlueprintModule[];
  const all = [...modules, ...visitors];
  const nameById = new Map(all.map((x) => [x.id, x.name]));
  // Computed from the station model's own constants (tiangong-station.ts), so the blueprint
  // draws the 3D model's layout: the modules, Chinarm, each visitor on its last port, the wings.
  const layout: BlueprintModule[] = tiangongPageLayout()
    .filter((it) => visitors.length > 0 || it.kind !== 'visitor')
    .map((it) => ({
      ...it,
      name: it.kind === 'solar' ? '' : (nameById.get(it.id) ?? it.id),
      kind: it.kind === 'solar' ? 'solar-gold' : it.kind,
    }));
  return layout;
}

export const tiangongRouteConfig: StationRouteConfig = {
  id: 'tiangong',
  stationName: 'Tiangong',
  msg: {
    pageTitle: m.tiangong_page_title,
    metaDescription: m.landing_card_tiangong_desc,
    loadFailed: m.tiangong_load_failed,
    a11yModulesList: m.a11y_tiangong_modules_list_aria,
    canvasAria: m.tiangong_canvas_aria,
    listHeading: m.tiangong_list_heading,
    indexClose: m.tiangong_index_close,
    visitorsHeading: m.tiangong_visitors_heading,
    btnModulesTitle: m.tiangong_btn_modules_title,
    toggleTimelineAria: m.tiangong_toggle_timeline_aria,
    timelineTitle: m.tiangong_timeline_title,
    hudAria: m.tiangong_hud_aria,
    btnBlueprintTitle: m.tiangong_btn_blueprint_title,
    blueprintLabel3d: m.tiangong_blueprint_label_3d,
    blueprintLabelTop: m.tiangong_blueprint_label_top,
    blueprintLabelSide: m.tiangong_blueprint_label_side,
    blueprintLabelFront: m.tiangong_blueprint_label_front,
    btnSpinTitle: m.tiangong_btn_spin_title,
    btnSpin: m.tiangong_btn_spin,
    fallbackPerf: m.tiangong_fallback_perf,
    fallbackMemory: m.tiangong_fallback_memory,
    hudHint: m.tiangong_hud_hint,
    dockedLegend: m.tiangong_docked_legend,
    blueprintViewTop: m.tiangong_blueprint_view_top,
    blueprintViewSide: m.tiangong_blueprint_view_side,
    blueprintViewFront: m.tiangong_blueprint_view_front,
    btnResetTitle: m.tiangong_btn_reset_title,
    watchAssemblyTitle: m.tiangong_watch_assembly_title,
  },
  loadModules: getTiangongModules,
  loadVisitors: getTiangongVisitors,
  loadGallery: getTiangongModuleGallery,
  buildStation: buildTiangongPage,
  blueprint: { build: buildTiangongBlueprint },
  // T-silhouette: framed slightly off-axis so both Tianhe (along X) and the
  // Wentian/Mengtian cross-bar (along Y) are visible at first paint. Camera
  // doubled-out from the original (2.4, 2.6, 7.2) so the station renders at
  // ~50% apparent size by default.
  camera: {
    position: [4.2, 5.2, 14.4],
    target: [0.6, 0.0, 0],
    portraitMaxScale: 1.5,
    portraitMinAspect: 0.55,
  },
  assembly: {
    durationMs: 24_000,
    // Each dock fly-in is tied to a real CMSA mission; the dockEventId values
    // mirror userData.animModuleId in tiangong-station.ts. The data lives
    // in $lib/tiangong-assembly-phases so the AR replay shares it (#408).
    dockEvents: TIANGONG_DOCK_EVENTS,
    trussPhases: [],
    // dock-tianzhou-2 → tianzhou panel; dock-shenzhou-12 → shenzhou.
    dockPickableId: (dockEventId) => dockEventId.split('-')[1] ?? dockEventId,
    // Chinarm rode up pre-installed on Tianhe (same launch date), so Tianhe's
    // chip covers both; the chinarm mesh still flies in via launchEpochOf.
    skipModuleChip: (moduleId) => moduleId === 'chinarm',
    moduleChipName: (mod) => (mod.id === 'tianhe' ? `${mod.name} + Chinarm` : mod.name),
    beforeSunTracking: true,
  },
  orbit: { altitudeKm: 385, inclinationDeg: 41.5, periodMin: 91.9 },
  tourAnchors: ['tianhe', 'wentian', 'mengtian', 'shenzhou', 'tianzhou'],
  tourAssemblyAnchor: true,
  srListIncludesVisitors: true,
  timelineOverlayHoverSyncsSelection: true,
};

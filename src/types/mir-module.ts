/**
 * Mir module and visitor records (static/data/mir-modules.json, mir-visitors.json): the same
 * on-disk shape as Tiangong's, so the shared StationModulePanel renders them unchanged.
 */
export type {
  TiangongModuleLink as MirModuleLink,
  TiangongModuleBase as MirModuleBase,
  TiangongModuleOverlay as MirModuleOverlay,
  TiangongModule as MirModule,
} from './tiangong-module';

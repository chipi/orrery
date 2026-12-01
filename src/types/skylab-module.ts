/**
 * Skylab module and visitor records (static/data/skylab-modules.json, skylab-visitors.json): the
 * same on-disk shape as Tiangong's and Mir's, so the shared StationModulePanel renders them.
 */
export type {
  TiangongModuleLink as SkylabModuleLink,
  TiangongModuleBase as SkylabModuleBase,
  TiangongModuleOverlay as SkylabModuleOverlay,
  TiangongModule as SkylabModule,
} from './tiangong-module';

/**
 * Salyut 7 module and visitor records (static/data/salyut-7-modules.json, salyut-7-visitors.json):
 * the same on-disk shape as Tiangong's, Mir's and Skylab's, so the shared StationModulePanel
 * renders them.
 */
export type {
  TiangongModuleLink as Salyut7ModuleLink,
  TiangongModuleBase as Salyut7ModuleBase,
  TiangongModuleOverlay as Salyut7ModuleOverlay,
  TiangongModule as Salyut7Module,
} from './tiangong-module';

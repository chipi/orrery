/**
 * Mir assembly-phase data: the first-of-kind visiting-craft dock events the /mir assembly walker
 * and the AR replay fly in (mirrors `tiangong-assembly-phases.ts`). Each `id` is the
 * `userData.animModuleId` of the visitor group in `src/lib/three/mir-station.ts`; the modules fly in
 * at their own launch dates from `mir-modules.json`.
 *
 * Dates are launch dates (UTC), as for Tiangong: Soyuz TM-2 (5 February 1987, 21:38:16 UTC) and
 * Progress M-1 (23 August 1989, 03:09:32 UTC) from Wikipedia's infoboxes; STS-71 from NASA's
 * Shuttle-Mir chronicle (docs/wip/2026-11-27-mir-model-sourced.md §5).
 */
import type { TiangongDockEvent } from './tiangong-assembly-phases';

export type MirDockEvent = TiangongDockEvent;

export const MIR_DOCK_EVENTS: readonly MirDockEvent[] = [
  {
    id: 'dock-soyuz-tm-2',
    name: 'Soyuz TM-2 — first Soyuz TM crew to Mir',
    launcher: 'Soyuz-U2 · Romanenko + Laveykin',
    launch_date: '1987-02-05',
  },
  {
    id: 'dock-progress-m-1',
    name: 'Progress M-1 — first Progress M freighter',
    launcher: 'Soyuz-U2 · uncrewed',
    launch_date: '1989-08-23',
  },
  {
    id: 'dock-sts-71',
    name: 'STS-71 Atlantis — first Shuttle docking',
    launcher: 'Space Shuttle · Gibson + Precourt + Baker + Harbaugh + Dunbar + Solovyev + Budarin',
    launch_date: '1995-06-27',
  },
];

/**
 * Skylab's timeline rows: no assembly in orbit (the cluster flew up whole on 14 May 1973, its
 * modules' launch date in `skylab-modules.json`), then the three crews' arrivals. Each id is a dock
 * event; the page draws one Apollo CSM on the axial port, flying in on Skylab 2's event
 * (`src/lib/three/skylab-station.ts`), and every row's chip highlights it.
 *
 * Dates are launch dates (UTC), as for Mir and Tiangong: Skylab 2 on 25 May, Skylab 3 on 28 July and
 * Skylab 4 on 16 November 1973 (Wikipedia, Skylab; each crew docked the same day or the next).
 */
import type { TiangongDockEvent } from './tiangong-assembly-phases';

export type SkylabDockEvent = TiangongDockEvent;

export const SKYLAB_DOCK_EVENTS: readonly SkylabDockEvent[] = [
  {
    id: 'dock-skylab-2',
    name: 'Skylab 2 — the first crew, who repaired the station',
    launcher: 'Saturn IB · Conrad + Kerwin + Weitz',
    launch_date: '1973-05-25',
  },
  {
    id: 'dock-skylab-3',
    name: 'Skylab 3 — the second crew, 59 days',
    launcher: 'Saturn IB · Bean + Garriott + Lousma',
    launch_date: '1973-07-28',
  },
  {
    id: 'dock-skylab-4',
    name: 'Skylab 4 — the last crew, 84 days',
    launcher: 'Saturn IB · Carr + Gibson + Pogue',
    launch_date: '1973-11-16',
  },
];

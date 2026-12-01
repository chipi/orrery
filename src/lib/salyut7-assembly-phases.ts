/**
 * Salyut 7's timeline rows: the station flew up whole on 19 April 1982 and Kosmos 1686 joined it in
 * October 1985 (their launch dates in `salyut-7-modules.json`); between them, the ten Soyuz T crews.
 * Each id is a dock event; the page draws one Soyuz T on the aft port, flying in on Soyuz T-14's
 * event (`src/lib/three/salyut7-station.ts`), and every row's chip highlights it.
 *
 * Dates are launch dates (UTC), as for Mir, Tiangong and Skylab (Wikipedia, Salyut 7), except
 * Soyuz T-15's: it launched to Mir on 13 March 1986 and reached Salyut 7 from there on 6 May.
 * Soyuz T-8 (April 1983) failed to dock and is left out.
 */
import type { TiangongDockEvent } from './tiangong-assembly-phases';

export type Salyut7DockEvent = TiangongDockEvent;

export const SALYUT7_DOCK_EVENTS: readonly Salyut7DockEvent[] = [
  {
    id: 'dock-soyuz-t-5',
    name: 'Soyuz T-5 — the first crew, 211 days',
    launcher: 'Soyuz-U · Berezovoy + Lebedev',
    launch_date: '1982-05-13',
  },
  {
    id: 'dock-soyuz-t-6',
    name: 'Soyuz T-6 — with Jean-Loup Chrétien of France',
    launcher: 'Soyuz-U · Dzhanibekov + Ivanchenkov + Chrétien',
    launch_date: '1982-06-24',
  },
  {
    id: 'dock-soyuz-t-7',
    name: 'Soyuz T-7 — Svetlana Savitskaya, the second woman in space',
    launcher: 'Soyuz-U · Popov + Serebrov + Savitskaya',
    launch_date: '1982-08-19',
  },
  {
    id: 'dock-soyuz-t-9',
    name: 'Soyuz T-9 — the second long crew',
    launcher: 'Soyuz-U · Lyakhov + Alexandrov',
    launch_date: '1983-06-27',
  },
  {
    id: 'dock-soyuz-t-10',
    name: 'Soyuz T-10 — 237 days',
    launcher: 'Soyuz-U · Kizim + Solovyov + Atkov',
    launch_date: '1984-02-08',
  },
  {
    id: 'dock-soyuz-t-11',
    name: 'Soyuz T-11 — with Rakesh Sharma of India',
    launcher: 'Soyuz-U · Malyshev + Strekalov + Sharma',
    launch_date: '1984-04-03',
  },
  {
    id: 'dock-soyuz-t-12',
    name: 'Soyuz T-12 — the first spacewalk by a woman',
    launcher: 'Soyuz-U · Dzhanibekov + Savitskaya + Volk',
    launch_date: '1984-07-17',
  },
  {
    id: 'dock-soyuz-t-13',
    name: 'Soyuz T-13 — the rescue of the dead station',
    launcher: 'Soyuz-U · Dzhanibekov + Savinykh',
    launch_date: '1985-06-06',
  },
  {
    id: 'dock-soyuz-t-14',
    name: 'Soyuz T-14 — the crew cut short by illness',
    launcher: 'Soyuz-U · Vasyutin + Grechko + Volkov',
    launch_date: '1985-09-17',
  },
  {
    id: 'dock-soyuz-t-15',
    name: 'Soyuz T-15 — over from Mir and back',
    launcher: 'from Mir · Kizim + Solovyov',
    launch_date: '1986-05-06',
  },
];

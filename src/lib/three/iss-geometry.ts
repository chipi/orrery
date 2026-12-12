/**
 * The ISS model's measurements, dates, ports and page blueprint (ADR-100): everything about the
 * station but its geometry, so /iss can draw its blueprint and the /fly dockings can place their
 * ports without loading the model (`iss-station.ts`, which builds from these). Sources and
 * estimates: the model's header and docs/research/sources/2026-11-27-iss-model-sourced.md.
 */
import * as THREE from 'three';
import type { Visit } from './station-kit';

export const ISS_MODULE_IDS = [
  'beam',
  'canadarm2',
  'columbus',
  'cupola',
  'destiny',
  'harmony',
  'kibo',
  'leonardo',
  'nauka',
  'pirs',
  'poisk',
  'prichal',
  'quest',
  'rassvet',
  'tranquility',
  'unity',
  'zarya',
  'zvezda',
] as const;
export type IssModuleId = (typeof ISS_MODULE_IDS)[number];
export const ISS_VISITOR_IDS = [
  'soyuz_ms',
  'progress_ms',
  'crew_dragon',
  'cargo_dragon',
  'cygnus',
  'htv_x',
  'starliner',
] as const;
export type IssVisitorId = (typeof ISS_VISITOR_IDS)[number];
export type IssPortId =
  | 'harmony-forward'
  | 'harmony-zenith'
  | 'harmony-nadir'
  | 'destiny-forward'
  | 'unity-forward'
  | 'unity-nadir'
  | 'zvezda-aft'
  | 'poisk-zenith'
  | 'pirs-nadir'
  | 'rassvet-nadir'
  | 'zarya-nadir'
  | 'prichal-nadir';

/** The showcase model each page visitor is drawn with. */
export const ISS_VISITOR_SHOWCASE: Record<IssVisitorId, string> = {
  soyuz_ms: 'soyuz-ms',
  progress_ms: 'progress-ms',
  crew_dragon: 'crew-dragon',
  cargo_dragon: 'cargo-dragon-2',
  cygnus: 'cygnus-enhanced',
  htv_x: 'htv-x',
  starliner: 'starliner',
};

export const US_R = 2.15;
export const DESTINY_LEN = 9.2;
export const UNITY_LEN = 5.5;
export const HARMONY_LEN = 6.7;
export const TRANQ_LEN = 6.7;
export const PMA_LEN = 1.86;
export const PMA_R_WIDE = 0.95;
export const PMA_R_NARROW = 0.685;
export const IDA_LEN = 1.1;
export const IDA_R = 0.8;
/** A radial berthing ring's face off a node's hull. */
export const CBM = 0.25;
export const ISS_ZARYA_LEN_M = 12.99;
export const ISS_ZVEZDA_LEN_M = 13.1;

export const DESTINY_X = 0;
export const UNITY_X = -DESTINY_LEN / 2 - UNITY_LEN / 2;
export const HARMONY_X = DESTINY_LEN / 2 + HARMONY_LEN / 2;
export const ZARYA_FWD = UNITY_X - UNITY_LEN / 2 - PMA_LEN;
export const ZARYA_AFT = ZARYA_FWD - ISS_ZARYA_LEN_M;
export const ZARYA_NADIR_X = ZARYA_FWD - 1.65;
export const ZARYA_SMALL_R = 1.45;
export const ZARYA_R = 2.05;
export const ZVEZDA_FWD = ZARYA_AFT;
export const ZVEZDA_AFT_X = ZVEZDA_FWD - ISS_ZVEZDA_LEN_M;
export const ZV_NODE_R = 1.1;
/** Zvezda's transfer compartment: the node of Pirs, Nauka and Poisk. */
export const ZV_NODE_X = ZVEZDA_FWD - ZV_NODE_R - 0.2;
export const TRANQ_Z = -US_R - TRANQ_LEN / 2;
/** Harmony's forward port face (IDA-2, from August 2016). */
export const ISS_HARMONY_FORWARD_X_M = DESTINY_LEN / 2 + HARMONY_LEN + PMA_LEN + IDA_LEN;
/** The truss's axis: on the Lab Cradle above Destiny. */
export const TRUSS_Y = 5.3;

/** Dates (the sourced doc §1–§8; ESTIMATES in the header). */
export const ISS_AT = {
  unity: '1998-12-06',
  zvezda: '2000-07-26',
  z1: '2000-10-14',
  p6: '2000-12-02',
  destiny: '2001-02-10',
  pma3UnityPort: '2001-03-12',
  canadarm2: '2001-04-21',
  quest: '2001-07-15',
  pirs: '2001-09-17',
  s0: '2002-04-11',
  mbs: '2002-06-10',
  s1: '2002-10-10',
  p1: '2002-11-26',
  p3p4: '2006-09-12',
  p5: '2006-12-11',
  s3s4: '2007-06-11',
  s5: '2007-08-14',
  pma3UnityNadir: '2007-08-30',
  harmony: '2007-11-14',
  zaryaFurled: '2007-09-29',
  p6Moved: '2007-10-30',
  pma2Harmony: '2007-11-12',
  columbus: '2008-02-11',
  dextre: '2008-03-18',
  kibo: '2008-06-03',
  s6: '2009-03-19',
  pma3UnityPortAgain: '2009-08-07',
  jemEf: '2009-07-18',
  poisk: '2009-11-12',
  pma3HarmonyZenith: '2010-01-25',
  tranquility: '2010-02-12',
  cupola: '2010-02-15',
  pma3Tranquility: '2010-02-16',
  rassvet: '2010-05-18',
  leonardoUnity: '2011-03-01',
  ams: '2011-05-19',
  leonardoTranquility: '2015-05-27',
  beam: '2016-04-16',
  ida2: '2016-08-19',
  pma3Harmony: '2017-03-26',
  ida3: '2019-08-21',
  bishop: '2020-12-19',
  pirsGone: '2021-07-26',
  nauka: '2021-07-29',
  prichal: '2021-11-26',
} as const;
/** The page's state: the last iROSA (S6's 3B, 5 November 2026). */
export const ISS_COMPLETE = '2026-11-05';

/** The eight iROSAs: anchor, side, the date each was installed and its truss phase. */
export const IROSAS: {
  anchor: 'p6' | 'p4' | 's4' | 's6';
  side: 1 | -1;
  at: string;
  phase: string;
}[] = [
  { anchor: 'p6', side: 1, at: '2021-06-16', phase: 'truss-irosa-1' },
  { anchor: 'p6', side: -1, at: '2021-06-25', phase: 'truss-irosa-1' },
  { anchor: 's4', side: 1, at: '2022-12-03', phase: 'truss-irosa-2' },
  { anchor: 'p4', side: 1, at: '2022-12-22', phase: 'truss-irosa-2' },
  { anchor: 's6', side: 1, at: '2023-06-09', phase: 'truss-irosa-3' },
  { anchor: 's4', side: -1, at: '2023-06-15', phase: 'truss-irosa-3' },
  { anchor: 'p4', side: -1, at: '2026-10-29', phase: 'truss-irosa-4' },
  { anchor: 's6', side: -1, at: '2026-11-05', phase: 'truss-irosa-4' },
];

/** The truss by segment, along z: from, to, the date, the replay's phase, its section (x, y). */
export interface Seg {
  id: string;
  z0: number;
  z1: number;
  at: string;
  phase: string;
  d: number;
  h: number;
}
export const SEGS: Seg[] = [
  { id: 's0', z0: -6.6, z1: 6.6, at: ISS_AT.s0, phase: 'truss-s0', d: 4.6, h: 4.4 },
  { id: 's1', z0: 6.6, z1: 20.3, at: ISS_AT.s1, phase: 'truss-s1', d: 4.6, h: 4.0 },
  { id: 'p1', z0: -20.3, z1: -6.6, at: ISS_AT.p1, phase: 'truss-p1', d: 4.6, h: 4.0 },
  { id: 's3s4', z0: 20.3, z1: 34.1, at: ISS_AT.s3s4, phase: 'truss-s3s4', d: 4.9, h: 4.6 },
  { id: 'p3p4', z0: -34.1, z1: -20.3, at: ISS_AT.p3p4, phase: 'truss-p3p4', d: 4.9, h: 4.6 },
  { id: 's5', z0: 34.1, z1: 37.5, at: ISS_AT.s5, phase: 'truss-s5', d: 2.6, h: 2.6 },
  { id: 'p5', z0: -37.5, z1: -34.1, at: ISS_AT.p5, phase: 'truss-p5', d: 2.6, h: 2.6 },
  { id: 's6', z0: 37.5, z1: 47.0, at: ISS_AT.s6, phase: 'truss-s6', d: 3.6, h: 3.6 },
  { id: 'p6', z0: -47.0, z1: -37.5, at: ISS_AT.p6Moved, phase: 'truss-p6-move', d: 3.6, h: 3.6 },
];
export const SARJ_Z = 24;
export const WING_LEN = 35.1;
export const WING_W = 11.6;
export const WING_INNER = 2.0;
export const IROSA_LEN = 18.3;
export const IROSA_W = 6.1;
/** The four array pairs' centres along the truss. */
export const ARRAYS: Record<'p6' | 'p4' | 's4' | 's6', { z: number; seg: string }> = {
  p4: { z: -35.8, seg: 'p3p4' },
  p6: { z: -48.4, seg: 'p6' },
  s4: { z: 35.8, seg: 's3s4' },
  s6: { z: 48.4, seg: 's6' },
};
export const Z1_H = 4.6;
export const P6_LEN = 9.5;
export const RAD_LEN = 23.3;
export const RAD_W = 3.4;

export type Dir = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';
export const DIRS: Record<Dir, THREE.Vector3> = {
  '+x': new THREE.Vector3(1, 0, 0),
  '-x': new THREE.Vector3(-1, 0, 0),
  '+y': new THREE.Vector3(0, 1, 0),
  '-y': new THREE.Vector3(0, -1, 0),
  '+z': new THREE.Vector3(0, 0, 1),
  '-z': new THREE.Vector3(0, 0, -1),
};
export const X = DIRS['+x'];

export const NAUKA_LEN = 13.12;
export const PRICHAL_R = 1.65;

/** The page visitors' showcase sizes, height and diameter (m): the showcase entries' `heightM`
 *  and `diameterM` (a test keeps them equal), for the blueprint without loading the models. */
export const ISS_VISITOR_SIZE_M: Record<IssVisitorId, [number, number]> = {
  soyuz_ms: [7.48, 2.72],
  progress_ms: [7.4, 2.72],
  crew_dragon: [8.1, 4],
  cargo_dragon: [8.1, 4],
  cygnus: [6.39, 3.07],
  htv_x: [8, 4.4],
  starliner: [5.03, 4.56],
};

export type IssVisit = Visit & {
  id: IssVisitorId;
  port: IssPortId;
  /** In the replay only from this event or date: its port's module came after its dock event. */
  notBefore?: string;
  /** Not in the replay between these events or dates: its port lent to another ship. */
  away?: [string, string];
  /** In the replay only until this event or date, and hidden on the page's last state. */
  until?: string;
};

/**
 * The page's ships on the ports they used on 1 December 2025, when all eight ports were full (NASA
 * ISS blog): Soyuz MS-28 on Rassvet, Progress on Zvezda's aft port (Progress M1-3, the first, docked
 * there in 2000), Crew Dragon on Harmony forward, Cargo Dragon on its zenith, Cygnus on Unity's and
 * HTV-X1 on Harmony's nadir: that day CRS-33 (Cargo Dragon) held Harmony forward and Crew-11 the
 * zenith port. Starliner CFT docked to Harmony forward on 6 June 2024 and undocked at 22:04 UTC on
 * 6 September (NASA); Crew-8 had moved to the zenith port on 2 May for it. In the replay Starliner
 * takes the forward port for its stay and the Cargo Dragon there is away meanwhile. The Soyuz shows from Rassvet's arrival in 2010 (Soyuz TM-31, the first, used
 * Zvezda's aft port).
 */
export const STARLINER_UNDOCK = '2024-09-06T22:04:00Z';
export const VISITS: IssVisit[] = [
  { id: 'soyuz_ms', event: 'dock-soyuz_ms', port: 'rassvet-nadir', notBefore: 'rassvet' },
  { id: 'progress_ms', event: 'dock-progress_ms', port: 'zvezda-aft' },
  {
    id: 'cargo_dragon',
    event: 'dock-cargo_dragon',
    port: 'harmony-forward',
    away: ['dock-starliner', STARLINER_UNDOCK],
  },
  { id: 'crew_dragon', event: 'dock-crew_dragon', port: 'harmony-zenith' },
  { id: 'cygnus', event: 'dock-cygnus', port: 'unity-nadir' },
  { id: 'htv_x', event: 'dock-htv_x', port: 'harmony-nadir' },
  { id: 'starliner', event: 'dock-starliner', port: 'harmony-forward', until: STARLINER_UNDOCK },
];

/** The page's scale: the diagram station's unit (1 unit = 12.7 m), kept for the camera. */
export const ISS_PAGE_UNIT_M = 12.7;

/** An element of the page's 2D blueprint, in page units and the page's frame. */
export interface IssLayoutItem {
  id: string;
  x: number;
  y: number;
  z: number;
  len: number;
  radius: number;
  axis: 'x' | 'y' | 'z';
  kind: 'module' | 'visitor' | 'truss' | 'solar' | 'radiator' | 'pma';
}

/** Where the page's ports are, in metres (the same expressions as the model's `addPort`s). */
export const PAGE_PORTS: Partial<Record<IssPortId, [THREE.Vector3, Dir]>> = {
  'harmony-forward': [
    new THREE.Vector3(DESTINY_LEN / 2 + HARMONY_LEN + PMA_LEN + IDA_LEN, 0, 0),
    '+x',
  ],
  'harmony-zenith': [new THREE.Vector3(HARMONY_X, US_R + CBM + PMA_LEN + IDA_LEN, 0), '+y'],
  'harmony-nadir': [new THREE.Vector3(HARMONY_X, -US_R - CBM, 0), '-y'],
  'unity-nadir': [new THREE.Vector3(UNITY_X, -US_R - CBM, 0), '-y'],
  'zvezda-aft': [new THREE.Vector3(ZVEZDA_AFT_X, 0, 0), '-x'],
  'rassvet-nadir': [new THREE.Vector3(ZARYA_NADIR_X, -ZARYA_SMALL_R - 0.3 - 6.0, 0), '-y'],
};
export const ISS_PAGE_PORTS = PAGE_PORTS;

/** The blueprint of the page's station, from the same constants as the model. The ships are drawn
 *  on their ports at their showcase sizes; Starliner, hidden on the page's state, is left out. */
export function issPageLayout(): IssLayoutItem[] {
  const u = ISS_PAGE_UNIT_M;
  const it = (
    id: string,
    kind: IssLayoutItem['kind'],
    c: [number, number, number],
    len: number,
    r: number,
    axis: IssLayoutItem['axis'],
  ): IssLayoutItem => ({
    id,
    kind,
    x: c[0] / u,
    y: c[1] / u,
    z: c[2] / u,
    len: len / u,
    radius: r / u,
    axis,
  });
  const zvC = (ZVEZDA_FWD + ZVEZDA_AFT_X) / 2;
  const items: IssLayoutItem[] = [
    it('zarya', 'module', [(ZARYA_FWD + ZARYA_AFT) / 2, 0, 0], ISS_ZARYA_LEN_M, ZARYA_R, 'x'),
    it('zvezda', 'module', [zvC, 0, 0], ISS_ZVEZDA_LEN_M, 2.1, 'x'),
    it('unity', 'module', [UNITY_X, 0, 0], UNITY_LEN, US_R, 'x'),
    it('destiny', 'module', [DESTINY_X, 0, 0], DESTINY_LEN, US_R, 'x'),
    it('harmony', 'module', [HARMONY_X, 0, 0], HARMONY_LEN, US_R, 'x'),
    it('quest', 'module', [UNITY_X, 0, US_R + 2.75], 5.5, 2.0, 'z'),
    it('columbus', 'module', [HARMONY_X, 0, US_R + 3.45], 6.9, 2.25, 'z'),
    it('kibo', 'module', [HARMONY_X, 0, -US_R - 5.6], 11.2, 2.2, 'z'),
    it('tranquility', 'module', [UNITY_X, 0, TRANQ_Z], TRANQ_LEN, US_R, 'z'),
    it('cupola', 'module', [UNITY_X, -US_R - 0.7, TRANQ_Z], 1.4, 1.5, 'y'),
    it('leonardo', 'module', [UNITY_X + US_R + 3.335, 0, TRANQ_Z], 6.67, 2.25, 'x'),
    it('beam', 'module', [UNITY_X - US_R - 2.0, 0, TRANQ_Z], 4.01, 1.6, 'x'),
    it('poisk', 'module', [ZV_NODE_X, ZV_NODE_R + 0.2 + 2.45, 0], 4.9, 1.275, 'y'),
    it('rassvet', 'module', [ZARYA_NADIR_X, -ZARYA_SMALL_R - 0.3 - 3.0, 0], 6.0, 1.175, 'y'),
    it('nauka', 'module', [ZV_NODE_X, -ZV_NODE_R - 0.2 - NAUKA_LEN / 2, 0], NAUKA_LEN, 2.125, 'y'),
    it(
      'prichal',
      'module',
      [ZV_NODE_X, -ZV_NODE_R - 0.2 - NAUKA_LEN - 0.2 - PRICHAL_R, 0],
      2 * PRICHAL_R,
      PRICHAL_R,
      'y',
    ),
    it('truss', 'truss', [0, TRUSS_Y, 0], 94, 0.6, 'z'),
    it('pma1', 'pma', [UNITY_X - UNITY_LEN / 2 - PMA_LEN / 2, 0, 0], PMA_LEN, PMA_R_WIDE, 'x'),
    it(
      'pma2',
      'pma',
      [DESTINY_LEN / 2 + HARMONY_LEN + PMA_LEN / 2, 0, 0],
      PMA_LEN,
      PMA_R_WIDE,
      'x',
    ),
    it('pma3', 'pma', [HARMONY_X, US_R + CBM + PMA_LEN / 2, 0], PMA_LEN, PMA_R_WIDE, 'y'),
  ];
  for (const [id, a] of Object.entries(ARRAYS))
    for (const s of [1, -1])
      items.push(
        it(
          `array_${id}_${s > 0 ? 'fwd' : 'aft'}`,
          'solar',
          [s * (WING_INNER + WING_LEN / 2), TRUSS_Y, a.z],
          WING_LEN,
          WING_W / 2,
          'x',
        ),
      );
  for (const s of [1, -1])
    items.push(
      it(
        `radiator_${s > 0 ? 's1' : 'p1'}`,
        'radiator',
        [-0.6, TRUSS_Y - 2.5 - RAD_LEN / 2, s * (8.8 + 1.5 * RAD_W + 0.3)],
        RAD_LEN,
        (3 * RAD_W + 0.6) / 2,
        'y',
      ),
    );
  for (const v of VISITS) {
    if (v.until) continue;
    const at = PAGE_PORTS[v.port];
    if (!at) continue;
    const [h, dia] = ISS_VISITOR_SIZE_M[v.id];
    const [p, dir] = at;
    const c = p.clone().addScaledVector(DIRS[dir], h / 2);
    items.push(it(v.id, 'visitor', [c.x, c.y, c.z], h, dia / 2, dir[1] as 'x' | 'y' | 'z'));
  }
  return items;
}

/**
 * Salyut 7, the one model of the station: the /salyut-7 page, its AR replay and the /fly dockings
 * (Soyuz T-13's rescue of June 1985, Soyuz T-15 from Mir in May 1986) all draw this (operator
 * decision 19). Built in metres and drawn as of a date: the lone station, the array extensions
 * as each EVA pair added them, Kosmos 1686 on the forward port from 2 October 1985.
 *
 * Sourced (NASA RP-1357 Mir Hardware Heritage §2.8, §3.4, §1.12; Orbital Focus's Salyut 7
 * diary): the station about 16 m long and 4.15 m across at most; three steerable arrays, two at
 * the sides and one on top, 17 m across and 51 m² together; two ports; the aft port reached
 * through a small intermediate compartment, the two engines of 300 kgf thrust beside it; the
 * green blankets faded grey by 1982 and the transfer compartment's a dull grey by 1985 (Lebedev;
 * the T-13 crew). Three EVA pairs added array extensions: two panels on the top array on 1 and 3
 * November 1983 (brought by Kosmos 1443), two of 9 m² on 19 May 1984 (from Progress 21), the last
 * pair on 2 August 1985 (the T-13 crew). Kosmos 1686, a TKS: 15 m long, 4.15 m across, arrays
 * 16 m across, its return capsule turned into an instrument package; on the forward port 2 Oct
 * 1985 10:16 UTC.
 * Soyuz T-14 on the aft port from 18 Sep 1985. Soyuz T: 6.98 m, arrays 10.6 m (the showcase).
 *
 * ESTIMATES: every section length, taken from Salyut 1's (RP-1357 §2.2.2: transfer compartment
 * 2 m by 3 m, small work compartment 2.9 m by 3.8 m, a 1.2 m cone) with the large compartment at
 * Salyut 6's 6 m and the aft end making up the 16 m; where the arrays stand along the hull and
 * each array's width (51 m² over three); which side array each of the 1984 and 1985 pairs
 * extended (+z, then -z) and the size of the 1983 and 1985 extensions (drawn as Progress 21's);
 * Kosmos 1686's sections, on Zarya's proportions (its FGB hull), docked by its large end as Zarya
 * docks to Zvezda; its instrument package's shape (a return-capsule bell); the width of its
 * arrays; every colour. Not drawn: the conical instrument housing open to space on the underside,
 * the antennas on the array tips, the handrails and EVA foot restraints, Kosmos 1686's girder,
 * Kosmos 1443 (docked in 1983).
 *
 * Frame: metres; the origin on the forward port's docking face, +x forward, +y up (the top
 * array), the side arrays along ±z. `userData.ports` holds each free port's face (local +x out
 * of it); `dockingPort` is the forward port while it is free, `aftPort` the aft one.
 */
import * as THREE from 'three';
import { mergeStatic } from './merge-static';
import {
  addPort,
  buildSsvpDrogue,
  dockAt,
  frozenVisitor,
  mat,
  tag,
  wingPair,
  xCyl,
  xRing,
  type Visit,
} from './station-kit';
import { SHOWCASE as CLASSIC } from './showcase/capsules-classic';

export const SALYUT7_MODULE_IDS = ['salyut-7', 'kosmos-1686'] as const;
export type Salyut7ModuleId = (typeof SALYUT7_MODULE_IDS)[number];
export type Salyut7PortId = 'salyut-forward' | 'salyut-aft';

export const SALYUT7_LEN_M = 16;
/** The aft port's face: the engine bells stand 0.13 m past it and the forward ring 0.05 m past
 *  the front, 16 m overall. */
export const SALYUT7_AFT_X = -(SALYUT7_LEN_M - 0.18);
const TC_R = 1.0;
const TC_LEN = 3.0;
const SMALL_R = 1.45;
const SMALL_LEN = 3.8;
const CONE_LEN = 1.2;
const LARGE_R = 2.075;
const LARGE_LEN = 6.0;
const ARRAY_SPAN = 17;
const ARRAY_INNER = LARGE_R + 0.3;
// tip to tip 17 m: the roots stand off the hull, the tip frames add about 0.1 m
const ARRAY_LEN = ARRAY_SPAN / 2 - ARRAY_INNER - 0.1;
const ARRAY_W = 51 / 3 / ARRAY_LEN;
const EXT_W = 9 / ARRAY_LEN;
export const KOSMOS1686_LEN_M = 15;
const TKS_SPAN = 16;

const X_SMALL = -TC_LEN;
const X_CONE = X_SMALL - SMALL_LEN;
const X_LARGE = X_CONE - CONE_LEN;
const X_AFT = X_LARGE - LARGE_LEN;
const ARRAY_X = X_LARGE - 1.4;

/** The extension pairs, in the order the EVAs fitted them, and the array each went on. */
const EXTENSIONS: [string, 'top' | '+z' | '-z'][] = [
  ['1983-11-03', 'top'],
  ['1984-05-19', '+z'],
  ['1985-08-02', '-z'],
];
export const KOSMOS1686_AT = '1985-10-02';
/** The page's state: Kosmos 1686 forward, Soyuz T-14 aft (2 Oct to 21 Nov 1985). */
export const SALYUT7_PAGE_DATE = '1985-10-02';

const VISITS: (Visit & { port: Salyut7PortId })[] = [
  { id: 'soyuz-t', event: 'dock-soyuz-t-14', port: 'salyut-aft' },
];

export interface Salyut7Options {
  /** As of this date (YYYY-MM-DD); the page's state by default. */
  date?: string;
  /** Soyuz T-14 on the aft port (the page and AR). */
  visitors?: boolean;
  /** Dead and adrift (June 1985, before Soyuz T-13 docked): the arrays no longer track the Sun
   *  and stand at random angles. */
  adrift?: boolean;
}

export interface Salyut7Model extends THREE.Group {
  userData: {
    ports: Partial<Record<Salyut7PortId, THREE.Object3D>>;
    dockingPort: THREE.Object3D;
    aftPort: THREE.Object3D;
    length: number;
    assemblyDrop?: THREE.Vector3;
  };
}

function palette(hull: number) {
  return {
    hull: mat(hull, 0.06, 0.85),
    seam: mat(0x8b9080, 0.05, 0.8),
    metal: mat(0xbcc0c6, 0.6, 0.35),
    dark: mat(0x26282d, 0.3, 0.6),
  };
}

/** One array with the extension strips along both long edges once its EVA pair fitted them. */
function array(single: boolean, extended: boolean, inner: number): THREE.Group {
  const w = ARRAY_W + (extended ? 2 * EXT_W : 0);
  return wingPair(ARRAY_LEN, w, inner, 'salyut-7', { single });
}

/** Each array's turn about its own long axis while the station was adrift: side, side, top
 *  (ESTIMATE: no source gives them, only that they pointed at random). */
const ADRIFT_ARRAY_RAD = [0.9, -0.35, 1.25];

function buildStation(g: THREE.Group, date: string, adrift: boolean): void {
  // the green blankets faded towards grey; the transfer compartment's to a dull grey
  const p = palette(0x9ba18b);
  const grey = mat(0xa09f98, 0.06, 0.85);
  const m = new THREE.Group();
  m.add(buildSsvpDrogue());
  xCyl(m, grey, TC_R, 0.75, -0.6, -0.32, 36);
  xCyl(m, grey, TC_R, TC_R, X_SMALL, -0.6, 40);
  xCyl(m, p.hull, SMALL_R, TC_R, X_SMALL - 0.4, X_SMALL, 44);
  xCyl(m, p.hull, SMALL_R, SMALL_R, X_CONE, X_SMALL - 0.4, 48);
  for (const k of [0.35, 0.7]) xRing(m, p.seam, SMALL_R + 0.01, 0.025, X_SMALL - SMALL_LEN * k);
  xCyl(m, p.hull, LARGE_R, SMALL_R, X_LARGE, X_CONE, 48);
  xCyl(m, p.hull, LARGE_R, LARGE_R, X_AFT, X_LARGE, 56);
  for (const k of [0.33, 0.66]) xRing(m, p.seam, LARGE_R + 0.01, 0.03, X_LARGE - LARGE_LEN * k);
  // the unpressurised aft end round the intermediate compartment, the engines beside the port
  const aftFace = SALYUT7_AFT_X;
  xCyl(m, p.metal, LARGE_R * 0.96, LARGE_R, aftFace + 0.9, X_AFT, 48);
  xCyl(m, p.dark, 1.0, LARGE_R * 0.96, aftFace + 0.32, aftFace + 0.9, 40);
  const aft = buildSsvpDrogue(true);
  aft.rotation.y = Math.PI;
  aft.position.x = aftFace;
  m.add(aft);
  tag(m, 'salyut-7');
  mergeStatic(m);
  m.name = 'salyut-7';
  g.add(m);

  const done = (on: 'top' | '+z' | '-z') => EXTENSIONS.some(([d, a]) => a === on && date >= d);
  for (const s of [1, -1] as const) {
    const side = array(true, done(s > 0 ? '+z' : '-z'), ARRAY_INNER);
    if (s < 0) side.rotation.y = Math.PI;
    side.position.set(ARRAY_X, 0, 0);
    side.userData.deployAnchor = side.position.clone();
    if (adrift) side.rotation.z = ADRIFT_ARRAY_RAD[s > 0 ? 0 : 1];
    g.add(side);
  }
  const top = array(true, done('top'), ARRAY_INNER);
  top.rotation.x = -Math.PI / 2;
  top.position.set(ARRAY_X, 0, 0);
  top.userData.sadaAxis = 'z';
  top.userData.deployAnchor = top.position.clone();
  if (adrift) top.rotation.z = ADRIFT_ARRAY_RAD[2];
  g.add(top);
  if (adrift)
    for (const a of [...g.children]) if (a.userData.tracksSun) a.userData.tracksSun = false;
}

/** Kosmos 1686 on the forward port, built along +x from the docking face: its large end and
 *  probe in Salyut's drogue, the narrow section, the instrument package where the capsule was. */
function buildKosmos1686(g: THREE.Group): void {
  const p = palette(0x8f9a7a);
  const m = new THREE.Group();
  const L = KOSMOS1686_LEN_M;
  xCyl(m, p.metal, 0.55, 0.55, 0, 0.35, 28);
  xCyl(m, p.hull, 1.1, LARGE_R, 0.35, 1.0, 44);
  xCyl(m, p.hull, LARGE_R, LARGE_R, 1.0, 8.9, 56);
  for (const x of [2.6, 4.6, 6.6]) xRing(m, p.seam, LARGE_R + 0.01, 0.03, x);
  for (const s of [-1, 1]) {
    // the propellant tanks' fairings along the flanks, as on Zarya
    const f = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.5, 0.8), p.hull);
    f.position.set(4.9, s * 1.6, 1.45);
    m.add(f);
  }
  xCyl(m, p.hull, SMALL_R, LARGE_R, 8.9, 9.9, 48);
  xCyl(m, p.hull, SMALL_R, SMALL_R, 9.9, 11.5, 44);
  // the return capsule's bell, carrying the infrared telescope and the Ozon spectrometer
  xCyl(m, p.dark, 1.35, SMALL_R, 11.5, 11.75, 44);
  xCyl(m, mat(0x7d7a70, 0.1, 0.8), 1.35, 0.55, 11.75, L - 0.35, 44);
  xCyl(m, p.metal, 0.55, 0.3, L - 0.35, L, 28);
  tag(m, 'kosmos-1686');
  mergeStatic(m);
  m.name = 'kosmos-1686';
  g.add(m);
  const wings = wingPair(TKS_SPAN / 2 - ARRAY_INNER - 0.1, 2.4, ARRAY_INNER, 'kosmos-1686');
  wings.position.set(6.4, 0, 0);
  wings.userData.deployAnchor = wings.position.clone();
  g.add(wings);
}

export function buildSalyut7(opts: Salyut7Options = {}): Salyut7Model {
  const date = opts.date ?? SALYUT7_PAGE_DATE;
  const g = new THREE.Group() as Salyut7Model;
  g.name = 'salyut-7';
  buildStation(g, date, opts.adrift ?? false);
  const ports: Partial<Record<Salyut7PortId, THREE.Object3D>> = {};
  ports['salyut-aft'] = addPort(g, SALYUT7_AFT_X, 0, 0, new THREE.Vector3(-1, 0, 0));
  if (date >= KOSMOS1686_AT) {
    const k = new THREE.Group();
    k.name = 'kosmos-1686';
    buildKosmos1686(k);
    g.add(k);
  } else {
    ports['salyut-forward'] = addPort(g, 0, 0, 0, new THREE.Vector3(1, 0, 0));
  }
  g.userData = {
    ports,
    dockingPort: ports['salyut-forward'] ?? ports['salyut-aft']!,
    aftPort: ports['salyut-aft']!,
    length: SALYUT7_LEN_M,
  };
  if (opts.visitors) {
    for (const v of VISITS) {
      const port = ports[v.port];
      if (!port) continue;
      const holder = frozenVisitor(CLASSIC[v.id].build() as THREE.Group, v);
      g.add(holder);
      dockAt(holder, port, g);
    }
  }
  return g;
}

/** Metres per page unit: Mir's, so the camera frames the stations alike. */
export const SALYUT7_PAGE_UNIT_M = 13.13 / 2.6;
const SOYUZ_T_LEN = 7.48;
/** Kosmos 1686's capsule end to Soyuz T-14's engine end. */
const PAGE_X0 = SALYUT7_AFT_X - SOYUZ_T_LEN;
const PAGE_X1 = KOSMOS1686_LEN_M;
const PAGE_MID = (PAGE_X0 + PAGE_X1) / 2;

/** The page form: the October 1985 complex, scaled to page units, centred on its length. */
export function buildSalyut7Page(): THREE.Group {
  const model = buildSalyut7({ visitors: true });
  const wrap = new THREE.Group();
  wrap.name = 'salyut7_root';
  model.scale.setScalar(1 / SALYUT7_PAGE_UNIT_M);
  model.position.x = -PAGE_MID / SALYUT7_PAGE_UNIT_M;
  model.userData.assemblyDrop = new THREE.Vector3(0, 3 * SALYUT7_PAGE_UNIT_M, 0);
  wrap.add(model);
  return wrap;
}

export interface Salyut7LayoutItem {
  id: string;
  x: number;
  y: number;
  z: number;
  len: number;
  radius: number;
  axis: 'x' | 'y' | 'z';
  kind?: 'visitor' | 'solar';
}

/** The page's 2D blueprint, in page units and the page's frame (the centre of each part). */
export function salyut7PageLayout(): Salyut7LayoutItem[] {
  const u = SALYUT7_PAGE_UNIT_M;
  const along = (x0: number, x1: number, r: number, id: string): Salyut7LayoutItem => ({
    id,
    x: ((x0 + x1) / 2 - PAGE_MID) / u,
    y: 0,
    z: 0,
    len: (x1 - x0) / u,
    radius: r / u,
    axis: 'x',
  });
  return [
    along(SALYUT7_AFT_X, 0, LARGE_R, 'salyut-7'),
    along(0, KOSMOS1686_LEN_M, LARGE_R, 'kosmos-1686'),
    { ...along(PAGE_X0, SALYUT7_AFT_X, 1.36, 'soyuz-t'), kind: 'visitor' },
    {
      id: 'salyut-arrays',
      x: (ARRAY_X - PAGE_MID) / u,
      y: 0,
      z: (ARRAY_INNER + ARRAY_LEN / 2) / u,
      len: ARRAY_LEN / u,
      radius: (ARRAY_W / 2 + EXT_W) / u,
      axis: 'z',
      kind: 'solar',
    },
  ];
}

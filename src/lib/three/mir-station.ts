/**
 * Mir, the one model of the station: the /mir page, its AR replay and the /fly dockings (Soyuz
 * T-15 to the lone core, STS-71 to Kristall) all draw this (operator decision 19; the station
 * level-of-detail standard, docs/research/sources/2026-11-27-station-lod-standard.md). Built in metres and drawn
 * as of a date: the core from 1986, Kvant-1 on the aft port, the modules on the node's ports as
 * they were moved, the arrays as they were added and moved, Sofora, the Docking Module.
 *
 * Sourced (docs/research/sources/2026-11-27-mir-model-sourced.md, -w9-soyuz-t15-sourced.md; NASA RP-1357 Mir
 * Hardware Heritage and NASA's Shuttle-Mir chronicle): the core 13.13 m and 4.15 m, its wings
 * spanning 20.73 m, a third array on top from 1987; Kvant-1 5.8 m by 4.15 m on the aft port
 * (April 1987); Kvant-2 4.35 m across, its wings spanning 24 m, on the forward port 6 Dec 1989 and
 * a lateral the 8th; Kristall 4.35 m, its two collapsible wings spanning about 36 m, forward 10
 * June 1990 and -Y the 11th, then -Y to -X (26 May 1995), to -Z (30 May), back to -X for STS-71
 * (10 June) and to -Z for good (17 July); one Kristall wing moved to Kvant-1 (17–22 May 1995) and
 * the other retracted (22 May); Spektr 14.4 m with four arrays, forward 1 June 1995 and -Y the
 * 2nd; the Docking Module 4.7 m by 2.2 m on Kristall from 15 Nov 1995; Priroda about 12 m with no
 * arrays, forward 26 Apr 1996 and +Z the 27th; Sofora a 14.5 m girder topped by the VDU thruster.
 *
 * ESTIMATES: Kvant-2 on +Y (the Mir Mission Chronicle's schematics draw it on top, Spektr and
 * Kristall below; no text says so); which NASA Z sign is which side; Kristall's length (11.9 m, the
 * hull as most sources give it, against NASA's 13.73 m, which the same table prints for Kvant-2
 * with no basis stated; Kvant-2 is drawn at NASA's 13.73 m); Priroda's (12 m, NASA, against 9.7 m);
 * every section length and the narrow-end radius of the 77K modules; the size and place of every
 * array and of Sofora on Kvant-1, and when Sofora (July 1991) and the VDU (the EVAs of 3–11
 * September 1992) were fitted; Spektr's fourth array is drawn open, though it stayed jammed from 5
 * June to 14 July 1995; how far the retracted Kristall wing stayed out; the docking units' shapes; every
 * colour. Not drawn: the Strela cranes, the Kurs and other antennas, the Rapana truss, handrails,
 * Spektr's damage after June 1997, the dates in between each module's arrival on the forward port
 * and its move to a lateral one.
 *
 * Frame: metres; the origin on the core's forward docking face, +x forward out of the node (NASA's
 * -X), +y NASA's +Y, +z NASA's -Z (Kristall from 1995), -z NASA's +Z (Priroda). `userData.ports`
 * holds each free port's face (local +x out of it); `dockingPort` is the forward port, `aftPort`
 * the aft one (Kvant-1's from April 1987).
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
import { buildShuttleWithOds } from './showcase/orbiter-ods';

export const MIR_MODULE_IDS = [
  'mir-core',
  'kvant-1',
  'kvant-2',
  'kristall',
  'spektr',
  'docking-module',
  'priroda',
] as const;
export type MirModuleId = (typeof MIR_MODULE_IDS)[number];
export const MIR_VISITOR_IDS = ['soyuz-tm', 'progress-m', 'space-shuttle'] as const;
export type MirPortId = 'mir-forward' | 'mir-aft' | 'kristall-apas' | 'docking-module';

export const MIR_CORE_LEN_M = 13.13;
const CORE_NODE_R = 1.1;
const CORE_SMALL_R = 1.45;
const CORE_LARGE_R = 2.075;
const CORE_WING_SPAN = 20.73;
const CORE_WING_W = 3.8;
const KVANT1_LEN = 5.8;
export const MIR_KVANT1_LEN_M = KVANT1_LEN;
const LAB_R = 4.35 / 2;
const LAB_LEN: Record<'kvant-2' | 'kristall' | 'spektr' | 'priroda', number> = {
  'kvant-2': 13.73,
  kristall: 11.9,
  spektr: 14.4,
  priroda: 12,
};
/** Kristall's APAS-89 face from Mir's forward port face, with Kristall on that port (STS-71). */
export const MIR_KRISTALL_APAS_X_M = LAB_LEN.kristall + 0.35;
const DM_LEN = 4.7;
const DM_R = 1.1;
const SOFORA_LEN = 14.5;

const NODE_X = -0.32 - CORE_NODE_R + 0.1;
/** A lateral module's docking face off the axis. */
const BERTH = CORE_NODE_R + 0.3;

type Port = 'fwd' | '+y' | '-y' | '+z' | '-z';
const DIRS: Record<Port, THREE.Vector3> = {
  fwd: new THREE.Vector3(1, 0, 0),
  '+y': new THREE.Vector3(0, 1, 0),
  '-y': new THREE.Vector3(0, -1, 0),
  '+z': new THREE.Vector3(0, 0, 1),
  '-z': new THREE.Vector3(0, 0, -1),
};

/** Where each module sat, from the date given (NASA labels in the header). */
const MOVES: Record<'kvant-2' | 'kristall' | 'spektr' | 'priroda', [string, Port][]> = {
  'kvant-2': [
    ['1989-12-06', 'fwd'],
    ['1989-12-08', '+y'],
  ],
  kristall: [
    ['1990-06-10', 'fwd'],
    ['1990-06-11', '-y'],
    ['1995-05-26', 'fwd'],
    ['1995-05-30', '+z'],
    ['1995-06-10', 'fwd'],
    ['1995-07-17', '+z'],
  ],
  spektr: [
    ['1995-06-01', 'fwd'],
    ['1995-06-02', '-y'],
  ],
  priroda: [
    ['1996-04-26', 'fwd'],
    ['1996-04-27', '-z'],
  ],
};
const KVANT1_AT = '1987-04-09';
const THIRD_ARRAY_AT = '1987-06-16';
const SOFORA_AT = '1991-07-27';
const VDU_AT = '1992-09-11';
const KRISTALL_WING_MOVED = '1995-05-17';
const KRISTALL_WING_RETRACTED = '1995-05-22';
const DM_AT = '1995-11-15';
/** The page's last state: Priroda on its lateral port. */
export const MIR_COMPLETE = '1996-04-27';

const portOn = (id: keyof typeof MOVES, date: string): Port | null => {
  let at: Port | null = null;
  for (const [d, p] of MOVES[id]) if (date >= d) at = p;
  return at;
};

/** The page's ships, where they sit on the complete station of 1996: Soyuz on the forward port,
 *  Progress on Kvant-1's aft port, the Shuttle on the Docking Module (where every Shuttle docked
 *  from STS-74). The ports show the 1996 station, not the dock events' own day: Soyuz TM-2 docked
 *  at the aft port in 1987 and Progress M-1 at the forward port in 1989 (Wikipedia); both ships
 *  used both ports over the years (NASA Mir Mission Chronicle). */
const VISITS: (Visit & { port: MirPortId })[] = [
  { id: 'soyuz-tm', event: 'dock-soyuz-tm-2', port: 'mir-forward' },
  { id: 'progress-m', event: 'dock-progress-m-1', port: 'mir-aft' },
  { id: 'space-shuttle', event: 'dock-sts-74', port: 'docking-module' },
];

export interface MirModel extends THREE.Group {
  userData: {
    ports: Partial<Record<MirPortId, THREE.Object3D>>;
    dockingPort: THREE.Object3D;
    aftPort: THREE.Object3D;
    length: number;
    assemblyDrop?: THREE.Vector3;
  };
}

function palette(hull = 0xdcd8c8) {
  return {
    hull: mat(hull, 0.05, 0.8),
    seam: mat(0xa6a294, 0.05, 0.8),
    metal: mat(0xbcc0c6, 0.6, 0.35),
    dark: mat(0x26282d, 0.3, 0.6),
    radiator: mat(0xeeeeea, 0.1, 0.6),
  };
}

/** The core: the forward drogue, the node with its four lateral berths, the stepped work
 *  compartment, the aft section and its drogue; the wings and the 1987 third array. */
function buildCore(g: THREE.Group, date: string): void {
  const p = palette(0xd8d6c6);
  const green = mat(0x8f9a7a, 0.08, 0.85);
  const m = new THREE.Group();
  m.add(buildSsvpDrogue());
  const node = new THREE.Mesh(new THREE.SphereGeometry(CORE_NODE_R, 36, 24), p.hull);
  node.position.x = NODE_X;
  m.add(node);
  for (const dir of [DIRS['+y'], DIRS['-y'], DIRS['+z'], DIRS['-z']]) {
    const unit = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.34, 28), p.metal);
    unit.position.set(NODE_X, 0, 0).addScaledVector(dir, CORE_NODE_R + 0.08);
    unit.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    m.add(unit);
  }
  const w0 = NODE_X - CORE_NODE_R + 0.2;
  const s1 = w0 - 3.2;
  xCyl(m, green, CORE_SMALL_R, CORE_SMALL_R, s1, w0, 48);
  for (const k of [0.33, 0.66]) xRing(m, p.seam, CORE_SMALL_R + 0.01, 0.025, w0 - 3.2 * k);
  const c1 = s1 - 0.7;
  xCyl(m, green, CORE_LARGE_R, CORE_SMALL_R, c1, s1, 48);
  const l1 = w0 - 7.6;
  xCyl(m, green, CORE_LARGE_R, CORE_LARGE_R, l1, c1, 56);
  for (const k of [0, 0.5, 1]) xRing(m, p.seam, CORE_LARGE_R + 0.01, 0.03, c1 - (c1 - l1) * k);
  const aftX = -MIR_CORE_LEN_M;
  xCyl(m, p.hull, CORE_LARGE_R * 0.92, CORE_LARGE_R, aftX + 0.6, l1, 48);
  xCyl(m, p.dark, 0.9, CORE_LARGE_R * 0.92, aftX + 0.32, aftX + 0.6, 40);
  const aft = buildSsvpDrogue();
  aft.rotation.y = Math.PI;
  aft.position.x = aftX;
  m.add(aft);
  tag(m, 'mir-core');
  mergeStatic(m);
  m.name = 'mir-core';
  g.add(m);

  const wingX = (c1 + l1) / 2;
  const wings = wingPair(
    (CORE_WING_SPAN - 2 * CORE_LARGE_R) / 2 - 0.4,
    CORE_WING_W,
    CORE_LARGE_R + 0.4,
    'mir-core',
  );
  wings.position.set(wingX, 0, 0);
  wings.userData.deployAnchor = wings.position.clone();
  g.add(wings);
  if (date >= THIRD_ARRAY_AT) {
    // the third array, delivered by Kvant-1, on the fixture atop the small section (22 m2)
    const third = wingPair(10, 2.2, CORE_SMALL_R + 0.3, 'mir-core', { single: true });
    third.rotation.x = -Math.PI / 2;
    third.position.set(w0 - 1.6, 0, 0);
    third.userData.sadaAxis = 'z';
    third.userData.deployAnchor = third.position.clone();
    g.add(third);
  }
}

/** Kvant-1 on the core's aft port, built along -x: its probe, the body, its own aft drogue;
 *  Sofora with the VDU on top from 1991–92, a Kristall wing from May 1995. */
function buildKvant1(g: THREE.Group, date: string): number {
  const p = palette(0xe2ddd0);
  const m = new THREE.Group();
  const x0 = -MIR_CORE_LEN_M;
  const x1 = x0 - KVANT1_LEN;
  xCyl(m, p.metal, 0.5, 0.5, x0 - 0.4, x0, 28);
  xCyl(m, p.hull, 2.075, 1.6, x0 - 1.2, x0 - 0.4, 48);
  xCyl(m, p.hull, 2.075, 2.075, x1 + 1.0, x0 - 1.2, 56);
  for (const k of [0.3, 0.6]) xRing(m, p.seam, 2.085, 0.03, x0 - 1.2 - (KVANT1_LEN - 2.2) * k);
  xCyl(m, p.hull, 1.2, 2.075, x1 + 0.32, x1 + 1.0, 48);
  const aft = buildSsvpDrogue();
  aft.rotation.y = Math.PI;
  aft.position.x = x1;
  m.add(aft);
  if (date >= SOFORA_AT) {
    // Sofora: a square lattice girder standing off Kvant-1's +y side, 14.5 m
    const lattice: THREE.Mesh[] = [];
    const bay = 0.5;
    const half = 0.25;
    const rod = (a: THREE.Vector3, b: THREE.Vector3) => {
      const len = a.distanceTo(b);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 5), p.metal);
      r.position.copy(a).add(b).multiplyScalar(0.5);
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      lattice.push(r);
    };
    const cx = (x0 + x1) / 2;
    const y0 = 2.075;
    const corners = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ];
    for (const [dx, dz] of corners)
      rod(new THREE.Vector3(cx + dx, y0, dz), new THREE.Vector3(cx + dx, y0 + SOFORA_LEN, dz));
    for (let y = y0; y < y0 + SOFORA_LEN - 1e-6; y += bay) {
      for (let i = 0; i < 4; i++) {
        const [ax, az] = corners[i];
        const [bx, bz] = corners[(i + 1) % 4];
        rod(new THREE.Vector3(cx + ax, y + bay, az), new THREE.Vector3(cx + bx, y + bay, bz));
        rod(new THREE.Vector3(cx + ax, y, az), new THREE.Vector3(cx + bx, y + bay, bz));
      }
    }
    for (const r of lattice) m.add(r);
    if (date >= VDU_AT) {
      const vdu = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), p.radiator);
      vdu.position.set(cx, y0 + SOFORA_LEN + 0.45, 0);
      m.add(vdu);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.45, 16, 1, true), p.dark);
      bell.position.set(cx, y0 + SOFORA_LEN + 1.1, 0);
      bell.rotation.x = Math.PI;
      m.add(bell);
    }
  }
  tag(m, 'kvant-1');
  mergeStatic(m);
  m.name = 'kvant-1';
  g.add(m);
  if (date >= KRISTALL_WING_RETRACTED) {
    // the Kristall wing moved over in May 1995, on Kvant-1's -y side (ESTIMATE: where)
    const w = wingPair(15.8, 3.0, 2.3, 'kvant-1', { single: true });
    w.rotation.x = Math.PI / 2;
    w.position.set((x0 + x1) / 2, 0, 0);
    w.userData.deployAnchor = w.position.clone();
    g.add(w);
  }
  return x1;
}

/** A 77K module (Kvant-2, Kristall, Spektr, Priroda) built along +x from its docking face: the
 *  probe, the narrow forward section, the cone, the 4.35 m body, the aft end. */
function buildLab(id: keyof typeof LAB_LEN, date: string): THREE.Group {
  const len = LAB_LEN[id];
  const p = palette(id === 'spektr' ? 0xd4d2c6 : 0xe0ddd2);
  const lab = new THREE.Group();
  const body = new THREE.Group();
  xCyl(body, p.metal, 0.55, 0.55, 0, 0.45, 28);
  xCyl(body, p.hull, 1.45, 1.45, 0.45, 2.4, 44);
  xCyl(body, p.hull, 1.45, LAB_R, 2.4, 3.4, 48);
  xCyl(body, p.hull, LAB_R, LAB_R, 3.4, len - 0.6, 56);
  for (let x = 5; x < len - 0.6; x += 2.5) xRing(body, p.seam, LAB_R + 0.01, 0.03, x);
  // a dark radiator band on each body
  xCyl(body, p.dark, LAB_R + 0.012, LAB_R + 0.012, 3.9, 4.6, 56);
  const endR = id === 'kristall' ? 0.95 : 1.3;
  xCyl(body, p.hull, endR, LAB_R, len - 0.6, len, 48);
  if (id === 'kristall') {
    // the APAS-89 on Kristall's far end: base, guide ring, three petals
    xCyl(body, p.metal, 0.85, 0.85, len, len + 0.35, 40);
    xRing(body, p.metal, 0.8, 0.05, len + 0.35);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.03), p.metal);
      petal.position.set(len + 0.47, Math.cos(a) * 0.72, Math.sin(a) * 0.72);
      petal.rotation.x = -a;
      body.add(petal);
    }
  }
  if (id === 'kvant-2') {
    // the EVA airlock's outward hatch near the far end
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 28), p.dark);
    hatch.position.set(len - 1.6, LAB_R + 0.01, 0);
    body.add(hatch);
  }
  tag(body, id);
  mergeStatic(body);
  lab.add(body);

  const wingsAt = (x: number, length: number, width: number, roll = 0, single = false) => {
    const w = wingPair(length, width, LAB_R + 0.4, id, { single });
    w.position.set(x, 0, 0);
    w.rotation.x = roll;
    w.userData.deployAnchor = w.position.clone();
    lab.add(w);
  };
  if (id === 'kvant-2') wingsAt(len * 0.55, (24 - 4.35) / 2 - 0.4, 3.8);
  if (id === 'kristall' && date < KRISTALL_WING_MOVED) wingsAt(len * 0.6, 15.8, 3.0);
  else if (id === 'kristall') wingsAt(len * 0.6, 15.8 * 0.4, 3.0, 0, true);
  if (id === 'spektr') {
    wingsAt(len - 2.2, 11, 3.0);
    wingsAt(len - 4.4, 11, 3.0, Math.PI / 2);
  }
  return lab;
}

function buildDockingModule(): THREE.Group {
  const p = palette(0xe6e3d8);
  const m = new THREE.Group();
  xCyl(m, p.metal, 0.85, 0.85, 0, 0.35, 36);
  xCyl(m, p.hull, DM_R, DM_R, 0.35, DM_LEN - 0.35, 40);
  for (const x of [1.4, 2.4, 3.4]) xRing(m, p.seam, DM_R + 0.01, 0.025, x);
  xCyl(m, p.metal, 0.85, 0.85, DM_LEN - 0.35, DM_LEN, 36);
  xRing(m, p.metal, 0.8, 0.05, DM_LEN);
  tag(m, 'docking-module');
  mergeStatic(m);
  m.name = 'docking-module';
  return m;
}

/** A module put on the node's port `at`, its local +x out of the port. */
function placeOnNode(o: THREE.Object3D, at: Port): void {
  const dir = DIRS[at];
  o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  if (at === 'fwd') o.position.set(0, 0, 0);
  else o.position.set(NODE_X, 0, 0).addScaledVector(dir, BERTH);
}

export interface MirOptions {
  /** ISO date: the station as it was that day. Omitted: complete (from 27 April 1996). */
  date?: string;
  /** The page's visiting craft on their ports (the page and AR); the dockings add their own. */
  visitors?: boolean;
}

export function buildMir(opts: MirOptions = {}): MirModel {
  const date = opts.date ?? MIR_COMPLETE;
  const g = new THREE.Group() as MirModel;
  g.name = 'mir';
  buildCore(g, date);
  const ports: Partial<Record<MirPortId, THREE.Object3D>> = {};
  let aftX = -MIR_CORE_LEN_M;
  if (date >= KVANT1_AT) aftX = buildKvant1(g, date);
  ports['mir-aft'] = addPort(g, aftX, 0, 0, new THREE.Vector3(-1, 0, 0));
  let forwardTaken = false;
  for (const id of ['kvant-2', 'kristall', 'spektr', 'priroda'] as const) {
    const at = portOn(id, date);
    if (!at) continue;
    const lab = buildLab(id, date);
    lab.name = id;
    placeOnNode(lab, at);
    g.add(lab);
    if (at === 'fwd') forwardTaken = true;
    if (id === 'kristall') {
      const len = MIR_KRISTALL_APAS_X_M;
      if (date >= DM_AT) {
        const dm = buildDockingModule();
        dm.position.x = len;
        lab.add(dm);
        ports['docking-module'] = addPort(lab, len + DM_LEN, 0, 0, new THREE.Vector3(1, 0, 0));
      } else {
        ports['kristall-apas'] = addPort(lab, len, 0, 0, new THREE.Vector3(1, 0, 0));
      }
    }
  }
  if (!forwardTaken) ports['mir-forward'] = addPort(g, 0, 0, 0, new THREE.Vector3(1, 0, 0));
  g.userData = {
    ports,
    dockingPort: ports['mir-forward'] ?? ports['kristall-apas'] ?? ports['mir-aft']!,
    aftPort: ports['mir-aft']!,
    length: MIR_CORE_LEN_M,
  };
  if (opts.visitors) {
    for (const v of VISITS) {
      const port = ports[v.port];
      if (!port) continue;
      const ship =
        v.id === 'space-shuttle' ? buildShuttleWithOds() : (CLASSIC[v.id].build() as THREE.Group);
      const holder = frozenVisitor(ship, v);
      g.add(holder);
      dockAt(holder, port, g);
    }
  }
  return g;
}

/** The page's scale: the core 2.6 units long, as Tiangong's Tianhe. */
export const MIR_PAGE_UNIT_M = MIR_CORE_LEN_M / 2.6;

/**
 * The model as /mir and its AR replay draw it: complete, scaled to page units, the core centred on
 * the origin, Kvant-2 and Spektr along ±y. The assembly fly-in drops 3 page units from page-up.
 */
export function buildMirPage(): THREE.Group {
  const model = buildMir({ visitors: true });
  const wrap = new THREE.Group();
  wrap.name = 'mir_root';
  model.scale.setScalar(1 / MIR_PAGE_UNIT_M);
  model.position.x = MIR_CORE_LEN_M / 2 / MIR_PAGE_UNIT_M;
  model.userData.assemblyDrop = new THREE.Vector3(0, 3 * MIR_PAGE_UNIT_M, 0);
  wrap.add(model);
  return wrap;
}

/** An element of the page's 2D blueprint, in page units and the page's frame. */
export interface MirLayoutItem {
  id: string;
  x: number;
  y: number;
  z: number;
  len: number;
  radius: number;
  axis: 'x' | 'y' | 'z';
  kind?: 'visitor' | 'solar';
}

/** The blueprint of the complete station, from the same constants as the model. */
export function mirPageLayout(): MirLayoutItem[] {
  const u = MIR_PAGE_UNIT_M;
  const at = (x: number, y: number, z: number) => ({
    x: (x + MIR_CORE_LEN_M / 2) / u,
    y: y / u,
    z: z / u,
  });
  const items: MirLayoutItem[] = [
    {
      id: 'mir-core',
      ...at(-MIR_CORE_LEN_M / 2, 0, 0),
      len: MIR_CORE_LEN_M / u,
      radius: CORE_LARGE_R / u,
      axis: 'x',
    },
    {
      id: 'kvant-1',
      ...at(-MIR_CORE_LEN_M - KVANT1_LEN / 2, 0, 0),
      len: KVANT1_LEN / u,
      radius: 2.075 / u,
      axis: 'x',
    },
  ];
  for (const id of ['kvant-2', 'kristall', 'spektr', 'priroda'] as const) {
    const port = portOn(id, MIR_COMPLETE)!;
    const dir = DIRS[port];
    const mid = BERTH + LAB_LEN[id] / 2;
    const c = new THREE.Vector3(NODE_X, 0, 0).addScaledVector(dir, mid);
    items.push({
      id,
      ...at(c.x, c.y, c.z),
      len: LAB_LEN[id] / u,
      radius: LAB_R / u,
      axis: port === '+y' || port === '-y' ? 'y' : 'z',
    });
  }
  const dmDir = DIRS[portOn('kristall', MIR_COMPLETE)!];
  const dmC = new THREE.Vector3(NODE_X, 0, 0).addScaledVector(
    dmDir,
    BERTH + LAB_LEN.kristall + 0.35 + DM_LEN / 2,
  );
  items.push({
    id: 'docking-module',
    ...at(dmC.x, dmC.y, dmC.z),
    len: DM_LEN / u,
    radius: DM_R / u,
    axis: 'z',
  });
  return items;
}

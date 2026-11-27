/**
 * Tiangong, the one model of the station: the /tiangong page, its AR replay and the /fly dockings
 * all draw this (operator decision 19; the station level-of-detail standard,
 * docs/wip/2026-11-27-station-lod-standard.md). Built in metres and drawn as of a date: Tianhe
 * from its launch, Wentian and Mengtian on the lateral ports from their transpositions, the
 * visiting craft on the ports they took. Each module is merged to a few meshes by
 * `merge-static.ts`, with its own materials (the selection highlight writes a material's emissive).
 *
 * Sourced (docs/wip/2026-11-27-tiangong-model-sourced.md): Tianhe 16.6 m long and 4.2 m across,
 * its node a sphere 2.8 m across, the node then the small and large sections of the living cabin,
 * the resource cabin aft, the 0.8 m passage; each Tianhe wing 67 m2; Wentian and Mengtian 17.9 m
 * long and 4.2 m across, Wentian on the starboard lateral port (2022-09-30), Mengtian on the port
 * side (2022-11-03); each lab wing 27 m long and 110 m2, the two spanning over 55 m; Tianhe's arm
 * 10 m, Wentian's 5 m; docking ports forward, aft and nadir, the lateral ports berths for the labs.
 * ESTIMATES: every section length and diameter but the totals, where the wings and arms stand, the
 * docking units' shapes, the labs' airlock and platform shapes, every colour. Not drawn: the weeks
 * each lab spent on the forward port before transposition, antennas, handrails, radiators, the
 * debris shields fitted from 2025.
 *
 * Frame: metres, the origin on Tianhe's forward docking ring face, +x forward (the direction of
 * flight), +y zenith, +z starboard. `userData.ports[id]` is each port's face (local +x out of the
 * port); `dockingPort` (forward) and `aftPort` stay for the docking scene.
 */
import * as THREE from 'three';
import { mergeStatic } from './merge-static';
import { xCyl, xRing } from './iss-docking-end';
import { SHOWCASE as FREIGHTERS } from './showcase/station-freighters';

export const TIANGONG_MODULE_IDS = ['tianhe', 'wentian', 'mengtian', 'chinarm'] as const;
export type TiangongModuleMeshId = (typeof TIANGONG_MODULE_IDS)[number];
export const TIANGONG_VISITOR_IDS = ['shenzhou', 'tianzhou'] as const;
export type TiangongVisitorId = (typeof TIANGONG_VISITOR_IDS)[number];
export type TiangongPortId = 'tianhe-forward' | 'tianhe-aft' | 'tianhe-nadir';

export const TIANHE_LEN_M = 16.6;
export const LAB_LEN_M = 17.9;
const NODE_R = 1.4;
const SMALL_R = 1.4;
const LARGE_R = 2.1;
const RESOURCE_R = 1.4;
const RING_R = 0.6;
const TIANHE_WING_LEN = 13;
const TIANHE_WING_W = 5.2;
const LAB_WING_LEN = 27;
const LAB_WING_W = 110 / 27;

// Along Tianhe's axis: the node, the living cabin's small, taper and large sections, the aft
// passage, the resource cabin with the wings (ESTIMATES but the 16.6 m total).
const NODE_X = -0.45 - NODE_R + 0.1;
const SMALL_X0 = NODE_X - 0.2;
const SMALL_X1 = SMALL_X0 - 5.0;
const TAPER_X1 = SMALL_X1 - 0.8;
const LARGE_X1 = TAPER_X1 - 4.0;
const RESOURCE_X0 = LARGE_X1 - 0.6;
const AFT_X = -TIANHE_LEN_M;
const TIANHE_WING_X = (RESOURCE_X0 + AFT_X + 0.45) / 2;
const TIANHE_WING_IN = RESOURCE_R + 1.0;
/** A lab's berthing face off the axis, and its wings' place and inner edge along the lab. */
const LAB_BERTH = NODE_R + 0.23;
const LAB_WING_AT = LAB_LEN_M - 1.75;
const LAB_WING_IN = SMALL_R + 0.8;
const CHINARM_X0 = NODE_X - 1.0;
const CHINARM_LEN = 4.6;

const WENTIAN_AT = '2022-09-30';
const MENGTIAN_AT = '2022-11-03';

/** The page's three dock events (tiangong-assembly-phases.ts) on their sourced ports. Tianzhou 2
 *  took the aft port (2021-05-30) and Shenzhou 12 the forward one (2021-06-17); Shenzhou 15 took
 *  the forward port on 2022-11-30, long after Shenzhou 12 had gone, so Shenzhou 12 leaves the
 *  picture when Shenzhou 15 arrives (`replacedBy`). */
const VISITS: {
  id: TiangongVisitorId;
  event: string;
  port: TiangongPortId;
  replacedBy?: string;
}[] = [
  { id: 'tianzhou', event: 'dock-tianzhou-2', port: 'tianhe-aft' },
  {
    id: 'shenzhou',
    event: 'dock-shenzhou-12',
    port: 'tianhe-forward',
    replacedBy: 'dock-shenzhou-15',
  },
  { id: 'shenzhou', event: 'dock-shenzhou-15', port: 'tianhe-forward' },
];

export interface TiangongModel extends THREE.Group {
  userData: {
    ports: Record<TiangongPortId, THREE.Object3D>;
    dockingPort: THREE.Object3D;
    aftPort: THREE.Object3D;
    length: number;
    /** Set by the page wrapper: the assembly fly-in's drop in this frame. */
    assemblyDrop?: THREE.Vector3;
  };
}

/** Kept for the docking scene: Tianhe alone is the station before July 2022. */
export type TianheModel = TiangongModel;

const mat = (color: number, metalness = 0.1, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

/** One module's materials: never shared with another module. */
function palette() {
  return {
    white: mat(0xe9e7e0, 0.05, 0.8),
    seam: mat(0xb4b1a8, 0.05, 0.8),
    resource: mat(0xd9d6cc, 0.1, 0.75),
    metal: mat(0xbcc0c6, 0.6, 0.35),
    dark: mat(0x26282d, 0.3, 0.6),
    gold: mat(0xc9a24a, 0.6, 0.4),
  };
}
type Palette = ReturnType<typeof palette>;

let cellTexture: THREE.CanvasTexture | null = null;
/** The flexible arrays' cell grid, painted once and shared. */
function cells(): THREE.CanvasTexture {
  if (cellTexture) return cellTexture;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2b3d70';
  ctx.fillRect(0, 0, 64, 256);
  ctx.strokeStyle = '#51649c';
  ctx.lineWidth = 1;
  for (let y = 0; y <= 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8f7a42';
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 256);
  ctx.stroke();
  cellTexture = new THREE.CanvasTexture(c);
  cellTexture.colorSpace = THREE.SRGBColorSpace;
  cellTexture.wrapS = cellTexture.wrapT = THREE.RepeatWrapping;
  return cellTexture;
}

const tag = (o: THREE.Object3D, id: string, pickable = true) =>
  o.traverse((d) => {
    if ((d as THREE.Mesh).isMesh) {
      d.userData.moduleId = id;
      d.userData.stationPickable = pickable;
    }
  });

/** A passive docking ring facing `dir` (+1 forward, -1 aft) with its face at x: the adapter drum,
 *  the dark hatch, the guide ring and three petals. */
function dockingRing(g: THREE.Object3D, x: number, dir: 1 | -1, p: Palette): void {
  const a0 = x - dir * 0.45;
  xCyl(g, p.metal, 0.66, 0.66, Math.min(a0, x - dir * 0.08), Math.max(a0, x - dir * 0.08), 36);
  xCyl(g, p.dark, 0.4, 0.4, Math.min(x, x - dir * 0.08), Math.max(x, x - dir * 0.08), 28);
  xRing(g, p.metal, RING_R, 0.04, x);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.34, 0.03), p.metal);
    petal.position.set(x + dir * 0.11, Math.cos(a) * 0.56, Math.sin(a) * 0.56);
    petal.rotation.set(-a, 0, 0);
    petal.rotateZ(dir * 0.3);
    g.add(petal);
  }
}

/** A pair of flexible wings along ±z of its own frame, on a mast through the middle: the blanket
 *  with its cell grid, the deploy boom along it, the root and tip boxes. It turns about z to the
 *  Sun (`tracksSun`) and unfolds along z (`deployAxis`); its children carry no ids. */
function wingPair(len: number, width: number, inner: number, animId: string): THREE.Group {
  const pair = new THREE.Group();
  const blanket = new THREE.MeshStandardMaterial({
    map: cells(),
    metalness: 0.35,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const frame = mat(0xc9a24a, 0.6, 0.4);
  const boom = mat(0xbcc0c6, 0.6, 0.35);
  for (const s of [-1, 1]) {
    const geo = new THREE.BoxGeometry(width, 0.03, len);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 4));
    const wing = new THREE.Mesh(geo, blanket);
    wing.position.z = s * (inner + len / 2);
    pair.add(wing);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 8), boom);
    mast.rotation.x = Math.PI / 2;
    mast.position.set(0, 0.06, s * (inner + len / 2));
    pair.add(mast);
    for (const z of [inner, inner + len]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.12, 0.18), frame);
      box.position.z = s * z;
      pair.add(box);
    }
  }
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2 * inner, 8), boom);
  yoke.rotation.x = Math.PI / 2;
  pair.add(yoke);
  mergeStatic(pair);
  pair.userData = {
    animModuleId: animId,
    stationPickable: false,
    tracksSun: true,
    sadaAxis: 'z',
    baseRotation: 0,
    deployAxis: 'z',
  };
  return pair;
}

function addPort(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  out: THREE.Vector3,
): THREE.Object3D {
  const port = new THREE.Object3D();
  port.position.set(x, y, z);
  port.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), out);
  g.add(port);
  return port;
}

/** Tianhe: forward port, node with its nadir port and the two lateral berths, the living cabin,
 *  the resource cabin with the wings, the aft port. Returns the node's x. */
function buildTianhe(g: THREE.Group): void {
  const p = palette();
  const m = new THREE.Group();
  m.name = 'tianhe';
  dockingRing(m, 0, 1, p);
  const node = new THREE.Mesh(new THREE.SphereGeometry(NODE_R, 40, 28), p.white);
  node.position.x = NODE_X;
  m.add(node);
  // the nadir port and the two lateral berths
  for (const [dy, dz] of [
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const adapter = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.36, 32), p.metal);
    adapter.position.set(NODE_X, dy * (NODE_R + 0.05), dz * (NODE_R + 0.05));
    if (dz) adapter.rotation.x = Math.PI / 2;
    m.add(adapter);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 24), p.dark);
    hatch.position.set(NODE_X, dy * (NODE_R + 0.24), dz * (NODE_R + 0.24));
    if (dz) hatch.rotation.x = Math.PI / 2;
    m.add(hatch);
  }
  // the living cabin: the small section, its taper, the large section with gold bands at its ends
  xCyl(m, p.white, SMALL_R, SMALL_R, SMALL_X1, SMALL_X0, 48);
  for (const k of [0.25, 0.5, 0.75]) xRing(m, p.seam, SMALL_R + 0.01, 0.025, SMALL_X0 - 5.0 * k);
  xCyl(m, p.white, LARGE_R, SMALL_R, TAPER_X1, SMALL_X1, 48);
  xCyl(m, p.white, LARGE_R, LARGE_R, LARGE_X1, TAPER_X1, 56);
  for (const k of [0, 0.5, 1]) xRing(m, p.seam, LARGE_R + 0.01, 0.03, TAPER_X1 - 4.0 * k);
  xCyl(m, p.gold, LARGE_R + 0.015, LARGE_R + 0.015, TAPER_X1 - 0.35, TAPER_X1, 56);
  xCyl(m, p.gold, LARGE_R + 0.015, LARGE_R + 0.015, LARGE_X1, LARGE_X1 + 0.35, 56);
  // the aft passage and the resource cabin, to the aft port at the sourced 16.6 m
  xCyl(m, p.white, RESOURCE_R, LARGE_R, RESOURCE_X0, LARGE_X1, 48);
  xCyl(m, p.resource, RESOURCE_R, RESOURCE_R, AFT_X + 0.45, RESOURCE_X0, 48);
  dockingRing(m, AFT_X, -1, p);
  tag(m, 'tianhe');
  mergeStatic(m);
  g.add(m);

  // the wings on the resource cabin, out along ±z on the mast
  const wings = wingPair(TIANHE_WING_LEN, TIANHE_WING_W, TIANHE_WING_IN, 'tianhe');
  wings.position.set(TIANHE_WING_X, 0, 0);
  wings.userData.deployAnchor = wings.position.clone();
  wings.name = 'tianhe-wings';
  g.add(wings);
}

/** Tianhe's 10 m arm, folded along the small section's zenith side (ESTIMATE: where it stows). */
function buildChinarm(g: THREE.Group): void {
  const p = palette();
  const arm = new THREE.Group();
  const base = CHINARM_X0;
  const y = SMALL_R + 0.35;
  const boom = (x0: number, x1: number, yy: number) => {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, Math.abs(x1 - x0), 16),
      p.white,
    );
    b.rotation.z = Math.PI / 2;
    b.position.set((x0 + x1) / 2, yy, 0);
    arm.add(b);
  };
  const joint = (x: number, yy: number) => {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 20), p.metal);
    j.position.set(x, yy, 0);
    arm.add(j);
  };
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.35, 20), p.metal);
  shoulder.position.set(base, SMALL_R + 0.12, 0);
  arm.add(shoulder);
  joint(base, y);
  boom(base, base - CHINARM_LEN, y);
  joint(base - CHINARM_LEN, y);
  boom(base - CHINARM_LEN, base - 0.4, y + 0.42);
  joint(base - 0.4, y + 0.42);
  const effector = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.4, 16), p.dark);
  effector.position.set(base - 0.4, y + 0.82, 0);
  arm.add(effector);
  tag(arm, 'chinarm');
  mergeStatic(arm);
  arm.name = 'chinarm';
  g.add(arm);
}

/** A lab, built along +x from its berthing face at the origin: the adapter, the cone, the work
 *  cabin, then Wentian's airlock cabin or Mengtian's payload cabin with its open platform, and the
 *  resource cabin with the big wings at the outer end. */
function buildLab(id: 'wentian' | 'mengtian'): THREE.Group {
  const p = palette();
  const lab = new THREE.Group();
  const body = new THREE.Group();
  xCyl(body, p.metal, 0.66, 0.66, 0, 0.5, 32);
  xCyl(body, p.white, SMALL_R, LARGE_R, 0.5, 1.5, 48);
  const w1 = id === 'wentian' ? 10.5 : 9.5;
  xCyl(body, p.white, LARGE_R, LARGE_R, 1.5, w1, 56);
  for (let x = 3.5; x < w1; x += 2) xRing(body, p.seam, LARGE_R + 0.01, 0.03, x);
  xCyl(body, p.gold, LARGE_R + 0.015, LARGE_R + 0.015, w1 - 0.4, w1, 56);
  xCyl(body, p.white, SMALL_R, LARGE_R, w1, w1 + 0.6, 48);
  const r0 = LAB_LEN_M - 3.5;
  xCyl(body, p.white, SMALL_R, SMALL_R, w1 + 0.6, r0, 48);
  xCyl(body, p.resource, SMALL_R, SMALL_R, r0, LAB_LEN_M, 48);
  if (id === 'wentian') {
    // the crew airlock's outward hatch on the zenith side, and the 5 m arm folded on the cabin
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 28), p.dark);
    hatch.position.set((w1 + 0.6 + r0) / 2, SMALL_R + 0.02, 0);
    body.add(hatch);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.6, 12), p.white);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(5.5, LARGE_R + 0.3, -0.9);
    body.add(arm);
    for (const x of [3.2, 7.8]) {
      const j = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 14), p.metal);
      j.position.set(x, LARGE_R + 0.2, -0.9);
      body.add(j);
    }
  } else {
    // the payload cabin's open platform, unfolded round the cabin (ESTIMATE: its size)
    const plate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.6), p.metal);
    plate.position.set((w1 + 0.6 + r0) / 2, SMALL_R + 0.25, 0);
    body.add(plate);
    for (const dz of [-0.8, 0, 0.8]) {
      const unit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.6), p.gold);
      unit.position.set((w1 + 0.6 + r0) / 2 + dz * 1.5, SMALL_R + 0.56, dz);
      body.add(unit);
    }
  }
  tag(body, id);
  mergeStatic(body);
  lab.add(body);
  const wings = wingPair(LAB_WING_LEN, LAB_WING_W, LAB_WING_IN, id);
  wings.position.set(LAB_WING_AT, 0, 0);
  wings.userData.deployAnchor = wings.position.clone();
  wings.name = `${id}-wings`;
  lab.add(wings);
  return lab;
}

/** The showcase ship (standing nose up, +y) put on `port`: its docking point on the port's face,
 *  its nose into the port. */
export function dockAt(ship: THREE.Object3D, port: THREE.Object3D, frame: THREE.Object3D): void {
  frame.updateMatrixWorld(true);
  ship.updateMatrixWorld(true);
  const toFrame = frame.matrixWorld.clone().invert();
  const portM = toFrame.clone().multiply(port.matrixWorld);
  const portPos = new THREE.Vector3().setFromMatrixPosition(portM);
  const out = new THREE.Vector3(1, 0, 0).transformDirection(portM);
  const dp =
    (ship.userData.dockingPort as THREE.Object3D | undefined)
      ?.getWorldPosition(new THREE.Vector3())
      .applyMatrix4(ship.matrixWorld.clone().invert()) ??
    new THREE.Vector3(0, new THREE.Box3().setFromObject(ship).max.y, 0);
  ship.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out.clone().negate());
  ship.position.copy(portPos).sub(dp.applyQuaternion(ship.quaternion));
}

/** A showcase ship frozen as docked for the page: ring retracted, names and handles dropped,
 *  merged, then tagged as one pickable visitor flying in on its dock event. */
function visitorFor(v: (typeof VISITS)[number]): THREE.Group {
  const ship = FREIGHTERS[v.id].build() as THREE.Group;
  (ship.userData.setRingRetract as ((k: number) => void) | undefined)?.(1);
  const dockingPort = ship.userData.dockingPort as THREE.Object3D | undefined;
  ship.updateMatrixWorld(true);
  const dp = dockingPort?.getWorldPosition(new THREE.Vector3());
  const hidden: THREE.Object3D[] = [];
  ship.traverse((o) => {
    if (o === ship) return;
    if (!o.visible) hidden.push(o);
    o.name = '';
    o.userData = {};
  });
  for (const o of hidden) o.removeFromParent();
  mergeStatic(ship);
  const holder = new THREE.Group();
  holder.add(ship);
  if (dp) {
    const marker = new THREE.Object3D();
    marker.position.copy(dp);
    ship.add(marker);
    holder.userData.dockingPort = marker;
  }
  tag(holder, v.id);
  holder.name = `visiting_${v.id}`;
  holder.userData = {
    ...holder.userData,
    moduleId: v.id,
    animModuleId: v.event,
    stationPickable: true,
    ...(v.replacedBy ? { replacedBy: v.replacedBy } : {}),
  };
  holder.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.userData.animModuleId = v.event;
  });
  // On the page the station shows its last state: a ship replaced on its port is drawn only
  // while the assembly replay passes its time.
  if (v.replacedBy) holder.visible = false;
  return holder;
}

export interface TiangongOptions {
  /** ISO date: the station as it was that day. Omitted: the whole station (from Nov 2022). */
  date?: string;
  /** The page's visiting craft on their ports (the page and AR); the dockings add their own. */
  visitors?: boolean;
}

export function buildTiangong(opts: TiangongOptions = {}): TiangongModel {
  const g = new THREE.Group() as TiangongModel;
  g.name = 'tiangong';
  const on = (d: string) => !opts.date || opts.date >= d;
  buildTianhe(g);
  buildChinarm(g);
  for (const [id, at, side] of [
    ['wentian', WENTIAN_AT, 1],
    ['mengtian', MENGTIAN_AT, -1],
  ] as const) {
    if (!on(at)) continue;
    const lab = buildLab(id);
    lab.rotation.y = -side * (Math.PI / 2);
    lab.position.set(NODE_X, 0, side * LAB_BERTH);
    g.add(lab);
  }
  const ports = {
    'tianhe-forward': addPort(g, 0, 0, 0, new THREE.Vector3(1, 0, 0)),
    'tianhe-aft': addPort(g, AFT_X, 0, 0, new THREE.Vector3(-1, 0, 0)),
    'tianhe-nadir': addPort(g, NODE_X, -LAB_BERTH, 0, new THREE.Vector3(0, -1, 0)),
  };
  g.userData = {
    ports,
    dockingPort: ports['tianhe-forward'],
    aftPort: ports['tianhe-aft'],
    length: TIANHE_LEN_M,
  };
  if (opts.visitors) {
    for (const v of VISITS) {
      const ship = visitorFor(v);
      g.add(ship);
      dockAt(ship, ports[v.port], g);
    }
  }
  return g;
}

/** The page's scale: Tianhe 2.6 units long, as the diagram always drew it. */
export const TIANGONG_PAGE_UNIT_M = TIANHE_LEN_M / 2.6;

/**
 * The model as /tiangong and its AR replay draw it: scaled to page units and turned so the labs
 * lie along ±y (the T as seen from above), Tianhe centred on the origin. The assembly fly-in drops
 * 3 page units from page-up, given to the walker in the model's frame (`assemblyDrop`).
 */
export function buildTiangongPage(): THREE.Group {
  const model = buildTiangong({ visitors: true });
  const wrap = new THREE.Group();
  wrap.name = 'tiangong_root';
  model.rotation.x = -Math.PI / 2;
  model.scale.setScalar(1 / TIANGONG_PAGE_UNIT_M);
  model.position.x = TIANHE_LEN_M / 2 / TIANGONG_PAGE_UNIT_M;
  // page-up (+y) is the model's +z after the turn
  model.userData.assemblyDrop = new THREE.Vector3(0, 0, 3 * TIANGONG_PAGE_UNIT_M);
  wrap.add(model);
  return wrap;
}

/** An element of the page's 2D blueprint, in page units and the page's frame. */
export interface TiangongLayoutItem {
  id: string;
  x: number;
  y: number;
  z: number;
  len: number;
  radius: number;
  axis: 'x' | 'y' | 'z';
  kind?: 'visitor' | 'solar';
}

/**
 * The blueprint of the page model, from the same constants as the model (so the two cannot
 * drift): the modules, Chinarm, the visitors on their final ports, and each wing.
 */
export function tiangongPageLayout(): TiangongLayoutItem[] {
  const u = TIANGONG_PAGE_UNIT_M;
  // model (x, y, z) → page: centred on Tianhe, turned −90 deg about x (labs to ±y)
  const at = (x: number, y: number, z: number) => ({
    x: (x + TIANHE_LEN_M / 2) / u,
    y: z / u,
    z: -y / u,
  });
  const labMid = LAB_BERTH + LAB_LEN_M / 2;
  const labWingZ = LAB_BERTH + LAB_WING_AT;
  const shenzhou = FREIGHTERS.shenzhou;
  const tianzhou = FREIGHTERS.tianzhou;
  const items: TiangongLayoutItem[] = [
    {
      id: 'tianhe',
      ...at(-TIANHE_LEN_M / 2, 0, 0),
      len: TIANHE_LEN_M / u,
      radius: LARGE_R / u,
      axis: 'x',
    },
    { id: 'wentian', ...at(NODE_X, 0, labMid), len: LAB_LEN_M / u, radius: LARGE_R / u, axis: 'y' },
    {
      id: 'mengtian',
      ...at(NODE_X, 0, -labMid),
      len: LAB_LEN_M / u,
      radius: LARGE_R / u,
      axis: 'y',
    },
    {
      id: 'chinarm',
      ...at(CHINARM_X0 - CHINARM_LEN / 2, SMALL_R + 0.35, 0),
      len: CHINARM_LEN / u,
      radius: 0.11 / u,
      axis: 'x',
    },
    {
      id: 'shenzhou',
      ...at(shenzhou.heightM / 2, 0, 0),
      len: shenzhou.heightM / u,
      radius: shenzhou.diameterM / 2 / u,
      axis: 'x',
      kind: 'visitor',
    },
    {
      id: 'tianzhou',
      ...at(AFT_X - tianzhou.heightM / 2, 0, 0),
      len: tianzhou.heightM / u,
      radius: tianzhou.diameterM / 2 / u,
      axis: 'x',
      kind: 'visitor',
    },
  ];
  const wingMid = TIANHE_WING_IN + TIANHE_WING_LEN / 2;
  for (const s of [-1, 1]) {
    items.push({
      id: `tianhe_array_${s}`,
      ...at(TIANHE_WING_X, 0, s * wingMid),
      len: TIANHE_WING_LEN / u,
      radius: TIANHE_WING_W / 2 / u,
      axis: 'y',
      kind: 'solar',
    });
  }
  const labWingMid = LAB_WING_IN + LAB_WING_LEN / 2;
  for (const [id, side] of [
    ['wentian', 1],
    ['mengtian', -1],
  ] as const) {
    for (const s of [-1, 1]) {
      items.push({
        id: `${id}_array_${s}`,
        ...at(NODE_X + s * labWingMid, 0, side * labWingZ),
        len: LAB_WING_LEN / u,
        radius: LAB_WING_W / 2 / u,
        axis: 'x',
        kind: 'solar',
      });
    }
  }
  return items;
}

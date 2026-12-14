/**
 * The parts every station model shares (tiangong-station.ts, mir-station.ts, iss-station.ts):
 * module tagging for the page's picking and assembly walker, hull cylinders and rings, flexible
 * wing pairs with the sun-tracking and deploy contract, ports, the probe-and-drogue docking unit,
 * placing a ship on a port, and freezing a showcase ship as a docked visitor.
 * The station level-of-detail standard: docs/research/sources/2026-11-27-station-lod-standard.md.
 */
import * as THREE from 'three';
import { mergeStatic } from './merge-static';
import { TEXTURE_2D } from './texture-canvas';

export const mat = (color: number, metalness = 0.1, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

/** Tag every mesh under `o` as part of module `id` (ADR-049: `moduleId`, `stationPickable`). */
export const tag = (o: THREE.Object3D, id: string, pickable = true) =>
  o.traverse((d) => {
    if ((d as THREE.Mesh).isMesh) {
      d.userData.moduleId = id;
      d.userData.stationPickable = pickable;
    }
  });

const cellTextures = new Map<string, THREE.CanvasTexture>();
/** A flexible array's cell grid in `base` with `line` rows and a `spine` down the middle, painted
 *  once per colour and shared. */
function cells(base: string, line: string, spine: string): THREE.CanvasTexture {
  const key = `${base}${line}${spine}`;
  const hit = cellTextures.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d', TEXTURE_2D)!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 64, 256);
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let y = 0; y <= 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y);
    ctx.stroke();
  }
  ctx.strokeStyle = spine;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 256);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cellTextures.set(key, t);
  return t;
}

export interface WingLook {
  base?: string;
  line?: string;
  spine?: string;
  /** One wing only, on +z (Mir's single arrays). */
  single?: boolean;
}

/** A pair of flexible wings along ±z of its own frame, on a mast through the middle: the blanket
 *  with its cell grid, the deploy boom along it, the root and tip boxes. It turns about z to the
 *  Sun (`tracksSun`) and unfolds along z (`deployAxis`); its children carry no ids. */
export function wingPair(
  len: number,
  width: number,
  inner: number,
  animId: string,
  look: WingLook = {},
): THREE.Group {
  const pair = new THREE.Group();
  const cellMap = cells(look.base ?? '#2b3d70', look.line ?? '#51649c', look.spine ?? '#8f7a42');
  const blanket = new THREE.MeshStandardMaterial({
    map: cellMap,
    metalness: 0.35,
    roughness: 0.45,
    side: THREE.DoubleSide,
    // the side turned from the Sun reads as dark cells, not a black slab (no environment map)
    emissive: 0xffffff,
    emissiveMap: cellMap,
    emissiveIntensity: 0.22,
  });
  const frame = mat(0xc9a24a, 0.6, 0.4);
  const boom = mat(0xbcc0c6, 0.6, 0.35);
  for (const s of look.single ? [1] : [-1, 1]) {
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
  const yoke = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, look.single ? inner : 2 * inner, 8),
    boom,
  );
  yoke.rotation.x = Math.PI / 2;
  if (look.single) yoke.position.z = inner / 2;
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

/** A port: an Object3D on the mating face, its local +x out of the port. */
export function addPort(
  g: THREE.Object3D,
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

export interface Visit {
  /** The visitor's panel id (`moduleId`). */
  id: string;
  /** Its dock event (`animModuleId`): when the assembly replay flies it in. */
  event: string;
  /** The dock event of the ship that later took its port: it leaves then. */
  replacedBy?: string;
}

/**
 * A showcase ship (already posed as docked) frozen for a station page: names and handles dropped,
 * hidden parts removed, merged, then tagged as one pickable visitor flying in on its dock event.
 * Its docking point survives as `userData.dockingPort` for `dockAt`.
 */
export function frozenVisitor(ship: THREE.Object3D, v: Visit): THREE.Group {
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
  ship.userData = {};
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

/** A cylinder along +x from x0 to x1 (radii at each end). */
export function xCyl(
  g: THREE.Object3D,
  m: THREE.Material,
  r0: number,
  r1: number,
  x0: number,
  x1: number,
  seg = 40,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, x1 - x0, seg), m);
  mesh.rotation.z = -Math.PI / 2;
  mesh.position.x = (x0 + x1) / 2;
  g.add(mesh);
  return mesh;
}

/** A ring in the y-z plane at x. */
export function xRing(
  g: THREE.Object3D,
  m: THREE.Material,
  R: number,
  r: number,
  x: number,
): THREE.Mesh {
  const t = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 48), m);
  t.rotation.y = Math.PI / 2;
  t.position.x = x;
  g.add(t);
  return t;
}

export interface DockingEnd extends THREE.Group {
  userData: { dockingPort: THREE.Object3D; length: number };
}

/** A passive probe-and-drogue docking unit (Zvezda's aft port with its two engines; Mir's ports
 *  without): the flange, the docking frame and the receiving cone with the socket the probe
 *  latches in. SCHEMATIC: the frame's and the cone's sizes, the engines' place. Frame: the origin
 *  on the docking frame's face on the axis, +x out of the port; `userData.dockingPort` is the
 *  frame's face. */
export function buildSsvpDrogue(engines = false): DockingEnd {
  const g = new THREE.Group() as DockingEnd;
  g.name = engines ? 'zvezda-aft-end' : 'ssvp-drogue';
  const metal = mat(0xb9bdc3, 0.6, 0.35);
  const dark = mat(0x2a2c31, 0.3, 0.6);
  const inside = mat(0x3a3c42, 0.4, 0.5);
  inside.side = THREE.DoubleSide;
  const base = -0.32;
  xCyl(g, metal, 0.75, 0.75, base, base + 0.12, 40);
  xCyl(g, mat(0xd2d4d6, 0.3, 0.55), 0.6, 0.6, base + 0.12, -0.05, 40);
  xRing(g, metal, 0.62, 0.05, 0);
  // the receiving cone, open toward the probe, its socket at the bottom
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.06, 0.4, 32, 1, true), inside);
  cone.rotation.z = Math.PI / 2;
  cone.position.x = -0.2;
  g.add(cone);
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16), dark);
  socket.rotation.z = Math.PI / 2;
  socket.position.x = -0.4;
  g.add(socket);
  for (const s of engines ? [-1, 1] : []) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.7, 20, 1, true), dark);
    bell.rotation.z = -Math.PI / 2;
    bell.position.set(base + 0.1, 0, s * 1.35);
    g.add(bell);
  }
  const port = new THREE.Object3D();
  port.name = 'docking-port';
  g.add(port);
  g.userData = { dockingPort: port, length: -base };
  return g;
}

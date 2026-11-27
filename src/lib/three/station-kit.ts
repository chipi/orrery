/**
 * The parts every station model shares (tiangong-station.ts, mir-station.ts): module tagging for
 * the page's picking and assembly walker, flexible wing pairs with the sun-tracking and deploy
 * contract, ports, placing a ship on a port, and freezing a showcase ship as a docked visitor.
 * The station level-of-detail standard: docs/wip/2026-11-27-station-lod-standard.md.
 */
import * as THREE from 'three';
import { mergeStatic } from './merge-static';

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
  const ctx = c.getContext('2d')!;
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
  const blanket = new THREE.MeshStandardMaterial({
    map: cells(look.base ?? '#2b3d70', look.line ?? '#51649c', look.spine ?? '#8f7a42'),
    metalness: 0.35,
    roughness: 0.45,
    side: THREE.DoubleSide,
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

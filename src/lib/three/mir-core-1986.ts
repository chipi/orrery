/**
 * Mir's core module as it flew alone in March 1986, for the /fly docking (W9, Soyuz T-15): the
 * spherical node with its forward docking port and four side berthing ports, the stepped work
 * compartment, the aft section with its docking port, and the two solar wings. Drawn in metres,
 * whole (no Mir model exists elsewhere in the app).
 *
 * Sourced (static/data/docking-profiles/soyuz-t-15.json `provenance`): 13.13 m long, 4.15 m
 * across at most, the work compartment's small and large sections 7.6 m long together, a
 * five-port node at the front (one along the axis, four round it) and one port aft, two wings
 * spanning 20.73 m. ESTIMATES: the node sphere's and the small section's sizes, every other
 * section length, the wings' width and place, the docking units' shapes, every colour. Not
 * drawn: antennas, handrails, the Igla and Kurs gear.
 *
 * Frame: the origin on the forward docking unit's face on the axis, +x forward out of the port,
 * +y zenith. `userData.dockingPort` is that face, `userData.aftPort` the aft one (facing -x).
 */
import * as THREE from 'three';
import { buildSsvpDrogue, xCyl, xRing, type DockingEnd } from './iss-docking-end';

export const MIR_CORE_LEN_M = 13.13;
const NODE_R = 1.1;
const SMALL_R = 1.45;
const LARGE_R = 2.075;
const WING_SPAN = 20.73;
const WING_W = 3.8;

const mat = (color: number, metalness = 0.1, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

export interface MirCoreModel extends DockingEnd {
  userData: { dockingPort: THREE.Object3D; aftPort: THREE.Object3D; length: number };
}

export function buildMirCore1986(): MirCoreModel {
  const g = new THREE.Group() as MirCoreModel;
  g.name = 'mir-core-1986';
  const white = mat(0xdcd8c8, 0.05, 0.8);
  const green = mat(0x8f9a7a, 0.08, 0.85);
  const seam = mat(0xa6a294, 0.05, 0.8);
  const metal = mat(0xbcc0c6, 0.6, 0.35);
  const dark = mat(0x26282d, 0.3, 0.6);

  // the forward docking unit and the node behind it, its four side ports round it
  const fwd = buildSsvpDrogue();
  g.add(fwd);
  const nodeX = -0.32 - NODE_R + 0.1;
  const node = new THREE.Mesh(new THREE.SphereGeometry(NODE_R, 36, 24), white);
  node.position.x = nodeX;
  g.add(node);
  for (const [dy, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const unit = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.34, 28), metal);
    unit.position.set(nodeX, dy * (NODE_R + 0.08), dz * (NODE_R + 0.08));
    if (dz) unit.rotation.x = Math.PI / 2;
    g.add(unit);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 24), dark);
    hatch.position.set(nodeX, dy * (NODE_R + 0.26), dz * (NODE_R + 0.26));
    if (dz) hatch.rotation.x = Math.PI / 2;
    g.add(hatch);
  }

  // the work compartment: the small section, its cone, the large section (7.6 m together)
  const w0 = nodeX - NODE_R + 0.2;
  const s1 = w0 - 3.2;
  xCyl(g, green, SMALL_R, SMALL_R, s1, w0, 48);
  for (const k of [0.33, 0.66]) xRing(g, seam, SMALL_R + 0.01, 0.025, w0 - 3.2 * k);
  const c1 = s1 - 0.7;
  xCyl(g, green, LARGE_R, SMALL_R, c1, s1, 48);
  const l1 = w0 - 7.6;
  xCyl(g, green, LARGE_R, LARGE_R, l1, c1, 56);
  for (const k of [0, 0.5, 1]) xRing(g, seam, LARGE_R + 0.01, 0.03, c1 - (c1 - l1) * k);

  // the aft section round the aft port's tunnel, to the sourced 13.13 m
  const aftX = -MIR_CORE_LEN_M;
  xCyl(g, white, LARGE_R * 0.92, LARGE_R, aftX + 0.6, l1, 48);
  xCyl(g, dark, 0.9, LARGE_R * 0.92, aftX + 0.32, aftX + 0.6, 40);
  const aft = buildSsvpDrogue();
  aft.rotation.y = Math.PI;
  aft.position.x = aftX;
  g.add(aft);

  // the two wings on the large section, out along the orbit normal
  const cells = mat(0x1c2747, 0.35, 0.45);
  const frame = mat(0xc9a24a, 0.6, 0.4);
  const wingX = (c1 + l1) / 2;
  const wingLen = (WING_SPAN - 2 * LARGE_R) / 2 - 0.4;
  for (const s of [-1, 1]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), metal);
    mast.rotation.x = Math.PI / 2;
    mast.position.set(wingX, 0, s * (LARGE_R + 0.2));
    g.add(mast);
    const z0 = LARGE_R + 0.4;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(WING_W, 0.04, wingLen), cells);
    wing.position.set(wingX, 0, s * (z0 + wingLen / 2));
    g.add(wing);
    for (let k = 0; k <= 4; k++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(WING_W, 0.05, 0.05), frame);
      line.position.set(wingX, 0, s * (z0 + (wingLen * k) / 4));
      g.add(line);
    }
  }

  const port = new THREE.Object3D();
  port.name = 'docking-port';
  g.add(port);
  const aftPort = new THREE.Object3D();
  aftPort.name = 'aft-port';
  aftPort.position.x = aftX;
  g.add(aftPort);
  g.userData = { dockingPort: port, aftPort, length: MIR_CORE_LEN_M };
  return g;
}

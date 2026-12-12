/**
 * The Shuttle as it docked to Mir and the ISS: Atlantis with the Orbiter Docking System in the
 * forward payload bay (first flown on STS-71) and the bay doors open. The ODS: the external
 * airlock, the truss round it and the APAS-89 androgynous unit on top.
 *
 * Sourced (docs/research/sources/2026-11-27-mir-model-sourced.md §5, NASA's Shuttle-Mir chronicle): the ODS
 * 15 ft wide, 6.5 ft long, 13.5 ft high; the APAS with three guide petals. ESTIMATES: the airlock's
 * diameter, how far the ODS stands above the sill, the APAS ring's size, where along the bay it
 * sits (at the forward end), every colour.
 *
 * Frame: `buildShuttleWithOds()` stands the orbiter on its back so the ODS points up, +y — the
 * docking scenes' chaser convention (nose up, `userData.dockingPort` on the mating face). The
 * orbiter's own nose then points +z.
 */
import * as THREE from 'three';
import { buildOrbiterOpenable } from './winged';

const FT = 0.3048;
const ODS_W = 15 * FT;
const ODS_L = 6.5 * FT;
const ODS_H = 13.5 * FT;

const mat = (color: number, metalness = 0.2, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

interface Bay {
  aftY: number;
  fwdY: number;
  halfWidth: number;
  sillZ: number;
  floorZ: number;
}

/** The ODS in the orbiter's own frame (the bay opens to -z), its APAS face at the top. Returns
 *  the docking point. */
function addOds(parent: THREE.Object3D, bay: Bay): THREE.Object3D {
  const g = new THREE.Group();
  g.name = 'ods';
  const white = mat(0xe8e6e0, 0.05, 0.8);
  const truss = mat(0xb8bcc2, 0.6, 0.4);
  const dark = mat(0x26282d, 0.3, 0.6);
  const toAft = Math.sign(bay.aftY - bay.fwdY);
  const y = bay.fwdY + toAft * (ODS_L / 2 + 0.3);
  const z0 = bay.floorZ;
  const top = z0 - ODS_H;
  // the external airlock, from the bay floor up past the sill
  const lockLen = ODS_H - 0.9;
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, lockLen, 40), white);
  lock.rotation.x = Math.PI / 2;
  lock.position.set(0, y, z0 - lockLen / 2);
  g.add(lock);
  // the truss frame round it, ODS_W wide across the bay, ODS_L along it
  const w = Math.min(ODS_W, 2 * bay.halfWidth);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, lockLen * 0.7), truss);
      post.position.set((sx * w) / 2, y + (sy * ODS_L) / 2, z0 - lockLen * 0.35);
      g.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, ODS_L, 0.1), truss);
    rail.position.set((sx * w) / 2, y, z0 - lockLen * 0.7);
    g.add(rail);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.1), truss);
  cross.position.set(0, y, z0 - lockLen * 0.7);
  g.add(cross);
  // the APAS-89: base ring, guide ring, three petals leaning in
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.5, 40), truss);
  base.rotation.x = Math.PI / 2;
  base.position.set(0, y, top + 0.55);
  g.add(base);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 28), dark);
  hatch.rotation.x = Math.PI / 2;
  hatch.position.set(0, y, top + 0.28);
  g.add(hatch);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.05, 10, 48), truss);
  ring.position.set(0, y, top + 0.3);
  g.add(ring);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.42), truss);
    petal.position.set(Math.cos(a) * 0.72, y + Math.sin(a) * 0.72, top + 0.12);
    petal.rotation.z = a + Math.PI / 2;
    petal.rotateX(-0.35);
    g.add(petal);
  }
  parent.add(g);
  const port = new THREE.Object3D();
  port.name = 'docking-port';
  port.position.set(0, y, top);
  parent.add(port);
  return port;
}

/** The orbiter with the ODS, doors open, stood so the ODS points +y; `userData.dockingPort`. */
export function buildShuttleWithOds(): THREE.Group {
  const orbiter = buildOrbiterOpenable('shuttle');
  (orbiter.userData.setBayDoors as (t: number) => void)(1);
  (orbiter.userData.setGear as ((t: number) => void) | undefined)?.(0);
  const bay = orbiter.userData.bay as Bay;
  const mount = orbiter.userData.bayMount as THREE.Object3D;
  const port = addOds(mount.parent ?? orbiter, bay);
  const holder = new THREE.Group();
  holder.name = 'shuttle-ods';
  // the bay's -z to +y: a quarter turn about x
  orbiter.rotation.x = Math.PI / 2;
  holder.add(orbiter);
  holder.userData.dockingPort = port;
  return holder;
}

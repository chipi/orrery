/**
 * What rode under a /fly craft on its launcher and stayed on the stage when the craft left: the
 * stack below the payload, on the ascent only (`ASCENT_STACK` in fly-craft.ts). No /fleet entry, so
 * no SHOWCASE export (as cruise-stacks.ts). Metres, upright as on the launcher, base on y = 0.
 *
 * SPHEREx (2025-03-12) rode on a gold ESPA ring carrying NASA's four PUNCH satellites (NASA PUNCH
 * blog); each PUNCH satellite is about 0.5 x 0.7 x 1 m and 64 kg (PUNCH press kit, Feb 2025). The
 * ring is the standard ESPA, 1.575 m across the bolt circle, 24 in (0.61 m) tall, six 15 in ports
 * (Wikipedia, EELV Secondary Payload Adapter). Not published, so estimated: which ESPA variant
 * flew; which ports PUNCH used (two opposite pairs, 0, 60, 180 and 240 degrees, as they were
 * released in pairs); how each satellite sat on its port (the 0.5 m side out from the port, the
 * 0.7 m side along the ring's axis, the 1 m side around it, so it overhangs the 0.61 m ring a
 * little; a 6 cm adapter under the ring keeps the base at y = 0). The instrument on each is a short
 * cylinder on its outer face, drawn schematically.
 */
import * as THREE from 'three';
import { add, box, mat } from './kit';

export const ESPA_RING_H = 0.61;
const ESPA_R = 1.575 / 2;
/** Lifts the ring so a satellite's overhang (0.7 m on a 0.61 m ring) stays above y = 0. */
const BASE = 0.06;

export function buildPunchEspaRing(): THREE.Group {
  const g = new THREE.Group();
  const gold = mat(0xc9a243, 0.75, 0.35);
  const goldDark = mat(0x8f7128, 0.7, 0.45);
  const panel = mat(0x1c2430, 0.35, 0.5);
  const white = mat(0xe8e6df, 0.1, 0.6);
  const black = mat(0x0d0d0f, 0.2, 0.7);

  // The ring: a gold cylinder wall with flanges top and bottom.
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(ESPA_R, ESPA_R, ESPA_RING_H, 48, 1, true),
    gold,
  );
  wall.position.y = BASE + ESPA_RING_H / 2;
  (wall.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  add(g, wall);
  const adapter = new THREE.Mesh(new THREE.CylinderGeometry(ESPA_R, ESPA_R, BASE, 48), goldDark);
  adapter.position.y = BASE / 2;
  add(g, adapter);
  for (const y of [BASE + 0.02, BASE + ESPA_RING_H - 0.02]) {
    const flange = new THREE.Mesh(new THREE.TorusGeometry(ESPA_R, 0.025, 8, 48), goldDark);
    flange.rotation.x = Math.PI / 2;
    flange.position.y = y;
    add(g, flange);
  }

  // Six 15 in ports; PUNCH on four of them.
  const portR = 0.19;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const port = new THREE.Mesh(new THREE.CylinderGeometry(portR, portR, 0.04, 24), goldDark);
    port.rotation.z = Math.PI / 2;
    port.rotation.y = -a;
    const mid = BASE + ESPA_RING_H / 2;
    port.position.set(Math.cos(a) * (ESPA_R + 0.02), mid, Math.sin(a) * (ESPA_R + 0.02));
    add(g, port);
  }
  for (const i of [0, 1, 3, 4]) {
    const a = (i / 6) * Math.PI * 2;
    const sat = new THREE.Group();
    const radial = 0.5;
    const mid = BASE + ESPA_RING_H / 2;
    box(sat, panel, radial, 0.7, 1.0, ESPA_R + 0.04 + radial / 2, mid, 0);
    // Blanketed outer face and the instrument (WFI or NFI) on it.
    box(sat, white, 0.02, 0.62, 0.9, ESPA_R + 0.05 + radial, mid, 0);
    const inst = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 20), black);
    inst.rotation.z = Math.PI / 2;
    inst.position.set(ESPA_R + 0.06 + radial + 0.11, mid + 0.12, 0.25);
    sat.add(inst);
    sat.rotation.y = -a;
    add(g, sat);
  }
  return g;
}

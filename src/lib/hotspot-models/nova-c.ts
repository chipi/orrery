import * as THREE from 'three';
import { strutBetween } from '../three/model-geom';
import { heroSolar } from '../three/hero-materials';
import { addAccentRing } from './crash-debris';

/**
 * Intuitive Machines Nova-C Tier 1 — a tall hexagonal prism (about 4.3 m
 * high, 1.6 m across) on six legs. Both flown Nova-Cs ended off vertical,
 * so the builder takes the rest pose:
 *  - IM-1 Odysseus (Malapert A, 22 Feb 2024) caught a leg on landing and
 *    came to rest leaning about 30° on the slope;
 *  - IM-2 Athena (Mons Mouton plateau, 6 Mar 2025) landed in a crater and
 *    lay on its side.
 */

const BODY = 0xc9c4b4;
const ALU = 0x9a9a9a;

function buildNovaC(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: BODY, metalness: 0.6, roughness: 0.5 });
  const alu = new THREE.MeshStandardMaterial({ color: ALU, metalness: 0.75, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 6), bodyMat);
  body.position.y = 0.45;
  g.add(body);
  for (let i = 0; i < 6; i += 2) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.5, 0.15), heroSolar());
    panel.position.set(Math.cos(ang) * 0.15, 0.48, Math.sin(ang) * 0.15);
    panel.rotation.y = -ang;
    g.add(panel);
  }
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 10, 1, true), alu);
  nozzle.position.y = 0.1;
  g.add(nozzle);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const padPos = new THREE.Vector3(c * 0.34, 0.02, s * 0.34);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.015, 10), alu);
    pad.position.copy(padPos);
    g.add(pad);
    g.add(strutBetween(new THREE.Vector3(c * 0.15, 0.3, s * 0.15), padPos, 0.014, alu, 6));
  }
  return g;
}

export function buildNovaCHotspot(accentColor: string, tiltRad: number): THREE.Group {
  const g = new THREE.Group();
  const lander = buildNovaC();
  // Tip about the pad edge so the lower legs stay on the ground.
  lander.rotation.z = -tiltRad;
  lander.position.x = Math.sin(tiltRad) * 0.3;
  lander.position.y = tiltRad > 1 ? 0.12 : 0;
  g.add(lander);
  addAccentRing(g, accentColor, 0.36);
  return g;
}

export const buildNovaCLeaningHotspot = (accent: string) => buildNovaCHotspot(accent, Math.PI / 6);
export const buildNovaCOnSideHotspot = (accent: string) => buildNovaCHotspot(accent, Math.PI / 2);

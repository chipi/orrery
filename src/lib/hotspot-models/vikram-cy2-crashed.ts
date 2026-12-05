import * as THREE from 'three';
import { addAccentRing, addCrashDebris } from './crash-debris';

/**
 * Chandrayaan-2 Vikram Tier 1 — crashed near Manzinus C and Simpelius N
 * (~70.9°S) on 6 Sep 2019. LROC found no intact lander: the post of
 * 3 Dec 2019 maps an impact point, a debris field and disturbed soil over
 * a few hundred metres. So the model is a broken body box lying on its
 * side among scattered fragments, not the upright Chandrayaan-3 lander.
 */

const BODY = 0xc7c2b8;
const FRAGMENT = 0x6a6660;

export function buildVikramCy2CrashedHotspot(accentColor: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: BODY, metalness: 0.65, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.3), bodyMat);
  body.position.set(-0.04, 0.1, 0.02);
  body.rotation.set(0.35, 0.6, Math.PI / 2.4);
  g.add(body);
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x9a9a9a,
    metalness: 0.75,
    roughness: 0.4,
  });
  for (const [x, z, rz] of [
    [0.22, -0.18, 1.1],
    [-0.28, 0.2, -0.7],
  ] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), legMat);
    leg.position.set(x, 0.03, z);
    leg.rotation.set(Math.PI / 2, 0, rz);
    g.add(leg);
  }
  addCrashDebris(g, FRAGMENT, { splatRadius: 0.34, spread: 1.15 });
  addAccentRing(g, accentColor, 0.32);
  return g;
}

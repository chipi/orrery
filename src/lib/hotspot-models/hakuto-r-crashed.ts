import * as THREE from 'three';
import { addAccentRing, addCrashDebris } from './crash-debris';

/**
 * ispace HAKUTO-R series lander Tier 1, crashed — used for Mission 1
 * (Atlas crater, 25 Apr 2023) and Mission 2 RESILIENCE (Mare Frigoris,
 * 5 Jun 2025 UTC): the same lander design, both lost in the final descent.
 * LROC shows each as a small dark impact scar with a bright/dark halo, so
 * the model is a crumpled body and one bent leg among fragments.
 */

const BODY = 0xb8bcc4;
const PANEL = 0x1e2a44;
const FRAGMENT = 0x55575c;

export function buildHakutoRCrashedHotspot(accentColor: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: BODY, metalness: 0.6, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 6), bodyMat);
  body.position.set(0.03, 0.1, -0.02);
  body.rotation.set(0.5, 0.3, -Math.PI / 3);
  g.add(body);
  const panelMat = new THREE.MeshStandardMaterial({ color: PANEL, metalness: 0.3, roughness: 0.4 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 0.14), panelMat);
  panel.position.set(-0.3, 0.012, 0.18);
  panel.rotation.y = 0.8;
  g.add(panel);
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x8c8c8c,
    metalness: 0.7,
    roughness: 0.45,
  });
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 6), legMat);
  leg.position.set(0.26, 0.03, 0.12);
  leg.rotation.set(Math.PI / 2, 0, 0.9);
  g.add(leg);
  addCrashDebris(g, FRAGMENT, { splatRadius: 0.3 });
  addAccentRing(g, accentColor, 0.3);
  return g;
}

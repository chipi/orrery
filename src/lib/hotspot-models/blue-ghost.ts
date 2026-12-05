import * as THREE from 'three';
import { strutBetween } from '../three/model-geom';
import { heroSolar } from '../three/hero-materials';
import { addAccentRing } from './crash-debris';

/**
 * Firefly Blue Ghost Mission 1 Tier 1 — landed upright near Mons Latreille
 * in Mare Crisium on 2 Mar 2025 and worked for about 14 days. A squat
 * lander (about 2 m tall, 3.5 m wide) on four legs with a solar array on
 * the top deck and one on the side.
 */

const BODY = 0xd8d6cf;
const GOLD = 0xc9a24a;
const ALU = 0x9a9a9a;

export function buildBlueGhostHotspot(accentColor: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: BODY, metalness: 0.55, roughness: 0.5 });
  const foil = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.45 });
  const alu = new THREE.MeshStandardMaterial({ color: ALU, metalness: 0.75, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.42), bodyMat);
  body.position.y = 0.26;
  g.add(body);
  const tanks = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), foil);
  tanks.position.y = 0.13;
  g.add(tanks);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.01, 0.3), heroSolar());
  top.position.y = 0.37;
  g.add(top);
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.18, 0.32), heroSolar());
  side.position.set(0.215, 0.27, 0);
  g.add(side);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const padPos = new THREE.Vector3(c * 0.46, 0.02, s * 0.46);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 10), alu);
    pad.position.copy(padPos);
    g.add(pad);
    g.add(strutBetween(new THREE.Vector3(c * 0.26, 0.2, s * 0.26), padPos, 0.016, alu, 6));
  }
  addAccentRing(g, accentColor, 0.34, 0.2);
  return g;
}

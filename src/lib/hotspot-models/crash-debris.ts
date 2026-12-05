import * as THREE from 'three';

/**
 * Shared crash-site dressing for landers that hit the surface: a dark impact
 * splat and a spray of fragments. Positions come from a fixed table rather
 * than Math.random (as beresheet.ts does) so a wreck looks the same on every
 * visit and in every screenshot.
 */

// [angle (turns), distance, width, depth]
const FRAGMENTS: [number, number, number, number][] = [
  [0.02, 0.38, 0.07, 0.05],
  [0.13, 0.52, 0.05, 0.04],
  [0.21, 0.31, 0.09, 0.06],
  [0.34, 0.47, 0.04, 0.04],
  [0.41, 0.6, 0.06, 0.03],
  [0.55, 0.36, 0.05, 0.07],
  [0.63, 0.55, 0.04, 0.05],
  [0.72, 0.42, 0.08, 0.04],
  [0.86, 0.33, 0.05, 0.05],
  [0.93, 0.58, 0.04, 0.03],
];

export function addCrashDebris(
  g: THREE.Group,
  fragmentColor: number,
  opts: { splatRadius?: number; spread?: number } = {},
): void {
  const spread = opts.spread ?? 1;
  const mat = new THREE.MeshStandardMaterial({
    color: fragmentColor,
    metalness: 0.5,
    roughness: 0.6,
  });
  FRAGMENTS.forEach(([turn, dist, w, d], i) => {
    const ang = turn * Math.PI * 2;
    const frag = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), mat);
    frag.position.set(Math.cos(ang) * dist * spread, 0.012, Math.sin(ang) * dist * spread);
    frag.rotation.y = i * 1.7;
    g.add(frag);
  });
  const splat = new THREE.Mesh(
    new THREE.CircleGeometry(opts.splatRadius ?? 0.3, 32),
    new THREE.MeshStandardMaterial({
      color: 0x2a2424,
      metalness: 0.1,
      roughness: 0.95,
      transparent: true,
      opacity: 0.5,
    }),
  );
  splat.rotation.x = -Math.PI / 2;
  splat.position.y = 0.005;
  g.add(splat);
}

export function addAccentRing(g: THREE.Group, accentColor: string, radius = 0.3, y = 0.04): void {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.01, 6, 24),
    new THREE.MeshStandardMaterial({
      color: accentColor,
      metalness: 0.4,
      roughness: 0.4,
      emissive: accentColor,
      emissiveIntensity: 0.2,
      transparent: true,
      opacity: 0.7,
    }),
  );
  ring.position.y = y;
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
}

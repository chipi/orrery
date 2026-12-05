import * as THREE from 'three';

/**
 * W8-S23e/f: a far mountain behind a surface still, where the photo it matches shows one: Hadley
 * Delta behind the LM in AS15-88-11866, Mount Sharp "poking up just behind Curiosity's mast" in the
 * MAHLI selfie PIA22207 (JPL). The ground is a texture with no relief at that range, so the
 * mountain is a silhouette standing on the horizon behind the subject, turned to the camera. Its
 * size is an angle (ESTIMATE, read off those photos), not the mountain's true height and range:
 * the bearing and the summit heights the research found are snippets that disagree.
 */

export interface RidgeSpec {
  /** Height of the summit above the horizon and the ridge's width, both in degrees as seen. */
  heightDeg: number;
  widthDeg: number;
  color: number;
  /** Seed for the profile, so each mountain keeps its own shape. */
  seed: number;
}

const hash = (i: number, k: number): number => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The ridge line, x in -1..1: a broad massif (a raised cosine) with a few lumps on it. Pure. */
export function ridgeHeight(x: number, seed: number): number {
  const mass = 0.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(x))));
  let lumps = 0;
  for (let i = 0; i < 4; i++) lumps += 0.08 * Math.sin((i + 2) * 2.3 * x + hash(seed, i) * 6.28);
  return Math.max(0, mass * (0.85 + lumps));
}

/** A unit silhouette (width 2, summit about 1), its foot below the horizon at y = -0.15. */
export function createFarRidge(spec: RidgeSpec): THREE.Mesh {
  const shape = new THREE.Shape();
  const N = 48;
  shape.moveTo(-1, -0.15);
  for (let i = 0; i <= N; i++) {
    const x = -1 + (2 * i) / N;
    shape.lineTo(x, ridgeHeight(x, spec.seed));
  }
  shape.lineTo(1, -0.15);
  shape.closePath();
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: spec.color, fog: false }),
  );
  mesh.userData.ridge = spec;
  mesh.visible = false;
  return mesh;
}

/**
 * Stand `ridge` on the horizon behind `subject` as seen from `cam`, `dist` scene units from the
 * subject, sized to its spec's angles. Horizontal placement only: the camera's height is small
 * against `dist`, so the foot sits on the horizon line.
 */
export function placeFarRidge(
  ridge: THREE.Mesh,
  cam: THREE.Vector3,
  subject: THREE.Vector3,
  groundY: number,
  dist: number,
): void {
  const spec = ridge.userData.ridge as RidgeSpec;
  const dx = subject.x - cam.x;
  const dz = subject.z - cam.z;
  const h = Math.hypot(dx, dz) || 1;
  const x = subject.x + (dx / h) * dist;
  const z = subject.z + (dz / h) * dist;
  const range = Math.hypot(x - cam.x, z - cam.z);
  const sy = range * Math.tan((spec.heightDeg * Math.PI) / 180);
  const sx = range * Math.tan((spec.widthDeg * Math.PI) / 360);
  ridge.position.set(x, groundY, z);
  ridge.scale.set(sx, sy, 1);
  ridge.lookAt(cam.x, groundY, cam.z);
}

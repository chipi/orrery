import * as THREE from 'three';

/**
 * W8 G4: the dust a landing engine streams off the ground. On an airless body the blown regolith
 * flies out in flat, straight sheets just over the surface (there is no air to slow or lift it: the
 * Apollo films' radial streaks); with air (Mars, Venus, Titan) it billows up and slows. Each grain
 * is a pure function of scene time, so a scrub shows the frame of the moment shown.
 */

export const DUST_GRAINS = 1400;
/** Seconds a grain flies before it fades. */
const LIFE_S = 0.9;
/** Craft lengths out where the sheet has thinned away: the ground camera stands about 9 out, and a
 *  grain flying past the lens fills the frame. */
const REACH = 8;

export interface DustGrain {
  /** Ground-plane position and height, in craft lengths from the point under the engine. */
  x: number;
  y: number;
  z: number;
  /** 0..1: fades in at birth, out at the end of its flight. */
  alpha: number;
}

const hash = (i: number, k: number): number => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Grain `i` at scene time `t` (s). Pure. */
export function dustGrainAt(i: number, t: number, airless: boolean): DustGrain {
  const age = (((t + hash(i, 1) * LIFE_S) % LIFE_S) + LIFE_S) % LIFE_S;
  const u = age / LIFE_S;
  const az = hash(i, 2) * Math.PI * 2;
  const speed = 6 + 8 * hash(i, 3); // craft lengths per second
  let r: number;
  let y: number;
  if (airless) {
    // Ballistic and unhindered: constant speed, a climb of 1-3 degrees.
    r = 0.3 + speed * age;
    y = r * Math.tan(((1 + 2 * hash(i, 4)) * Math.PI) / 180);
  } else {
    // Drag slows it within a second and the cloud lifts as it spreads.
    const k = 2.5;
    r = 0.3 + (speed * 0.6 * (1 - Math.exp(-k * age))) / k;
    y = 0.05 + 0.9 * u * (0.4 + hash(i, 4));
  }
  return {
    x: Math.cos(az) * r,
    y,
    z: Math.sin(az) * r,
    alpha: Math.min(1, u * 8) * (1 - u) * Math.max(0, 1 - r / REACH),
  };
}

/**
 * The stream as one draw: grains as soft points, coloured by the ground and lit by the sun's
 * height (`light`, 0..1). `update` places every grain for time `t` with strength `k` (0 = none, the
 * engine off or high; 1 = at the ground).
 */
export function createDustStream(
  color: number,
  craftLen: number,
  airless: boolean,
): {
  points: THREE.Points;
  update: (t: number, k: number, light: number) => void;
} {
  const pos = new Float32Array(DUST_GRAINS * 3);
  const col = new Float32Array(DUST_GRAINS * 4);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const base = new THREE.Color(color);
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g2 = c.getContext('2d');
  if (g2) {
    const grad = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = grad;
    g2.fillRect(0, 0, 32, 32);
  }
  const grain = new THREE.CanvasTexture(c);
  grain.colorSpace = THREE.SRGBColorSpace;
  const points = new THREE.Points(
    geom,
    new THREE.PointsMaterial({
      size: craftLen * (airless ? 0.06 : 0.2),
      map: grain,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  points.visible = false;
  const update = (t: number, k: number, light: number): void => {
    points.visible = k > 0.01;
    if (!points.visible) return;
    const shade = 0.35 + 0.65 * light;
    for (let i = 0; i < DUST_GRAINS; i++) {
      const g = dustGrainAt(i, t, airless);
      pos.set([g.x * craftLen, g.y * craftLen, g.z * craftLen], i * 3);
      col.set(
        [base.r * shade, base.g * shade, base.b * shade, g.alpha * k * (airless ? 1 : 0.7)],
        i * 4,
      );
    }
    geom.attributes.position.needsUpdate = true;
    geom.attributes.color.needsUpdate = true;
  };
  return { points, update };
}

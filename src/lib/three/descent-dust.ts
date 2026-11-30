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
const WHITE = new THREE.Color(0xffffff);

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
/** Most pixels a grain may cover: one flying past the lens drew a soft blob, a smudge on the glass. */
const MAX_GRAIN_PX = 22;

const SHEET_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Radial streaks racing outward over the ground: rays at fixed bearings whose brightness runs out
// along them with time, thinning with distance; under the engine the ground is hidden.
const SHEET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uK;
  uniform float uReach;
  uniform vec3 uColor;
  varying vec2 vP;
  float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() {
    float r = length(vP) / uReach;
    if (r > 1.0) discard;
    float a = atan(vP.y, vP.x) / 6.2831853 + 0.5;
    float ray = floor(a * 90.0);
    float rayW = smoothstep(0.5, 0.0, abs(fract(a * 90.0) - 0.5) - 0.12);
    float bright = 0.35 + 0.65 * h(ray);
    float run = fract(r * 3.0 - uTime * (1.8 + 1.4 * h(ray + 7.0)) + h(ray + 3.0));
    float pulse = smoothstep(0.0, 0.25, run) * smoothstep(1.0, 0.45, run);
    float haze = 0.8 * smoothstep(0.4, 0.0, r);
    float alpha = uK * (1.0 - r) * (1.0 - r) * max(haze, bright * rayW * (0.35 + 0.65 * pulse));
    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.85));
  }`;

export function createDustStream(
  color: number,
  craftLen: number,
  airless: boolean,
): {
  points: THREE.Points;
  /** On an airless body, the sheet the grains fly in, flat on the ground. */
  sheet: THREE.Mesh | null;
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
  // A grain past the lens is capped at MAX_GRAIN_PX (scaled points have no cap of their own).
  (points.material as THREE.PointsMaterial).onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <logdepthbuf_vertex>',
      `gl_PointSize = min(gl_PointSize, ${MAX_GRAIN_PX.toFixed(1)});
      #include <logdepthbuf_vertex>`,
    );
  };
  points.frustumCulled = false;
  points.visible = false;
  // W8 shot 3: on an airless body the blown regolith is a thin sheet over the ground, streaked
  // with rays; seen from a camera on the surface it is a moving haze across the lower frame that
  // hides the ground under the engine (the Apollo 16 mm films). Grains alone read as specks.
  let sheet: THREE.Mesh | null = null;
  let sheetMat: THREE.ShaderMaterial | null = null;
  if (airless) {
    sheetMat = new THREE.ShaderMaterial({
      vertexShader: SHEET_VERT,
      fragmentShader: SHEET_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uK: { value: 0 },
        uReach: { value: REACH * craftLen },
        uColor: { value: new THREE.Color(color) },
      },
      transparent: true,
      depthWrite: false,
    });
    sheet = new THREE.Mesh(
      new THREE.CircleGeometry(REACH * craftLen, 96).rotateX(-Math.PI / 2),
      sheetMat,
    );
    // just over the ground: the sheet climbs a degree or two as it spreads
    sheet.position.y = craftLen * 0.02;
    sheet.renderOrder = 2;
    sheet.frustumCulled = false;
    sheet.visible = false;
  }
  const update = (t: number, k: number, light: number): void => {
    points.visible = k > 0.01;
    if (sheet) sheet.visible = points.visible;
    if (!points.visible) return;
    const shade = 0.35 + 0.65 * light;
    if (sheetMat) {
      sheetMat.uniforms.uTime.value = t;
      sheetMat.uniforms.uK.value = 1.0 * k;
      // Lighter than the regolith it lifts: fine grains in the sun scatter brighter than the
      // ground beneath them, and in the ground's own colour the sheet vanished into it.
      (sheetMat.uniforms.uColor.value as THREE.Color)
        .copy(base)
        .lerp(WHITE, 0.45)
        .multiplyScalar(shade * 1.25);
    }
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
  return { points, sheet, update };
}

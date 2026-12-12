import * as THREE from 'three';

/**
 * Near-ground detail for the planetary /fly descents. The body sphere carries a 2k map (one texel
 * is ~4 km on the Moon), so the last kilometres of a descent showed a flat tint. This adds a
 * procedural tiling detail texture (fbm relief + crater stamps + patches + ripples) sampled at four
 * scales from world position and faded by view distance, so the horizon keeps the plain map, plus a
 * single instanced scatter of rocks round the touchdown point. Scene units are km.
 */

export type GroundBody = 'moon' | 'mars' | 'venus' | 'titan' | 'earth' | 'jupiter';

interface GroundLook {
  craters: number;
  /** 0 flat .. 1 deep relief shading */
  relief: number;
  /** per-channel albedo gain from the patch channel (basalt on Mars, ejecta/ray brightness on the Moon) */
  patch: [number, number, number];
  ripples: number;
  rocks: number;
  rockColor: number;
  /** Earth: oceans carry no detail; mask by how blue the map is. */
  waterMask: boolean;
  /** Multiplies the layer periods: Jupiter's cloud deck is read from hundreds of km up. */
  periodScale?: number;
  /** A fifth, 50 km layer for the opening wide from 15 km up, where the 2k map alone is soft
   *  blobs (Apollo 17's powered descent opened on a murky plain, storyboard 4). */
  far?: boolean;
}

const LOOK: Record<GroundBody, GroundLook> = {
  moon: {
    craters: 900,
    relief: 1,
    patch: [0.45, 0.45, 0.45],
    ripples: 0,
    rocks: 170,
    rockColor: 0x8a8884,
    waterMask: false,
    far: true,
  },
  mars: {
    craters: 380,
    relief: 0.8,
    patch: [-0.55, -0.5, -0.4],
    ripples: 1,
    rocks: 230,
    rockColor: 0x6a4130,
    waterMask: false,
  },
  // The thick air stops the small impactors, so the plains carry no small craters: lava flows
  // and their dark mottling instead.
  venus: {
    craters: 0,
    relief: 0.7,
    patch: [-0.5, -0.5, -0.45],
    ripples: 0,
    rocks: 90,
    rockColor: 0x6b5a45,
    waterMask: false,
  },
  titan: {
    craters: 20,
    relief: 0.45,
    patch: [-0.35, -0.3, -0.2],
    ripples: 1,
    rocks: 80,
    rockColor: 0x6a4a28,
    waterMask: false,
  },
  earth: {
    craters: 0,
    relief: 0.5,
    patch: [-0.25, 0.1, -0.3],
    ripples: 0,
    rocks: 0,
    rockColor: 0x6a5a48,
    waterMask: true,
  },
  // The cloud deck: no relief to speak of, streaks drawn out along the zonal wind.
  jupiter: {
    craters: 0,
    relief: 0.3,
    patch: [-0.4, -0.35, -0.2],
    ripples: 1,
    rocks: 0,
    rockColor: 0,
    waterMask: false,
    periodScale: 100,
  },
};

export function hasGroundDetail(body: string): body is GroundBody {
  return body in LOOK;
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rows per step of the texture's work: about a millisecond of a phone's main thread each. */
const ROWS_PER_STEP = 32;

/** Tileable value noise, `cells` lattice cells across the N-px tile, summed over octaves. */
function* fbm(
  N: number,
  baseCells: number,
  octaves: number,
  rand: () => number,
): Generator<void, Float32Array> {
  const out = new Float32Array(N * N);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const c = baseCells << o;
    const lat = new Float32Array(c * c);
    for (let i = 0; i < lat.length; i++) lat[i] = rand();
    const k = c / N;
    for (let y = 0; y < N; y++) {
      const fy = y * k;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const ya = (y0 % c) * c;
      const yb = ((y0 + 1) % c) * c;
      for (let x = 0; x < N; x++) {
        const fx = x * k;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % c;
        const xb = (x0 + 1) % c;
        const a = lat[ya + xa] + (lat[ya + xb] - lat[ya + xa]) * sx;
        const b = lat[yb + xa] + (lat[yb + xb] - lat[yb + xa]) * sx;
        out[y * N + x] += (a + (b - a) * sy) * amp;
      }
      if (y % ROWS_PER_STEP === ROWS_PER_STEP - 1) yield;
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

const GROUND_TEX_PX = 1024;

/** The ground texture's RGBA bytes, computed in steps (one `yield` between each).
 *  R: relief (fbm + bowl-and-rim craters), G: patches + ejecta halos, B: ripples. Tiles in x and y. */
export function* groundTextureSteps(body: GroundBody): Generator<void, Uint8ClampedArray> {
  const look = LOOK[body];
  const N = GROUND_TEX_PX;
  const rand = rng(body.length * 7919 + body.charCodeAt(0));
  const h = yield* fbm(N, 4, 6, rand);
  const g = yield* fbm(N, 3, 3, rand);
  const stampAt = (cx: number, cy: number, r: number, depth: number) => {
    const reach = Math.ceil(r * 1.9);
    for (let dy = -reach; dy <= reach; dy++) {
      const yy = (((cy + dy) % N) + N) % N;
      for (let dx = -reach; dx <= reach; dx++) {
        const d = Math.hypot(dx, dy) / r;
        if (d > 1.9) continue;
        const xx = (((cx + dx) % N) + N) % N;
        const i = yy * N + xx;
        if (d < 1) {
          // parabolic bowl dropping to the floor, raised rim at d=1
          h[i] += depth * (d * d * 1.25 - 1) * 0.5;
        } else {
          const e = Math.exp(-(d - 1) * 3.2);
          h[i] += depth * 0.22 * e;
          g[i] += 0.16 * e * (1.9 - d);
        }
      }
    }
  };
  for (let n = 0; n < look.craters; n++) {
    // power-law radii: many small, few large
    const r = 3 + 70 * Math.pow(rand(), 3.2);
    stampAt((rand() * N) | 0, (rand() * N) | 0, r, 0.18 + 0.1 * rand());
    if (n % 25 === 24) yield;
  }
  const data = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      let rip = 0.5;
      if (look.ripples) {
        // long dune/ripple crests, warped by the noise so they are not ruled lines. Integer
        // frequencies along the tile axes keep the stripes seamless.
        const warp = (g[i] - 0.5) * 3.2;
        rip = 0.5 + 0.5 * Math.sin(((19 * x + 8 * y) / N + warp) * Math.PI * 2);
      }
      data[i * 4] = Math.max(0, Math.min(255, h[i] * 255 + 20));
      data[i * 4 + 1] = Math.max(0, Math.min(255, g[i] * 255));
      data[i * 4 + 2] = rip * 255;
      data[i * 4 + 3] = 255;
    }
    if (y % ROWS_PER_STEP === ROWS_PER_STEP - 1) yield;
  }
  return data;
}

const prepared = new Map<GroundBody, Uint8ClampedArray>();
const inFlight = new Map<GroundBody, Generator<void, Uint8ClampedArray>>();
const pending = new Map<GroundBody, Promise<void>>();

/** Runs the body's remaining steps to the end (or all of them) and keeps the bytes. */
export function groundTextureBytes(body: GroundBody): Uint8ClampedArray {
  let bytes = prepared.get(body);
  if (bytes) return bytes;
  const it = inFlight.get(body) ?? groundTextureSteps(body);
  inFlight.delete(body);
  for (let r = it.next(); ; r = it.next())
    if (r.done) {
      bytes = r.value;
      break;
    }
  prepared.set(body, bytes);
  return bytes;
}

const later = (fn: () => void): void => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 250 });
  else setTimeout(fn, 0);
};

/** Computes the body's ground texture a few milliseconds at a time while the cruise plays, so the
 *  descent does not open on a second of blocked main thread (a phone at 4x CPU throttle, 2026-12-11). */
export function prepareGroundTexture(body: GroundBody, budgetMs = 6): Promise<void> {
  if (prepared.has(body)) return Promise.resolve();
  let done = pending.get(body);
  if (done) return done;
  const it = groundTextureSteps(body);
  inFlight.set(body, it);
  done = new Promise<void>((resolve) => {
    const slice = () => {
      // The descent opened first and finished the work itself.
      if (inFlight.get(body) !== it) return resolve();
      const end = performance.now() + budgetMs;
      for (let r = it.next(); ; r = it.next()) {
        if (r.done) {
          inFlight.delete(body);
          prepared.set(body, r.value);
          return resolve();
        }
        if (performance.now() >= end) break;
      }
      later(slice);
    };
    later(slice);
  }).finally(() => pending.delete(body));
  pending.set(body, done);
  return done;
}

export function makeGroundTexture(body: GroundBody): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const N = GROUND_TEX_PX;
  const data = groundTextureBytes(body);
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(N, N);
  img.data.set(data);
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Layer periods in km: ~5 km, 500 m, 50 m, 5 m per texture tile; the far layer last. */
const PERIODS = [5, 0.5, 0.05, 0.005];
const FAR_PERIOD = 50;

/** Snow round the landing site (scene origin), for a land landing in winter: white ground broken
 *  by dark forest from the patch layer, faded out by `SNOW_KM` so the far globe keeps its map. */
const SNOW_KM = [1200, 2200];

/** Patch the body sphere's standard material so its albedo carries the detail layers. */
export function applyGroundDetail(
  mat: THREE.MeshStandardMaterial,
  body: GroundBody,
  tex: THREE.Texture,
  unitsPerKm = 1,
  snow = false,
): void {
  const look = LOOK[body];
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = { value: tex };
    sh.uniforms.uPatch = { value: new THREE.Vector3(...look.patch) };
    sh.uniforms.uRelief = { value: look.relief };
    sh.uniforms.uRipples = { value: look.ripples };
    sh.uniforms.uWater = { value: look.waterMask ? 1 : 0 };
    sh.uniforms.uSnow = { value: snow ? 1 : 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGW = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGW;
uniform sampler2D uDetail;
uniform vec3 uPatch;
uniform float uRelief;
uniform float uRipples;
uniform float uWater;
uniform float uSnow;
const float PER[5] = float[5](${[...PERIODS, look.far ? FAR_PERIOD : 0].map((p) => (p * (look.periodScale ?? 1) * unitsPerKm).toFixed(4)).join(', ')});`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  float dist = length(vViewPosition);
  float hh = 0.0; float pp = 0.0; float rr = 0.0; float wsum = 0.0;
  for (int i = 0; i < 5; i++) {
    float P = PER[i];
    if (P <= 0.0) continue;
    // fade out within a few tile widths so no tile period is read from afar; the far field is the plain map
    float w = 1.0 - smoothstep(2.5 * P, 11.0 * P, dist);
    if (w <= 0.001) continue;
    float a = 1.618 * float(i) + 0.5;
    mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec2 q = R * vGW.xz / P + vec2(0.3719 * float(i) + 0.1131, 0.6173 - 0.2347 * float(i));
    // a slow, differently-rotated noise lifts or drops this scale from place to place, so no
    // single period dominates and the tiling never lines up into a grid
    float a2 = 2.399 * float(i) + 1.1;
    vec2 qm = mat2(cos(a2), -sin(a2), sin(a2), cos(a2)) * vGW.xz / (P * (5.37 + 1.71 * float(i)));
    w *= mix(0.15, 1.0, smoothstep(0.3, 0.7, texture2D(uDetail, qm).g));
    vec3 t = texture2D(uDetail, q).rgb;
    // one extra tap toward the sun gives a bump-style slope term, brighter on sun-facing walls
    float t2 = texture2D(uDetail, q + vec2(0.0012, 0.0026)).r;
    float lw = w * (i == 0 || i == 4 ? 0.8 : 1.0);
    hh += lw * ((t.r - 0.5) * 1.6 + (t.r - t2) * 34.0);
    pp += lw * (t.g - 0.5);
    rr += lw * (t.b - 0.5) * (i == 2 || i == 3 ? 1.0 : 0.4);
    wsum += w;
  }
  float land = 1.0 - uWater * clamp((diffuseColor.b - diffuseColor.r) * 6.0, 0.0, 1.0);
  float shade = 1.0 + uRelief * 0.55 * hh + uRipples * 0.35 * rr;
  vec3 tint = vec3(1.0) + uPatch * pp * 2.0;
  diffuseColor.rgb *= mix(vec3(1.0), clamp(tint, 0.25, 2.0) * clamp(shade, 0.25, 1.9), land);
  if (uSnow > 0.5) {
    float near = 1.0 - smoothstep(${(SNOW_KM[0] * unitsPerKm).toFixed(1)}, ${(SNOW_KM[1] * unitsPerKm).toFixed(1)}, length(vGW.xz));
    float forest = smoothstep(-0.05, 0.12, pp);
    vec3 snowCol = mix(vec3(0.86, 0.88, 0.9), vec3(0.16, 0.19, 0.16), forest * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, snowCol * clamp(shade, 0.6, 1.3), land * near);
  }
}`,
      );
  };
  mat.customProgramCacheKey = () =>
    `ground-${body}-${unitsPerKm}-${look.far ? 'far' : ''}-${snow ? 'snow' : ''}`;
}

/** Rocks scattered round the touchdown point: one instanced draw call. */
export function makeGroundRocks(body: GroundBody): THREE.InstancedMesh | null {
  const look = LOOK[body];
  if (!look.rocks) return null;
  const rand = rng(1234 + body.length);
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({
      color: look.rockColor,
      roughness: 0.95,
      flatShading: true,
    }),
    look.rocks,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  for (let i = 0; i < look.rocks; i++) {
    // 12 m clear round the pad; density thins out to ~250 m
    const r = 0.012 + 0.24 * Math.pow(rand(), 1.4);
    const a = rand() * Math.PI * 2;
    const s = 0.0003 + 0.0028 * Math.pow(rand(), 3);
    e.set(rand() * 3, rand() * 6, rand() * 3);
    q.setFromEuler(e);
    sc.set(s * (0.8 + 0.5 * rand()), s * (0.5 + 0.4 * rand()), s * (0.8 + 0.5 * rand()));
    pos.set(Math.cos(a) * r, -s * 0.15, Math.sin(a) * r);
    m.compose(pos, q, sc);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** The Lambert direct term, as three's physical lighting writes it. */
const LAMBERT_IRRADIANCE = 'vec3 irradiance = dotNL * directLight.color;';

/**
 * Light the Moon's ground with the lunar-Lambert law (McEwen 1991, at its small-phase limit):
 * regolith returns 2·μ0/(μ0+μ) of a flat Lambert surface's μ0, so it stays bright under a grazing
 * sun and seen from above (the full Moon has no darker limb). A Lambert ground at a 4° sun sits
 * near black and the lander's shadow cannot read on it; on the Moon the ground glows and the
 * shadow is black (W8 shot 4). Chains after any patch the material already has.
 */
export function applyLunarLambert(mat: THREE.MeshStandardMaterial): void {
  const prior = mat.onBeforeCompile.bind(mat);
  const priorKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prior(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <lights_physical_pars_fragment>',
      THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        LAMBERT_IRRADIANCE,
        'vec3 irradiance = 2.0 * dotNL / (dotNL + saturate(dot(geometryNormal, geometryViewDir)) + 1e-3) * directLight.color;',
      ),
    );
  };
  mat.customProgramCacheKey = () => `${priorKey()}-lunar-lambert`;
}

/** Whether three's lighting chunk still has the Lambert line the lunar patch replaces. */
export function lunarLambertApplies(): boolean {
  return THREE.ShaderChunk.lights_physical_pars_fragment.includes(LAMBERT_IRRADIANCE);
}

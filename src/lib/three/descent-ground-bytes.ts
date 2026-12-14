/**
 * The ground detail texture's bytes for the /fly descents (descent-ground.ts), apart from three.js
 * so a worker can compute them (ground-texture.worker.ts) off the main thread.
 */

export type GroundBody = 'moon' | 'mars' | 'venus' | 'titan' | 'earth' | 'jupiter';

export interface GroundLook {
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

export const LOOK: Record<GroundBody, GroundLook> = {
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

export function rng(seed: number): () => number {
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

export const GROUND_TEX_PX = 1024;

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

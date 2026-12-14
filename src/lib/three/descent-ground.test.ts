import { afterEach, describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import {
  applyLunarLambert,
  groundTextureBytes,
  groundTextureSteps,
  lunarLambertApplies,
  prepareGroundTexture,
} from './descent-ground';

function sameBytes(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function drain(it: Generator<void, Uint8ClampedArray>): Uint8ClampedArray {
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}

// The descent built its 1024 px ground texture in one go when it opened: 1.0-1.15 s of blocked main
// thread on a 4x-throttled phone profile (Apollo 11, Curiosity; production build, 2026-12-11), a
// visible stop in the film. The work now runs in short steps while the cruise plays.
describe('descent ground texture, prepared ahead', () => {
  // Counted, not timed (a timed bound failed under the full parallel suite): 32 rows of 1024 px per
  // noise or packing step, 25 craters per stamping step. The Moon: 9 noise octaves x 32 + 900 / 25
  // crater steps + 32 packing steps.
  it('splits the work into steps a frame can afford', () => {
    const it = groundTextureSteps('moon');
    let steps = 0;
    while (!it.next().done) steps++;
    expect(steps).toBeGreaterThanOrEqual(9 * 32 + 900 / 25 + 32 - 1);
  });

  it('hands the descent the same bytes it would have computed itself', async () => {
    const reference = drain(groundTextureSteps('mars'));
    await prepareGroundTexture('mars');
    expect(sameBytes(groundTextureBytes('mars'), reference)).toBe(true);
  });

  it('finishes the same bytes when the descent opens before the preparation is done', async () => {
    const reference = drain(groundTextureSteps('venus'));
    const done = prepareGroundTexture('venus');
    expect(sameBytes(groundTextureBytes('venus'), reference)).toBe(true);
    await done;
    expect(sameBytes(groundTextureBytes('venus'), reference)).toBe(true);
  });
});

// The idle slices did not finish before Apollo 11's descent on a phone profile, and the descent
// computed the rest in one blocked frame (566 ms, 2026-12-14): where a browser has workers, the
// bytes now come from one. The stub runs the worker's own code path (groundTextureSteps).
describe('descent ground texture, from a worker', () => {
  class StubWorker {
    static made = 0;
    static fail = false;
    terminated = false;
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      StubWorker.made++;
    }
    postMessage(msg: { body: 'titan' | 'earth' }) {
      setTimeout(() => {
        if (StubWorker.fail) this.onerror?.();
        else
          this.onmessage?.({
            data: { body: msg.body, bytes: drain(groundTextureSteps(msg.body)) },
          });
      }, 0);
    }
    terminate() {
      this.terminated = true;
    }
  }
  afterEach(() => vi.unstubAllGlobals());

  it('takes the bytes the worker computed, one worker per body', async () => {
    vi.stubGlobal('Worker', StubWorker);
    StubWorker.made = 0;
    const reference = drain(groundTextureSteps('titan'));
    const a = prepareGroundTexture('titan');
    expect(prepareGroundTexture('titan')).toBe(a);
    await a;
    expect(StubWorker.made).toBe(1);
    expect(sameBytes(groundTextureBytes('titan'), reference)).toBe(true);
  });

  it('falls back to the idle slices when the worker fails', async () => {
    vi.stubGlobal('Worker', StubWorker);
    StubWorker.fail = true;
    const reference = drain(groundTextureSteps('earth'));
    await prepareGroundTexture('earth');
    StubWorker.fail = false;
    expect(sameBytes(groundTextureBytes('earth'), reference)).toBe(true);
  });
});

describe('lunar-Lambert ground (W8 shot 4)', () => {
  it("still finds three's Lambert line to replace (guards a three upgrade)", () => {
    expect(lunarLambertApplies()).toBe(true);
  });

  it('replaces the direct term in the compiled shader and keys the program apart', () => {
    const mat = new THREE.MeshStandardMaterial();
    applyLunarLambert(mat);
    const sh = {
      fragmentShader: '#include <lights_physical_pars_fragment>',
      vertexShader: '',
      uniforms: {},
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
    expect(sh.fragmentShader).toContain('2.0 * dotNL / (dotNL +');
    expect(sh.fragmentShader).not.toContain('vec3 irradiance = dotNL * directLight.color;');
    expect(mat.customProgramCacheKey()).toContain('lunar-lambert');
  });
});

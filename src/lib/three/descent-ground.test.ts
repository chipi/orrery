import { describe, it, expect } from 'vitest';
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

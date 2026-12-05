import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { applyLunarLambert, lunarLambertApplies } from './descent-ground';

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

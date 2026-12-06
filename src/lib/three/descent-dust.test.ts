// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createDustStream, DUST_GRAINS, dustGrainAt } from './descent-dust';

const all = (t: number, airless: boolean) =>
  Array.from({ length: DUST_GRAINS }, (_, i) => dustGrainAt(i, t, airless));

describe('engine dust (W8 G4)', () => {
  it('is a pure function of time (a scrub is exact)', () => {
    expect(dustGrainAt(42, 3.3, true)).toEqual(dustGrainAt(42, 3.3, true));
  });

  it('streams flat on an airless body: under 3 degrees off the ground, far out', () => {
    const g = all(5, true);
    for (const p of g)
      expect(p.y / Math.hypot(p.x, p.z)).toBeLessThan(Math.tan((3 * Math.PI) / 180) + 1e-9);
    expect(Math.max(...g.map((p) => Math.hypot(p.x, p.z)))).toBeGreaterThan(6);
    // It thins away before the ground camera, about 9 craft lengths out.
    for (const p of g) if (Math.hypot(p.x, p.z) >= 8) expect(p.alpha).toBe(0);
  });

  it('billows with air: higher, and not as far', () => {
    const air = all(5, false);
    const vac = all(5, true);
    const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
    const slope = (a: typeof air) => mean(a.map((p) => p.y / Math.hypot(p.x, p.z)));
    expect(slope(air)).toBeGreaterThan(slope(vac) * 5);
    expect(Math.max(...air.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(
      Math.max(...vac.map((p) => Math.hypot(p.x, p.z))),
    );
  });

  it('flows outward: a grain moves away from the engine as it ages', () => {
    const r = (t: number) => {
      const p = dustGrainAt(7, t, true);
      return Math.hypot(p.x, p.z);
    };
    const a = r(10);
    const b = r(10.1);
    // Unless it was reborn in between, it is further out.
    expect(b > a || b < 1).toBe(true);
  });
});

// W8 shot 3: grains alone read as specks from a camera on the surface; on an airless body the
// stream also lays a streaked sheet over the ground. A grain past the lens is capped in size.
describe('the dust sheet and the grain cap', () => {
  it('lays a flat sheet on an airless body, shown while the engine blows', () => {
    const moon = createDustStream(0x9a968e, 1, true);
    const sheet = moon.sheet!;
    expect(sheet).not.toBeNull();
    const box = new THREE.Box3().setFromObject(sheet);
    expect(box.max.y - box.min.y).toBeLessThan(1e-6);
    expect(box.min.y).toBeGreaterThan(0);
    moon.update(1, 0, 1);
    expect(sheet.visible).toBe(false);
    moon.update(1, 0.6, 1);
    expect(sheet.visible).toBe(true);
    expect((sheet.material as THREE.ShaderMaterial).uniforms.uK.value).toBeGreaterThan(0);
  });

  it('raises a curtain with air instead, growing as the engine nears the ground (W8-S23a)', () => {
    const mars = createDustStream(0xa0583a, 1, false);
    const curtain = mars.sheet!;
    expect(curtain).not.toBeNull();
    mars.update(1, 0, 1);
    expect(curtain.visible).toBe(false);
    mars.update(1, 0.3, 1);
    const far = curtain.scale.x;
    const box = new THREE.Box3().setFromObject(curtain);
    expect(box.max.y - box.min.y).toBeGreaterThan(0.1);
    mars.update(1, 1, 1);
    expect(curtain.visible).toBe(true);
    expect(curtain.scale.x).toBeGreaterThan(far);
    // it stays low: under the craft's own length, so it does not veil the lander's deck
    expect(curtain.scale.y).toBeLessThan(1);
  });

  it('caps a grain near the lens at a few tens of pixels', () => {
    const { points } = createDustStream(0x9a968e, 1, true);
    const shader = {
      vertexShader: 'gl_PointSize = size;\n#include <logdepthbuf_vertex>',
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    (points.material as THREE.PointsMaterial).onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.vertexShader).toMatch(/gl_PointSize = min\(gl_PointSize, \d+\.\d\)/);
  });
});

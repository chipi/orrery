import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createAaComposer } from './aa-composer';

const renderer = (w: number, h: number, ratio: number) => ({
  getSize: (v: THREE.Vector2) => v.set(w, h),
  getPixelRatio: () => ratio,
});

describe('createAaComposer', () => {
  it('multisamples both buffers at the renderer size and pixel ratio', () => {
    const c = createAaComposer(renderer(1440, 900, 2), 4);
    expect(c.renderTarget1.samples).toBe(4);
    expect(c.renderTarget2.samples).toBe(4);
    expect(c.renderTarget1.width).toBe(2880);
    expect(c.renderTarget1.height).toBe(1800);
    expect(c.renderTarget1.texture.type).toBe(THREE.HalfFloatType);
  });

  it('follows a later pixel ratio and size like the plain composer', () => {
    const c = createAaComposer(renderer(400, 300, 1), 2);
    c.setPixelRatio(2.5);
    c.setSize(390, 844);
    expect(c.renderTarget1.width).toBe(975);
    expect(c.renderTarget1.height).toBe(2110);
    expect(c.renderTarget1.samples).toBe(2);
  });

  it('samples 0 is the plain composer target', () => {
    expect(createAaComposer(renderer(10, 10, 1), 0).renderTarget1.samples).toBe(0);
  });
});

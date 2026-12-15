import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof THREE>();
  class PMREMGenerator {
    fromScene() {
      return { texture: new actual.Texture() };
    }
    dispose() {}
  }
  return { ...actual, PMREMGenerator };
});

const { heroEnvironment } = await import('./hero-materials');

describe('heroEnvironment', () => {
  it('makes one environment per renderer: a render target lives in the context that drew it', () => {
    const cruise = {} as THREE.WebGLRenderer;
    const act = {} as THREE.WebGLRenderer;
    const first = heroEnvironment(cruise);
    expect(heroEnvironment(cruise)).toBe(first);
    expect(heroEnvironment(act)).not.toBe(first);
  });
});

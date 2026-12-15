import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMoonPassView } from './fly-moon-pass-view';

describe('the moon-pass view', () => {
  it('marks its materials for a new program only when a map comes or goes, not every frame', () => {
    const view = createMoonPassView();
    let scene: THREE.Scene | null = null;
    const renderer = {
      render: (s: THREE.Scene) => (scene = s),
    } as unknown as THREE.WebGLRenderer;
    const shot = { planet: null, moon: 'vesta' as const, plunge: false };
    view.render(renderer, 1, 0.1, shot);
    const materials = new Set<THREE.Material>();
    scene!.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m && !Array.isArray(m)) materials.add(m);
    });
    const versions = () => [...materials].map((m) => m.version);
    const first = versions();
    view.render(renderer, 1, 0.2, shot);
    view.render(renderer, 1, 0.3, shot);
    expect(versions()).toEqual(first);
  });
});

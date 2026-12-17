import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

// No DOM here to load images into: a loaded texture is a bare Texture.
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof THREE>();
  class TextureLoader {
    load() {
      return new actual.Texture();
    }
  }
  return { ...actual, TextureLoader };
});

const { createMoonPassView, PLUNGE_AT_F } = await import('./fly-moon-pass-view');

type Shot = Parameters<ReturnType<typeof createMoonPassView>['render']>[3];

function setup() {
  const view = createMoonPassView();
  let scene: THREE.Scene | null = null;
  const renderer = { render: (s: THREE.Scene) => (scene = s) } as unknown as THREE.WebGLRenderer;
  const draw = (f: number, shot: Shot) => {
    view.render(renderer, 1.5, f, shot);
    return scene!;
  };
  const meshes = (s: THREE.Scene) =>
    s.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
  return { view, draw, meshes };
}

describe('the moon-pass view', () => {
  it('marks its materials for a new program only when a map comes or goes, not every frame', () => {
    const { draw } = setup();
    const shot = { planet: null, moon: 'vesta' as const, plunge: false };
    const scene = draw(0.1, shot);
    const materials = new Set<THREE.Material>();
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m && !Array.isArray(m)) materials.add(m);
    });
    const versions = () => [...materials].map((m) => m.version);
    const first = versions();
    draw(0.2, shot);
    draw(0.3, shot);
    expect(versions()).toEqual(first);
  });

  it('a moon pass shows the moon, textured, before its planet; Phoebe is drawn untextured', () => {
    const { draw, meshes } = setup();
    const [planet, moon] = meshes(draw(0.5, { planet: 'saturn', moon: 'titan', plunge: false }));
    expect(planet.visible && moon.visible).toBe(true);
    expect((moon.material as THREE.MeshStandardMaterial).map).not.toBeNull();
    expect(moon.position.z).toBeGreaterThan(planet.position.z);
    draw(0.5, { planet: 'saturn', moon: 'phoebe', plunge: false });
    expect((moon.material as THREE.MeshStandardMaterial).map).toBeNull();
  });

  it('a planet pass hides the moon; a plunge loses the craft in a burn-up at its moment', () => {
    const { view, draw, meshes } = setup();
    view.setCraft(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1)));
    const [, moon] = meshes(draw(0.5, { planet: 'jupiter', moon: null, plunge: false }));
    expect(moon.visible).toBe(false);
    const glow = (s: THREE.Scene) =>
      s.children.find((o): o is THREE.Sprite => o instanceof THREE.Sprite)!;
    const craft = (s: THREE.Scene) => s.children.find((o) => o.type === 'Group')!;
    const before = draw(PLUNGE_AT_F - 0.1, { planet: 'jupiter', moon: null, plunge: true });
    expect(craft(before).visible).toBe(true);
    expect(glow(before).visible).toBe(false);
    const after = draw(PLUNGE_AT_F + 0.01, { planet: 'jupiter', moon: null, plunge: true });
    expect(craft(after).visible).toBe(false);
    expect(glow(after).visible).toBe(true);
  });

  it('keeps one copy of the craft, scaled to the scene, and swaps it only for another model', () => {
    const { view, draw } = setup();
    const model = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 2));
    view.setCraft(model);
    view.setCraft(model);
    const holder = draw(0.2, { planet: 'jupiter', moon: null, plunge: false }).children.find(
      (o) => o.type === 'Group',
    )!;
    expect(holder.children).toHaveLength(1);
    const size = new THREE.Box3().setFromObject(holder.children[0]).getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(0.45, 2);
    view.setCraft(null);
    expect(holder.children).toHaveLength(0);
  });
});

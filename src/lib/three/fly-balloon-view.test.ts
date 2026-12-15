import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BALLOON_TERMINATOR_F, createBalloonView } from './fly-balloon-view';

describe("Vega 1's balloon view", () => {
  const view = createBalloonView();
  const renderer = { render: () => undefined } as unknown as THREE.WebGLRenderer;
  const sun = () =>
    view.scene.children.find(
      (o): o is THREE.DirectionalLight => o instanceof THREE.DirectionalLight,
    )!;
  const sky = () => (view.scene.background as THREE.Color).getHex();

  it('is dark until the terminator, then the Sun climbs and the sky lightens', () => {
    view.render(renderer, 1.5, 0);
    expect(sun().intensity).toBe(0);
    const night = sky();
    view.render(renderer, 1.5, BALLOON_TERMINATOR_F - 0.05);
    expect(sun().intensity).toBe(0);
    view.render(renderer, 1.5, 1);
    expect(sun().intensity).toBeCloseTo(2.2, 5);
    expect(sun().position.y).toBeGreaterThan(30);
    expect(sky()).not.toBe(night);
    expect(view.scene.fog!.color.getHex()).toBe(sky());
  });

  it('draws with the camera at the frame aspect, the scene and camera it exposes for the warm-up', () => {
    let drawn: [THREE.Scene, THREE.Camera] | null = null;
    const r = {
      render: (s: THREE.Scene, c: THREE.Camera) => (drawn = [s, c]),
    } as unknown as THREE.WebGLRenderer;
    view.render(r, 0.5, 0.4);
    expect(drawn).toEqual([view.scene, view.camera]);
    expect(view.camera.aspect).toBe(0.5);
  });
});

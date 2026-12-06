// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildLaunchGround } from './launch-ground';

// W8-S10 (operator: the pad's slab "reads green", the liftoff fire hardly shows): the photo lay
// 20 m above the ground, a transparent sheet over the pad's slab, the launcher's deck, the base of
// the vehicle and its jets, tinting all of it green. It lies under the lowest slab now (0.016 of
// the vehicle: 0.4 m for a 25 m Redstone, launch-pads.ts).
describe('the ground photo lies under the pad', () => {
  it('sits below the thinnest pad slab', () => {
    const g = buildLaunchGround({ textureUrl: 'x.jpg', halfExtentKm: 33 });
    let top = -Infinity;
    g.group.traverse((o) => {
      if (o instanceof THREE.Mesh) top = Math.max(top, o.position.y);
    });
    expect(top).toBeLessThan(0.016 * 0.025);
    g.dispose();
  });
});

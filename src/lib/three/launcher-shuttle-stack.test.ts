// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildShuttleStack } from './launcher-shuttle-stack';
import { buildOrbiterFlying } from './showcase/winged';
import type { LauncherModel } from './launcher-models';

const build = (): LauncherModel =>
  buildShuttleStack(56, undefined, (variant, silts) => buildOrbiterFlying(variant, silts), null);

/** The meshes the renderer would draw: visible all the way up. */
function drawn(o: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const walk = (x: THREE.Object3D) => {
    if (!x.visible) return;
    if ((x as THREE.Mesh).isMesh) out.push(x as THREE.Mesh);
    for (const c of x.children) walk(c);
  };
  walk(o);
  return out;
}

const box = (o: THREE.Object3D) => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o, true);
};

describe('buildShuttleStack settle', () => {
  it('draws the tank, each booster and the orbiter in far fewer meshes', () => {
    const m = build();
    const before = drawn(m.root).length;
    m.settle!();
    const after = drawn(m.root).length;
    expect(after).toBeLessThan(before / 3);
  });

  it('keeps each moving part where it was and still its own group', () => {
    const m = build();
    const parts = [m.booster, m.upperStage, ...m.strapOns!.children];
    const boxes = parts.map(box);
    m.settle!();
    parts.forEach((p, i) => {
      expect(p.parent).not.toBeNull();
      const b = box(p);
      expect(b.min.distanceTo(boxes[i].min)).toBeLessThan(1e-6 * 56);
      expect(b.max.distanceTo(boxes[i].max)).toBeLessThan(1e-6 * 56);
    });
  });

  it('leaves the stowed gear hidden and the plume anchor in place', () => {
    const m = build();
    m.settle!();
    m.root.updateMatrixWorld(true);
    const gear = m.upperStage.getObjectByName('landing-gear')!;
    expect(gear).toBeDefined();
    for (const leg of gear.children) {
      expect(drawn(leg)).toHaveLength(0);
    }
    expect(m.upperPlumeAnchor.parent).not.toBeNull();
  });
});

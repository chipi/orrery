// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SHOWCASE, buildIxv } from './esa-earth-observers';

const size = (g: THREE.Object3D): THREE.Vector3 =>
  new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());

/** The scale `finish` applied: 1 when the parts were modelled at the stated size. */
const fit = (g: THREE.Group): number => g.children[0].scale.x;

// [x, y, z] extents in metres the sources give; see docs/research/sources/2026-12-03-esa-craft-models-sourced.md.
const EXTENTS: Record<string, [number, number, number]> = {
  'lisa-pathfinder': [2.1, 2.9, 2.1],
  ixv: [2.2, 1.5, 5.0],
  aeolus: [9.0, 3.6, 4.3],
  'sentinel-1c': [10.4, 2.9, 12.3],
  biomass: [12.0, 13.2, 6.0],
};

describe('ESA Earth-observer showcase models', () => {
  for (const [id, want] of Object.entries(EXTENTS)) {
    it(`${id}: stands on y = 0 at the sourced size, unscaled by the fit`, () => {
      const m = SHOWCASE[id];
      // IXV's showcase model stands on its tail; /fly's builder lies on its belly (tested below).
      const g = id === 'ixv' ? buildIxv() : m.build();
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y).toBeCloseTo(0, 6);
      if (id !== 'ixv') expect(size(g).y).toBeCloseTo(m.heightM, 6);
      expect(fit(g), id).toBeGreaterThan(0.97);
      expect(fit(g), id).toBeLessThan(1.03);
      const s = size(g);
      // the stated extent is the bus or body; wings and booms only add, never shrink it
      expect(s.x).toBeGreaterThan(want[0] * 0.85);
      expect(s.z).toBeGreaterThan(want[2] * 0.85);
      expect(m.refs.length).toBeGreaterThan(0);
    });
  }

  it('ixv: the showcase model stands nose up at the fleet length, base on y = 0, and lies down on the runway', () => {
    const m = SHOWCASE.ixv;
    const g = m.build();
    const box = new THREE.Box3().setFromObject(g);
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(Math.abs(size(g).y - m.heightM) / m.heightM).toBeLessThan(0.01);
    expect(m.pose).toEqual({ kind: 'runway', top: '-z' });
  });

  it('keeps every solar wing tagged so a launch can stow it', () => {
    for (const id of Object.keys(EXTENTS).filter((i) => i !== 'ixv')) {
      let wings = 0;
      SHOWCASE[id].build().traverse((o) => void (o.userData.solarArray && wings++));
      expect(wings, id).toBeGreaterThan(0);
    }
  });
});

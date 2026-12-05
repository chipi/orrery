// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildSkylabPage,
  buildSkylabStation,
  skylabPageLayout,
  SKYLAB_MODULE_IDS,
  SKYLAB_PAGE_UNIT_M,
} from './skylab-station';

const moduleBox = (root: THREE.Object3D, id: string) => {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.moduleId === id) b.expandByObject(o);
  });
  return b;
};

describe('buildSkylabStation — the showcase model, tagged by module', () => {
  it('tags every module, each pickable, stacked up the cluster in order', () => {
    const g = buildSkylabStation();
    const mids = SKYLAB_MODULE_IDS.filter((id) => id !== 'telescope-mount').map((id) => {
      const b = moduleBox(g, id);
      expect(b.isEmpty(), id).toBe(false);
      return (b.min.y + b.max.y) / 2;
    });
    expect(mids).toEqual([...mids].sort((a, b) => a - b));
    let untagged = 0;
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.moduleId) untagged++;
    });
    expect(untagged).toBe(0);
  });

  it('swings the telescope mount out on the sun side (+z) of the airlock module', () => {
    const g = buildSkylabStation();
    const atm = moduleBox(g, 'telescope-mount');
    const am = moduleBox(g, 'airlock-module');
    expect(atm.getCenter(new THREE.Vector3()).z).toBeGreaterThan(am.max.z);
  });

  it('docks the CSM nose-down on the axial port, beyond the docking adapter', () => {
    const g = buildSkylabStation({ visitors: true });
    const csm = moduleBox(g, 'apollo-csm');
    expect(csm.isEmpty()).toBe(false);
    expect(csm.min.y).toBeGreaterThan(moduleBox(g, 'docking-adapter').max.y - 0.5);
    expect(csm.getSize(new THREE.Vector3()).y).toBeGreaterThan(9);
  });
});

describe('the /skylab page form', () => {
  it('lies along +x, about centred, the CSM forward', () => {
    const page = buildSkylabPage();
    const all = new THREE.Box3().setFromObject(page);
    expect(Math.abs(all.min.x + all.max.x)).toBeLessThan(0.6);
    const csm = moduleBox(page, 'apollo-csm');
    expect(csm.min.x).toBeGreaterThan(moduleBox(page, 'orbital-workshop').max.x);
  });

  it('draws the blueprint where the model is: each module centre within a unit of the mesh', () => {
    const page = buildSkylabPage();
    for (const it of skylabPageLayout()) {
      if (it.kind === 'solar') continue;
      const c = moduleBox(page, it.id).getCenter(new THREE.Vector3());
      expect(Math.abs(c.x - it.x), `${it.id} x`).toBeLessThan(1);
      expect(Math.abs(c.z - it.z), `${it.id} z`).toBeLessThan(1);
    }
    expect(SKYLAB_PAGE_UNIT_M).toBeGreaterThan(4);
  });

  it('keeps the page under the 200 draw-call budget (ADR-099)', () => {
    let n = 0;
    buildSkylabPage().traverse((o) => {
      if ((o as THREE.Mesh).isMesh) n++;
    });
    expect(n).toBeLessThan(200);
  });
});

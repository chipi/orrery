// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildSalyut7,
  buildSalyut7Page,
  salyut7PageLayout,
  KOSMOS1686_LEN_M,
  SALYUT7_AFT_X,
  SALYUT7_LEN_M,
  SALYUT7_PAGE_UNIT_M,
} from './salyut7-station';

const moduleBox = (root: THREE.Object3D, id: string) => {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.moduleId === id) b.expandByObject(o);
  });
  return b;
};

const meshes = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n++;
  });
  return n;
};

describe('buildSalyut7 — the station as of a date', () => {
  it('is the lone station with both ports free for Soyuz T-13 (8 June 1985)', () => {
    const g = buildSalyut7({ date: '1985-06-08' });
    expect(moduleBox(g, 'kosmos-1686').isEmpty()).toBe(true);
    expect(g.userData.ports['salyut-forward']).toBeDefined();
    expect(g.userData.ports['salyut-aft']).toBeDefined();
    const b = moduleBox(g, 'salyut-7');
    expect(b.max.x - b.min.x).toBeGreaterThan(SALYUT7_LEN_M - 0.05);
    expect(b.max.x - b.min.x).toBeLessThan(SALYUT7_LEN_M + 0.05);
    expect(b.max.y - b.min.y).toBeLessThan(4.6);
  });

  it('has Kosmos 1686 on the forward port from 2 October 1985, leaving the aft port free', () => {
    const g = buildSalyut7({ date: '1986-05-06' });
    const k = moduleBox(g, 'kosmos-1686');
    expect(k.min.x).toBeGreaterThan(-0.1);
    expect(k.max.x - k.min.x).toBeGreaterThan(KOSMOS1686_LEN_M - 0.2);
    expect(g.userData.ports['salyut-forward']).toBeUndefined();
    expect(g.userData.dockingPort).toBe(g.userData.aftPort);
  });

  it('spans its three arrays 17 m across, one on top, wider once the EVAs extended them', () => {
    const span = (date: string) => {
      const g = buildSalyut7({ date });
      g.updateMatrixWorld(true);
      const b = new THREE.Box3();
      for (const o of g.children)
        if (o.userData.tracksSun && o.userData.animModuleId === 'salyut-7') b.expandByObject(o);
      return b;
    };
    const lone = span('1982-05-01');
    expect(lone.max.z - lone.min.z).toBeGreaterThan(16.5);
    expect(lone.max.z - lone.min.z).toBeLessThan(17.5);
    expect(lone.max.y).toBeGreaterThan(8);
    const extended = span('1985-08-02');
    expect(extended.max.x - extended.min.x).toBeGreaterThan(lone.max.x - lone.min.x + 1);
  });

  it('docks Soyuz T-14 nose-in on the aft port', () => {
    const g = buildSalyut7({ visitors: true });
    const s = moduleBox(g, 'soyuz-t');
    expect(s.isEmpty()).toBe(false);
    expect(s.max.x).toBeLessThan(SALYUT7_AFT_X + 0.6);
    expect(s.max.x - s.min.x).toBeGreaterThan(6);
  });
});

describe('the /salyut-7 page form', () => {
  it('lies along +x, about centred, Kosmos 1686 forward and Soyuz T-14 aft', () => {
    const page = buildSalyut7Page();
    const all = new THREE.Box3().setFromObject(page);
    expect(Math.abs(all.min.x + all.max.x)).toBeLessThan(0.6);
    expect(moduleBox(page, 'kosmos-1686').min.x).toBeGreaterThan(
      moduleBox(page, 'salyut-7').max.x - 0.2,
    );
    expect(moduleBox(page, 'soyuz-t').max.x).toBeLessThan(moduleBox(page, 'salyut-7').min.x + 0.2);
  });

  it('draws the blueprint where the model is: each part centre within a unit of the mesh', () => {
    const page = buildSalyut7Page();
    for (const it of salyut7PageLayout()) {
      if (it.kind === 'solar') continue;
      const c = moduleBox(page, it.id).getCenter(new THREE.Vector3());
      expect(Math.abs(c.x - it.x), `${it.id} x`).toBeLessThan(1);
      expect(Math.abs(c.z - it.z), `${it.id} z`).toBeLessThan(1);
    }
    expect(SALYUT7_PAGE_UNIT_M).toBeGreaterThan(4);
  });

  it('keeps the page under the 200 draw-call budget (ADR-099)', () => {
    expect(meshes(buildSalyut7Page())).toBeLessThan(200);
  });
});

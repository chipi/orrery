// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { isArStation, loadArStation } from './ar-station-model';
import { buildArSceneContent } from './ar-scene';

describe('AR station models, loaded on demand', () => {
  it('tells the station types from the globes', () => {
    expect(['iss', 'tiangong', 'mir', 'skylab', 'salyut-7'].every(isArStation)).toBe(true);
    expect(['earth', 'moon', 'mars', 'explore'].some(isArStation)).toBe(false);
  });

  for (const type of ['iss', 'tiangong', 'mir', 'skylab', 'salyut-7'] as const) {
    it(`${type}: the model loads and the tabletop scene fits it`, async () => {
      const station = await loadArStation(type);
      const ids = new Set<string>();
      station.traverse((o) => {
        if (o.userData.moduleId) ids.add(o.userData.moduleId as string);
      });
      expect(ids.size).toBeGreaterThan(2);
      const g = buildArSceneContent(type, { station });
      expect(g.getObjectByName(type)).toBe(station);
      const size = new THREE.Box3().setFromObject(station).getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.y, size.z)).toBeLessThan(1);
    });
  }

  it('a station scene without its model fails loudly', () => {
    expect(() => buildArSceneContent('mir')).toThrow(/not loaded/);
  });
});

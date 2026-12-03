// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildOrbitCraft } from './orbit-craft';
import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';

describe('buildOrbitCraft', () => {
  it('draws a satellite with no model as the generic payload, never a Mercury capsule', () => {
    for (const id of ['aeolus', 'sentinel-1c', 'biomass']) {
      const coast = getEarthOrbitCoast(id)!;
      expect(coast.satellite, id).toBe(true);
      expect(buildOrbitCraft(coast).userData.orbitCraft, id).toBe('generic-payload');
    }
  });

  it('still draws a crewed coast as its capsule', () => {
    const g = buildOrbitCraft(getEarthOrbitCoast('friendship-7')!);
    expect(g.userData.orbitCraft).toBeUndefined();
    expect(g.children.length).toBeGreaterThan(0);
  });
});

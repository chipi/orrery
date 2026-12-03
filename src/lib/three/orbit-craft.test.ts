// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildOrbitCraft } from './orbit-craft';
import { preloadFlyCraft } from './fly-craft';
import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';

describe('buildOrbitCraft', () => {
  it('draws the ESA satellites as their own models, not the generic payload', async () => {
    for (const id of ['aeolus', 'sentinel-1c', 'biomass']) {
      const coast = getEarthOrbitCoast(id)!;
      expect(coast.satellite, id).toBe(true);
      expect(await preloadFlyCraft(id), id).toBe(true);
      const g = buildOrbitCraft(coast);
      expect(g.userData.orbitCraft, id).toBeUndefined();
      expect(g.children.length, id).toBeGreaterThan(0);
    }
  });

  it('still draws a satellite with no model as the generic payload, never a Mercury capsule', () => {
    const coast = { missionId: 'no-such-satellite', capsuleId: 'mercury', satellite: true };
    expect(buildOrbitCraft(coast).userData.orbitCraft).toBe('generic-payload');
  });

  it('still draws a crewed coast as its capsule', () => {
    const g = buildOrbitCraft(getEarthOrbitCoast('friendship-7')!);
    expect(g.userData.orbitCraft).toBeUndefined();
    expect(g.children.length).toBeGreaterThan(0);
  });
});

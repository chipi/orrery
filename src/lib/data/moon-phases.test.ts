import { describe, expect, it } from 'vitest';
import { ensureMoonPhases } from './moon-phases';
import { moonOrbitalLongitude, moonPhasesLoaded } from '$lib/physics/ephemeris/moon-phases';

describe('ensureMoonPhases', () => {
  it('loads the fit table once, and the moons then have their longitudes', async () => {
    expect(moonPhasesLoaded()).toBe(false);
    const first = ensureMoonPhases();
    expect(ensureMoonPhases()).toBe(first);
    await first;
    expect(moonPhasesLoaded()).toBe(true);
    expect(moonOrbitalLongitude('titan', 2451545)).not.toBeNull();
    await expect(ensureMoonPhases()).resolves.toBeUndefined();
  });
});

import { describe, expect, it, vi } from 'vitest';

// The test setup sets the table from disk; a fresh module instance shows the state before that.
describe('horizons-orbits before the table is set', () => {
  it('says it is not loaded and refuses to place a body', async () => {
    vi.resetModules();
    const fresh = await import('./horizons-orbits');
    expect(fresh.horizonsOrbitsLoaded()).toBe(false);
    expect(() => fresh.horizonsPosition('pluto', 2451544.5)).toThrow(/not loaded/);
    expect(() => fresh.hasHorizonsOrbit('pluto')).toThrow(/not loaded/);
  });
});

describe('horizons-orbits from the repo file', () => {
  it('places Pluto, and a moon takes its primary orbit', async () => {
    vi.resetModules();
    const h = await import('./horizons-orbits');
    const { loadHorizonsOrbitsFromDisk } = await import('./horizons-orbits-disk');
    loadHorizonsOrbitsFromDisk();
    loadHorizonsOrbitsFromDisk(); // second call is a no-op
    expect(h.horizonsOrbitsLoaded()).toBe(true);
    expect(h.hasHorizonsOrbit('pluto')).toBe(true);
    expect(h.hasHorizonsOrbit('no-such-body')).toBe(false);
    const p = h.horizonsPosition('pluto', 2451544.5);
    expect(Math.hypot(p.x, p.y, p.z)).toBeGreaterThan(29);
    expect(Math.hypot(p.x, p.y, p.z)).toBeLessThan(50);
  });
});

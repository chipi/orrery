import { describe, it, expect } from 'vitest';
import { DUST_GRAINS, dustGrainAt } from './descent-dust';

const all = (t: number, airless: boolean) =>
  Array.from({ length: DUST_GRAINS }, (_, i) => dustGrainAt(i, t, airless));

describe('engine dust (W8 G4)', () => {
  it('is a pure function of time (a scrub is exact)', () => {
    expect(dustGrainAt(42, 3.3, true)).toEqual(dustGrainAt(42, 3.3, true));
  });

  it('streams flat on an airless body: under 3 degrees off the ground, far out', () => {
    const g = all(5, true);
    for (const p of g)
      expect(p.y / Math.hypot(p.x, p.z)).toBeLessThan(Math.tan((3 * Math.PI) / 180) + 1e-9);
    expect(Math.max(...g.map((p) => Math.hypot(p.x, p.z)))).toBeGreaterThan(6);
    // It thins away before the ground camera, about 9 craft lengths out.
    for (const p of g) if (Math.hypot(p.x, p.z) >= 8) expect(p.alpha).toBe(0);
  });

  it('billows with air: higher, and not as far', () => {
    const air = all(5, false);
    const vac = all(5, true);
    const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
    const slope = (a: typeof air) => mean(a.map((p) => p.y / Math.hypot(p.x, p.z)));
    expect(slope(air)).toBeGreaterThan(slope(vac) * 5);
    expect(Math.max(...air.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(
      Math.max(...vac.map((p) => Math.hypot(p.x, p.z))),
    );
  });

  it('flows outward: a grain moves away from the engine as it ages', () => {
    const r = (t: number) => {
      const p = dustGrainAt(7, t, true);
      return Math.hypot(p.x, p.z);
    };
    const a = r(10);
    const b = r(10.1);
    // Unless it was reborn in between, it is further out.
    expect(b > a || b < 1).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { bodyHelio, bodyHelioVel } from './helio-state';
import { DESTINATIONS, EARTH_ORBIT, MU_SUN } from './lambert-grid.constants';

const len = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);

describe('bodyHelioVel (3D, AU/yr)', () => {
  it('Earth: vis-viva speed and prograde motion on its eccentric orbit', () => {
    for (const day of [0, 91, 183, 274]) {
      const r = bodyHelio(day, EARTH_ORBIT);
      const v = bodyHelioVel(day, EARTH_ORBIT);
      expect(len(v)).toBeCloseTo(Math.sqrt(MU_SUN * (2 / len(r) - 1 / EARTH_ORBIT.a)), 3);
      expect(r.x * v.y - r.y * v.x).toBeGreaterThan(0);
    }
  });

  it('Mars has a radial velocity (≈2 km/s at most) that a tangential model drops', () => {
    let maxRadialKms = 0;
    for (let day = 0; day < 687; day += 3) {
      const r = bodyHelio(day, DESTINATIONS.mars);
      const v = bodyHelioVel(day, DESTINATIONS.mars);
      const vr = (r.x * v.x + r.y * v.y + r.z * v.z) / len(r);
      maxRadialKms = Math.max(maxRadialKms, Math.abs(vr) * 4.7404);
    }
    expect(maxRadialKms).toBeGreaterThan(1.9);
    expect(maxRadialKms).toBeLessThan(2.3);
  });

  it('Mars leaves the ecliptic (its 1.85° tilt): up to about 0.05 AU above or below', () => {
    let maxZ = 0;
    for (let day = 0; day < 687; day += 3)
      maxZ = Math.max(maxZ, Math.abs(bodyHelio(day, DESTINATIONS.mars).z));
    expect(maxZ).toBeGreaterThan(0.04);
    expect(maxZ).toBeLessThan(0.06);
  });
});

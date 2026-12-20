import { describe, expect, it } from 'vitest';
import { bodyHelioVelXY, bodyHelioXY } from './helio-state';
import { DESTINATIONS, EARTH_ORBIT, MU_SUN } from './lambert-grid.constants';

describe('bodyHelioVelXY', () => {
  it('Earth: vis-viva speed and prograde motion on its eccentric orbit', () => {
    for (const day of [0, 91, 183, 274]) {
      const [x, y] = bodyHelioXY(day, EARTH_ORBIT);
      const [vx, vy] = bodyHelioVelXY(day, EARTH_ORBIT);
      const r = Math.hypot(x, y);
      expect(Math.hypot(vx, vy)).toBeCloseTo(Math.sqrt(MU_SUN * (2 / r - 1 / EARTH_ORBIT.a)), 3);
      expect(x * vy - y * vx).toBeGreaterThan(0);
    }
  });

  it('Mars has a radial velocity (≈2 km/s at most) that a tangential model drops', () => {
    let maxRadialKms = 0;
    for (let day = 0; day < 687; day += 3) {
      const [x, y] = bodyHelioXY(day, DESTINATIONS.mars);
      const [vx, vy] = bodyHelioVelXY(day, DESTINATIONS.mars);
      const vr = (x * vx + y * vy) / Math.hypot(x, y);
      maxRadialKms = Math.max(maxRadialKms, Math.abs(vr) * 4.7404);
    }
    expect(maxRadialKms).toBeGreaterThan(1.9);
    expect(maxRadialKms).toBeLessThan(2.3);
  });
});

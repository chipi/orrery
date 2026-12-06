import { describe, it, expect } from 'vitest';
import {
  EARTHRISE_FOV_DEG,
  earthOverLimbDeg,
  earthriseFrame,
  earthriseSpeed,
  findEarthriseMet,
  inEarthrise,
  type P3,
} from './earthrise-shot';
import { R_MOON_KM } from './cislunar-geometry';

// The Moon 384,400 km out on +x; a 110 km circular orbit in the plane holding Earth.
const MOON: P3 = { x: 384_400, y: 0, z: 0 };
const R = R_MOON_KM + 110;
const PERIOD_D = 2 / 24;
const craftAt = (met: number): P3 => {
  const a = (met / PERIOD_D) * 2 * Math.PI;
  return { x: MOON.x + R * Math.cos(a), y: 0, z: R * Math.sin(a) };
};

describe('Earthrise (Apollo 8 signature)', () => {
  it('a 250 mm lens on a 56 mm frame is 12.8 degrees', () => {
    expect(EARTHRISE_FOV_DEG).toBeCloseTo(12.8, 1);
  });
  it('Earth is overhead on the near side and hidden on the far side', () => {
    expect(earthOverLimbDeg({ x: MOON.x - R, y: 0, z: 0 }, MOON)).toBeGreaterThan(80);
    expect(earthOverLimbDeg({ x: MOON.x + R, y: 0, z: 0 }, MOON)).toBeLessThan(-60); // -90 plus the horizon dip from 110 km (19.9 deg)
  });
  it('finds the rise nearest the asked time, where Earth crosses the limb going up', () => {
    const rise = findEarthriseMet(craftAt, () => MOON, 0.3);
    expect(rise).not.toBeNull();
    expect(Math.abs(rise! - 0.3)).toBeLessThan(PERIOD_D);
    expect(earthOverLimbDeg(craftAt(rise! - 0.002), MOON)).toBeLessThan(0);
    expect(earthOverLimbDeg(craftAt(rise! + 0.002), MOON)).toBeGreaterThan(0);
  });
  it('no craft in orbit, no rise', () => {
    expect(
      findEarthriseMet(
        () => null,
        () => MOON,
        0.3,
      ),
    ).toBeNull();
  });
  it('the clock slows to the shot through the window and is the user rate far from it', () => {
    expect(inEarthrise(1, 1)).toBe(true);
    expect(inEarthrise(1.2, 1)).toBe(false);
    expect(earthriseSpeed(1, 1, 7)).toBeLessThan(0.002);
    expect(earthriseSpeed(1.5, 1, 7)).toBeCloseTo(7, 6);
    const mid = earthriseSpeed(1 - 0.001 - 0.006, 1, 7);
    expect(mid).toBeGreaterThan(0.002);
    expect(mid).toBeLessThan(7);
  });
  it("levels the horizon in the lower quarter on Earth's bearing", () => {
    const c = craftAt(0.3);
    const fr = earthriseFrame(c, MOON);
    const dir = { x: fr.look.x - c.x, y: fr.look.y - c.y, z: fr.look.z - c.z };
    const n = Math.hypot(dir.x, dir.y, dir.z);
    const elev =
      (Math.asin((dir.x * fr.up.x + dir.y * fr.up.y + dir.z * fr.up.z) / n) * 180) / Math.PI;
    const dip = (Math.acos(R_MOON_KM / R) * 180) / Math.PI;
    expect(elev).toBeCloseTo(-dip + 3.2, 6);
    // Earth's bearing: the view, Earth and the vertical share one plane.
    const toE = { x: -c.x, y: -c.y, z: -c.z };
    const nrm = {
      x: dir.y * fr.up.z - dir.z * fr.up.y,
      y: dir.z * fr.up.x - dir.x * fr.up.z,
      z: dir.x * fr.up.y - dir.y * fr.up.x,
    };
    expect(
      Math.abs(nrm.x * toE.x + nrm.y * toE.y + nrm.z * toE.z) / Math.hypot(toE.x, toE.y, toE.z),
    ).toBeLessThan(1e-6);
  });
});

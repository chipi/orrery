import { describe, expect, it } from 'vitest';
import { gravityAssist } from './escape';
import { locationModel } from '../util/location';
import { EQUATORIAL_RADIUS_KM } from '../reference-cases';

type Fig = {
  turnDeg: number;
  boostKms: number;
  gainKms: number;
  eccentricity: number;
  planetKms: number;
  muKm3s2: number;
  helioIn: [number, number];
  helioOut: [number, number];
};
const fig = (vInfKms: number, periapsisRadii: number): Fig =>
  gravityAssist.compute({ vInfKms, periapsisRadii }).figure as unknown as Fig;

describe('the flyby figure (Jupiter, JPL GM)', () => {
  it("uses JPL's GM for Jupiter, not g·R²", () => {
    expect(locationModel('jupiter')!.muKm3s2).toBe(126712764.1);
    expect(fig(6, 2).muKm3s2).toBe(126712764.1);
  });

  it('turns by sin(δ/2) = 1/(1 + r_p v∞²/µ): 148° at 6 km/s and 2 (equatorial) radii', () => {
    const f = fig(6, 2);
    const e = 1 + (2 * EQUATORIAL_RADIUS_KM.jupiter * 36) / 126712764.1;
    expect(f.eccentricity).toBeCloseTo(e, 12);
    expect(f.turnDeg).toBeCloseTo((2 * Math.asin(1 / e) * 180) / Math.PI, 9);
    expect(f.turnDeg).toBeCloseTo(147.9, 1);
  });

  it('passing farther turns less and gains less; the gain never reaches the 2·v∞ ceiling', () => {
    const near = fig(6, 2);
    const far = fig(6, 20);
    expect(far.turnDeg).toBeLessThan(near.turnDeg);
    expect(far.gainKms).toBeLessThan(near.gainKms);
    expect(near.gainKms).toBeLessThan(near.boostKms);
    expect(near.boostKms).toBe(12);
  });

  it('keeps |v∞| in the planet frame: before and after differ from the planet velocity by v∞', () => {
    const f = fig(6, 5);
    const vp: [number, number] = [f.planetKms, 0];
    const d = (v: [number, number]): number => Math.hypot(v[0] - vp[0], v[1] - vp[1]);
    expect(d(f.helioIn)).toBeCloseTo(6, 9);
    expect(d(f.helioOut)).toBeCloseTo(6, 9);
    // Jupiter's circular speed at its JPL semi-major axis
    expect(f.planetKms).toBeCloseTo(13.06, 2);
  });
});

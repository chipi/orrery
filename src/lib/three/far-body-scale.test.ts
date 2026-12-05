import { describe, expect, it } from 'vitest';
import { FAR_BODY_MAX_RAD, farBodyScale, SUN_TRUE_RADIUS_AU } from './far-body-scale';

describe('far bodies in a flyby', () => {
  it('Earth 0.65 AU from a camera at Mercury is drawn as a point, not a 3° disc', () => {
    // BepiColombo Mercury 1: Earth (radius 2.6) 52 units from the camera.
    const s = farBodyScale(2.6, 52);
    expect(s).toBeLessThan(0.06);
    expect((2.6 * s) / 52).toBeCloseTo(FAR_BODY_MAX_RAD, 6);
  });

  it('the Sun in a flyby is its true size: 1.38° across from Mercury at 0.387 AU', () => {
    const mercuryAu = 0.387;
    const angularDiameterDeg = ((2 * SUN_TRUE_RADIUS_AU) / mercuryAu) * (180 / Math.PI);
    expect(angularDiameterDeg).toBeCloseTo(1.38, 1);
  });

  it('a body already smaller than the cap keeps its own scale, never grows', () => {
    expect(farBodyScale(0.1, 500)).toBe(1);
    expect(farBodyScale(0.1, 500, 1.6)).toBe(1.6);
    expect(farBodyScale(0, 10, 1.6)).toBe(1.6);
  });
});

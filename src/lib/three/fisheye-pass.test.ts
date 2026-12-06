import { describe, it, expect } from 'vitest';
import { fisheyeRay } from './fisheye-pass';

const DEG = Math.PI / 180;
const off = (v: { z: number }) => Math.acos(-v.z) / DEG;

describe('fisheyeRay', () => {
  it('maps distance from the centre to angle off the axis, the whole angle across the diagonal', () => {
    const aspect = 1.6;
    const half = 90 * DEG;
    expect(off(fisheyeRay([0, 0], aspect, half))).toBeCloseTo(0);
    // the corner sees 90° off the axis: a 180° lens, corner to corner
    expect(off(fisheyeRay([aspect, 1], aspect, half))).toBeCloseTo(90);
    // equidistant: half way out, half the angle
    expect(off(fisheyeRay([aspect / 2, 0.5], aspect, half))).toBeCloseTo(45);
    // the side edge sees more than a rectilinear 80° lens ever could
    expect(off(fisheyeRay([aspect, 0], aspect, half))).toBeGreaterThan(70);
    const v = fisheyeRay([0.3, -0.7], aspect, half);
    expect(v.length()).toBeCloseTo(1);
    // a point low in the frame looks down
    expect(v.y).toBeLessThan(0);
  });
});

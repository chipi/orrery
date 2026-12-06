import { describe, expect, it } from 'vitest';
import { screenAngle } from './narrow-angle-view';

describe('narrow-angle view', () => {
  it('the band points from Earth toward the Sun on screen, corrected for the frame shape', () => {
    expect(screenAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, 1.6)).toBeCloseTo(0, 9);
    expect(screenAngle({ x: 0, y: 0 }, { x: 0, y: 1 }, 1.6)).toBeCloseTo(Math.PI / 2, 9);
    // NDC units are wider than tall on a landscape frame: 45° in NDC is flatter on screen.
    expect(screenAngle({ x: 0, y: 0 }, { x: 1, y: 1 }, 2)).toBeCloseTo(Math.atan2(1, 2), 9);
  });
});

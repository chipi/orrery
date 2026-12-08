import { describe, expect, it } from 'vitest';
import {
  altitudeAt,
  lensFactor,
  lensMap,
  lensUnmap,
  logStep,
  periodParts,
  scaleToFit,
} from './orbit-scene';

describe('orbit-scene', () => {
  it('fits geostationary in a 150 px radius: Earth is 15% of it', () => {
    const s = scaleToFit(42164, 150);
    expect(6378 * s).toBeCloseTo(22.7, 1);
  });

  it('a lens names a factor a reader can say, never below 2', () => {
    const s = scaleToFit(42164, 150);
    // showing 1,000 km across a 90 px lens needs about x25 -> x20
    expect(lensFactor(1000, 90, s)).toBe(20);
    expect(lensFactor(40000, 90, s)).toBeNull();
    expect(lensFactor(0, 90, s)).toBeNull();
  });

  it('the lens maps its focus to its centre and keeps up as up (screen y down)', () => {
    const m = lensMap({ x: 0, y: 6500 }, { x: 100, y: 100 }, 0.01, 10);
    expect(m({ x: 0, y: 6500 })).toEqual({ x: 100, y: 100 });
    expect(m({ x: 0, y: 6600 }).y).toBeCloseTo(90, 9);
  });

  it('a rotated lens draws its focus direction straight up, and unmaps back', () => {
    const up = Math.PI / 4;
    const f = { x: Math.cos(up) * 6800, y: Math.sin(up) * 6800 };
    const m = lensMap(f, { x: 50, y: 50 }, 0.01, 20, up);
    const higher = m({ x: Math.cos(up) * 6900, y: Math.sin(up) * 6900 });
    expect(higher.x).toBeCloseTo(50, 9);
    expect(higher.y).toBeCloseTo(30, 9); // 100 km x 0.01 x 20 = 20 px up
    const back = lensUnmap(f, { x: 50, y: 50 }, 0.01, 20, up)(higher);
    expect(Math.hypot(back.x, back.y)).toBeCloseTo(6900, 6);
  });

  it('altitude steps are 5%, Shift ten of them, clamped to the field', () => {
    expect(logStep(1000, 1, false, 100, 50000)).toBeCloseTo(1050, 9);
    expect(logStep(1000, -1, true, 100, 50000)).toBeCloseTo(1000 / 1.05 ** 10, 9);
    expect(logStep(49000, 1, true, 100, 50000)).toBe(50000);
    expect(logStep(101, -1, false, 100, 50000)).toBe(100);
  });

  it('a pointer distance reads back as an altitude', () => {
    expect(altitudeAt(70, 0.01, 6378)).toBeCloseTo(622, 9);
  });

  it('periods read in minutes under three hours, in hours above', () => {
    expect(periodParts(95.6)).toEqual({ value: 95.6, unit: 'min' });
    expect(periodParts(720)).toEqual({ value: 12, unit: 'h' });
  });
});

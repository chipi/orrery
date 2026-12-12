import { describe, expect, it } from 'vitest';
import { planetElongation } from './observe-sky';

type Fig = {
  elongationDeg: number;
  eastern: boolean;
  phaseAngleDeg: number;
  litFraction: number;
  maxElongationDeg?: number;
  nextGreatest?: { dateIso: string; deg: number; eastern: boolean };
  planetXY: [number, number];
  earthXY: [number, number];
};
const fig = (planet: string, dateIso: string): Fig =>
  planetElongation.compute({ planet, dateIso }).figure as unknown as Fig;

describe('the elongation figure (JPL elements)', () => {
  it('Venus in August 2026: an evening star, its widest swing on Aug 14 (about 46° east)', () => {
    const f = fig('venus', '2026-08-01');
    expect(f.eastern).toBe(true);
    expect(f.nextGreatest).toMatchObject({ dateIso: '2026-08-14', eastern: true });
    expect(f.nextGreatest!.deg).toBeCloseTo(45.9, 1);
    // never wider than the cap the max-elongation rung teaches
    expect(f.nextGreatest!.deg).toBeLessThan(f.maxElongationDeg!);
  });

  it('past the peak, the next widest swing is the morning one, on the other side', () => {
    const f = fig('venus', '2026-08-30');
    expect(f.nextGreatest).toMatchObject({ dateIso: '2027-01-03', eastern: false });
  });

  it('the lit fraction follows the Sun-planet-Earth angle: k = ½(1 + cos α)', () => {
    const f = fig('venus', '2026-08-30');
    expect(f.litFraction).toBeCloseTo((1 + Math.cos((f.phaseAngleDeg * Math.PI) / 180)) / 2, 12);
    expect(Math.hypot(...f.planetXY)).toBeCloseTo(0.72, 1);
    expect(Math.hypot(...f.earthXY)).toBeCloseTo(1, 1);
  });

  it('an outer planet has no cap and no widest swing', () => {
    const f = fig('mars', '2026-08-30');
    expect(f.maxElongationDeg).toBeUndefined();
    expect(f.nextGreatest).toBeUndefined();
  });
});

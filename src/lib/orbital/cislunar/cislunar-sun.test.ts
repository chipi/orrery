import { describe, it, expect } from 'vitest';
import { cislunarSunDir, simDayDate } from './cislunar-sun';
import { moonEciPos } from './cislunar-geometry';
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';

describe('the cislunar Sun on the flight date', () => {
  it('sim day 0 is 2000-01-01 UTC', () => {
    expect(simDayDate(0).toISOString()).toBe('2000-01-01T00:00:00.000Z');
  });
  it('sits behind the scene Moon by the real Moon age (Apollo 8 lunar orbit, 1968-12-24)', () => {
    const day = (Date.UTC(1968, 11, 24, 10) - Date.UTC(2000, 0, 1)) / 86_400_000;
    const s = cislunarSunDir(day);
    const m = moonEciPos(day);
    const angle = (Math.acos((s.x * m.x + s.z * m.z) / Math.hypot(m.x, m.y, m.z)) * 180) / Math.PI;
    const age = moonPhase(simDayDate(day)).ageDeg;
    expect(angle).toBeCloseTo(Math.min(age, 360 - age), 3);
    expect(Math.hypot(s.x, s.y, s.z)).toBeCloseTo(1, 9);
  });
});

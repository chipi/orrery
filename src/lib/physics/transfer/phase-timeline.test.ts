import { describe, expect, it } from 'vitest';
import { phaseDeg, phaseTimeline } from './phase-timeline';

const day = (iso: string): number => (Date.parse(iso) - Date.parse('2000-01-01')) / 86_400_000;

describe('phase timeline', () => {
  it('measures the lead counter-clockwise, 0 to 360', () => {
    expect(phaseDeg([1, 0], [0, 1])).toBeCloseTo(90, 9);
    expect(phaseDeg([0, 1], [1, 0])).toBeCloseTo(270, 9);
  });

  it("Earth to Mars: the 2020 window falls in the weeks before Mars 2020's launch period", () => {
    const tl = phaseTimeline('earth', 'mars', 44.4, day('2020-01-01'), 2557, [365.25, 687]);
    const first = tl.alignDays[0];
    // R10: the launch period opened 2020-07-20; the circular model's angle (a 259-day flight)
    // comes due on 2020-06-04 on the real orbits: Mars 2020 flew a faster, 203-day transfer
    expect(first).toBeGreaterThan(day('2020-06-01'));
    expect(first).toBeLessThan(day('2020-07-31'));
    // about one synodic period apart, uneven by Mars's eccentricity
    for (let i = 1; i < tl.alignDays.length; i += 1) {
      const gap = tl.alignDays[i] - tl.alignDays[i - 1];
      expect(gap).toBeGreaterThan(700);
      expect(gap).toBeLessThan(860);
    }
    expect(tl.alignDays.length).toBeGreaterThanOrEqual(3);
  });

  it('samples both planets at every step and one revolution of each orbit', () => {
    const tl = phaseTimeline('earth', 'venus', -54, day('2020-01-01'), 1000, [365.25, 224.7], 100);
    expect(tl.depart).toHaveLength(101);
    expect(tl.arrive).toHaveLength(101);
    expect(tl.arriveOrbit).toHaveLength(181);
    const r = Math.hypot(...tl.arriveOrbit[0]);
    expect(r).toBeGreaterThan(0.71);
    expect(r).toBeLessThan(0.73);
  });
});

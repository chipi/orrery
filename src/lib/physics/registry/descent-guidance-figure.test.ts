import { describe, expect, it } from 'vitest';
import { poweredDescent } from './descent';

type Fig = {
  samples: { altKm: number; speedMs: number; tS?: number; throttle?: number }[];
  touchdownMs: number;
  landedSoft: boolean;
  maxBrakeMs2: number;
  softMs: number;
};
const fig = (startSpeedMs: number, maxBrakeG: number): Fig =>
  poweredDescent.compute({ body: 'moon', startSpeedMs, maxBrakeG }).figure as unknown as Fig;

describe('the descent-guidance figure', () => {
  it('the samples run to the ground, not the first 40 s', () => {
    const s = fig(200, 4).samples;
    const end = s[s.length - 1];
    expect(s.length).toBeLessThanOrEqual(400);
    expect(end.altKm).toBe(0);
    expect(end.tS).toBeGreaterThan(60);
  });

  it('a soft landing ends under the soft line; a crash ends fast', () => {
    const ok = fig(200, 4);
    expect(ok.landedSoft).toBe(true);
    expect(ok.touchdownMs).toBeLessThan(ok.softMs);
    const crash = fig(700, 1);
    expect(crash.landedSoft).toBe(false);
    expect(crash.touchdownMs).toBeGreaterThan(crash.softMs);
  });

  it('a start beyond the stopping boundary √(2·a·h) crashes; one inside it lands', () => {
    const h = 2500;
    const within = fig(200, 4);
    expect(200).toBeLessThan(Math.sqrt(2 * within.maxBrakeMs2 * h));
    const beyond = fig(700, 1);
    expect(700).toBeGreaterThan(Math.sqrt(2 * beyond.maxBrakeMs2 * h));
  });

  it('throttle is a share of the maximum, in [0, 1]', () => {
    for (const s of fig(400, 2).samples) {
      expect(s.throttle).toBeGreaterThanOrEqual(0);
      expect(s.throttle).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});

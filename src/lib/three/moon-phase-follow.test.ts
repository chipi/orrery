import { describe, expect, it } from 'vitest';
import { MOON_SCENE_SECONDS_PER_DAY, followMoonPhase, moonMaxStep } from './moon-phase-follow';

const TAU = 2 * Math.PI;

describe('the calm cap', () => {
  it('a moon turns once in periodDays × 31.25 wall-clock seconds at most (Phobos ~10 s)', () => {
    expect(moonMaxStep(0.32, 0.32 * MOON_SCENE_SECONDS_PER_DAY)).toBeCloseTo(TAU, 12);
    expect(moonMaxStep(0.32, 1 / 60) * 60).toBeCloseTo(TAU / 10, 12);
    expect(moonMaxStep(1.77, 0)).toBeCloseTo(0, 12);
  });
});

describe('followMoonPhase', () => {
  it('is placed on its true position at first and after a jump', () => {
    expect(followMoonPhase(null, 1.2, 0.01, 1)).toBeCloseTo(1.2, 12);
    expect(followMoonPhase(0.3, 4, 0.01, 1, true)).toBeCloseTo(4, 12);
  });

  it('tracks the true position when it is within the cap (a slow or paused clock)', () => {
    expect(followMoonPhase(1, 1.005, 0.01, 1)).toBeCloseTo(1.005, 12);
    expect(followMoonPhase(1, 1, 0.01, 1)).toBeCloseTo(1, 12);
  });

  it('moves by the cap, forward only, when the true position runs ahead (a fast clock)', () => {
    expect(followMoonPhase(1, 2, 0.01, 1)).toBeCloseTo(1.01, 12);
    // just behind it is a near full turn ahead: still forward, never backwards
    expect(followMoonPhase(1, 0.99, 0.01, 1)).toBeCloseTo(1.01, 12);
  });

  it('a retrograde moon moves the other way', () => {
    expect(followMoonPhase(1, 0.5, 0.01, -1)).toBeCloseTo(0.99, 12);
    expect(followMoonPhase(1, 0.995, 0.01, -1)).toBeCloseTo(0.995, 12);
  });

  it('outside the table it drifts at the cap', () => {
    expect(followMoonPhase(1, null, 0.01, 1)).toBeCloseTo(1.01, 12);
    expect(followMoonPhase(null, null, 0.01, -1)).toBeCloseTo(TAU - 0.01, 12);
  });

  it('stays in 0–2π', () => {
    expect(followMoonPhase(TAU - 0.005, 0.1, 0.01, 1)).toBeCloseTo(0.005, 12);
  });
});

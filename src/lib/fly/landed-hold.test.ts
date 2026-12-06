import { describe, it, expect } from 'vitest';
import { advanceLandedHold, LANDED_HOLD_S } from './landed-hold';

const at = (t: number, dt = 0.5, playing = true, holdS = LANDED_HOLD_S) => ({
  t,
  duration: 100,
  dt,
  playing,
  holdS,
});

describe('landed hold (W8 G1)', () => {
  it('does not run before touchdown', () => {
    expect(advanceLandedHold(0, at(99.9))).toEqual({ holdT: 0, over: false });
  });

  it('runs in real seconds after touchdown and ends after the hold', () => {
    let h = 0;
    let frames = 0;
    let over = false;
    while (!over) {
      ({ holdT: h, over } = advanceLandedHold(h, at(100)));
      frames++;
    }
    expect(frames).toBe(LANDED_HOLD_S / 0.5);
  });

  it('pauses with the clock', () => {
    expect(advanceLandedHold(3, at(100, 0.5, false))).toEqual({ holdT: 3, over: false });
  });

  it('resets when scrubbed back before touchdown', () => {
    expect(advanceLandedHold(8, at(40)).holdT).toBe(0);
  });

  it('a zero hold ends on the touchdown frame', () => {
    expect(advanceLandedHold(0, at(100, 0.016, true, 0)).over).toBe(true);
  });
});

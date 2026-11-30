import { describe, it, expect } from 'vitest';
import { dateToSimDay } from '$lib/sim-day';
import { ION_THRUST, ionThrusting } from './ion-thrust';

const day = (d: string) => dateToSimDay(d)!;

describe('ion thrust windows (W8 shot 10)', () => {
  it('Dawn thrusts on the Mars leg, coasts round the Mars flyby, thrusts on to Vesta', () => {
    expect(ionThrusting('dawn', day('2007-11-01'))).toBe(false);
    expect(ionThrusting('dawn', day('2008-05-01'))).toBe(true);
    expect(ionThrusting('dawn', day('2009-02-17'))).toBe(false);
    expect(ionThrusting('dawn', day('2010-06-01'))).toBe(true);
  });

  it('Dawn is not drawn thrusting at Vesta, nor in the September 2014 safe mode', () => {
    expect(ionThrusting('dawn', day('2012-01-01'))).toBe(false);
    expect(ionThrusting('dawn', day('2013-06-01'))).toBe(true);
    expect(ionThrusting('dawn', day('2014-09-12'))).toBe(false);
    // the planned coast of 11 November to 9 December 2013 (science review 2026-11-30)
    expect(ionThrusting('dawn', day('2013-11-20'))).toBe(false);
    expect(ionThrusting('dawn', day('2013-12-09'))).toBe(true);
    expect(ionThrusting('dawn', day('2015-03-06'))).toBe(false);
  });

  it('Hayabusa2 thrusts on its sourced phases and coasts at Ryugu', () => {
    expect(ionThrusting('hayabusa2', day('2016-04-15'))).toBe(true);
    expect(ionThrusting('hayabusa2', day('2018-12-01'))).toBe(false);
    // the first return leg is left out: its stops are only on a plot (science review 2026-12-01)
    expect(ionThrusting('hayabusa2', day('2020-01-10'))).toBe(false);
    expect(ionThrusting('hayabusa2', day('2020-09-05'))).toBe(false);
    expect(ionThrusting('hayabusa2', day('2020-07-01'))).toBe(true);
  });

  it('Hayabusa and Psyche only where a phase is dated to the day', () => {
    expect(ionThrusting('hayabusa1', day('2009-06-01'))).toBe(true);
    expect(ionThrusting('hayabusa1', day('2004-06-01'))).toBe(false);
    expect(ionThrusting('psyche-mission', day('2026-10-01'))).toBe(true);
    expect(ionThrusting('psyche-mission', day('2025-01-01'))).toBe(false);
  });

  it('a mission without sourced windows never glows', () => {
    expect(ionThrusting('bepicolombo', day('2019-01-10'))).toBe(false);
    expect(ionThrusting(undefined, day('2010-06-01'))).toBe(false);
  });

  it('every window is a valid, ordered, non-overlapping date range', () => {
    for (const ws of Object.values(ION_THRUST)) {
      let last = -Infinity;
      for (const w of ws) {
        expect(day(w.from)).toBeGreaterThan(last);
        expect(day(w.to)).toBeGreaterThan(day(w.from));
        last = day(w.to);
      }
    }
  });
});

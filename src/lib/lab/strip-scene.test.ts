import { describe, expect, it } from 'vitest';
import { allocateRows, niceMax, sampleAt, stripStep, tplus } from './strip-scene';

describe('strip scene', () => {
  it('reads mission time the way flight tables print it', () => {
    expect(tplus(83)).toBe('1:23');
    expect(tplus(709.33)).toBe('11:49');
    expect(tplus(3725)).toBe('1:02:05');
    expect(tplus(-3)).toBe('0:00');
  });

  it('ticks: every minute for a 12-minute climb, 10 s for a short burn', () => {
    expect(stripStep(709)).toBe(120);
    expect(stripStep(709, 12)).toBe(60);
    expect(stripStep(45)).toBe(10);
  });

  it('a lane tops out at a round number just above the data', () => {
    expect(niceMax(211)).toBe(250);
    expect(niceMax(7.8)).toBe(8);
    expect(niceMax(0.45)).toBe(0.5);
    expect(niceMax(0)).toBe(1);
  });

  it('labels that would overlap go to the next row; with no room they are left out', () => {
    const rows = allocateRows(
      [
        { x: 10, w: 40 },
        { x: 30, w: 40 },
        { x: 50, w: 40 },
        { x: 200, w: 40 },
      ],
      2,
    );
    expect(rows).toEqual([0, 1, -1, 0]);
  });

  it('interpolates a series and holds its ends', () => {
    const s = [
      { t: 0, v: 0 },
      { t: 10, v: 100 },
    ];
    expect(sampleAt(s, 2.5)).toMatchObject({ u: 0.25 });
    expect(sampleAt(s, 99).a.v).toBe(100);
    expect(sampleAt(s, -1).a.v).toBe(0);
  });
});

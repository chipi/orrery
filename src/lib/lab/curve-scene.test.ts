import { describe, expect, it } from 'vitest';
import { axisExtent, axisTicks, placeLabel, snapInput, valueAt } from './curve-scene';

describe('axisExtent', () => {
  it('a log axis drops zero and negatives; a flat range opens', () => {
    expect(axisExtent([0, -1, 10, 1000], 'log')).toEqual({ min: 10, max: 1000 });
    expect(axisExtent([3, 3], 'linear')).toEqual({ min: 2.5, max: 3.5 });
  });
});

describe('axisTicks', () => {
  it('decades on a wide log axis, 1-2-5 inside a narrow one', () => {
    expect(axisTicks({ min: 100, max: 40000 }, 'log', 300, 60)).toEqual([100, 1000, 10000]);
    expect(axisTicks({ min: 1, max: 30 }, 'log', 300, 60)).toEqual([1, 2, 5, 10, 20]);
  });
});

describe('valueAt', () => {
  const line = [
    { x: 0, y: 0 },
    { x: 10, y: 100 },
  ];
  it('interpolates inside the series and is null outside', () => {
    expect(valueAt(line, 2.5, 'linear', 'linear')).toBeCloseTo(25, 12);
    expect(valueAt(line, 11, 'linear', 'linear')).toBeNull();
  });
  it('a power law is exact between two points on log-log axes', () => {
    const pts = [
      { x: 1, y: 1 },
      { x: 100, y: 10000 },
    ];
    expect(valueAt(pts, 10, 'log', 'log')).toBeCloseTo(100, 9);
  });
});

describe('snapInput', () => {
  it('rounds to the step and clamps to the bounds', () => {
    expect(snapInput(0.30000000000000004, { step: 0.1 })).toBe(0.3);
    expect(snapInput(437.6, { step: 10, min: 100, max: 400 })).toBe(400);
    expect(snapInput(12345, {})).toBe(12300);
  });
});

describe('placeLabel', () => {
  it('moves a label off one already placed, and gives up when nothing fits', () => {
    const bounds = { x: 0, y: 0, w: 200, h: 100 };
    const taken = [{ x: 57, y: 44, w: 40, h: 12 }];
    const b = placeLabel({ x: 50, y: 50 }, 40, 12, bounds, taken)!;
    expect(b.x + b.w).toBeLessThanOrEqual(43);
    expect(placeLabel({ x: 5, y: 5 }, 300, 12, bounds, [])).toBeNull();
  });
});

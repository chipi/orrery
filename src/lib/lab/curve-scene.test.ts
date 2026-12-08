import { describe, expect, it } from 'vitest';
import {
  axisExtent,
  axisTicks,
  placeLabel,
  placeOnRule,
  snapInput,
  valueAt,
  type Box,
} from './curve-scene';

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

describe('placeOnRule', () => {
  const bounds = { x: 0, y: 0, w: 300, h: 200 };
  it('names a rule at its right end, just above it', () => {
    const b = placeOnRule(100, 80, 14, bounds, [])!;
    expect(b.y + b.h).toBeLessThanOrEqual(100);
    expect(b.x + b.w).toBeGreaterThan(250);
  });
  it('a second rule 8 px away still gets a name that touches neither', () => {
    const taken: Box[] = [];
    const a = placeOnRule(100, 120, 14, bounds, taken)!;
    const b = placeOnRule(108, 120, 14, bounds, taken)!;
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(b.y >= a.y + a.h || b.y + b.h <= a.y || b.x + b.w <= a.x || b.x >= a.x + a.w).toBe(true);
  });
  it('two rules 3 px apart: the upper name stacks above the lower one', () => {
    const taken = [{ x: 0, y: 0, w: 300, h: 60 }];
    const lower = placeOnRule(190, 250, 14, bounds, taken)!;
    const upper = placeOnRule(187, 250, 14, bounds, taken)!;
    expect(upper.y + upper.h).toBeLessThanOrEqual(lower.y);
  });
  it("never lays a name across a far rule, where it would read as that rule's", () => {
    const taken = [{ x: 0, y: 0, w: 300, h: 60 }];
    placeOnRule(190, 250, 14, bounds, taken, [187, 160]);
    const upper = placeOnRule(187, 250, 14, bounds, taken, [190, 160]);
    if (upper) expect(160 > upper.y && 160 < upper.y + upper.h).toBe(false);
  });
  it('gives up when the plot has no room', () => {
    expect(placeOnRule(5, 80, 14, { x: 0, y: 0, w: 300, h: 10 }, [])).toBeNull();
  });
});

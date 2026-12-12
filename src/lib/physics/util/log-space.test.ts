import { describe, expect, it } from 'vitest';
import { logSpace } from './log-space';

describe('logSpace', () => {
  it('spans the ends with a constant ratio', () => {
    const v = logSpace(1, 1000, 4);
    expect(v[0]).toBe(1);
    expect(v[3]).toBe(1000);
    expect(v[1]).toBeCloseTo(10, 9);
    expect(v[2]).toBeCloseTo(100, 9);
  });
  it('degrades to the start for a non-positive bound or fewer than two points', () => {
    expect(logSpace(0, 10, 5)).toEqual([0]);
    expect(logSpace(1, 10, 1)).toEqual([1]);
  });
});

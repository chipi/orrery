import { describe, it, expect } from 'vitest';
import { coastDockDue } from './coast-dock';

describe('coastDockDue: the playing coast stops on the docking day', () => {
  it('fires on the frame that crosses it, landing on it included', () => {
    expect(coastDockDue(54.1, 54.3, 54.18)).toBe(true);
    expect(coastDockDue(54.1, 54.18, 54.18)).toBe(true);
  });
  it('not before it, not after it (a scrub past skips it), not without one', () => {
    expect(coastDockDue(53, 54, 54.18)).toBe(false);
    expect(coastDockDue(54.18, 54.3, 54.18)).toBe(false);
    expect(coastDockDue(60, 61, 54.18)).toBe(false);
    expect(coastDockDue(54.1, 54.3, null)).toBe(false);
  });
});

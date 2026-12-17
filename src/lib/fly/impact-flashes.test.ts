import { describe, expect, it } from 'vitest';
import { impactStates } from './impact-flashes';

describe('impactStates — a beat’s fireballs over its span', () => {
  it('nothing before the first impact; every scar formed by the end', () => {
    expect(impactStates(21, 0, 100, -1).every((s) => s.flash === 0 && s.scar === 0)).toBe(true);
    expect(impactStates(21, 0, 100, 100).every((s) => s.scar === 1)).toBe(true);
  });
  it('a fragment flashes at its moment and fades while its scar forms', () => {
    // Fragment 0 of 4 strikes at 12.5 % of the span.
    const at = impactStates(4, 0, 100, 12.5)[0]!;
    const later = impactStates(4, 0, 100, 16)[0]!;
    expect(at.flash).toBeCloseTo(1, 6);
    expect(later.flash).toBeLessThan(0.1);
    expect(later.scar).toBe(1);
    // The next one has not struck yet.
    expect(impactStates(4, 0, 100, 16)[1]).toEqual({ flash: 0, scar: 0 });
  });
});

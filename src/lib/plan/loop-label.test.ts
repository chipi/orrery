import { describe, expect, it } from 'vitest';
import { familyLabel, typeLabels } from './loop-label';
import { gridFamily } from './chart';
import type { PorkchopGrid } from '$types/porkchop-grid';

describe('loop families in words (RFC-045)', () => {
  it('names each family the same way everywhere', () => {
    expect(familyLabel({ loops: 0, branch: 'lower' })).toBe('No loop');
    expect(familyLabel({ loops: 1, branch: 'lower' })).toBe('1 loop · lower orbit');
    expect(familyLabel({ loops: 2, branch: 'higher' })).toBe('2 loops · higher orbit');
  });

  it('labels the 180° line by the loops: I/II, then III/IV, then V/VI', () => {
    expect(typeLabels(0)[0]).toMatch(/^Type I ·/);
    expect(typeLabels(1)).toEqual([
      'Type III · 1 loop + under 180°',
      'Type IV · 1 loop + over 180°',
    ]);
    expect(typeLabels(2)[1]).toMatch(/^Type VI ·/);
  });

  it("reads a grid's family from the file; today's grids have none", () => {
    expect(gridFamily({} as PorkchopGrid)).toEqual({ loops: 0, branch: 'lower' });
    expect(gridFamily({ loops: 2, branch: 'higher' } as PorkchopGrid)).toEqual({
      loops: 2,
      branch: 'higher',
    });
  });
});

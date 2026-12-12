import { describe, expect, it } from 'vitest';
import { arrivalLattice, contourSegments, monthTicks } from './porkchop-scene';

describe('arrivalLattice', () => {
  it('reads the field at time of flight = arrival − departure, NaN outside the solved band', () => {
    // field = tof (so the lattice value must equal arrival − departure)
    const dep = [0, 10, 20];
    const tof = [100, 150, 200];
    const grid = tof.map((t) => dep.map(() => t));
    const l = arrivalLattice(grid, dep, tof, 11);
    l.arr.forEach((a, r) =>
      l.dep.forEach((d, c) => {
        const want = a - d;
        if (want < 100 || want > 200) expect(l.value[r][c]).toBeNaN();
        else expect(l.value[r][c]).toBeCloseTo(want, 9);
      }),
    );
  });
});

describe('contourSegments', () => {
  it('a field rising left to right crosses a level along one vertical line', () => {
    const value = [0, 1, 2].map(() => [0, 1, 2, 3]);
    const segs = contourSegments(value, 1.5);
    expect(segs.length).toBe(2);
    for (const [x0, , x1] of segs) {
      expect(x0).toBeCloseTo(1.5, 12);
      expect(x1).toBeCloseTo(1.5, 12);
    }
  });

  it('skips cells with no transfer', () => {
    expect(
      contourSegments(
        [
          [0, NaN],
          [0, 2],
        ],
        1,
      ),
    ).toEqual([]);
  });
});

describe('monthTicks', () => {
  it('lists the first of each month in range', () => {
    const t = monthTicks('2026-01-01', 0, 70);
    expect(t).toEqual([31, 59]); // 1 Feb, 1 Mar
  });
});

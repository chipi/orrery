import { describe, expect, it } from 'vitest';
import { stackLabelOffsets } from './label-stack';

const opts = { gap: 10, line: 16, reach: 140 };

describe('stackLabelOffsets', () => {
  it('puts a lone label its gap below the point', () => {
    expect(stackLabelOffsets([{ x: 100, y: 50, onScreen: true }], opts)).toEqual([10]);
  });

  it('steps a label down a line when it would land on an earlier one (Pioneer 10 near Earth)', () => {
    // Separation and cruise, 40 px across and 10 px apart: the second steps down until a full line clear.
    const dy = stackLabelOffsets(
      [
        { x: 233, y: 235, onScreen: true },
        { x: 273, y: 225, onScreen: true },
      ],
      opts,
    );
    expect(dy[0]).toBe(10);
    const y0 = 235 + dy[0];
    const y1 = 225 + dy[1];
    expect(Math.abs(y1 - y0)).toBeGreaterThanOrEqual(16);
  });

  it('leaves labels far apart across, or a line apart, where they are', () => {
    expect(
      stackLabelOffsets(
        [
          { x: 0, y: 100, onScreen: true },
          { x: 300, y: 100, onScreen: true },
          { x: 10, y: 140, onScreen: true },
        ],
        opts,
      ),
    ).toEqual([10, 10, 10]);
  });

  it('gives an off-screen point 0 and keeps it out of the way of the others', () => {
    expect(
      stackLabelOffsets(
        [
          { x: 100, y: 100, onScreen: false },
          { x: 100, y: 100, onScreen: true },
        ],
        opts,
      ),
    ).toEqual([0, 10]);
  });

  it('matches the milestone labels as they were (gap 12, line 13)', () => {
    expect(
      stackLabelOffsets(
        [
          { x: 50, y: 50, onScreen: true },
          { x: 60, y: 50, onScreen: true },
          { x: 70, y: 50, onScreen: true },
        ],
        { gap: 12, line: 13, reach: 140 },
      ),
    ).toEqual([12, 25, 38]);
  });
});

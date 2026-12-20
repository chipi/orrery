import { describe, it, expect, vi } from 'vitest';
import { computePorkchopGrid, transferAngleDeg, typeBoundary } from './lambert-grid';
import { DESTINATIONS } from './lambert-grid.constants';
import type { LambertRequest } from './lambert-grid';

const REQ: LambertRequest = {
  id: 1,
  depRange: [0, 1460],
  arrRange: [80, 520],
  steps: [16, 12], // small grid keeps the test fast (192 cells vs 11,200)
};

describe('computePorkchopGrid', () => {
  it('returns a grid with the requested dimensions', () => {
    const result = computePorkchopGrid(
      REQ,
      () => {},
      () => false,
    );
    expect(result).not.toBeNull();
    if (!result) return;
    const [w, h] = REQ.steps;
    expect(result.depDays).toHaveLength(w);
    expect(result.arrDays).toHaveLength(h);
    expect(result.grid).toHaveLength(h);
    for (const row of result.grid) {
      expect(row).toHaveLength(w);
    }
  });

  it('depDays / arrDays span the requested ranges with uniform spacing', () => {
    const result = computePorkchopGrid(
      REQ,
      () => {},
      () => false,
    );
    if (!result) throw new Error('expected non-null result');
    expect(result.depDays[0]).toBe(REQ.depRange[0]);
    expect(result.depDays.at(-1)).toBe(REQ.depRange[1]);
    expect(result.arrDays[0]).toBe(REQ.arrRange[0]);
    expect(result.arrDays.at(-1)).toBe(REQ.arrRange[1]);
    // Uniform spacing — adjacent deltas equal across the array.
    const expectedStep = (REQ.depRange[1] - REQ.depRange[0]) / (REQ.steps[0] - 1);
    for (let i = 1; i < result.depDays.length; i++) {
      expect(result.depDays[i] - result.depDays[i - 1]).toBeCloseTo(expectedStep, 9);
    }
  });

  it('every cell is a finite, positive ∆v in km/s (the solver finds every Earth→Mars transfer)', () => {
    const result = computePorkchopGrid(
      REQ,
      () => {},
      () => false,
    );
    if (!result) throw new Error('expected non-null result');
    expect(result.failed).toBe(0);
    for (const row of result.grid) {
      for (const dv of row) {
        expect(Number.isFinite(dv)).toBe(true);
        expect(dv).toBeGreaterThan(0);
      }
    }
  });

  it('emits progress every 10 rows + final row', () => {
    const onProgress = vi.fn();
    computePorkchopGrid(
      { ...REQ, steps: [4, 25] }, // 25 rows → progress at 0, 10, 20, 24
      onProgress,
      () => false,
    );
    // j=0 (row 1), j=10 (row 11), j=20 (row 21), j=24 (final)
    expect(onProgress).toHaveBeenCalledTimes(4);
    // Last call should be 1.0
    const lastCall = onProgress.mock.calls.at(-1);
    expect(lastCall?.[0]).toBeCloseTo(1.0, 5);
    // First call should be small (1/25)
    const firstCall = onProgress.mock.calls[0];
    expect(firstCall[0]).toBeGreaterThan(0);
    expect(firstCall[0]).toBeLessThan(0.1);
  });

  it('returns null mid-flight when shouldCancel flips true', () => {
    let calls = 0;
    const result = computePorkchopGrid(
      REQ,
      () => {},
      () => {
        calls++;
        return calls > 3; // cancel after a few row checks
      },
    );
    expect(result).toBeNull();
  });

  it('returns null when shouldCancel is true on the first check', () => {
    const result = computePorkchopGrid(
      REQ,
      () => {},
      () => true,
    );
    expect(result).toBeNull();
  });

  it('produces a cheap basin near the Hohmann transfer', () => {
    const result = computePorkchopGrid(
      REQ,
      () => {},
      () => false,
    );
    if (!result) throw new Error('expected non-null result');
    // The minimum across the whole grid for the 4-year window should
    // sit comfortably below the deep-red ceiling. Hohmann ∆v from
    // Earth → Mars is ~5.6 km/s and typical low-energy launch windows
    // come out around 6–8 km/s with this simplified model.
    let min = Infinity;
    for (const row of result.grid) for (const dv of row) if (dv !== null && dv < min) min = dv;
    expect(min).toBeLessThan(10);
    expect(min).toBeGreaterThan(5.5); // no cell beats Hohmann's ~5.6 km/s
  });
});

// ─── Multi-destination support (v0.1.6 / ADR-026) ─────────────────

describe('computePorkchopGrid — multi-destination', () => {
  it('defaults to mars when destinationId is omitted', () => {
    const a = computePorkchopGrid(
      REQ,
      () => {},
      () => false,
    );
    const b = computePorkchopGrid(
      { ...REQ, destinationId: 'mars' },
      () => {},
      () => false,
    );
    if (!a || !b) throw new Error('expected non-null results');
    // Same grid for default-vs-explicit Mars (back-compat invariant).
    for (let j = 0; j < a.grid.length; j++) {
      for (let i = 0; i < a.grid[j].length; i++) {
        expect(a.grid[j][i]).toBe(b.grid[j][i]);
      }
    }
  });

  it.each([
    'mercury',
    'venus',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'pluto',
    'ceres',
    'vesta',
    'psyche',
    'bennu',
  ] as const)('produces a finite-∆v grid for %s', (destinationId) => {
    // Use destination-appropriate TOF range so Lambert can actually
    // converge — a 250-day window won't reach Saturn.
    const tofRangeFor = {
      mercury: [80, 250] as [number, number],
      venus: [80, 320] as [number, number],
      mars: [80, 520] as [number, number],
      jupiter: [400, 1500] as [number, number],
      saturn: [800, 3000] as [number, number],
      uranus: [3000, 6500] as [number, number],
      neptune: [10000, 20000] as [number, number],
      pluto: [12000, 22000] as [number, number],
      ceres: [120, 480] as [number, number],
      vesta: [100, 420] as [number, number],
      psyche: [140, 540] as [number, number],
      bennu: [60, 300] as [number, number],
    };
    const result = computePorkchopGrid(
      { ...REQ, destinationId, arrRange: tofRangeFor[destinationId] },
      () => {},
      () => false,
    );
    if (!result) throw new Error(`expected non-null result for ${destinationId}`);
    let realCells = 0;
    for (const row of result.grid) {
      for (const dv of row) {
        if (dv === null) continue;
        expect(Number.isFinite(dv)).toBe(true);
        expect(dv).toBeGreaterThan(0);
        realCells++;
      }
    }
    expect(realCells + result.failed).toBe(result.grid.length * result.grid[0].length);
    // Sanity: at least some cells converged (else the destination
    // is fully unreachable in the chosen window — wrong calibration).
    expect(realCells).toBeGreaterThan(0);
  });

  it('Earth → Jupiter Hohmann is significantly more expensive than Earth → Mars', () => {
    const mars = computePorkchopGrid(
      { ...REQ, destinationId: 'mars', arrRange: [80, 520] },
      () => {},
      () => false,
    );
    const jupiter = computePorkchopGrid(
      { ...REQ, destinationId: 'jupiter', arrRange: [400, 1500] },
      () => {},
      () => false,
    );
    if (!mars || !jupiter) throw new Error('expected non-null results');
    const minOf = (g: (number | null)[][]) =>
      g.reduce((m, r) => Math.min(m, ...r.filter((v) => v !== null)), Infinity);
    expect(minOf(jupiter.grid)).toBeGreaterThan(minOf(mars.grid));
  });
});

describe('typeBoundary (RFC-043 §6.1, the 180° line)', () => {
  const MARS = DESTINATIONS.mars;
  const lines = typeBoundary(MARS, [0, 1460], [80, 520]);

  it('every point is where the transfer passes 180°: under it a day earlier, over it a day later', () => {
    // In 3D the two positions are never exactly opposite (Mars' orbit is tilted), so the angle
    // steps across 180° by the tilt instead of touching it.
    expect(lines.length).toBeGreaterThan(0);
    for (const seg of lines)
      for (const [dep, tof] of seg) {
        const at = (d: number, t: number) => transferAngleDeg(d, d + t, MARS) - 180;
        // Bisected along a lattice edge: the angle flips across it in flight time or departure.
        const flipsT = Math.sign(at(dep, tof - 1)) === -Math.sign(at(dep, tof + 1));
        const flipsD = Math.sign(at(dep - 1, tof)) === -Math.sign(at(dep + 1, tof));
        expect(flipsT || flipsD).toBe(true);
        expect(Math.abs(at(dep, tof))).toBeLessThan(2);
      }
  });

  it('traces a nearly vertical line too (Pluto: the angle changes little with flight time)', () => {
    const pluto = typeBoundary(DESTINATIONS.pluto, [0, 1460], [6000, 22000]);
    const pts = pluto.flat();
    expect(pts.length).toBeGreaterThan(50);
    // The line spans most of the flight-time axis.
    const tofs = pts.map((p) => p[1]);
    expect(Math.max(...tofs) - Math.min(...tofs)).toBeGreaterThan(10000);
  });

  it('runs through both Mars windows of 2026–2029, where the published Type I and II optima sit either side', () => {
    // NASA's 2026 Type I (Nov 14 → Aug 9 2027, 268 d) and Type II (Oct 31 → Aug 19 2027, 292 d).
    const at = (dep: number) =>
      lines.flat().reduce((b, p) => (Math.abs(p[0] - dep) < Math.abs(b[0] - dep) ? p : b));
    const typeI = { dep: 317, tof: 268 };
    const typeII = { dep: 303, tof: 292 };
    expect(at(typeI.dep)[1]).toBeGreaterThan(typeI.tof);
    expect(at(typeII.dep)[1]).toBeLessThan(typeII.tof);
  });

  it('a cell with no transfer is null, never a sentinel', () => {
    const g = computePorkchopGrid(
      REQ,
      () => {},
      () => false,
    )!;
    for (const row of g.grid) for (const dv of row) expect(dv === null || dv > 0).toBe(true);
  });
});

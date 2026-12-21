import { describe, it, expect } from 'vitest';
import { computePorkchopFields, transferAngleDeg, typeBoundary } from './lambert-grid';
import { DESTINATIONS, type DestinationId } from './lambert-grid.constants';

const REQ = {
  depRange: [0, 1460] as [number, number],
  arrRange: [80, 520] as [number, number],
  steps: [16, 12] as [number, number], // small grid keeps the test fast (192 cells vs 11,200)
};

/** Departure plus arrival |v∞| per cell (km/s), NaN where no transfer: the textbook Hohmann sum the
 *  windows are judged against. */
function vInfSum(dest: DestinationId, arrRange: [number, number] = REQ.arrRange): number[][] {
  const f = computePorkchopFields({ ...REQ, arrRange }, dest);
  return f.c3.map((row, j) => row.map((c3, i) => Math.sqrt(c3) + f.vInfArr[j][i]));
}
const minOf = (g: number[][]) => Math.min(...g.flat().filter(Number.isFinite));

describe('computePorkchopFields', () => {
  it('returns fields with the requested dimensions and uniform axes', () => {
    const f = computePorkchopFields(REQ, 'mars');
    expect(f.c3).toHaveLength(12);
    for (const row of f.c3) expect(row).toHaveLength(16);
    expect(f.depDays[0]).toBe(0);
    expect(f.depDays[15]).toBe(1460);
    expect(f.tofDays[0]).toBe(80);
    expect(f.tofDays[11]).toBe(520);
  });

  it('every Earth→Mars cell has a transfer, and none beats Hohmann’s ~5.6 km/s v∞ sum', () => {
    const g = vInfSum('mars');
    for (const row of g) for (const v of row) expect(Number.isFinite(v) && v > 0).toBe(true);
    expect(minOf(g)).toBeLessThan(10);
    expect(minOf(g)).toBeGreaterThan(5.5);
  });

  it.each([
    ['mercury', [80, 250]],
    ['venus', [80, 320]],
    ['mars', [80, 520]],
    ['jupiter', [400, 1500]],
    ['saturn', [800, 3000]],
    ['uranus', [3000, 6500]],
    ['neptune', [10000, 20000]],
    ['ceres', [120, 480]],
  ] as [DestinationId, [number, number]][])('finds transfers to %s', (dest, tof) => {
    const g = vInfSum(dest, tof);
    expect(g.flat().filter(Number.isFinite).length).toBeGreaterThan(0);
  });

  it('Earth → Jupiter costs more than Earth → Mars', () => {
    expect(minOf(vInfSum('jupiter', [400, 1500]))).toBeGreaterThan(minOf(vInfSum('mars')));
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
});

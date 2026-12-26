import { describe, expect, it } from 'vitest';
import { reentryCorridor } from './come-home';

// The corridor card on the kernel's flown model (audit C8, operator 2026-12-25): the paths are the
// flown trajectories at the chosen angle and the corridor's two edges.
type Fig = {
  skipBoundaryDeg: number;
  gLimitBoundaryDeg: number;
  captureAltKm: number;
  entryAltKm: number;
  entryAltSource?: string;
  paths: { chosen: [number, number][]; skip: [number, number][]; gLimit: [number, number][] };
  reference?: { labelKey: string; angleDeg: number; source: string }[];
};
const fig = (
  flightPathAngleDeg: number,
  over: Partial<Record<string, number | string>> = {},
): Fig =>
  reentryCorridor.compute({
    body: 'earth',
    entryVelocityKms: 11,
    flightPathAngleDeg,
    gLimit: 12,
    ballisticCoeff: 310,
    ...over,
  } as never).figure as unknown as Fig;
const end = (p: [number, number][]): [number, number] => p[p.length - 1];

describe('the corridor figure: the kernel flown', () => {
  it('every path starts at the entry interface', () => {
    const f = fig(6);
    for (const p of Object.values(f.paths)) {
      expect(p[0][0]).toBeCloseTo(0, 6);
      expect(p[0][1]).toBeCloseTo(f.entryAltKm, 3);
    }
  });

  it('inside the corridor: captured, down to the capture height', () => {
    const f = fig(6);
    expect(6).toBeGreaterThan(f.skipBoundaryDeg);
    expect(end(f.paths.chosen)[1]).toBeLessThanOrEqual(f.captureAltKm + 0.5);
  });

  it('shallower than the skip edge: it never comes down below the capture height', () => {
    const f = fig(3);
    expect(Math.min(...f.paths.chosen.map((q) => q[1]))).toBeGreaterThan(f.captureAltKm);
  });

  it('on Earth only, the flown lifting entries with their sources', () => {
    expect(fig(6).reference?.map((r) => [r.angleDeg, r.source])).toEqual([
      [6.48, 'R3'],
      [5.664, 'R11'],
    ]);
    expect(
      fig(8.6, { body: 'jupiter', entryVelocityKms: 47.4, gLimit: 250 }).reference,
    ).toBeUndefined();
  });
});

describe('the entry interface', () => {
  it("is a flown mission's: Apollo (R3), Pioneer Venus (R31), Galileo (R32)", () => {
    const earth = fig(6);
    expect(earth.entryAltKm).toBeCloseTo(121.92, 6);
    expect(earth.entryAltSource).toBe('R3');
    const venus = fig(65, { body: 'venus', entryVelocityKms: 11.2, gLimit: 160 });
    expect([venus.entryAltKm, venus.entryAltSource]).toEqual([200, 'R31']);
    const jupiter = fig(8.6, { body: 'jupiter', entryVelocityKms: 47.4, gLimit: 250 });
    expect([jupiter.entryAltKm, jupiter.entryAltSource]).toEqual([450, 'R32']);
  });
});

describe('a steep entry (the Venus preset)', () => {
  it('every path point is finite, so the figure can scale and draw them', () => {
    const venus = fig(65, { body: 'venus', entryVelocityKms: 11.2, gLimit: 160 });
    for (const p of Object.values(venus.paths))
      for (const [x, a] of p) {
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(a)).toBe(true);
      }
  });
});

import { describe, expect, it } from 'vitest';
import { entryCorridor } from './come-home';

type Fig = {
  skipBoundaryDeg: number;
  gLimitBoundaryDeg: number;
  captureAltKm: number;
  entryAltKm: number;
  paths: { chosen: [number, number][]; skip: [number, number][]; gLimit: [number, number][] };
  reference?: { labelKey: string; angleDeg: number; source: string }[];
};
const fig = (flightPathAngleDeg: number, over: Partial<Record<string, number>> = {}): Fig =>
  entryCorridor.compute({
    entryVelocityKms: 11,
    flightPathAngleDeg,
    gLimit: 12,
    scaleHeightKm: 7,
    bodyRadiusKm: 6371,
    surfaceGravityMs2: 9.81,
    ...over,
  }).figure as unknown as Fig;
const end = (p: [number, number][]): [number, number] => p[p.length - 1];

describe('the corridor figure: the kernel model drawn', () => {
  it('every path starts at the entry interface', () => {
    const f = fig(6);
    for (const p of Object.values(f.paths)) {
      expect(p[0][0]).toBe(0);
      expect(p[0][1]).toBeCloseTo(f.entryAltKm, 9);
    }
  });

  it('steeper than the skip limit: captured, ending on the capture floor', () => {
    const f = fig(6);
    expect(6).toBeGreaterThan(f.skipBoundaryDeg);
    expect(end(f.paths.chosen)[1]).toBeCloseTo(f.captureAltKm, 6);
  });

  it('shallower than the skip limit: back out through the entry interface, never below the floor', () => {
    const f = fig(3);
    expect(end(f.paths.chosen)[1]).toBeCloseTo(f.entryAltKm, 3);
    expect(Math.min(...f.paths.chosen.map((q) => q[1]))).toBeGreaterThan(f.captureAltKm);
  });

  it('the skip-limit path just grazes the floor', () => {
    const f = fig(6);
    expect(Math.min(...f.paths.skip.map((q) => q[1]))).toBeCloseTo(f.captureAltKm, 0);
  });

  it('on Earth only, the flown lifting entries with their sources', () => {
    expect(fig(6).reference?.map((r) => [r.angleDeg, r.source])).toEqual([
      [6.48, 'R3'],
      [5.664, 'R11'],
    ]);
    expect(fig(6, { bodyRadiusKm: 69911, surfaceGravityMs2: 24.79 }).reference).toBeUndefined();
  });
});

describe('the entry interface', () => {
  it("is Apollo's 400,000 ft (R3) on Earth, and an unsourced model setting elsewhere", () => {
    const earth = fig(6) as Fig & { entryAltSource?: string };
    expect(earth.entryAltKm).toBeCloseTo(121.92, 6);
    expect(earth.entryAltSource).toBe('R3');
    const venus = fig(6, { bodyRadiusKm: 6051.8, surfaceGravityMs2: 8.87 }) as Fig & {
      entryAltSource?: string;
    };
    expect(venus.entryAltSource).toBeUndefined();
  });
});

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
  type Sourced = Fig & { entryAltSource?: string };
  it("is a flown mission's where one defined it: Apollo (R3), Pioneer Venus (R31), Galileo (R32)", () => {
    const earth = fig(6) as Sourced;
    expect(earth.entryAltKm).toBeCloseTo(121.92, 6);
    expect(earth.entryAltSource).toBe('R3');
    const venus = fig(6, { bodyRadiusKm: 6052, surfaceGravityMs2: 8.87 }) as Sourced;
    expect([venus.entryAltKm, venus.entryAltSource]).toEqual([200, 'R31']);
    const jupiter = fig(6, {
      entryVelocityKms: 47.4,
      bodyRadiusKm: 71492,
      surfaceGravityMs2: 24.79,
      scaleHeightKm: 27,
    }) as Sourced;
    expect([jupiter.entryAltKm, jupiter.entryAltSource]).toEqual([450, 'R32']);
  });

  it('is an unsourced model setting on any other body', () => {
    const mars = fig(6, { bodyRadiusKm: 3389.5, surfaceGravityMs2: 3.71 }) as Sourced;
    expect(mars.entryAltKm).toBe(122);
    expect(mars.entryAltSource).toBeUndefined();
  });
});

describe('a steep entry (Venus preset, the g limit never reached)', () => {
  const venus = fig(65, {
    entryVelocityKms: 11.2,
    gLimit: 160,
    scaleHeightKm: 15.9,
    bodyRadiusKm: 6052,
    surfaceGravityMs2: 8.87,
  });

  it('every path point is finite, so the figure can scale and draw them', () => {
    for (const p of Object.values(venus.paths))
      for (const [x, a] of p) {
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(a)).toBe(true);
      }
  });

  it('a 90° path drops straight down from the interface to the capture floor', () => {
    const straight = fig(90, { gLimit: 300 }).paths.chosen;
    expect(straight[0]).toEqual([0, straight[0][1]]);
    expect(straight.at(-1)![0]).toBeCloseTo(0, 6);
    expect(straight.at(-1)![1]).toBeCloseTo(60, 6);
  });
});

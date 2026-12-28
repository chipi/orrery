import { describe, expect, it } from 'vitest';
import { reentryCorridor } from './come-home';
import { REFERENCE_CASES } from '../reference-cases';

// The corridor card on the kernel's flown model (audit C8, operator 2026-12-25): the paths are the
// flown trajectories at the chosen angle and the corridor's two edges.
type Fig = {
  skipBoundaryDeg: number;
  gLimitBoundaryDeg: number;
  captureAltKm: number;
  entryAltKm: number;
  entryAltSource?: string;
  paths: { chosen: [number, number][]; skip: [number, number][]; gLimit: [number, number][] };
  reference?: { labelKey: string; angleDeg: number; source: string; lifting: boolean }[];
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

describe('Mars and Titan (0.9.16)', () => {
  it("enter at their mission's interface, captured below its parachute height", () => {
    const mars = fig(15.474, { body: 'mars', entryVelocityKms: 5.8454, ballisticCoeff: 140 });
    expect([mars.entryAltKm, mars.entryAltSource, mars.captureAltKm]).toEqual([125, 'R56', 11.9]);
    const titan = fig(65.5, { body: 'titan', entryVelocityKms: 6.03, ballisticCoeff: 30 });
    expect([titan.entryAltKm, titan.entryAltSource, titan.captureAltKm]).toEqual([
      1270,
      'R57',
      157,
    ]);
  });

  it('marks each flown point lifting or ballistic (the legend heading follows it)', () => {
    const lifting = (body: string, angle: number, v: number) =>
      fig(angle, { body, entryVelocityKms: v, ballisticCoeff: 100 }).reference?.map(
        (r) => r.lifting,
      );
    expect(lifting('earth', 6, 11)).toEqual([true, true]); // Apollo 11, Artemis I
    expect(lifting('venus', 65, 11.2)).toEqual([false]); // Venera 13, a ballistic sphere
    expect(lifting('mars', 15.474, 5.8454)).toEqual([true]); // Curiosity
    expect(lifting('titan', 65.5, 6.03)).toEqual([false]); // Huygens
  });

  it('the flown entry lies inside the corridor at a 12 g limit: Curiosity, Huygens', () => {
    for (const [body, ref, bc] of [
      ['mars', REFERENCE_CASES.curiosity, 140],
      ['titan', REFERENCE_CASES.huygens, 30],
    ] as const) {
      const angle = -ref.values.entryAngle.value;
      const f = fig(angle, {
        body,
        entryVelocityKms: ref.values.entrySpeed.value,
        ballisticCoeff: bc,
        gLimit: 12,
      });
      expect(f.reference?.[0].labelKey, body).toBe(ref.labelKey);
      expect(angle, `${body} steeper than the skip edge`).toBeGreaterThan(f.skipBoundaryDeg);
      expect(angle, `${body} shallower than the g edge`).toBeLessThan(f.gLimitBoundaryDeg);
    }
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

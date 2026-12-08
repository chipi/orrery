import { describe, expect, it } from 'vitest';
import { entrySteering } from './descent';
import { simulateLiftingEntry } from '../systems/entry-steering';

type Fig = {
  trajectory: {
    altKm: number;
    speedKms: number;
    tS?: number;
    downrangeKm?: number;
    g?: number;
    cosBank?: number;
  }[];
  peakGeeAtEntry: number;
  reference: { angleDeg: number; source: string }[];
  referencePeaksG: number[];
};
const fig = (): Fig =>
  entrySteering.compute({ liftToDrag: 0.3, entryAngleDeg: 5.75, gLimitG: 12 })
    .figure as unknown as Fig;

describe('the entry-steering figure', () => {
  it('the trajectory covers the whole entry, not its first minute', () => {
    const tr = fig().trajectory;
    const end = tr[tr.length - 1];
    expect(tr.length).toBeLessThanOrEqual(300);
    expect(end.tS).toBeGreaterThan(200);
    expect(end.speedKms).toBeLessThan(0.41); // the aerodynamic phase ends at 400 m/s
    // its g strip peaks at the kernel's peak g (drag only), within a sample's spacing
    expect(Math.max(...tr.map((s) => s.g ?? 0))).toBeCloseTo(fig().peakGeeAtEntry, 0);
  });

  it('samples about once a second and keeps the end state', () => {
    const r = simulateLiftingEntry({
      entryVelocityMs: 11000,
      entryAngleDeg: 5.75,
      liftToDrag: 0.3,
      ballisticCoeff: 400,
      targetDecelG: 6,
    });
    const ts = r.trajectory.map((s) => s.tS);
    expect(ts[1] - ts[0]).toBeCloseTo(1, 6);
    expect(r.trajectory[r.trajectory.length - 1].downrangeKm).toBeCloseTo(r.downrangeM / 1000, 6);
  });

  it("Apollo 11's entry angle and its two load peaks come from R3", () => {
    const f = fig();
    expect(f.reference.map((q) => [q.angleDeg, q.source])).toEqual([
      [6.48, 'R3'],
      [5.664, 'R11'],
    ]);
    expect(f.referencePeaksG).toEqual([6.7, 6.1]);
  });
});

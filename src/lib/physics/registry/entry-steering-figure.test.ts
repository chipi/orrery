import { describe, expect, it } from 'vitest';
import { entrySteering } from './descent';
import { flyEntry } from '../descent/capsule-entry';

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
  bankDeg: number;
  reference: { angleDeg: number; source: string }[];
  referencePeaksG: number[];
};
const fig = (bankDeg = 60): Fig =>
  entrySteering.compute({ liftToDrag: 0.3, entryAngleDeg: 6.48, gLimitG: 12, bankDeg })
    .figure as unknown as Fig;

describe('the entry-steering figure', () => {
  it('the trajectory covers the whole entry, down to the parachutes', () => {
    const tr = fig().trajectory;
    const end = tr[tr.length - 1];
    expect(tr.length).toBeLessThanOrEqual(300);
    expect(end.tS).toBeGreaterThan(200);
    // the run ends with the entry, at the archetype's chute deploy (8 km)
    expect(end.altKm).toBeLessThan(8.5);
    // its g strip peaks at the kernel's peak g (drag only), within a sample's spacing
    expect(Math.max(...tr.map((s) => s.g ?? 0))).toBeCloseTo(fig().peakGeeAtEntry, 0);
    // the held bank is the strip's lift fraction throughout
    expect(tr.every((s) => Math.abs((s.cosBank ?? 0) - 0.5) < 1e-9)).toBe(true);
  });

  it('samples about once a second (thinned to 300 on a long entry) and keeps the end state', () => {
    const r = flyEntry(
      { entryVelocityMs: 11000, entryAngleDeg: 6.48, liftToDrag: 0.3, ballisticCoeff: 400 },
      0.5,
    );
    const ts = r.trajectory.map((s) => s.tS);
    expect(r.trajectory.length).toBeLessThanOrEqual(300);
    const span = ts[ts.length - 1] - ts[0];
    expect(ts[1] - ts[0]).toBeLessThanOrEqual(Math.max(1, span / 299) + 1);
    expect(r.trajectory[r.trajectory.length - 1].downrangeKm).toBeCloseTo(r.downrangeM / 1000, 0);
  });

  it('the held bank steers the load: more lift down, more g', () => {
    // measured on the kernel at Apollo 11's 6.48°: 0° skips out at 6.0 g, 60° 8.1 g, 75° 10.1 g
    const g = [45, 60, 75].map((b) => fig(b).peakGeeAtEntry);
    expect(g[0]).toBeLessThan(g[1]);
    expect(g[1]).toBeLessThan(g[2]);
    const up = entrySteering.compute({
      liftToDrag: 0.3,
      entryAngleDeg: 6.48,
      gLimitG: 12,
      bankDeg: 0,
    });
    expect(up.status.ok).toBe(false); // full lift up at the flown angle lofts back out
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

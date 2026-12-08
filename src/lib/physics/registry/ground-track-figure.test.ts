import { describe, expect, it } from 'vitest';
import { groundTrackShift } from './iss';

type Fig = {
  shiftDeg: number;
  inclinationDeg: number;
  altitudeKm: number;
  footprintDeg: number;
  nodesDeg: number[];
  track: { tMin: number; latDeg: number; lonDeg: number }[];
};
// ISS: inclination 51.6397° (R12), period 92.9 min (R18)
const iss = groundTrackShift.compute({ periodMin: 92.9, inclinationDeg: 51.6397 })
  .figure as unknown as Fig;

describe('the ground-track figure', () => {
  it('each lap crosses north 360°·T/T_sidereal farther west: 23.3° for the ISS', () => {
    expect(iss.shiftDeg).toBeCloseTo(23.29, 2);
    expect(iss.nodesDeg[1]).toBeCloseTo(-23.29, 2);
    expect(iss.nodesDeg[2]).toBeCloseTo(-46.58, 2);
  });

  it('the track reaches the inclination and no farther', () => {
    const maxLat = Math.max(...iss.track.map((p) => Math.abs(p.latDeg)));
    expect(maxLat).toBeLessThanOrEqual(51.6397 + 1e-9);
    expect(maxLat).toBeGreaterThan(51.6);
  });

  it('after one period the station is back on the equator, one shift west', () => {
    const p = iss.track.find((q) => Math.abs(q.tMin - 93) < 1e-9)!;
    expect(Math.abs(p.latDeg)).toBeLessThan(0.5);
    expect(p.lonDeg).toBeCloseTo(-23.1, 0);
  });

  it('the altitude from the period and the horizon footprint (≈ 420 km, ≈ 20.3°)', () => {
    expect(iss.altitudeKm).toBeGreaterThan(415);
    expect(iss.altitudeKm).toBeLessThan(430);
    expect(iss.footprintDeg).toBeCloseTo(20.3, 1);
  });

  it('longitudes stay in [-180, 180]', () => {
    for (const p of iss.track) {
      expect(p.lonDeg).toBeGreaterThanOrEqual(-180);
      expect(p.lonDeg).toBeLessThanOrEqual(180);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { groundTrackShift } from './iss';

type Fig = {
  shiftDeg: number;
  inclinationDeg: number;
  altitudeKm: number;
  footprintDeg: number;
  nodesDeg: number[];
  track: { tMin: number; latDeg: number; lonDeg: number }[];
  startIso: string;
  sun: { tMin: number; latDeg: number; lonDeg: number }[];
  observer: { latDeg: number; lonDeg: number; passTMin?: number; maxElevDeg?: number };
};
const CLOCK = { startIso: '2026-12-21', startUtcH: 12, latitudeDeg: 40, longitudeDeg: -74 };
// ISS: inclination 51.6397° (R12), period 92.9 min (R18)
const iss = groundTrackShift.compute({ periodMin: 92.9, inclinationDeg: 51.6397, ...CLOCK })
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

  it('the Sun at the December solstice noon UTC stands over the Tropic of Capricorn near 0°', () => {
    expect(iss.startIso).toBe('2026-12-21T12:00:00.000Z');
    const s0 = iss.sun[0];
    expect(s0.tMin).toBe(0);
    expect(s0.latDeg).toBeCloseTo(-23.44, 1);
    // the equation of time near the solstice is about +2 min: the sub-point sits ~0.5° west of 0°
    expect(Math.abs(s0.lonDeg)).toBeLessThan(1.5);
    // an hour later it has moved 15° west
    const s60 = iss.sun.find((s) => s.tMin === 60)!;
    expect(s60.lonDeg - s0.lonDeg).toBeCloseTo(-15, 0);
  });

  it('your location: a pass when the track comes 10° up, none from beyond its reach', () => {
    // the first lap's northward arc runs up through the Atlantic toward 40° N; a point on it passes
    const on = iss.track.find((p) => p.tMin === 20)!;
    const near = groundTrackShift.compute({
      periodMin: 92.9,
      inclinationDeg: 51.6397,
      ...CLOCK,
      latitudeDeg: on.latDeg,
      longitudeDeg: on.lonDeg,
    }).figure as unknown as Fig;
    expect(near.observer.passTMin).toBeLessThanOrEqual(20);
    expect(near.observer.maxElevDeg).toBeGreaterThan(80);
    // the North Pole is out of a 51.6° orbit's view: no pass
    const pole = groundTrackShift.compute({
      periodMin: 92.9,
      inclinationDeg: 51.6397,
      ...CLOCK,
      latitudeDeg: 89,
      longitudeDeg: 0,
    }).figure as unknown as Fig;
    expect(pole.observer.passTMin).toBeUndefined();
  });

  it('longitudes stay in [-180, 180]', () => {
    for (const p of iss.track) {
      expect(p.lonDeg).toBeGreaterThanOrEqual(-180);
      expect(p.lonDeg).toBeLessThanOrEqual(180);
    }
  });
});

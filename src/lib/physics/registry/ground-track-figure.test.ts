import { describe, expect, it } from 'vitest';
import { groundTrackShift, issPass } from './iss';
import { stationTle, stationTleBlock } from '../satellite/stations';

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
const MODEL = { orbit: 'model', tle: '', periodMin: 92.9, inclinationDeg: 51.6397, ...CLOCK };
// the bundled ISS element set's epoch day: the real-ISS cases run beside it
const EPOCH_DAY = new Date((stationTle('iss').epochJd - 2_440_587.5) * 86_400_000)
  .toISOString()
  .slice(0, 10);
const iss = groundTrackShift.compute(MODEL).figure as unknown as Fig;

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
      ...MODEL,
      latitudeDeg: on.latDeg,
      longitudeDeg: on.lonDeg,
    }).figure as unknown as Fig;
    expect(near.observer.passTMin).toBeLessThanOrEqual(20);
    expect(near.observer.maxElevDeg).toBeGreaterThan(80);
    // the North Pole is out of a 51.6° orbit's view: no pass
    const pole = groundTrackShift.compute({
      ...MODEL,
      latitudeDeg: 89,
      longitudeDeg: 0,
    }).figure as unknown as Fig;
    expect(pole.observer.passTMin).toBeUndefined();
  });

  it('the real ISS: its element set sets the period and inclination, and its age is disclosed', () => {
    const r = groundTrackShift.compute({
      ...MODEL,
      orbit: 'iss',
      tle: stationTleBlock('iss'),
      startIso: EPOCH_DAY,
      startUtcH: 0,
    });
    const f = r.figure as unknown as Fig & {
      periodMin: number;
      elementSet: { epochIso: string; ageDays: number };
    };
    expect(r.status.ok).toBe(true);
    expect(f.elementSet.epochIso.slice(0, 10)).toBe(EPOCH_DAY);
    expect(r.epochAgeDays).toBeCloseTo(f.elementSet.ageDays, 9);
    expect(r.epochAgeDays).toBeLessThan(1);
    expect(f.periodMin).toBeGreaterThan(91);
    expect(f.periodMin).toBeLessThan(94);
    const maxLat = Math.max(...f.track.map((p) => Math.abs(p.latDeg)));
    expect(maxLat).toBeGreaterThan(51);
    expect(maxLat).toBeLessThan(52.2);
    expect(f.nodesDeg.length).toBe(3);
  });

  it('the real ISS passes you when the iss-pass card says it does, as high', () => {
    const tle = stationTleBlock('iss');
    // the card searches from the first whole hour that is not already inside a pass
    const ask = (h: number) => {
      const from = `${EPOCH_DAY}T${String(h).padStart(2, '0')}:00:00Z`;
      return {
        from,
        card: issPass.compute({ latitudeDeg: 40, longitudeDeg: -74, dateIso: from, tle }),
      };
    };
    let h = 0;
    while (ask(h).card.values.minutesUntilPass?.value < 20 && h < 23) h += 1;
    const { from, card } = ask(h);
    expect(card.status.ok).toBe(true);
    // the card's pass starts at rise; the track's when it clears 10°, a few minutes later
    const passStart = new Date(from).getTime() + card.values.minutesUntilPass.value * 60_000;
    // start the track on the whole half hour before the pass
    const startMs = Math.floor((passStart - 10 * 60_000) / 1_800_000) * 1_800_000;
    const d = new Date(startMs);
    const r = groundTrackShift.compute({
      ...MODEL,
      orbit: 'iss',
      tle,
      startIso: d.toISOString().slice(0, 10),
      startUtcH: d.getUTCHours() + d.getUTCMinutes() / 60,
      latitudeDeg: 40,
      longitudeDeg: -74,
    });
    const o = (r.figure as unknown as Fig).observer;
    expect(o.passTMin).toBeDefined();
    const lagMs = startMs + o.passTMin! * 60_000 - passStart;
    expect(lagMs).toBeGreaterThanOrEqual(-60_000);
    expect(lagMs).toBeLessThan(5 * 60_000);
    // the same look angles, sampled each minute against the card's 30 s: measured equal (19.1°)
    expect(Math.abs(o.maxElevDeg! - card.values.maxAltitudeDeg.value)).toBeLessThan(1.5);
  });

  it('without an element set the real-ISS track fails honestly', () => {
    const r = groundTrackShift.compute({ ...MODEL, orbit: 'iss', tle: '' });
    expect(r.status.ok).toBe(false);
  });

  it('longitudes stay in [-180, 180]', () => {
    for (const p of iss.track) {
      expect(p.lonDeg).toBeGreaterThanOrEqual(-180);
      expect(p.lonDeg).toBeLessThanOrEqual(180);
    }
  });
});

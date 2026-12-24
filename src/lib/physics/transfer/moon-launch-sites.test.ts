import { describe, expect, it } from 'vitest';
import { geoTransferDv } from './lambert-geocentric';
import { EPOCH_JD, moonEquatorialKm } from './lambert-geocentric-grid.constants';
import {
  MOON_SITES,
  MOON_SITE_IDS,
  ascentLossKms,
  inclinationForAzimuth,
  siteInclination,
} from './moon-launch-sites';
import { REF_SOURCES, REFERENCE_CASES } from '../reference-cases';

const apollo = REFERENCE_CASES.apollo11.values;
// Apollo 11's TLI cutoff, GET 002:50:03, 1969-07-16 16:22 UTC (R5), and its coast to LOI (R5).
const TLI_JD = 2_440_419.182;

describe('the Moon chart per launch site (RFC-046 step 3)', () => {
  it('every site cites a ledger source; the two without a primary one are marked secondary', () => {
    for (const id of MOON_SITE_IDS) {
      const s = MOON_SITES[id];
      const src = REF_SOURCES[s.source as keyof typeof REF_SOURCES];
      expect(src, id).toBeDefined();
      expect(!src.primary, id).toBe(s.secondary === true);
      expect(Boolean(s.azimuthsDeg) !== Boolean(s.inclinationsDeg), id).toBe(true);
    }
    expect(MOON_SITE_IDS.filter((id) => MOON_SITES[id].secondary)).toEqual([
      'vostochny',
      'wenchang',
    ]);
  });

  it('Apollo 11 from Kennedy on its own dates: TLI within 2 % and LOI within 7 % of the flown burns', () => {
    const r = geoTransferDv(TLI_JD - EPOCH_JD, 3.04, MOON_SITES.kennedy);
    expect(r.feasible).toBe(true);
    // R3: TLI 10,441 ft/s; LOI-1 2,918 ft/s, into a 60 × 170 nmi ellipse (the model: a circular
    // 100 km orbit, a little dearer) from a 200 km parking orbit (Apollo's: 190 km).
    expect(Math.abs(r.tli / apollo.tliDv.value - 1)).toBeLessThan(0.02);
    expect(r.loi / apollo.loi1Dv.value - 1).toBeGreaterThan(0);
    expect(r.loi / apollo.loi1Dv.value - 1).toBeLessThan(0.07);
    expect(r.planeChangeDeg).toBeLessThan(1e-6);
  });

  it('a range reaches its inclinations; a list only its own; the cheaper reaching plane wins', () => {
    // Kennedy: due east is its latitude; the Moon's declination above it steers the launch.
    expect(siteInclination(MOON_SITES.kennedy, 10).incDeg).toBeCloseTo(28.6082, 9);
    expect(siteInclination(MOON_SITES.kennedy, 10).inPlane).toBe(true);
    expect(siteInclination(MOON_SITES.kennedy, 30).incDeg).toBe(30);
    // its farther limit, 108° (with Earth's rotation: a little more than 72° gives)
    expect(siteInclination(MOON_SITES.kennedy, 40).inPlane).toBe(false);
    expect(siteInclination(MOON_SITES.kennedy, 40).incDeg).toBeCloseTo(
      inclinationForAzimuth(MOON_SITES.kennedy.latDeg, 108),
      6,
    );
    // Apollo 11's flight azimuth 72.058° (SP-4029) against its flown 32.521° (R34)
    expect(
      Math.abs(
        inclinationForAzimuth(MOON_SITES.kennedy.latDeg, 72.058) - apollo.parkingInclination.value,
      ),
    ).toBeLessThan(0.5);
    // Baikonur: Proton's standard planes only (R47)
    expect(siteInclination(MOON_SITES.baikonur, 20).incDeg).toBe(51.5);
    expect(siteInclination(MOON_SITES.baikonur, 60).incDeg).toBe(64.8);
    // Tanegashima: 31.0° (above its 30.4° N, no dogleg) beats 30.0° (a dogleg)
    expect(siteInclination(MOON_SITES.tanegashima, 10).incDeg).toBe(31);
    // Sriharikota: its flown 21.3° only
    expect(siteInclination(MOON_SITES.sriharikota, 25)).toEqual({ incDeg: 21.3, inPlane: false });
  });

  it('the ascent: nothing due east, the rotation lost when steered, a dogleg below the latitude', () => {
    expect(ascentLossKms(MOON_SITES.kennedy, MOON_SITES.kennedy.latDeg)).toBeCloseTo(0, 9);
    // Apollo 11's 32.521° from Kennedy: tens of m/s of Earth's 408 m/s there
    expect(ascentLossKms(MOON_SITES.kennedy, 32.521)).toBeGreaterThan(0.01);
    expect(ascentLossKms(MOON_SITES.kennedy, 32.521)).toBeLessThan(0.06);
    // Tanegashima 30.0° from 30.4° N: 2 · 7.78 · sin 0.2° ≈ 54 m/s
    expect(ascentLossKms(MOON_SITES.tanegashima, 30)).toBeCloseTo(0.0543, 3);
  });

  it('a day the Moon stands beyond a site’s planes: the TLI carries the plane change, and costs more', () => {
    // the first day of 2026–29 the Moon's declination exceeds Sriharikota's 21.3°
    let day = 0;
    while (Math.abs((Math.asin(moonUnitZ(day + 4)) * 180) / Math.PI) <= 22) day += 0.5;
    const s = geoTransferDv(day, 4, MOON_SITES.sriharikota);
    const k = geoTransferDv(day, 4, MOON_SITES.kennedy);
    expect(s.feasible && k.feasible).toBe(true);
    expect(s.planeChangeDeg).toBeGreaterThan(0.5);
    expect(k.planeChangeDeg).toBeLessThan(1e-6);
    expect(s.tli).toBeGreaterThan(k.tli);
  });
});

function moonUnitZ(gridDay: number): number {
  const { pos } = moonEquatorialKm(EPOCH_JD + gridDay);
  return pos.z / Math.hypot(pos.x, pos.y, pos.z);
}

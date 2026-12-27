import { readFileSync } from 'node:fs';
import { integrateDescent } from '../descent/descent-physics';
import { expandDescentProfile, type RawDescentProfile } from '../descent/descent-profile-registry';
import { visViva } from '../mechanics/orbits';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  captureBurn,
  departureBurn,
  ENTRY_CEILING_KMS,
  moonLandingFromCircular,
  MOON_PDI_ALT_KM,
  MOON_POWERED_DESCENT_KMS,
  missionDv,
  missionDvAll,
  hillRadiusKm,
  planCaptureOrbit,
  planCaptureOrbitSummary,
} from './mission-dv';
import { GM_KM3_S2, sphereOfInfluenceKm } from './planet-constants';
import { MOONS } from './moon-transfer.constants';
import { REFERENCE_CASES } from '../reference-cases';
import { MU_MOON_KM3_S2, R_MOON_KM } from '../util/constants';
import { loadHorizonsOrbitsFromDisk } from '../ephemeris/horizons-orbits-disk';

beforeAll(() => loadHorizonsOrbitsFromDisk());

describe('what a mission burns (RFC-044)', () => {
  it('Juno: the capture burn into its flown first orbit is within 5 % below the flown JOI', () => {
    // JPL Horizons (-61, centre @599): on 2016-06-20 Juno was 1.189e7 km out at 7.082 km/s, so its
    // arrival v∞ was 5.371 km/s; its first orbit from Horizons is 75,408 km × 8.095e6 km (53.3 d).
    // Flown JOI: 541.7 m/s (Horizons record). The impulsive burn omits the 35-minute burn's
    // gravity loss, so it comes out lower.
    const dv = captureBurn(5.371, GM_KM3_S2.jupiter, 75_408, 8.095e6) * 1000;
    expect(dv).toBeLessThan(541.7);
    expect(dv).toBeGreaterThan(541.7 * 0.95);
  });

  it('the departure burn from the 200 km parking orbit: escape alone costs 3.2 km/s', () => {
    expect(departureBurn(0)).toBeCloseTo(3.22, 2);
    expect(departureBurn(2.9)).toBeGreaterThan(departureBurn(0));
  });

  it('the spheres of influence come out as published (Mars ~0.58, Jupiter ~48 million km)', () => {
    expect(sphereOfInfluenceKm('mars') / 1e6).toBeCloseTo(0.58, 1);
    expect(sphereOfInfluenceKm('jupiter') / 1e6).toBeCloseTo(48.2, 0);
  });

  it('a flyby pays only the departure; an orbit adds the capture; an airless landing adds a descent', () => {
    const dep = 300;
    const tof = 95; // Mercury, inside its chart
    const fly = missionDv('mercury', 'FLYBY', dep, tof);
    const orb = missionDv('mercury', 'ORBIT', dep, tof);
    const land = missionDv('mercury', 'LANDING', dep, tof);
    expect(fly.burns.map((b) => b.kind)).toEqual(['departure']);
    expect(orb.burns.map((b) => b.kind)).toEqual(['departure', 'capture']);
    expect(land.burns.map((b) => b.kind)).toEqual(['departure', 'capture', 'descent']);
    expect(orb.total).toBeGreaterThan(fly.total);
    expect(land.total).toBeGreaterThan(orb.total);
    expect(fly.total).toBeCloseTo(departureBurn(fly.vInfDep!), 9);
  });

  it('Mars and Venus landings go straight in through the air: departure plus the entry-landing figure', () => {
    const land = missionDv('mars', 'LANDING', 303, 292);
    expect(land.burns.map((b) => b.kind)).toEqual(['departure', 'entry-landing']);
    expect(land.burns[1].dv).toBe(0.3);
    expect(land.entrySpeed!).toBeGreaterThan(5);
    expect(land.entrySpeed!).toBeLessThan(6.5); // Phoenix 5.6, MSL 5.9 km/s (Edquist et al. 2010)
    expect(missionDv('venus', 'LANDING', 300, 150).burns[1]).toEqual({
      kind: 'entry-landing',
      dv: 0,
    });
  });

  it('Bennu: orbiting or landing is a rendezvous at the arrival speed', () => {
    const r = missionDv('bennu', 'ORBIT', 1050, 280);
    expect(r.burns.map((b) => b.kind)).toEqual(['departure', 'rendezvous']);
    expect(r.burns[1].dv).toBeCloseTo(r.vInfArr!, 9);
  });

  it('a planet’s moon: departure plus the 3D moon insertion; Titan lands on its air', () => {
    const eu = missionDv('europa', 'ORBIT', 1092, 1100);
    expect(eu.burns.map((b) => b.kind)).toEqual(['departure', 'moon-insertion']);
    expect(eu.outOfPlaneDeg).toBeGreaterThanOrEqual(0);
    const ti = missionDv('titan', 'LANDING', 921, 2133);
    expect(ti.burns.map((b) => b.kind)).toEqual(['departure', 'entry-landing']);
  });

  it('the Moon: TLI, LOI into the 100 km orbit, then the flown descent of about 2.15 km/s (F2)', () => {
    const land = missionDv('moon', 'LANDING', 312, 5);
    expect(land.burns.map((b) => b.kind)).toEqual(['departure', 'lunar-insertion', 'descent']);
    // the descent-orbit burn to 15 km, then Apollo 11's powered descent through the integrator
    // (Apollo 11 flew ~2.09 km/s for the two); a Hohmann drop to the surface was 1.73
    expect(land.burns[2].dv).toBeGreaterThan(2.1);
    expect(land.burns[2].dv).toBeLessThan(2.2);
    expect(moonLandingFromCircular(MU_MOON_KM3_S2, 1837, 1737)).toBeCloseTo(land.burns[2].dv, 9);
  });

  it("the powered-descent constant is the kernel integrator's own number (F2)", () => {
    const rLlo = R_MOON_KM + 100;
    const rp = R_MOON_KM + MOON_PDI_ALT_KM;
    const vp = visViva(rp, (rLlo + rp) / 2, MU_MOON_KM3_S2);
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/apollo11.json', 'utf-8'),
    ) as RawDescentProfile;
    const run = integrateDescent(
      expandDescentProfile({
        ...raw,
        entryState: { ...raw.entryState, altitudeM: MOON_PDI_ALT_KM * 1000, velocityMs: vp * 1000 },
      }),
    );
    expect(run.touchdownSuccess).toBe(true);
    expect(run.retroDvMs / 1000).toBeCloseTo(MOON_POWERED_DESCENT_KMS, 3);
    // and within 2 % of Apollo 11's flown 6,930 ft/s (Mission Report Table 7-V)
    const flown = REFERENCE_CASES.apollo11.values.poweredDescentDv.value;
    expect(Math.abs(MOON_POWERED_DESCENT_KMS / flown - 1)).toBeLessThan(0.02);
  });

  it('/plan’s capture ellipse: periapsis 1.1 radii, apoapsis a third of the sphere of influence', () => {
    const { rp, ra } = planCaptureOrbit('jupiter');
    expect(rp).toBeCloseTo(1.1 * 71_492, 3);
    expect(ra).toBeCloseTo(sphereOfInfluenceKm('jupiter') / 3, 3);
  });

  it('a gas giant has no Landing; every type comes from the one transfer', () => {
    const all = missionDvAll('jupiter', 1092, 1100);
    expect(Object.keys(all).sort()).toEqual(['FLYBY', 'ORBIT']);
    expect(missionDv('jupiter', 'LANDING', 1092, 1100).feasible).toBe(false);
    expect(all.ORBIT!.vInfDep).toBe(all.FLYBY!.vInfDep);
  });

  it('a landing entering faster than any flown entry is no landing (Pathfinder, Venera 8, Huygens)', () => {
    // Mars, 2026: a fast Type I arrival enters far above Pathfinder's 7.264 km/s.
    let refused = 0;
    let flown = 0;
    for (let tof = 80; tof <= 520; tof += 20) {
      const m = missionDv('mars', 'LANDING', 303, tof);
      if (m.limit === 'entry-speed') {
        refused++;
        expect(m.feasible).toBe(false);
        expect(m.entrySpeed!).toBeGreaterThan(ENTRY_CEILING_KMS.mars);
      } else if (m.feasible) {
        flown++;
        expect(m.entrySpeed!).toBeLessThanOrEqual(ENTRY_CEILING_KMS.mars);
      }
    }
    expect(refused).toBeGreaterThan(0);
    expect(flown).toBeGreaterThan(0);
    // The flyby and the orbit at the same dates stay.
    expect(missionDv('mars', 'ORBIT', 303, 100).feasible).toBe(true);
  });

  it('a moon trip carries the speed at the moon; Titan’s landing has an entry speed', () => {
    const ti = missionDvAll('titan', 921, 2133);
    expect(ti.FLYBY!.vInfArr).toBeGreaterThan(0);
    expect(ti.LANDING!.entrySpeed).toBeDefined();
  });

  it('Phobos and Deimos hold no 100 km orbit: arriving there is a rendezvous', () => {
    for (const id of ['phobos', 'deimos'] as const) {
      const moon = MOONS.find((m) => m.id === id)!;
      expect(hillRadiusKm(moon)).toBeLessThan(30);
      const all = missionDvAll(id, 303, 300);
      expect(all.ORBIT!.burns.map((b) => b.kind)).toEqual(['departure', 'rendezvous']);
      expect(all.ORBIT!.burns[1].dv).toBeCloseTo(all.ORBIT!.vInfArr!, 9);
    }
    expect(missionDvAll('europa', 1092, 1100).ORBIT!.burns[1].kind).toBe('moon-insertion');
  });

  it('the Earth→Moon chart has a launch energy, negative (still bound to Earth)', () => {
    const c3 = missionDv('moon', 'ORBIT', 312, 5).c3!;
    expect(c3).toBeLessThan(0);
    expect(c3).toBeGreaterThan(-3);
  });

  it('Ceres, Vesta and Psyche are captured like a planet: cheaper than matching their speed', () => {
    for (const [id, dep, tof, saving] of [
      ['ceres', 900, 300, 0.3],
      ['vesta', 900, 300, 0.2],
      ['psyche', 900, 400, 0.08],
    ] as const) {
      const all = missionDvAll(id, dep, tof);
      if (!all.ORBIT!.feasible) continue;
      expect(all.ORBIT!.burns[1].kind).toBe('capture');
      expect(all.ORBIT!.vInfArr! - all.ORBIT!.burns[1].dv).toBeGreaterThan(saving);
      expect(all.LANDING!.burns.map((b) => b.kind)).toEqual(['departure', 'capture', 'descent']);
    }
  });

  it('the capture orbit a reader sees: Mars 340 km × 192,000 km, 10.8 days; Jupiter 148 days', () => {
    const m = planCaptureOrbitSummary('mars');
    expect(m.periapsisAltKm).toBeCloseTo(339.6, 0);
    expect(m.apoapsisKm / 1000).toBeCloseTo(192.4, 0);
    expect(m.periodDays).toBeCloseTo(10.8, 1);
    expect(planCaptureOrbitSummary('jupiter').periodDays).toBeCloseTo(148.2, 0);
  });
});

import { describe, expect, it } from 'vitest';
import { arrivalClock, arrivalPath, periapsisForEntry } from './arrival-path';
import { ENTRY_RADIUS_KM, missionDv, planCaptureOrbit } from './mission-dv';
import { GM_KM3_S2, EQUATORIAL_RADIUS_KM, sphereOfInfluenceKm } from './planet-constants';

const MARS = { mu: GM_KM3_S2.mars, soiKm: sphereOfInfluenceKm('mars') };

describe('arrivalPath', () => {
  it("Mars Orbit at NASA's 2026 dates: /plan's capture burn, from the sphere of influence", () => {
    const m = missionDv('mars', 'ORBIT', 303, 292);
    const { rp, ra } = planCaptureOrbit('mars');
    const p = arrivalPath({ ...MARS, vInf: m.vInfArr!, kind: 'capture', rp, ra });
    expect(p.dv).toBeCloseTo(m.burns.find((b) => b.kind === 'capture')!.dv, 6);
    expect(p.vPeriIn).toBeCloseTo(5.5115, 3);
    expect(p.vPeriOut).toBeCloseTo(4.743, 3);
    expect(p.tStart / 86400).toBeCloseTo(-2.355, 2);
    expect(p.periodS! / 86400).toBeCloseTo(10.79, 2);
    expect(p.at(p.tStart).r).toBeCloseTo(MARS.soiKm, -1);
    expect(p.at(0).r).toBeCloseTo(rp, 3);
    expect(p.at(p.periodS! / 2).r).toBeCloseTo(ra, -1);
    expect(p.at(p.tEnd).r).toBeCloseTo(rp, 0);
  });

  it('a Jupiter flyby at 1.1 radii is symmetric and turns 157°', () => {
    const p = arrivalPath({
      mu: GM_KM3_S2.jupiter,
      soiKm: sphereOfInfluenceKm('jupiter'),
      vInf: 5.708,
      kind: 'flyby',
      rp: 1.1 * EQUATORIAL_RADIUS_KM.jupiter,
    });
    expect(p.turnDeg).toBeCloseTo(157.1, 1);
    expect(p.dv).toBe(0);
    expect(p.at(-86400).r).toBeCloseTo(p.at(86400).r, 3);
    expect(p.at(p.tEnd).r).toBeCloseTo(sphereOfInfluenceKm('jupiter'), -2);
  });

  it("a Mars entry meets the interface at the trip's speed and Curiosity's flown angle", () => {
    const vInf = missionDv('mars', 'LANDING', 303, 292).vInfArr!;
    const re = ENTRY_RADIUS_KM.mars;
    const p = arrivalPath({
      ...MARS,
      vInf,
      kind: 'entry',
      entryRadiusKm: re,
      entryAngleDeg: 15.474,
    });
    expect(p.entrySpeed).toBeCloseTo(missionDv('mars', 'LANDING', 303, 292).entrySpeed!, 6);
    const end = p.at(p.tEnd);
    expect(end.r).toBeCloseTo(re, 0);
    // the flight-path angle at the interface: cos γ = h / (r v)
    const h = p.rp * p.vPeriIn;
    expect((Math.acos(h / (end.r * end.speed)) * 180) / Math.PI).toBeCloseTo(15.474, 2);
    expect(p.tEnd).toBeLessThan(0);
    expect(periapsisForEntry(MARS.mu, vInf, re, 0)).toBeCloseTo(re, 6);
  });
});

describe('arrivalClock', () => {
  it('runs monotonically from the start to the end, slowest around periapsis', () => {
    const p = { tStart: -200000, tEnd: 900000 };
    const c = arrivalClock(p);
    expect(c(0)).toBe(p.tStart);
    expect(c(1)).toBe(p.tEnd);
    let prev = -Infinity;
    for (let u = 0; u <= 1; u += 0.01) {
      expect(c(u)).toBeGreaterThanOrEqual(prev);
      prev = c(u);
    }
    const rate = (u: number) => (c(u + 0.001) - c(u)) / 0.001;
    expect(rate(0.5)).toBeLessThan(rate(0.1) / 10);
    expect(rate(0.5)).toBeLessThan(rate(0.9) / 10);
  });

  it('an entry ends at its interface, the last window slowed', () => {
    const c = arrivalClock({ tStart: -200000, tEnd: -1000 });
    expect(c(1)).toBe(-1000);
    expect(c(0.65)).toBeCloseTo(-2200, 6);
  });
});

describe('a moon trip in two legs (RFC-044 step 6c)', () => {
  it("Europa's insertion is the kernel's MOI: a capture into the circular 100 km orbit", async () => {
    const { interplanetaryMoonDv } = await import('./moon-transfer');
    const { MOONS, lowOrbitRadiusKm } = await import('./moon-transfer.constants');
    const { DESTINATIONS } = await import('./lambert-grid.constants');
    const europa = MOONS.find((m) => m.id === 'europa')!;
    const k = interplanetaryMoonDv(1091.71, 2091.71, 1000 / 365.25, DESTINATIONS.jupiter, europa);
    const rLo = lowOrbitRadiusKm(europa);
    const p = arrivalPath({
      mu: europa.muMoon,
      soiKm: 9700,
      vInf: k.vInfMoon!,
      kind: 'capture',
      rp: rLo,
      ra: rLo,
    });
    expect(p.dv).toBeCloseTo(k.moi!, 9);
  });

  it('the host leg ends at the moon orbit, at the speed the energy gives there', () => {
    const mu = GM_KM3_S2.jupiter;
    const p = arrivalPath({
      mu,
      soiKm: sphereOfInfluenceKm('jupiter'),
      vInf: 6.51,
      kind: 'meet',
      rp: 671100,
    });
    expect(p.tEnd).toBe(0);
    expect(p.at(0).r).toBeCloseTo(671100, 0);
    expect(p.at(0).speed).toBeCloseTo(Math.sqrt(6.51 ** 2 + (2 * mu) / 671100), 9);
  });
});

describe('a rendezvous at a small body (6d)', () => {
  it('Bennu: the burn is the whole arrival speed (its gravity barely pulls), then the craft holds', () => {
    const mu = 4.892e-9;
    const p = arrivalPath({ mu, soiKm: 500, vInf: 1.5, kind: 'rendezvous', rp: 2.5 });
    expect(p.dv).toBeCloseTo(1.5, 6);
    expect(p.at(p.tEnd).speed).toBe(0);
    expect(p.at(p.tEnd).r).toBe(2.5);
    expect(p.at(p.tStart).r).toBeCloseTo(500, 0);
  });
});

describe('arrivalUAt', () => {
  it('inverts the act clock: periapsis, the start and the end', async () => {
    const { arrivalClock, arrivalUAt } = await import('./arrival-path');
    const path = { tStart: -7_000_000, tEnd: 4_600_000 };
    const clock = arrivalClock(path);
    for (const u of [0, 0.2, 0.4, 0.5, 0.65, 0.9, 1])
      expect(clock(arrivalUAt(path, clock(u)))).toBeCloseTo(clock(u), 0);
    expect(clock(arrivalUAt(path, 0))).toBeCloseTo(0, 0);
  });
});

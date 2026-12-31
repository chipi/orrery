import { describe, it, expect } from 'vitest';
import { interplanetaryMoonDv } from './moon-transfer';
import { missionDv } from './mission-dv';
import { MOONS, moonOrbitRadiusKm, type MoonParams } from './moon-transfer.constants';
import { DESTINATIONS } from '$lib/physics/transfer/lambert-grid.constants';

/**
 * Honesty bar for ADR-086: the Earth→moon multi-leg model is a 2D two-body
 * teaching estimate, but it only ships if the numbers match reality — the
 * Kepler-derived orbital radii match JPL, the arrival v∞ matches known flyby
 * speeds, and the direct-capture ∆v matches the "moon capture is brutal at the
 * giants" literature.
 */

// Known JPL semi-major axes around the host (km) — the derivation must match.
const KNOWN_A_KM: Record<string, number> = {
  phobos: 9376,
  deimos: 23463,
  io: 421800,
  europa: 671100,
  ganymede: 1070400,
  callisto: 1882700,
  titan: 1221870,
  enceladus: 238040,
  triton: 354759,
};

function moon(id: string): MoonParams {
  const m = MOONS.find((x) => x.id === id);
  if (!m) throw new Error(`no moon ${id}`);
  return m;
}

/** Each moon's cheapest cell, computed once for the file (the 3D moon leg costs ~1 ms a cell). */
const minTotalMemo = new Map<string, ReturnType<typeof minTotalOf>>();
function minTotal(m: MoonParams) {
  if (!minTotalMemo.has(m.id)) minTotalMemo.set(m.id, minTotalOf(m));
  return minTotalMemo.get(m.id)!;
}

/** The cheapest Orbit cell over a coarse lattice of the host's dep/tof grid, priced by the one
 *  mission formula (`missionDv`, RFC-044), with the moon leg's own numbers at that cell. 13 × 13
 *  cells: the moon leg costs ~1 ms a cell, and a loaded CI runner must stay under the 5 s default. */
function minTotalOf(m: MoonParams) {
  const host = DESTINATIONS[m.host as keyof typeof DESTINATIONS];
  // Host TOF bands mirror the precompute DestinationSpec ranges.
  const [tofStart, tofEnd] =
    m.host === 'mars'
      ? [80, 520]
      : m.host === 'jupiter'
        ? [400, 1500]
        : m.host === 'saturn'
          ? [800, 3000]
          : [10000, 20000]; // neptune
  let best = { total: Infinity, dep: 0, tof: 0 };
  for (let dep = 0; dep <= 360; dep += 30) {
    for (let k = 0; k <= 12; k++) {
      const tof = tofStart + (k / 12) * (tofEnd - tofStart);
      const r = missionDv(m.id as never, 'ORBIT', dep, tof);
      if (r.feasible && r.total < best.total) best = { total: r.total, dep, tof };
    }
  }
  const leg = interplanetaryMoonDv(best.dep, best.dep + best.tof, best.tof / 365.25, host, m);
  return { ...leg, total: best.total };
}

describe('moonOrbitRadiusKm — Kepler derivation matches JPL (≤0.1%)', () => {
  for (const m of MOONS) {
    it(`${m.id}: derived a within 0.1% of JPL`, () => {
      const derived = moonOrbitRadiusKm(m);
      const known = KNOWN_A_KM[m.id];
      expect(Math.abs(derived - known) / known).toBeLessThan(0.001);
    });
  }
});

describe('interplanetaryMoonDv — honesty bar (ADR-086)', () => {
  it('Europa direct capture is expensive but physical (~11–15 km/s of burns)', () => {
    // Direct Europa EOI is ~5 km/s on top of the departure burn (the chart's 11.79 at its
    // cheapest) — the honest upper bound that makes real missions use gravity-assist tours.
    const best = minTotal(moon('europa'));
    expect(best.total).toBeGreaterThan(11);
    expect(best.total).toBeLessThan(15);
    expect(best.moi).toBeGreaterThan(4); // EOI in the brutal 4–6 km/s band
    expect(best.moi).toBeLessThan(7);
  });

  it('arrival v∞ at Jupiter is in the Galileo/Europa-Clipper band (~5–7 km/s)', () => {
    const best = minTotal(moon('europa'));
    expect(best.vInfHost).toBeGreaterThan(4);
    expect(best.vInfHost).toBeLessThan(8);
  });

  // Four grid searches: 1.0 s alone, 5,033 ms on one CI run (2026-12-28), past the 5 s default: 20 s.
  it('Galilean gradient: inner moons cost more than outer (Io > Europa > Ganymede > Callisto)', () => {
    // Deeper in Jupiter's well = higher arrival speed = more expensive capture.
    const io = minTotal(moon('io')).total;
    const eu = minTotal(moon('europa')).total;
    const ga = minTotal(moon('ganymede')).total;
    const ca = minTotal(moon('callisto')).total;
    expect(io).toBeGreaterThan(eu);
    expect(eu).toBeGreaterThan(ga);
    expect(ga).toBeGreaterThan(ca);
  }, 20_000);

  it('Mars moons are cheap (shallow well): Phobos/Deimos total < the Galileans', () => {
    const phobos = minTotal(moon('phobos')).total;
    expect(phobos).toBeLessThan(8);
    expect(phobos).toBeGreaterThan(3); // still a real Mars-transfer + rendezvous
  });

  // A grid search per moon (nine of them): measured 855 ms alone, 5.2 s under the full suite's
  // parallel load (2026-12-22), past the 5 s default.
  it('every moon yields a feasible minimum cell with a positive departure v∞ and MOI', () => {
    for (const m of MOONS) {
      const best = minTotal(m);
      expect(best.total, `${m.id} feasible`).toBeLessThan(Infinity);
      expect(best.vInfDep, `${m.id} departure v∞ > 0`).toBeGreaterThan(0);
      expect(best.moi, `${m.id} MOI ≥ 0`).toBeGreaterThanOrEqual(0);
    }
  }, 20_000);
});

describe('interplanetaryMoonDv — vector v∞ regression guard (B1)', () => {
  const europa = moon('europa');
  const host = DESTINATIONS[europa.host as keyof typeof DESTINATIONS];
  // Same departure; vary only TOF across the Hohmann floor.
  // 1.4 yr, not 1.2: with eccentric planets (2026-11-06) a 1.2-yr leg from day 280 needs a
  // hyperbolic transfer, which the elliptic Lambert solver does not produce (it is infeasible).
  const fast = interplanetaryMoonDv(280, 280 + 1.4 * 365.25, 1.4, host, europa);
  const nearHohmann = interplanetaryMoonDv(280, 280 + 2.4 * 365.25, 2.4, host, europa);

  it('a faster-than-Hohmann arrival does NOT collapse v∞ (was 0.24 km/s; reality ~13)', () => {
    // The scalar |vDest − v2| priced a 1.2-yr Earth→Jupiter transfer at
    // v∞ ≈ 0.24 km/s — matched speeds, diverging vectors. The vector v∞ must
    // carry the real ~13 km/s radial excess.
    expect(fast.feasible).toBe(true);
    expect(fast.vInfHost).toBeGreaterThan(10);
  });

  it('faster transfers arrive faster (correct TOF gradient, not inverted)', () => {
    // The total is not compared: since #681 the moon leg also pays for the arrival's tilt out of
    // Europa's plane (the 2.4-yr transfer, near 180°, comes in 17° out of it; the 1.4-yr one 0.8°).
    expect(fast.feasible && nearHohmann.feasible).toBe(true);
    expect(fast.vInfHost).toBeGreaterThan(nearHohmann.vInfHost);
    expect(nearHohmann.outOfPlaneDeg).toBeGreaterThan(fast.outOfPlaneDeg);
  });

  it('the near-Hohmann arrival v∞ is in the Galileo/Europa-Clipper band (~5–7 km/s)', () => {
    expect(nearHohmann.vInfHost).toBeGreaterThan(4.5);
    expect(nearHohmann.vInfHost).toBeLessThan(8);
  });
});

describe('interplanetaryMoonDv — the moon leg in 3D (#681)', () => {
  it('Europa: the best direct insertion stays below JPL’s realistic direct figure', () => {
    // JPL's 2012 Europa Study (JPL D-71990, Table B.2.6-4): direct insertion with no tour costs more
    // than 5.5 km/s above the tour case's 1.94 km/s, so at least ~7.4 km/s (our sum), into a
    // near-polar 100 km orbit with real constraints. This model's best case (a 100 km orbit in the
    // cheapest plane, the arrival timed to meet Europa) must come out below that.
    const best = minTotal(moon('europa'));
    expect(best.moi).toBeLessThan(7.4);
    expect(best.moi).toBeGreaterThan(4);
  });

  it('reports how far the arrival comes in out of the moon’s plane, and Triton (retrograde) pays most', () => {
    const tri = minTotal(moon('triton'));
    const cal = minTotal(moon('callisto'));
    expect(tri.outOfPlaneDeg).toBeGreaterThanOrEqual(0);
    expect(tri.outOfPlaneDeg).toBeLessThanOrEqual(90);
    expect(cal.outOfPlaneDeg).toBeLessThan(10);
  });
});

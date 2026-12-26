import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { catalogArrivalSpec, setCatalogArrivals } from './catalog-arrivals';
import { arrivalPath } from '$lib/physics/transfer/arrival-path';
import { arrivalActDays } from './arrival-spec';

const data = JSON.parse(readFileSync('static/data/fly-arrivals.json', 'utf8'));

beforeAll(() => setCatalogArrivals(data));

describe('catalog arrival acts from JPL Horizons (RFC-044 step 6e, decision 13)', () => {
  it("MAVEN: the kernel flies Horizons' conics, periapsis on Horizons' time", () => {
    const s = catalogArrivalSpec('maven', 1.22)!;
    expect(s.body).toBe('mars');
    const p = arrivalPath(s.input);
    expect(p.periodS! / 3600).toBeCloseTo(35, 0);
    expect(s.catalog?.flownDvKms).toBe(1.22);
    // 2014-09-22T01:59Z
    expect(s.catalog?.periapsisDay).toBeCloseTo(5378.08, 2);
  });

  it("every insertion's impulsive Δv is at or below the flown one (the finite burn's loss)", () => {
    const flown: Record<string, number> = {
      messenger: 0.862,
      akatsuki: 0.244,
      maven: 1.22,
      mangalyaan: 1.1,
      'hope-probe': 1.05,
      juno: 0.542,
      cassini: 0.626,
      'mars-express': 0.81,
    };
    for (const [id, dv] of Object.entries(flown)) {
      const imp = arrivalPath(catalogArrivalSpec(id)!.input).dv;
      expect(imp, id).toBeLessThanOrEqual(dv * 1.02);
      expect(imp, id).toBeGreaterThan(dv * 0.75);
    }
  });

  it("a planned arrival shows the conics' Δv, not the plan's as if flown", () => {
    setCatalogArrivals({
      arrivals: { ...data.arrivals, planned: { ...data.arrivals.maven, predicted: true } },
    });
    expect(catalogArrivalSpec('planned', 1.22)?.catalog?.flownDvKms).toBeUndefined();
    expect(catalogArrivalSpec('planned', 1.22)?.catalog?.predicted).toBe(true);
    setCatalogArrivals(data);
  });

  it("no act where a moon flyby shapes the arrival (Europa Clipper's Ganymede pass)", () => {
    expect(catalogArrivalSpec('europa-clipper')).toBeNull();
  });

  it('no act for a mission Horizons does not cover at its insertion', () => {
    expect(catalogArrivalSpec('viking1')).toBeNull();
  });
});

describe("Galileo: two conics with Io's pass between (decision 17)", () => {
  it("the post-Io conic needs less than the flown JOI (a long burn's losses); the legs meet at Io", () => {
    setCatalogArrivals(data);
    const s = catalogArrivalSpec('galileo', undefined, { name: 'Galileo Probe' })!;
    expect(s.assist?.moon).toBe('io');
    const p2 = arrivalPath(s.assist!.input);
    // flown about 630 m/s (PDS); the conics alone less, as at Juno and Cassini
    expect(p2.dv).toBeGreaterThan(0.55);
    expect(p2.dv).toBeLessThan(0.63);
    // the second conic's periapsis falls near Horizons': its periapsis is the hourly row nearest
    // (±0.5 h), and the conic takes the first orbit's periapsis (283,023 km), not the post-Io
    // hyperbola's (286,088): measured 1.05 h
    const periDay = s.assist!.day - p2.tStart / 86400;
    expect(Math.abs(periDay - s.catalog!.periapsisDay) * 24).toBeLessThan(1.5);
    const span = arrivalActDays(s, 0);
    expect(span.start).toBeLessThan(s.assist!.day);
    expect(span.end).toBeGreaterThan(s.catalog!.periapsisDay + 190);
  });
});

describe("Dawn: two acts flown from Horizons' positions (decision 18)", () => {
  it('Vesta, then Ceres; each from capture to one turn of its first science orbit', async () => {
    const { catalogArrivalSpecs } = await import('./catalog-arrivals');
    const { spiralPath } = await import('./spiral-path');
    setCatalogArrivals(data);
    const [vesta, ceres] = catalogArrivalSpecs('dawn');
    expect([vesta.body, ceres.body]).toEqual(['vesta', 'ceres']);
    for (const s of [vesta, ceres]) {
      const sp = s.spiral!;
      const raw = JSON.parse(readFileSync(`static/data/${sp.path}`, 'utf8'));
      const i = Math.round(((sp.scienceDay - sp.captureDay) * 86400) / raw.stepS);
      const p = spiralPath(raw, s.input.mu, i, sp.scienceRadiusKm, sp.periodS);
      expect(p.at(p.tStart).r / sp.captureKm).toBeCloseTo(1, 2);
      // on the science orbit the speed is the circular speed there (finite difference of Horizons)
      expect(p.at(p.tEnd / 2).speed / Math.sqrt(s.input.mu / sp.scienceRadiusKm)).toBeCloseTo(1, 1);
      expect(arrivalActDays(s, 0)).toEqual({ start: sp.captureDay, end: sp.endDay });
    }
    // Vesta's survey orbit about 69 h, Ceres' RC3 about 15 days (NASA)
    expect(vesta.spiral!.periodS / 3600).toBeCloseTo(69, 0);
    expect(ceres.spiral!.periodS / 86400).toBeCloseTo(15.2, 1);
  });
});

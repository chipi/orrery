import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { catalogArrivalSpec, catalogArrivalSpecs, setCatalogArrivals } from './catalog-arrivals';
import { arrivalLegs } from './arrival-legs';
import {
  ASSIST_LEG_SHARE,
  arrivalActDays,
  arrivalUAtDay,
  planArrivalEvents,
  planArrivalSpec,
} from './arrival-spec';
import { withSpiralData, type SpiralData } from './spiral-path';

const catalog = JSON.parse(readFileSync('static/data/fly-arrivals.json', 'utf8'));
const vesta: SpiralData = JSON.parse(
  readFileSync('static/data/fly-arrival-paths/dawn-vesta.json', 'utf8'),
);

beforeAll(() => setCatalogArrivals(catalog));

/** A fetch that serves Dawn's Vesta path and counts its calls. */
function vestaFetch() {
  return vi.fn(async () => ({ ok: true, status: 200, json: async () => vesta }) as Response);
}

describe("Dawn's spiral acts (RFC-044 decision 18)", () => {
  it('fetch the flown positions once per path, then fly them as one leg at an even pace', async () => {
    const [spec] = catalogArrivalSpecs('dawn');
    const fetchFn = vestaFetch();
    const withData = await withSpiralData(spec, fetchFn, '');
    await withSpiralData({ ...spec }, fetchFn, '');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith(`/data/${spec.spiral!.path}`);
    const legs = arrivalLegs(withData);
    expect(legs).toHaveLength(1);
    const { path, clock } = legs[0];
    expect(clock(0)).toBe(path.tStart);
    expect(clock(1)).toBe(path.tEnd);
    expect(clock(0.5)).toBeCloseTo((path.tStart + path.tEnd) / 2, 6);
    expect(clock(2)).toBe(path.tEnd);
  });

  it('a failed fetch names the path and its status', async () => {
    const [, ceres] = catalogArrivalSpecs('dawn');
    const fetchFn = vi.fn(async () => ({ ok: false, status: 404 }) as Response);
    await expect(withSpiralData(ceres, fetchFn, '')).rejects.toThrow(`${ceres.spiral!.path}: 404`);
  });

  it('span from capture to the end of the first science orbit, the clock clamped to it', () => {
    const [spec] = catalogArrivalSpecs('dawn');
    const sp = spec.spiral!;
    expect(arrivalActDays(spec, 0)).toEqual({ start: sp.captureDay, end: sp.endDay });
    expect(arrivalUAtDay(spec, sp.captureDay - 5, 0)).toBe(0);
    expect(arrivalUAtDay(spec, (sp.captureDay + sp.endDay) / 2, 0)).toBeCloseTo(0.5, 9);
    expect(arrivalUAtDay(spec, sp.endDay + 5, 0)).toBe(1);
  });
});

describe("Galileo's act: two conics with Io's pass between (decision 17)", () => {
  it('two legs, the first ending at Io; the clock opens each on its side of the pass', () => {
    const spec = catalogArrivalSpec('galileo')!;
    const legs = arrivalLegs(spec);
    expect(legs).toHaveLength(2);
    expect(legs[0].share).toBe(ASSIST_LEG_SHARE);
    expect(legs[0].meets?.id).toBe('io');
    const { start, end } = arrivalActDays(spec, 0);
    const pass = spec.assist!.day;
    expect(start).toBeLessThan(pass);
    expect(end).toBeGreaterThan(pass);
    expect(arrivalUAtDay(spec, pass, 0)).toBeCloseTo(ASSIST_LEG_SHARE, 6);
    const before = arrivalUAtDay(spec, pass - 0.1, 0);
    const after = arrivalUAtDay(spec, pass + 0.1, 0);
    expect(before).toBeLessThan(ASSIST_LEG_SHARE);
    expect(after).toBeGreaterThan(ASSIST_LEG_SHARE);
    expect(after).toBeLessThanOrEqual(1);
  });
});

describe('a small body: the rendezvous on the wall', () => {
  it("Bennu's approach and station rows, the station in tenths of a km", () => {
    const spec = planArrivalSpec('bennu', 'ORBIT', 1050, 280)!;
    const events = planArrivalEvents(spec, 280);
    expect(events).toHaveLength(2);
    expect(events[0].met).toBeLessThan(events[1].met);
    expect(events[1].met).toBe(280);
    expect(events[1].note).toContain('1.5 km');
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { planReferences, referenceRows } from './references';
import { loadHorizonsOrbitsFromDisk } from '$lib/physics/ephemeris/horizons-orbits-disk';

beforeAll(() => loadHorizonsOrbitsFromDisk());

describe('planReferences (RFC-043 §6.1)', () => {
  const mars = planReferences('mars', [0, 1460], [80, 520]);

  it('lists NASA’s 2026 and 2028 windows on the Mars chart, then the flown missions', () => {
    expect(mars.map((g) => g.id)).toEqual(['handbook', 'flown']);
    const hb = mars[0];
    expect(hb.rows.every((r) => r.onChart)).toBe(true);
    expect(new Set(hb.rows.map((r) => r.ref.window))).toEqual(new Set(['2026', '2028']));
    // 2031–2045 are off this chart; the 2035–2039 rows are excluded but still counted.
    expect(hb.offChart).toBe(32);
    expect(mars[1].rows.map((r) => r.ref.mission)).toEqual(
      expect.arrayContaining(['Mars 2020', 'MAVEN', 'InSight']),
    );
    expect(mars[1].rows.every((r) => !r.onChart)).toBe(true);
  });

  it('merges a transfer that is both a window’s lowest C3 and lowest arrival v∞ into one row', () => {
    const both = mars[0].rows.filter((r) => r.optimizes.length === 2);
    expect(both).toHaveLength(1);
    expect(both[0].ref.dep).toBe('2026-11-14');
    expect(mars[0].rows).toHaveLength(7);
  });

  it('sorts by window, Type II before Type I', () => {
    const order = mars[0].rows.map((r) => `${r.ref.window} ${r.ref.transferType}`);
    expect(order.slice(0, 3)).toEqual(['2026 II', '2026 II', '2026 I']);
  });

  it('compares the handbook’s C3 and arrival v∞ within 0.1 %', () => {
    for (const r of mars[0].rows) {
      expect(r.compared.map((c) => c.quantity)).toEqual(['c3', 'vinf-arr']);
      for (const c of r.compared) expect(Math.abs(c.deltaPct)).toBeLessThan(0.1);
    }
  });

  it('compares JPL’s departure and arrival v∞, and keeps an excluded row with nothing compared', () => {
    const bennu = planReferences('bennu', [0, 1460], [60, 300]);
    const rows = referenceRows(bennu);
    const excluded = rows.find((r) => r.ref.excluded);
    expect(excluded?.compared).toEqual([]);
    const compared = rows.filter((r) => !r.ref.excluded);
    expect(compared.length).toBeGreaterThan(4);
    for (const r of compared) {
      expect(r.compared.map((c) => c.quantity)).toEqual(['vinf-dep', 'vinf-arr']);
      for (const c of r.compared) expect(Math.abs(c.deltaPct)).toBeLessThan(5);
    }
  });

  it('has nothing for a destination no source covers', () => {
    expect(planReferences('saturn', [0, 1460], [800, 3000])).toEqual([]);
    expect(planReferences('europa', [0, 1460], [400, 1500])).toEqual([]);
  });
});

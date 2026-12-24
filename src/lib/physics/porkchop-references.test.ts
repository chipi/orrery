import { describe, expect, it } from 'vitest';
import { PORKCHOP_REFERENCES, compareReferences, porkchopReferences } from './porkchop-references';
import { NO_LOOPS } from './transfer/loops';
import { REF_SOURCES, REFERENCE_CASES } from './reference-cases';

// A date; a Moon transfer's carries the time too (RFC-046: days long, the TLI cutoff to LOI ignition).
const iso = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}Z)?$/;

describe('porkchop references', () => {
  it('every row cites a ledger source and has sane dates and energies', () => {
    for (const r of PORKCHOP_REFERENCES) {
      const tag = `${r.destination} ${r.window} ${r.kind} ${r.optimizes ?? r.mission}`;
      expect(REF_SOURCES[r.source], tag).toBeDefined();
      expect(r.dep, tag).toMatch(iso);
      expect(r.arr, tag).toMatch(iso);
      expect(Date.parse(r.arr) > Date.parse(r.dep), tag).toBe(true);
      // A source gives a launch energy, or for a loop transfer its loops (Magellan, RFC-045), or for a
      // Moon transfer its burns (RFC-046).
      if (r.kind === 'lunar-flown') {
        // the LOI always; the TLI where the source gives the burn's Δv (Apollo 11, R3)
        expect(r.loiKms, tag).toBeGreaterThan(0);
        if (r.tliKms !== undefined) expect(r.tliKms, tag).toBeGreaterThan(0);
        expect(r.site, tag).toBeDefined();
      } else if (r.c3 === undefined) expect(r.publishedLoops, tag).toBeGreaterThan(0);
      else expect(r.c3, tag).toBeGreaterThan(0);
      expect(r.where.length, tag).toBeGreaterThan(0);
    }
  });

  it('NASA Glenn handbook: 10 Mars windows, 4 rows each; 2035-2039 excluded with the reason', () => {
    const rows = PORKCHOP_REFERENCES.filter((r) => r.source === 'R36');
    expect(rows).toHaveLength(40);
    const excluded = [...new Set(rows.filter((r) => r.excluded).map((r) => r.window))];
    expect(excluded).toEqual(['2035', '2037', '2039']);
    expect(rows.filter((r) => r.excluded)).toHaveLength(12);
  });

  it('Mars 2020 is read from the kernel ledger, not copied', () => {
    const m = porkchopReferences('mars').find((r) => r.mission === 'Mars 2020')!;
    expect(m.c3).toBe(REFERENCE_CASES.mars2020.values.launchC3.value);
    expect(m.dep).toBe('2020-07-30');
    expect(m.arr).toBe('2021-02-18');
  });

  it('JPL rows: 4 small bodies x 4 launch years x 2 criteria; the unmatched row excluded', () => {
    const rows = PORKCHOP_REFERENCES.filter((r) => r.source === 'R43');
    expect(rows).toHaveLength(32);
    expect(new Set(rows.map((r) => r.destination))).toEqual(
      new Set(['bennu', 'ceres', 'vesta', 'psyche']),
    );
    expect(rows.filter((r) => r.excluded).map((r) => `${r.destination} ${r.window}`)).toEqual([
      'bennu 2027',
    ]);
    for (const r of rows) expect(r.c3).toBeCloseTo((r.vInfDepKms ?? 0) ** 2, 2);
  });

  it("Magellan (Venus, Type IV): solved on its 1-loop lower orbit at its dates, Orrery's C3 and arrival speed only", () => {
    const row = compareReferences('venus', [0, 1460], [80, 320]).find(
      (r) => r.ref.mission === 'Magellan',
    )!;
    expect(row.onChart).toBe(false);
    expect(row.compared).toEqual([]);
    const c3 = row.oursOnly.find((q) => q.quantity === 'c3')!.ours;
    const arr = row.oursOnly.find((q) => q.quantity === 'vinf-arr')!.ours;
    expect(c3).toBeGreaterThan(5);
    expect(c3).toBeLessThan(10);
    expect(arr).toBeLessThan(6);
  });
});

describe('a reference marks only the chart of its own family (RFC-045)', () => {
  it('NASA’s Type II rows mark the direct chart, never a loop chart over the same dates', () => {
    const all: [number, number] = [0, 1460];
    const tof: [number, number] = [100, 1300];
    const direct = compareReferences('mars', all, tof).filter((r) => r.onChart);
    expect(direct.length).toBeGreaterThan(0);
    for (const fam of [
      { loops: 1, branch: 'lower' } as const,
      { loops: 2, branch: 'higher' } as const,
    ])
      expect(compareReferences('mars', all, tof, fam).filter((r) => r.onChart)).toEqual([]);
    expect(compareReferences('mars', all, tof, NO_LOOPS).filter((r) => r.onChart).length).toBe(
      direct.length,
    );
  });

  it('Magellan marks a 1-loop lower chart that covers 1989, and no other', () => {
    const dep: [number, number] = [-14_000, 0]; // grid days from 2026: 1989 is about −13,400
    const tof: [number, number] = [100, 700];
    const on = (fam = NO_LOOPS) =>
      compareReferences('venus', dep, tof, fam).some(
        (r) => r.ref.mission === 'Magellan' && r.onChart,
      );
    expect(on({ loops: 1, branch: 'lower' })).toBe(true);
    expect(on({ loops: 1, branch: 'higher' })).toBe(false);
    expect(on()).toBe(false);
  });
});

describe("the Moon chart's flown transfers (RFC-046 decision 6)", () => {
  it('Apollo 11 from Kennedy: TLI within 2 % and LOI-1 within 7 % of the flown burns', () => {
    const [row] = compareReferences('moon', [0, 1460], [3, 14], undefined, 'kennedy');
    expect(row.ref.mission).toBe('Apollo 11');
    expect(row.onChart).toBe(false); // 1969, before the chart's years
    expect(row.tofDays).toBeCloseTo(3.04, 2);
    const tli = row.compared.find((c) => c.quantity === 'tli')!;
    const loi = row.compared.find((c) => c.quantity === 'loi')!;
    expect(tli.theirs).toBeCloseTo(REFERENCE_CASES.apollo11.values.tliDv.value, 9);
    expect(Math.abs(tli.deltaPct)).toBeLessThan(2);
    expect(loi.deltaPct).toBeGreaterThan(0); // a circular 100 km orbit costs more than its ellipse
    expect(loi.deltaPct).toBeLessThan(7);
  });

  it('the eight Apollo flights that orbited the Moon: LOI-1 within 6 % at their own dates (R52)', () => {
    const rows = compareReferences('moon', [0, 1460], [3, 14], undefined, 'kennedy');
    expect(rows.map((r) => r.ref.mission)).toEqual([
      'Apollo 11',
      'Apollo 8',
      'Apollo 10',
      'Apollo 12',
      'Apollo 14',
      'Apollo 15',
      'Apollo 16',
      'Apollo 17',
    ]);
    for (const r of rows) {
      const loi = r.compared.find((c) => c.quantity === 'loi')!;
      // measured 2026-12-24: -5.3 % (Apollo 14) to +5.7 % (Apollo 11) against ~60 x 170 nmi ellipses
      expect(Math.abs(loi.deltaPct), r.ref.mission).toBeLessThan(6);
      // only Apollo 11's TLI is the burn's Δv (R3); SP-4029 prints the S-IVB's change of speed
      expect(
        r.compared.some((c) => c.quantity === 'tli'),
        r.ref.mission,
      ).toBe(r.ref.mission === 'Apollo 11');
    }
  });

  it("a row shows only on its own site's chart", () => {
    expect(compareReferences('moon', [0, 1460], [3, 14], undefined, 'sriharikota')).toEqual([]);
  });
});

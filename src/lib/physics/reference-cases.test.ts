import { describe, expect, it } from 'vitest';
import { REFERENCE_CASES, REF_SOURCES, type RefValue } from './reference-cases';

const all = (): [string, string, RefValue][] =>
  Object.values(REFERENCE_CASES).flatMap((c) =>
    Object.entries(c.values).map(
      ([k, v]) => [c.id, k, v as RefValue] as [string, string, RefValue],
    ),
  );

describe('reference cases', () => {
  it('every value names a source in the ledger, and every source is an https or http URL', () => {
    for (const [id, key, v] of all()) expect(REF_SOURCES[v.source], `${id}.${key}`).toBeDefined();
    for (const s of Object.values(REF_SOURCES)) expect(s.url).toMatch(/^https?:\/\//);
  });

  it('every ledger source is used by some value (no dead citations)', () => {
    const used = new Set(all().map(([, , v]) => v.source));
    for (const id of Object.keys(REF_SOURCES)) expect(used.has(id as never), id).toBe(true);
  });

  it('a converted value matches the number the source prints', () => {
    for (const [id, key, v] of all()) {
      if (!v.original) continue;
      const factor =
        v.original.unit === 'ft/s'
          ? 0.0003048
          : v.original.unit === 'ft2/s2'
            ? 0.0003048 ** 2
            : v.original.unit === 'nmi'
              ? 1.852
              : NaN;
      expect(v.value, `${id}.${key}`).toBeCloseTo(v.original.value * factor, 9);
    }
  });

  it('spot checks: Apollo 11 TLI 3.18 km/s, its C3 about -1.39 km²/s², Mars 2020 v∞ 3.81 km/s', () => {
    expect(REFERENCE_CASES.apollo11.values.tliDv.value).toBeCloseTo(3.182, 3);
    expect(REFERENCE_CASES.apollo11.values.tliC3.value).toBeCloseTo(-1.3916, 3);
    expect(REFERENCE_CASES.mars2020.values.launchVInf.value).toBeCloseTo(3.807, 3);
  });

  it('dates are ISO calendar dates, and the Mars 2020 cruise is the days between launch and landing', () => {
    for (const c of Object.values(REFERENCE_CASES))
      if ('date' in c) expect(c.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const days = (Date.parse('2021-02-18') - Date.parse('2020-07-30')) / 86_400_000;
    expect(REFERENCE_CASES.mars2020.values.cruiseDays.value).toBe(days);
    const from2000 = (iso: string): number =>
      (Date.parse(iso) - Date.parse('2000-01-01')) / 86_400_000;
    expect(REFERENCE_CASES.mars2020.values.launchPeriodOpen.value).toBe(from2000('2020-07-20'));
    expect(REFERENCE_CASES.mars2020.values.launchPeriodClose.value).toBe(from2000('2020-08-11'));
  });
});

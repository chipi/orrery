/**
 * RFC-043 §4.2: the 3D porkchops against published Earth-departure transfers, each at its own dates
 * (never the location of a minimum). Tolerances: NASA Glenn handbook C3 and arrival v∞ 3 %; JPL
 * Small-Body Mission Design departure and arrival v∞ 5 %; flown missions' C3 5 % (a flown C3 is a
 * targeted value, not a ballistic minimum). Rows the evidence rules out carry `excluded` and are
 * skipped here; every miss is explained in RFC-043 §9 or fixed, never widened.
 */
import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { vInfPair } from './transfer/lambert-grid';
import { DESTINATIONS, type DestinationId } from './transfer/lambert-grid.constants';
import { PORKCHOP_REFERENCES, type PorkchopReference } from './porkchop-references';
import { loadHorizonsOrbitsFromDisk } from './ephemeris/horizons-orbits-disk';

const gridDay = (iso: string) =>
  (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(2026, 0, 1)) / 86_400_000;
const pct = (ours: number, ref: number) => (ours / ref - 1) * 100;

function ours(r: PorkchopReference) {
  const v = vInfPair(gridDay(r.dep), gridDay(r.arr), DESTINATIONS[r.destination as DestinationId]);
  return v && { c3: v.dep * v.dep, dep: v.dep, arr: v.arr };
}

function report(line: string) {
  if (process.env.ACCEPTANCE_OUT) appendFileSync(process.env.ACCEPTANCE_OUT, line + '\n');
}

beforeAll(() => loadHorizonsOrbitsFromDisk());

describe('3D porkchops against the published references (RFC-043 §4.2)', () => {
  const rows = PORKCHOP_REFERENCES.filter((r) => !r.excluded);

  it('NASA Glenn Earth-to-Mars handbook: C3 and arrival v∞ within 3 %', () => {
    const hb = rows.filter((r) => r.source === 'R36');
    expect(hb).toHaveLength(28);
    for (const r of hb) {
      const o = ours(r)!;
      const tag = `${r.window} Type ${r.transferType} min ${r.optimizes} ${r.dep}→${r.arr}`;
      report(
        `handbook | ${tag} | C3 ${r.c3} ours ${o.c3.toFixed(3)} (${pct(o.c3, r.c3!).toFixed(2)} %) | v∞ ${r.vInfArrKms} ours ${o.arr.toFixed(3)} (${pct(o.arr, r.vInfArrKms!).toFixed(2)} %)`,
      );
      expect(Math.abs(pct(o.c3, r.c3!)), tag).toBeLessThan(3);
      expect(Math.abs(pct(o.arr, r.vInfArrKms!)), tag).toBeLessThan(3);
    }
  });

  it('flown direct Mars missions: C3 within 5 %', () => {
    // Magellan's sources give no C3 (RFC-045): it is checked by its loops in lambert.izzo.test.ts.
    const fl = rows.filter((r) => r.kind === 'flown' && r.c3 !== undefined);
    expect(fl.length).toBeGreaterThanOrEqual(4);
    for (const r of fl) {
      const o = ours(r)!;
      report(
        `flown | ${r.mission} ${r.dep}→${r.arr} | C3 ${r.c3} ours ${o.c3.toFixed(3)} (${pct(o.c3, r.c3!).toFixed(2)} %)`,
      );
      expect(Math.abs(pct(o.c3, r.c3!)), r.mission).toBeLessThan(5);
    }
  });

  it('JPL Small-Body Mission Design: departure and arrival v∞ within 5 %', () => {
    const jpl = rows.filter((r) => r.source === 'R43');
    expect(jpl).toHaveLength(31);
    for (const r of jpl) {
      const o = ours(r)!;
      const tag = `${r.destination} ${r.window} min ${r.optimizes} ${r.dep}→${r.arr}`;
      report(
        `jpl | ${tag} | v∞dep ${r.vInfDepKms} ours ${o.dep.toFixed(3)} (${pct(o.dep, r.vInfDepKms!).toFixed(2)} %) | v∞arr ${r.vInfArrKms} ours ${o.arr.toFixed(3)} (${pct(o.arr, r.vInfArrKms!).toFixed(2)} %)`,
      );
      expect(Math.abs(pct(o.dep, r.vInfDepKms!)), tag).toBeLessThan(5);
      expect(Math.abs(pct(o.arr, r.vInfArrKms!)), tag).toBeLessThan(5);
    }
  });
});

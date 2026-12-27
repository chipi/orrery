import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PREDICTOR, predictBankSchedule, type BankCommand } from './entry-predictor';
import { bakeEntrySchedule } from '../descent/entry-schedule-bake';
import type { RawDescentProfile } from '../descent/descent-profile-registry';

// A stand-in flight: the landing range depends only on the last command, through `range(u)`; the
// entry ends at 100 s with its first pulse over at 30 s.
const flightOf = (range: (u: number) => number) => (schedule: BankCommand[]) => ({
  landingDownrangeKm: range(schedule[schedule.length - 1].cos),
  entryEndS: 100,
  firstPulseEndS: 30,
});

describe('the predictor-corrector (RFC-047)', () => {
  it('lands on a target inside the reachable band', () => {
    const r = predictBankSchedule(
      3000,
      flightOf((u) => 2000 + 1500 * (u + 1)),
    );
    expect(r.targetReachable).toBe(true);
    expect(Math.abs(r.predictedKm - 3000)).toBeLessThanOrEqual(PREDICTOR.convergedKm);
  });

  it("closes on a cliff like a skip entry's (6,100 km at cos 0, 16,000 at 0.1, orbit above)", () => {
    const cliff = (u: number) => (u < 0 ? 6100 + 900 * u : 6100 * Math.exp(9 * u));
    const r = predictBankSchedule(6520, flightOf(cliff));
    expect(r.targetReachable).toBe(true);
    expect(Math.abs(r.predictedKm - 6520)).toBeLessThanOrEqual(PREDICTOR.convergedKm);
  });

  it('takes the nearer edge for a target out of reach', () => {
    const r = predictBankSchedule(
      99_000,
      flightOf((u) => 2000 + 1500 * (u + 1)),
    );
    expect(r.targetReachable).toBe(false);
    expect(r.schedule.every((c) => c.cos === 1)).toBe(true);
  });

  it('cycles every 2 s through the first pulse and every 10 s after, from the initial roll', () => {
    const r = predictBankSchedule(
      3000,
      flightOf((u) => 2000 + 1500 * (u + 1)),
      8,
    );
    const ts = r.schedule.map((c) => c.tS);
    expect(ts.slice(0, 3)).toEqual([0, 8, 10]); // lift-up from 0, the first cycle at the roll's end
    expect(r.schedule[0].cos).toBe(1);
    expect(ts).toContain(30);
    expect(ts).toContain(40);
    expect(ts).not.toContain(32);
  });

  it('keeps its answer when it still lands on target (one flight a cycle)', () => {
    let n = 0;
    const r = predictBankSchedule(3000, (s) => {
      n++;
      return flightOf((u) => 2000 + 1500 * (u + 1))(s);
    });
    const cycles = r.schedule.length;
    expect(n).toBe(r.flights);
    expect(r.flights).toBeLessThan(cycles + 20); // the solve once, then one look-ahead a cycle
  });
});

describe("the baked schedules are the guidance's (staleness)", () => {
  // stale: run `npx tsx scripts/descent/bake-entry-schedules.ts`
  it.each([
    ['change5-return', 'predictor-corrector'],
    ['artemis1-return', 'predguid'],
    ['artemis2-return', 'predguid'],
  ] as const)(
    "%s's baked bank schedule is what its guidance flies today (%s)",
    (id, guidance) => {
      const raw = JSON.parse(
        readFileSync(`static/data/descent-profiles/${id}.json`, 'utf8'),
      ) as RawDescentProfile;
      expect(raw.entryGuidance).toBe(guidance);
      const r = bakeEntrySchedule(raw);
      expect(r.schedule).toEqual(raw.entryBankSchedule);
      expect(Math.abs(r.bakedKm - raw.targetDownrangeKm!)).toBeLessThan(10);
    },
    120_000,
  );
});

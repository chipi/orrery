import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { REGISTRY } from './index';
import { CHANGE5_RAW, change5Lookahead } from '../descent/change5-lookahead';
import type { FigureSpec } from '../spec';

// RFC-047's Lab card: Chang'e 5's baked skip entry and the three look-ahead flights from one
// instant. Each look-ahead is a whole flight at the integrator's step, so a call is four flights.
const compute = (instantS: number) => REGISTRY.get('entry-predictor')!.compute({ instantS });
type Fig = Extract<FigureSpec, { kind: 'entry-predictor' }>;

describe('entry-predictor card', () => {
  it('computes ok and fills every output', () => {
    const r = compute(60);
    expect(r.status.ok).toBe(true);
    expect(Object.keys(r.values).sort()).toEqual(
      REGISTRY.get('entry-predictor')!
        .outputs.map((o) => o.key)
        .sort(),
    );
    expect(r.values.targetKm.value).toBe(6520);
    expect(r.figure?.kind).toBe('entry-predictor');
  });

  it('fails honestly outside the instant range', () => {
    expect(compute(10).status.ok).toBe(false);
    expect(compute(Number.NaN).status.ok).toBe(false);
    expect(compute(2000).status.ok).toBe(false);
  });

  it('the fan straddles the target at every instant: lift up lands long, lift down short', () => {
    for (const instantS of [50, 60, 100, 200, 400, 600]) {
      const v = compute(instantS).values;
      expect(v.upKm.value, `${instantS} s lift up`).toBeGreaterThan(v.targetKm.value);
      expect(v.downKm.value, `${instantS} s lift down`).toBeLessThan(v.targetKm.value);
    }
  });

  it('the chosen bank lands within ~10 km of the target and is the baked flight', () => {
    for (const instantS of [50, 60, 200, 600]) {
      const r = compute(instantS);
      const fig = r.figure as Fig;
      expect(Math.abs(r.values.chosenKm.value - r.values.targetKm.value)).toBeLessThan(10);
      expect(fig.bankDeg).toBeGreaterThan(40);
      expect(fig.bankDeg).toBeLessThan(60);
      const chosen = fig.fan.find((m) => m.role === 'chosen')!.flight;
      expect(chosen.landedKm).toBeCloseTo(fig.baked.landedKm, 0);
    }
  });

  it('the fan paths start on the flown path at the instant', () => {
    const fig = compute(120).figure as Fig;
    const at = fig.baked.trajectory.find((p) => p.tS >= 120)!;
    for (const m of fig.fan) {
      const first = m.flight.trajectory[0];
      expect(first.tS).toBeGreaterThanOrEqual(120);
      expect(Math.abs(first.downrangeKm - at.downrangeKm)).toBeLessThan(5);
      expect(Math.abs(first.altKm - at.altKm)).toBeLessThan(1);
    }
  });

  it('computes within the Lab budget (3 look-aheads and the baked flight, <400 ms in Node)', () => {
    compute(60); // warm: the profile is built once
    // worst case is the earliest instant, where the lift-up flight loops out to 27,000 km
    const t0 = performance.now();
    compute(50);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(400);
  });

  it('keeps the figure small: paths thinned to 5 s, cut past twice the target range', () => {
    const fig = compute(50).figure as Fig;
    for (const f of [fig.baked, ...fig.fan.map((m) => m.flight)])
      expect(f.trajectory.length).toBeLessThan(400);
  });
});

describe('change5-lookahead data', () => {
  it('the bundled profile is static/data/descent-profiles/change5-return.json less its prose', () => {
    const json = JSON.parse(
      readFileSync('static/data/descent-profiles/change5-return.json', 'utf8'),
    ) as Record<string, unknown>;
    const { provenance: _p, estimatedFields: _e, ...rest } = json;
    void _p;
    void _e;
    expect(CHANGE5_RAW).toEqual(rest);
  });

  it('the chosen bank is read from the schedule at the instant', () => {
    const r = change5Lookahead(300);
    const cos = CHANGE5_RAW.entryBankSchedule!.at(-1)!.cos;
    expect(r.bankDeg).toBeCloseTo((Math.acos(cos) * 180) / Math.PI, 6);
  });
});

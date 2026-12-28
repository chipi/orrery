import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { REGISTRY } from './index';
import {
  ARTEMIS1_RAW,
  CHANGE5_RAW,
  change5Lookahead,
  lookaheadSpan,
} from '../descent/entry-lookahead';
import type { FigureSpec } from '../spec';

// RFC-047's Lab card: Chang'e 5's baked skip entry and the three look-ahead flights from one
// instant. Each look-ahead is a whole flight at the integrator's step, so a call is four flights.
const compute = (instantS: number) => REGISTRY.get('entry-predictor')!.compute({ instantS });
type Fig = Extract<FigureSpec, { kind: 'entry-predictor' }>;
// The 400 ms bound is CPU time, which v8 coverage instrumentation inflates ~3-7x (Chang'e 5 at
// 68-120 ms bare, 517-829 ms in the full coverage run, 2026-12-28). The coverage run
// (ORRERY_COVERAGE, set by test:coverage) still computes and checks every result; the bare
// `npm run test` that preflight runs checks the bound. Same pattern as server/mcp/compute-budget.
const timed = !process.env.ORRERY_COVERAGE;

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
    if (timed) expect(ms).toBeLessThan(400);
  });

  it('keeps the figure small: paths thinned to 5 s, cut past twice the target range', () => {
    const fig = compute(50).figure as Fig;
    for (const f of [fig.baked, ...fig.fan.map((m) => m.flight)])
      expect(f.trajectory.length).toBeLessThan(400);
  });
});

describe('entry-lookahead data', () => {
  it('the bundled profile is static/data/descent-profiles/change5-return.json less its prose', () => {
    const json = JSON.parse(
      readFileSync('static/data/descent-profiles/change5-return.json', 'utf8'),
    ) as Record<string, unknown>;
    const { provenance: _p, estimatedFields: _e, ...rest } = json;
    void _p;
    void _e;
    expect(CHANGE5_RAW).toEqual(rest);
  });

  it('the bundled Artemis I profile is its JSON less its prose', () => {
    const json = JSON.parse(
      readFileSync('static/data/descent-profiles/artemis1-return.json', 'utf8'),
    ) as Record<string, unknown>;
    const { provenance: _p, estimatedFields: _e, ...rest } = json;
    void _p;
    void _e;
    expect(ARTEMIS1_RAW).toEqual(rest);
  });

  it('the chosen bank is read from the schedule at the instant', () => {
    const r = change5Lookahead(300);
    const cos = CHANGE5_RAW.entryBankSchedule!.at(-1)!.cos;
    expect(r.bankDeg).toBeCloseTo((Math.acos(cos) * 180) / Math.PI, 6);
  });
});

// Artemis I: Orion's PredGuid. The look-ahead is offered where its predictor flies, up control and
// the coast; each fan member is the whole flight (the baked commands, then one constant bank).
const artemis = (instantS: number) =>
  REGISTRY.get('entry-predictor')!.compute({ instantS, flight: 'artemis1' });

describe('entry-predictor card, Artemis I', () => {
  const span = lookaheadSpan('artemis1');
  const insideS = [110, 150, 200, 250, 300, 400, 500, 550];

  it('the span is the first up-control command to the first final-phase command', () => {
    const sched = ARTEMIS1_RAW.entryBankSchedule!;
    expect(span.minS).toBe(sched.find((c) => c.mode === 'upcontrol')!.tS);
    expect(span.maxS).toBe(sched.find((c) => c.mode === 'final')!.tS);
    expect(span).toEqual({ minS: 104, maxS: 556 }); // the card's text names these
  });

  it('computes ok, fills every output and targets 5,883 km', () => {
    const r = artemis(200);
    expect(r.status.ok).toBe(true);
    expect(Object.keys(r.values).sort()).toEqual(
      REGISTRY.get('entry-predictor')!
        .outputs.map((o) => o.key)
        .sort(),
    );
    expect(r.values.targetKm.value).toBeCloseTo(5883.16, 2);
    expect((r.figure as Fig).drag).toEqual({
      inputKey: 'instantS',
      min: span.minS,
      max: span.maxS,
      step: 2,
    });
  });

  it('the baked flight lands on the target', () => {
    const fig = artemis(200).figure as Fig;
    expect(Math.abs(fig.baked.landedKm - fig.targetKm)).toBeLessThan(10);
  });

  it('the fan straddles the target at every instant: lift up lands long, lift down short', () => {
    for (const instantS of insideS) {
      const v = artemis(instantS).values;
      expect(v.upKm.value, `${instantS} s lift up`).toBeGreaterThan(v.targetKm.value);
      expect(v.downKm.value, `${instantS} s lift down`).toBeLessThan(v.targetKm.value);
      expect(v.chosenKm.value).toBeGreaterThan(v.downKm.value);
      expect(v.chosenKm.value).toBeLessThan(v.upKm.value);
    }
  });

  it('the chosen bank is the baked command and lands near the target in the coast', () => {
    // One bank held to the ground is not what PredGuid aims at (the hand-over to the final phase),
    // so it does not land within the Chang'e 5 card's 10 km; in the coast and late up control it is
    // within ~250 km, and earlier, around the reversals, it is far off (the card's text says so).
    for (const instantS of [200, 250, 300, 400, 500, 550]) {
      const r = artemis(instantS);
      const fig = r.figure as Fig;
      expect(Math.abs(r.values.chosenKm.value - r.values.targetKm.value)).toBeLessThan(250);
      const held = [...ARTEMIS1_RAW.entryBankSchedule!].reverse().find((c) => c.tS <= instantS)!;
      expect(fig.bankDeg).toBeCloseTo(Math.abs(held.rollDeg!), 6);
    }
  });

  it('holds the sign of the roll: the fan banks the same side as the command', () => {
    const sched = ARTEMIS1_RAW.entryBankSchedule!;
    const left = sched.find((c) => c.mode === 'upcontrol' && c.rollDeg! < 0)!;
    const fig = artemis(left.tS).figure as Fig;
    expect(fig.bankDeg).toBeCloseTo(Math.abs(left.rollDeg!), 6);
    expect(fig.fan.find((m) => m.role === 'up')!.flight.bankDeg).toBeCloseTo(
      Math.abs(left.rollDeg!) - 15,
      6,
    );
  });

  it('holds an instant outside the span at its end and says where it flew from', () => {
    expect((artemis(50).figure as Fig).instantS).toBe(span.minS);
    expect((artemis(600).figure as Fig).instantS).toBe(span.maxS);
    expect((artemis(300).figure as Fig).instantS).toBe(300);
    expect(artemis(50).status.ok).toBe(true);
  });

  it('fails honestly outside the card range and for an unknown flight', () => {
    expect(artemis(10).status.ok).toBe(false);
    expect(artemis(Number.NaN).status.ok).toBe(false);
    expect(artemis(2000).status.ok).toBe(false);
    expect(
      REGISTRY.get('entry-predictor')!.compute({ instantS: 200, flight: 'apollo' }).status.ok,
    ).toBe(false);
  });

  it('the fan paths start on the flown path at the instant', () => {
    const fig = artemis(300).figure as Fig;
    const at = fig.baked.trajectory.find((p) => p.tS >= 300)!;
    for (const m of fig.fan) {
      const first = m.flight.trajectory[0];
      expect(first.tS).toBeGreaterThanOrEqual(300);
      expect(Math.abs(first.downrangeKm - at.downrangeKm)).toBeLessThan(5);
      expect(Math.abs(first.altKm - at.altKm)).toBeLessThan(1);
    }
  });

  it('computes within the Lab budget (3 look-aheads and the baked flight, <400 ms in Node)', () => {
    artemis(300); // warm: the profile is built once
    const ms = Math.max(
      ...[span.minS, 150, 400].map((instantS) => {
        const t0 = performance.now();
        artemis(instantS);
        return performance.now() - t0;
      }),
    );
    if (timed) expect(ms).toBeLessThan(400);
  });

  it('keeps the figure small', () => {
    const fig = artemis(span.minS).figure as Fig;
    for (const f of [fig.baked, ...fig.fan.map((m) => m.flight)])
      expect(f.trajectory.length).toBeLessThan(400);
  });
});

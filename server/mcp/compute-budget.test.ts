/**
 * MCP compute budget (H · #464). The S4 "domain gate" never gated CALLS — the
 * call handler has always run the full registry (see index.ts). So the moment
 * the *listing* gate lifts, every authed client can call the heaviest formula,
 * `entry-range-control`, directly. There is no worker thread (operator
 * decision): the guarantee that keeps that safe is that the worst case is
 * small and bounded. This suite arms that guarantee two ways —
 *
 *   1. STRUCTURAL: pin the loop caps that set the per-sim / per-solve ceiling,
 *      so a change to dt, the max integration time, or the bisection count is a
 *      deliberate, reviewed edit rather than a silent compute-budget blowout.
 *   2. CPU TIME: call `entry-range-control` through the real MCP `callTool`
 *      path at every corner of its FieldSpec input box and assert each finishes
 *      well under a generous bound (~250 ms actual; 2 s here for CI headroom).
 *
 * The CPU bound holds only where nothing instruments the code. Under v8 coverage the same nine
 * calls took 5,352 ms against 1,193 ms bare (2026-12-12, this machine), and on the CI runner the
 * worst corner crossed 2 s in two of four coverage runs. So the coverage run (ORRERY_COVERAGE, set
 * by test:coverage) still makes every call and checks its result, and CI runs this file once more
 * without coverage for the bound.
 */
import { describe, it, expect } from 'vitest';
import { REGISTRY } from '$lib/physics/registry';
import { callTool } from './registry-tools';
import { makeT } from './i18n';
import {
  ENTRY_SIM_DT_S,
  ENTRY_SIM_MAX_T_S,
  ENTRY_SIM_MAX_STEPS,
  ENTRY_BISECTION_ITERS,
} from '$lib/physics/descent/capsule-entry';

const t = makeT('en-US');
const BUDGET_MS = 2000;
const timed = !process.env.ORRERY_COVERAGE;
const underBudget = (ms: number) => {
  if (timed) expect(ms).toBeLessThan(BUDGET_MS);
};

describe('MCP compute budget — the ungated call path is bounded (H · #464)', () => {
  it('pins the entry-sim loop caps (a change here is a deliberate compute-budget edit)', () => {
    expect(ENTRY_SIM_DT_S).toBe(0.05);
    expect(ENTRY_SIM_MAX_T_S).toBe(1400);
    // The per-sim step ceiling = max integration time / step. Every
    // kernel entry run the Lab makes runs at most this many integration steps.
    expect(ENTRY_SIM_MAX_STEPS).toBe(28_000);
    expect(ENTRY_BISECTION_ITERS).toBe(28);
  });

  it('entry-range-control computes under budget at every FieldSpec corner', () => {
    // The full input box (registry: liftToDrag 0.1–0.5, targetRangeKm
    // 2000–4500, entryAngleDeg 1–3). The 8 corners bracket the worst case.
    const corners = {
      liftToDrag: [0.1, 0.5],
      targetRangeKm: [2000, 4500],
      entryAngleDeg: [1, 3],
    };
    // The budget is compute, so it is measured as this worker's CPU time, not wall-clock: on the
    // shared CI runner a wall-clock read also counts the time this worker waits while ~680 other
    // test files run (2026-12-09: one corner read 2.17 s wall on CI, ~140 ms here unloaded).
    const cpuMs = (since: NodeJS.CpuUsage): number => {
      const d = process.cpuUsage(since);
      return (d.user + d.system) / 1000;
    };
    // One unmeasured call first: the first call also pays V8's compile of the entry kernel, a
    // one-off a running MCP server has already paid (2026-12-10: the first corner read 438 ms here
    // against 109 ms for its twin, and 2.35 s CPU on a CI run where this file took 11.5 s, against
    // 6.1 s on the previous green run).
    callTool(
      REGISTRY,
      'entry-range-control',
      { liftToDrag: 0.3, targetRangeKm: 3000, entryAngleDeg: 2 },
      t,
    );
    let worstMs = 0;
    for (const liftToDrag of corners.liftToDrag) {
      for (const targetRangeKm of corners.targetRangeKm) {
        for (const entryAngleDeg of corners.entryAngleDeg) {
          const start = process.cpuUsage();
          const { result } = callTool(
            REGISTRY,
            'entry-range-control',
            { liftToDrag, targetRangeKm, entryAngleDeg },
            t,
          );
          const ms = cpuMs(start);
          worstMs = Math.max(worstMs, ms);
          // It computes (fail-honest is fine — an out-of-footprint target
          // clamps with status.ok=false); what matters is it returns bounded.
          expect(result.values).toBeDefined();
          underBudget(ms);
        }
      }
    }
    underBudget(worstMs);
    // 8 corners × a full lifting-entry bisection solve. The per-call 2 s
    // assertion above is the actual compute-budget guard and is unchanged —
    // this wrapper budget only stops vitest's 5 s default from failing the
    // suite on machine load (timed out at 5.7 s under v8 coverage on
    // 2026-09-10 while every individual call stayed well inside 2 s).
  }, 30_000);

  it('entry-closed-loop computes under budget at every FieldSpec corner', () => {
    // entryAngleErrDeg −0.5–0.5, liftToDragErrPct −15–15: a nominal bisection solve plus two
    // full flights to splashdown per call (CPU time, as above).
    for (const entryAngleErrDeg of [-0.5, 0.5]) {
      for (const liftToDragErrPct of [-15, 15]) {
        const start = process.cpuUsage();
        const { result } = callTool(
          REGISTRY,
          'entry-closed-loop',
          { entryAngleErrDeg, liftToDragErrPct },
          t,
        );
        const d = process.cpuUsage(start);
        expect(result.values).toBeDefined();
        underBudget((d.user + d.system) / 1000);
      }
    }
  }, 30_000);
});

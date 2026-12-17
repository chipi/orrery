import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GOALS } from './goals';
import { REGISTRY } from './index';

/**
 * The route-budget gate counts the Lab's on-demand figure canvases as one goal's set, not as
 * every figure the Lab has (operator, 2026-12-08): the K largest canvases, K the most distinct
 * figure kinds any goal shows. This test computes that number from the goals, so the gate's K
 * cannot fall behind a goal that gains a figure.
 */
function figureKindsOf(goalId: string): Set<string> {
  const kinds = new Set<string>();
  for (const step of GOALS.get(goalId)!.path) {
    const f = REGISTRY.get(step.formulaId);
    if (!f) continue;
    const inputs: Record<string, unknown> = {};
    for (const i of f.inputs) inputs[i.key] = i.default;
    Object.assign(inputs, step.presetInputs ?? {});
    const kind = (f.compute(inputs as never) as { figure?: { kind: string } }).figure?.kind;
    if (kind) kinds.add(kind);
  }
  return kinds;
}

describe('the Lab figure set the route budget counts', () => {
  it('no goal shows more figure kinds than the budget counts per visit', () => {
    const budget = JSON.parse(readFileSync('scripts/route-budget.json', 'utf8')).lazy
      .labFiguresPerGoal as number;
    const most = Math.max(...[...GOALS.keys()].map((id) => figureKindsOf(id).size));
    expect(most, 'raise lazy.labFiguresPerGoal in scripts/route-budget.json').toBeLessThanOrEqual(
      budget,
    );
    // and the budget is not padded: it is that number exactly
    expect(budget).toBe(most);
    // It runs every goal's formulas: 2.9 s alone under coverage and past the 5 s default in the
    // full coverage run (2026-12-15).
  }, 20_000);
});

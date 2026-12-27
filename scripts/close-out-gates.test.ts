import { describe, expect, it } from 'vitest';
import { GATES, planGates, toolingMismatches } from './close-out-gates.mjs';

describe('close-out gates', () => {
  it('runs every gate by default, in order, the e2e projects after the build', () => {
    const plan = planGates([]);
    expect(plan.every((g) => g.selected)).toBe(true);
    expect(plan.map((g) => g.id)).toEqual(GATES.map((g) => g.id));
    for (const g of plan.filter((x) => x.group === 'e2e')) expect(g.needs).toContain('preflight');
  });

  it('--skip and --only take gate ids or a group', () => {
    const skipped = planGates(['--skip=e2e,coverage']);
    expect(skipped.filter((g) => g.selected).map((g) => g.id)).toEqual([
      'tooling',
      'preflight',
      'lint-cold',
    ]);
    const only = planGates(['--only=tooling,lint-cold']);
    expect(only.filter((g) => g.selected).map((g) => g.id)).toEqual(['tooling', 'lint-cold']);
  });

  it('covers the three Playwright projects, one worker each', () => {
    const e2e = GATES.filter((g) => g.group === 'e2e');
    expect(e2e.map((g) => g.run.find((a) => a.startsWith('--project=')))).toEqual([
      '--project=desktop-chromium',
      '--project=mobile-chromium',
      '--project=mobile-landscape-chromium',
    ]);
    for (const g of e2e) expect(g.run).toContain('--workers=1');
  });

  it('reads the installed tool versions against the lock (this checkout)', () => {
    expect(Array.isArray(toolingMismatches())).toBe(true);
  });
});

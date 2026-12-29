import { describe, expect, it } from 'vitest';
import { GATES, planGates, toolingMismatches } from './close-out-gates.mjs';

describe('close-out gates', () => {
  it('runs every gate but the full e2e by default, in order, the e2e projects after the build', () => {
    const plan = planGates([]);
    expect(plan.filter((g) => g.selected).map((g) => g.id)).toEqual([
      'tooling',
      'preflight',
      'lint-cold',
    ]);
    expect(plan.map((g) => g.id)).toEqual(GATES.map((g) => g.id));
    for (const g of plan.filter((x) => x.group === 'e2e')) expect(g.needs).toContain('preflight');
  });

  it('runs the full e2e only when asked (release e2e is on CI since 0.9.17)', () => {
    expect(planGates(['--with-full-e2e']).every((g) => g.selected)).toBe(true);
    expect(
      planGates(['--only=e2e-mobile'])
        .filter((g) => g.selected)
        .map((g) => g.id),
    ).toEqual(['e2e-mobile']);
  });

  it('runs the unit suite once, with coverage, inside the preflight gate', () => {
    const pre = GATES.find((g) => g.id === 'preflight')!;
    expect(pre.run).toContain('preflight:full:coverage:body');
    expect(GATES.some((g) => g.id === 'coverage')).toBe(false);
  });

  it('--skip and --only take gate ids or a group', () => {
    const skipped = planGates(['--with-full-e2e', '--skip=e2e']);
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

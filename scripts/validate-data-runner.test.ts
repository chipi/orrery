import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (env: Record<string, string>, args: string[] = []) =>
  spawnSync('npx', ['tsx', 'scripts/validate-data-runner.ts', ...args], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });

describe('validate-data-runner, the e2e legs’ skip (plan C1)', () => {
  it('skips the full pass when CI has gated the commit', () => {
    const r = run({ ORRERY_VALIDATE_DATA_GATED_BY_CI: '1' });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/skipped, CI's validate-data step gates this commit/);
    expect(r.stdout).not.toMatch(/parallel validate-data/);
  });

  it('never skips a named group (validate-image-integrity)', () => {
    const r = run({ ORRERY_VALIDATE_DATA_GATED_BY_CI: '1' }, ['--group=nope']);
    // a group run reaches task selection: an unknown group fails there, not at the skip
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/no tasks in group 'nope'/);
  });
});

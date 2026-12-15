import { describe, expect, it } from 'vitest';
import { filePattern, packShards } from './e2e-shard.mjs';

describe('e2e shards by duration', () => {
  it('spreads the heavy files instead of keeping them together', () => {
    const seconds = { 'a.spec.ts': 600, 'b.spec.ts': 600, 'c.spec.ts': 100, 'd.spec.ts': 100 };
    const shards = packShards(Object.keys(seconds), seconds, 2);
    expect(shards).toEqual([
      ['a.spec.ts', 'c.spec.ts'],
      ['b.spec.ts', 'd.spec.ts'],
    ]);
  });

  it('puts every file in exactly one shard, an unknown file costing the median', () => {
    const seconds = { 'a.spec.ts': 300, 'b.spec.ts': 10, 'c.spec.ts': 20 };
    const files = ['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'new.spec.ts', 'a.spec.ts'];
    const shards = packShards(files, seconds, 2);
    expect(shards.flat().sort()).toEqual(['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'new.spec.ts']);
    expect(shards[0]).toEqual(['a.spec.ts']);
  });

  it('gives the same shards for the same input, whatever the file order', () => {
    const seconds = { 'x.spec.ts': 5, 'y.spec.ts': 5, 'z.spec.ts': 5 };
    expect(packShards(['z.spec.ts', 'y.spec.ts', 'x.spec.ts'], seconds, 3)).toEqual(
      packShards(['x.spec.ts', 'y.spec.ts', 'z.spec.ts'], seconds, 3),
    );
  });

  it('matches one file exactly: its dots are literal and nothing may follow it', () => {
    const re = new RegExp(filePattern('a11y.spec.ts'));
    expect(re.test('/repo/tests/e2e/a11y.spec.ts')).toBe(true);
    expect(re.test('/repo/tests/e2e/x-a11y.spec.ts')).toBe(false);
    expect(re.test('/repo/tests/e2e/a11yXspec.ts')).toBe(false);
    expect(re.test('/repo/tests/e2e/a11y.spec.ts.bak')).toBe(false);
  });
});

describe('e2e durations from Playwright reports', () => {
  it('sums the first attempt of each test, per project and spec file', async () => {
    const { durationsFrom } = await import('./e2e-durations.mjs');
    const test = (projectName: string, ...ms: number[]) => ({
      projectName,
      results: ms.map((duration) => ({ duration })),
    });
    // A spec file's tests can come from a helper, which nested suites and specs name as their file.
    const report = {
      suites: [
        {
          file: 'a.spec.ts',
          specs: [{ file: 'a.spec.ts', tests: [test('desktop', 2000, 9000), test('mobile', 500)] }],
          suites: [
            {
              file: '_helpers/grid.ts',
              specs: [{ file: '_helpers/grid.ts', tests: [test('desktop', 1500)] }],
            },
          ],
        },
        {
          file: 'b.spec.ts',
          specs: [{ file: 'b.spec.ts', tests: [test('desktop'), test('mobile', 250)] }],
        },
      ],
    };
    expect(durationsFrom([report])).toEqual({
      desktop: { 'a.spec.ts': 3.5 },
      mobile: { 'a.spec.ts': 0.5, 'b.spec.ts': 0.3 },
    });
  });
});

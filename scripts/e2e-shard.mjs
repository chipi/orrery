// The spec files of one docker-e2e shard, chosen by recorded duration. Playwright's own --shard
// splits a project's tests into contiguous runs of equal count in file order, so the heavy
// explore-* specs fell into one shard: 10.7 to 33.5 minutes of tests across the 20 shards of
// 2026-12-15 (393 minutes in all), and the slowest shard set the run's 43 minutes.
//
// Each file goes to the shard with the least time so far, longest first, from
// tests/e2e/shard-durations.json (scripts/e2e-durations.mjs); a file not in it counts as the
// project's median. Prints one anchored path pattern per line, for `npx playwright test`.
//
//   node scripts/e2e-shard.mjs <project> <index>/<total>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Packs `files` into `total` shards: longest first, each to the shard with the least time so far
 * (ties to the lower index). Deterministic for the same input.
 * @param {string[]} files
 * @param {Record<string, number>} seconds
 * @param {number} total
 * @returns {string[][]}
 */
export function packShards(files, seconds, total) {
  const unique = [...new Set(files)];
  const known = unique
    .map((f) => seconds[f])
    .filter((s) => typeof s === 'number')
    .sort((a, b) => a - b);
  const median = known.length ? known[Math.floor(known.length / 2)] : 1;
  const cost = (f) => (typeof seconds[f] === 'number' ? seconds[f] : median);
  const order = [...unique].sort((a, b) => cost(b) - cost(a) || a.localeCompare(b));
  const shards = Array.from({ length: total }, () => ({ files: [], time: 0 }));
  for (const f of order) {
    let best = shards[0];
    for (const s of shards) if (s.time < best.time) best = s;
    best.files.push(f);
    best.time += cost(f);
  }
  return shards.map((s) => s.files.sort());
}

/** A Playwright file filter matching exactly `tests/e2e/<file>` (the arguments are regexes). */
export const filePattern = (file) => `tests/e2e/${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;

function projectFiles(project) {
  const out = execFileSync(
    'npx',
    ['playwright', 'test', '--list', `--project=${project}`, '--reporter=json'],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const report = JSON.parse(out.slice(out.indexOf('{')));
  // A top-level suite is a spec file; nested ones can carry a helper's path (the keyboard-nav
  // specs define their tests in _helpers/grid-keyboard.ts).
  const hasTests = (suite) => (suite.specs ?? []).length > 0 || (suite.suites ?? []).some(hasTests);
  return (report.suites ?? []).filter(hasTests).map((s) => s.file);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [project, shard] = process.argv.slice(2);
  const m = /^(\d+)\/(\d+)$/.exec(shard ?? '');
  if (!project || !m || +m[1] < 1 || +m[1] > +m[2]) {
    console.error('usage: node scripts/e2e-shard.mjs <project> <index>/<total>');
    process.exit(2);
  }
  const durations = JSON.parse(
    readFileSync(new URL('../tests/e2e/shard-durations.json', import.meta.url), 'utf8'),
  );
  const shards = packShards(projectFiles(project), durations.projects?.[project] ?? {}, +m[2]);
  const mine = shards[+m[1] - 1];
  // An empty list would run every test: fail instead.
  if (!mine.length) {
    console.error(`e2e-shard: shard ${shard} of ${project} has no files`);
    process.exit(1);
  }
  console.log(mine.map(filePattern).join('\n'));
}

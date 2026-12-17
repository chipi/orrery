// Rebuilds tests/e2e/shard-durations.json, the seconds each spec file takes per Playwright
// project, from the JSON reports docker-e2e uploads (artifacts e2e-results-<project>-<shard>),
// for scripts/e2e-shard.mjs. A file's time is the sum of its tests' first attempts. A project
// found in the reports is replaced whole; the others are kept.
//
//   gh run download <run-id> --repo chipi/orrery --pattern 'e2e-results-*' --dir /some/dir
//   node scripts/e2e-durations.mjs /some/dir/*/playwright-results.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = new URL('../tests/e2e/shard-durations.json', import.meta.url);

/**
 * Seconds per project and spec file from Playwright JSON reports.
 * @param {object[]} reports
 * @returns {Record<string, Record<string, number>>}
 */
export function durationsFrom(reports) {
  const projects = {};
  // Charged to the top-level suite, the spec file: a nested suite or spec can carry a helper's
  // path (the keyboard-nav specs define their tests in _helpers/grid-keyboard.ts).
  const walk = (suite, file) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const ms = t.results?.[0]?.duration;
        if (typeof ms !== 'number') continue;
        const p = (projects[t.projectName] ??= {});
        p[file] = (p[file] ?? 0) + ms / 1000;
      }
    }
    for (const child of suite.suites ?? []) walk(child, file);
  };
  for (const r of reports) for (const s of r.suites ?? []) walk(s, s.file);
  for (const p of Object.values(projects))
    for (const f of Object.keys(p)) p[f] = Math.round(p[f] * 10) / 10;
  return projects;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const inputs = process.argv.slice(2);
  if (!inputs.length) {
    console.error('usage: node scripts/e2e-durations.mjs <playwright-results.json>...');
    process.exit(2);
  }
  const found = durationsFrom(inputs.map((f) => JSON.parse(readFileSync(f, 'utf8'))));
  const current = JSON.parse(readFileSync(OUT, 'utf8'));
  const sorted = (o) =>
    Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  const projects = sorted({ ...current.projects, ...found });
  for (const k of Object.keys(projects)) projects[k] = sorted(projects[k]);
  writeFileSync(
    OUT,
    JSON.stringify(
      {
        source: `scripts/e2e-durations.mjs, ${inputs.length} reports, ${new Date().toISOString().slice(0, 10)}`,
        projects,
      },
      null,
      2,
    ) + '\n',
  );
  for (const [p, files] of Object.entries(found))
    console.log(
      `${p}: ${Object.keys(files).length} files, ${(Object.values(files).reduce((a, b) => a + b, 0) / 60).toFixed(1)} min`,
    );
}

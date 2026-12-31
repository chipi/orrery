#!/usr/bin/env node
/**
 * Close-out gates: everything a branch must pass before it is pushed for release, in one run, with
 * one PASS / FAIL / NOT RUN table at the end. It is `preflight:full` with the unit suite run once,
 * with coverage, plus the gaps CLAUDE.md names (§"Preflight is NOT a byte-for-byte CI mirror": stale
 * tooling after a rebase, lint caches). The full e2e on every Playwright project is opt-in since
 * 0.9.17 (operator: release e2e runs on CI's docker-e2e, AGENTS.md §"Before tagging or releasing").
 *
 *   npm run close-out                       # every gate but the full e2e
 *   npm run close-out -- --with-full-e2e    # and the full e2e on the three projects here
 *   npm run close-out -- --skip=e2e,docs    # leave gates out (they show NOT RUN)
 *   npm run close-out -- --only=tooling,lint-cold
 *   npm run close-out -- --list             # the gates, nothing run
 *
 * Each gate runs to completion and logs to `.cache/close-out/<time>/<gate>.log`; a failure does not
 * stop the others, except a gate that needs an earlier one (e2e needs the build): it shows NOT RUN
 * with the reason. Exit 0 only when every gate that ran passed and none was skipped by a failure.
 * Heavy: the build, the coverage run and three e2e projects take a long while on a shared machine;
 * tell anyone sharing it before starting.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Build as prod and CI do, as preflight-smart does: the Sentry plugin's debug ids add JS to every
// route, so without it the route budgets pass here and fail on the push and in CI (0.9.16).
process.env.SENTRY_SOURCEMAPS ??= '1';

/** The gates in order. `needs`: gates that must PASS first, or this one is NOT RUN. */
export const GATES = [
  {
    id: 'tooling',
    what: 'node_modules matches package-lock (eslint, prettier, vitest, playwright versions)',
    run: ['node', 'scripts/close-out-gates.mjs', '--check-tooling'],
  },
  {
    id: 'preflight',
    what: 'preflight:full with coverage (typecheck, lint, the unit suite once with the coverage gate, data, build with route budgets, docs)',
    run: [
      'node',
      'scripts/with-lock.mjs',
      'preflight',
      '--',
      'npm',
      'run',
      'preflight:full:coverage:body',
    ],
  },
  {
    id: 'lint-cold',
    what: 'prettier and eslint without caches, as CI runs them',
    run: ['bash', '-c', 'npx prettier --check --no-cache . && npx eslint --no-cache .'],
  },
  {
    id: 'e2e-desktop',
    what: 'full Playwright suite, desktop-chromium, one worker',
    run: ['npx', 'playwright', 'test', '--workers=1', '--project=desktop-chromium'],
    needs: ['preflight'],
    group: 'e2e',
    optIn: true,
  },
  {
    id: 'e2e-mobile',
    what: 'full Playwright suite, mobile-chromium, one worker',
    run: ['npx', 'playwright', 'test', '--workers=1', '--project=mobile-chromium'],
    needs: ['preflight'],
    group: 'e2e',
    optIn: true,
  },
  {
    id: 'e2e-landscape',
    what: 'full Playwright suite, mobile-landscape-chromium, one worker',
    run: ['npx', 'playwright', 'test', '--workers=1', '--project=mobile-landscape-chromium'],
    needs: ['preflight'],
    group: 'e2e',
    optIn: true,
  },
];

const listArg = (args, name) =>
  (args.find((a) => a.startsWith(`--${name}=`)) ?? '').split('=')[1]?.split(',').filter(Boolean) ??
  [];

/** Which gates run and which are skipped, from `--only` / `--skip` (ids or a group such as e2e). */
export function planGates(args, gates = GATES) {
  const only = listArg(args, 'only');
  const skip = listArg(args, 'skip');
  const named = (g, names) => names.includes(g.id) || (g.group && names.includes(g.group));
  const optIn = args.includes('--with-full-e2e');
  return gates.map((g) => ({
    ...g,
    // An opt-in gate (the full local e2e) runs only when asked for by name or --with-full-e2e.
    selected: (only.length === 0 ? !g.optIn || optIn : named(g, only)) && !named(g, skip),
  }));
}

/** The installed versions of the gate tools against package-lock.json; the mismatches. */
export function toolingMismatches(root = process.cwd()) {
  const lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  const out = [];
  for (const name of ['eslint', 'prettier', 'vitest', '@playwright/test', 'typescript', 'svelte']) {
    const want = lock.packages?.[`node_modules/${name}`]?.version;
    if (!want) continue;
    let have;
    try {
      have = JSON.parse(
        readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8'),
      ).version;
    } catch {
      have = null;
    }
    if (have !== want) out.push(`${name}: installed ${have ?? 'none'}, lock ${want}`);
  }
  return out;
}

function runGate(gate, logDir) {
  return new Promise((resolve) => {
    const log = createWriteStream(path.join(logDir, `${gate.id}.log`));
    log.write(`$ ${gate.run.join(' ')}\n`);
    const t0 = Date.now();
    const child = spawn(gate.run[0], gate.run.slice(1), { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    child.on('close', (code) => {
      log.end(`\nEXIT=${code}\n`);
      resolve({ code, seconds: Math.round((Date.now() - t0) / 1000) });
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--check-tooling')) {
    const bad = toolingMismatches();
    if (bad.length) {
      console.error(`stale node_modules, run npm ci:\n  ${bad.join('\n  ')}`);
      process.exit(1);
    }
    console.log('node_modules matches package-lock.json');
    return;
  }
  const plan = planGates(args);
  if (args.includes('--list')) {
    for (const g of plan) console.log(`${g.selected ? '  ' : '- '}${g.id.padEnd(14)} ${g.what}`);
    return;
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logDir = path.join('.cache', 'close-out', stamp);
  mkdirSync(logDir, { recursive: true });
  const results = new Map();
  for (const g of plan) {
    if (!g.selected) {
      results.set(g.id, {
        status: 'NOT RUN',
        note: g.optIn
          ? 'release e2e runs on CI (docker-e2e); --with-full-e2e to run here'
          : 'skipped by option',
      });
      continue;
    }
    const unmet = (g.needs ?? []).filter((n) => results.get(n)?.status !== 'PASS');
    if (unmet.length) {
      results.set(g.id, { status: 'NOT RUN', note: `needs ${unmet.join(', ')} to pass` });
      continue;
    }
    console.log(`… ${g.id}: ${g.what}`);
    const r = await runGate(g, logDir);
    results.set(g.id, {
      status: r.code === 0 ? 'PASS' : 'FAIL',
      note: `${r.seconds} s, ${path.join(logDir, `${g.id}.log`)}`,
    });
    console.log(`  ${r.code === 0 ? 'PASS' : 'FAIL'} (${r.seconds} s)`);
  }
  console.log('\nClose-out gates');
  for (const g of plan) {
    const r = results.get(g.id);
    console.log(`  ${r.status.padEnd(8)} ${g.id.padEnd(14)} ${r.note}`);
  }
  const failed = [...results.values()].some((r) => r.status === 'FAIL');
  const blocked = [...results.values()].some((r) => r.note.startsWith('needs '));
  console.log(
    failed || blocked ? '\nCLOSE-OUT: FAIL' : '\nCLOSE-OUT: PASS (for the gates that ran)',
  );
  process.exit(failed || blocked ? 1 : 0);
}

if (process.argv[1]?.endsWith('close-out-gates.mjs')) await main();

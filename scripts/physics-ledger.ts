/**
 * The physics change ledger: what a change to the descent physics or its data did to every flight,
 * measured, never quoted from memory. It flies every descent profile at the working tree and at a
 * base git ref (in a temporary detached worktree, never a stash), prints the rows that moved, and
 * runs the descent tests to list each failing flown-value check with its measured value and band,
 * the list of band decisions to bring to the owner.
 *
 *   npx tsx scripts/physics-ledger.ts --base=<ref>           # e.g. --base=origin/main, --base=HEAD~3
 *   npx tsx scripts/physics-ledger.ts --base=<ref> --out=<file.md> [--tol=0.5] [--no-tests]
 *   npx tsx scripts/physics-ledger.ts --save=<file.json>     # this tree's flights only (used for the base)
 *
 * A row moves when any metric changes by more than --tol percent (default 0.5) or a yes/no flips.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  copyFileSync,
} from 'node:fs';
import path from 'node:path';
import { integrateDescent, type DescentSummary } from '../src/lib/physics/descent/descent-physics';
import {
  expandDescentProfile,
  type RawDescentProfile,
} from '../src/lib/physics/descent/descent-profile-registry';
import { loadMoonFromDisk } from '../src/lib/physics/ephemeris/moon-horizons-disk';

export interface FlightMetrics {
  peakG: number;
  peakS: number;
  /** The two pulses of a skip entry (split at the skip-out), else null. */
  pulsesG: [number, number] | null;
  landingKm: number;
  missKm: number | null;
  chuteS: number | null;
  touchdownS: number | null;
  skip: boolean;
}

export function metricsOf(raw: RawDescentProfile, s: DescentSummary): FlightMetrics {
  const skip = s.events.find((e) => e.type === 'skip_out');
  // a skip whose apogee stays under the 105 km skip-out line (Artemis I) splits at its coast phase
  const split =
    skip?.t ??
    s.states.find((x) => x.guidanceMode === 'kepler' || x.guidanceMode === 'predict-coast')?.t;
  let pulsesG: [number, number] | null = null;
  if (split != null) {
    const max = (xs: number[]) => (xs.length ? Math.max(...xs) : 0);
    pulsesG = [
      max(s.states.filter((x) => x.t < split).map((x) => x.decelG)),
      max(s.states.filter((x) => x.t > split && x.altKm > 15).map((x) => x.decelG)),
    ];
  }
  return {
    peakG: s.peakDecel.g,
    peakS: s.peakDecel.t,
    pulsesG,
    landingKm: s.landingDownrangeKm,
    missKm: raw.targetDownrangeKm != null ? s.landingDownrangeKm - raw.targetDownrangeKm : null,
    chuteS: s.events.find((e) => e.type === 'parachute_deploy')?.t ?? null,
    touchdownS: s.events.find((e) => e.type === 'touchdown')?.t ?? null,
    skip: !!skip,
  };
}

/** Fly every descent profile in `dir`. */
export function flyAll(dir = 'static/data/descent-profiles'): Record<string, FlightMetrics> {
  loadMoonFromDisk();
  const out: Record<string, FlightMetrics> = {};
  for (const f of readdirSync(dir)
    .filter((x) => x.endsWith('.json'))
    .sort()) {
    const raw = JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as RawDescentProfile;
    try {
      out[f.replace('.json', '')] = metricsOf(raw, integrateDescent(expandDescentProfile(raw)));
    } catch {
      // a profile the base code cannot read (a field added since): no row for it there
    }
  }
  return out;
}

export interface LedgerRow {
  id: string;
  changes: string[];
}

const pct = (a: number, b: number) =>
  a === 0 ? (b === 0 ? 0 : 100) : ((b - a) / Math.abs(a)) * 100;

/** The flights that moved between two runs, each with the metrics that changed. */
export function compareFlights(
  base: Record<string, FlightMetrics>,
  head: Record<string, FlightMetrics>,
  tolPct = 0.5,
): LedgerRow[] {
  const rows: LedgerRow[] = [];
  for (const id of [...new Set([...Object.keys(base), ...Object.keys(head)])].sort()) {
    const a = base[id];
    const b = head[id];
    if (!a || !b) {
      rows.push({ id, changes: [a ? 'gone from this tree' : 'new in this tree'] });
      continue;
    }
    const changes: string[] = [];
    const num = (label: string, x: number | null, y: number | null, unit: string, d = 2) => {
      if (x == null && y == null) return;
      if (x == null || y == null) {
        changes.push(
          `${label} ${x == null ? '—' : x.toFixed(d)} → ${y == null ? '—' : y.toFixed(d)}${unit}`,
        );
        return;
      }
      const p = pct(x, y);
      if (Math.abs(p) > tolPct)
        changes.push(
          `${label} ${x.toFixed(d)} → ${y.toFixed(d)}${unit} (${p >= 0 ? '+' : ''}${p.toFixed(1)} %)`,
        );
    };
    num('peak', a.peakG, b.peakG, ' g');
    if (a.pulsesG || b.pulsesG) {
      num('1st pulse', a.pulsesG?.[0] ?? null, b.pulsesG?.[0] ?? null, ' g');
      num('2nd pulse', a.pulsesG?.[1] ?? null, b.pulsesG?.[1] ?? null, ' g');
    }
    num('landing', a.landingKm, b.landingKm, ' km', 1);
    if (a.missKm != null && b.missKm != null && Math.abs(b.missKm - a.missKm) > 2)
      changes.push(`miss ${a.missKm.toFixed(1)} → ${b.missKm.toFixed(1)} km`);
    num('chute', a.chuteS, b.chuteS, ' s', 0);
    num('touchdown', a.touchdownS, b.touchdownS, ' s', 0);
    if (a.skip !== b.skip) changes.push(`skip ${a.skip ? 'yes' : 'no'} → ${b.skip ? 'yes' : 'no'}`);
    if (changes.length) rows.push({ id, changes });
  }
  return rows;
}

/** Failing assertions from a vitest JSON report: the flown-value checks' measured values and bands. */
export function failingChecks(report: {
  testResults?: {
    name: string;
    assertionResults?: { status: string; fullName: string; failureMessages?: string[] }[];
  }[];
}): string[] {
  const out: string[] = [];
  for (const file of report.testResults ?? []) {
    for (const a of file.assertionResults ?? []) {
      if (a.status !== 'failed') continue;
      const msg = (a.failureMessages?.[0] ?? '').split('\n')[0].replace(/^(Assertion)?Error: /, '');
      out.push(`${path.basename(file.name)} › ${a.fullName}: ${msg}`);
    }
  }
  return out;
}

function baseFlights(ref: string): Record<string, FlightMetrics> {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const dir = path.join(root, '.cache', 'physics-ledger-base');
  if (existsSync(dir)) execFileSync('git', ['worktree', 'remove', '--force', dir]);
  execFileSync('git', ['worktree', 'add', '--detach', dir, ref], { stdio: 'ignore' });
  try {
    symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'));
    mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    copyFileSync(
      path.join(root, 'scripts', 'physics-ledger.ts'),
      path.join(dir, 'scripts', 'physics-ledger.ts'),
    );
    const file = path.join(dir, '.cache', 'base-flights.json');
    mkdirSync(path.dirname(file), { recursive: true });
    const r = spawnSync('npx', ['tsx', 'scripts/physics-ledger.ts', `--save=${file}`], {
      cwd: dir,
      stdio: 'inherit',
    });
    if (r.status !== 0) throw new Error(`flying the base (${ref}) failed`);
    return JSON.parse(readFileSync(file, 'utf8'));
  } finally {
    execFileSync('git', ['worktree', 'remove', '--force', dir]);
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  }
}

function main() {
  const args = process.argv.slice(2);
  const arg = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const save = arg('save');
  if (save) {
    writeFileSync(save, JSON.stringify(flyAll()));
    return;
  }
  const ref = arg('base');
  if (!ref) {
    console.error(
      'usage: physics-ledger.ts --base=<ref> [--out=<file>] [--tol=<pct>] [--no-tests]',
    );
    process.exit(2);
  }
  const tol = Number(arg('tol') ?? 0.5);
  const head = flyAll();
  const base = baseFlights(ref);
  const rows = compareFlights(base, head, tol);
  const lines = [
    `# Physics change ledger: ${ref} → working tree`,
    '',
    `${Object.keys(head).length} descent profiles flown; ${rows.length} moved by more than ${tol} %.`,
    '',
    ...(rows.length
      ? [
          '| Flight | What moved |',
          '|---|---|',
          ...rows.map((r) => `| ${r.id} | ${r.changes.join('; ')} |`),
        ]
      : ['Nothing moved.']),
  ];
  if (!args.includes('--no-tests')) {
    const report = path.join('.cache', 'physics-ledger-tests.json');
    mkdirSync('.cache', { recursive: true });
    spawnSync(
      'npx',
      [
        'vitest',
        'run',
        '--maxWorkers=2',
        'src/lib/physics/descent',
        'src/lib/physics/systems',
        '--reporter=json',
        `--outputFile=${report}`,
      ],
      { stdio: 'ignore' },
    );
    const fails = existsSync(report)
      ? failingChecks(JSON.parse(readFileSync(report, 'utf8')))
      : ['(no test report written)'];
    lines.push(
      '',
      '## Failing descent checks (decisions for the owner)',
      '',
      ...(fails.length ? fails.map((f) => `- ${f}`) : ['None.']),
    );
  }
  const text = lines.join('\n') + '\n';
  const out = arg('out');
  if (out) writeFileSync(out, text);
  process.stdout.write(text);
}

if (process.argv[1]?.endsWith('physics-ledger.ts')) main();

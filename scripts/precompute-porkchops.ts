/**
 * Pre-computes the per-destination porkchop grids for /plan
 * (v0.1.6 / ADR-026 + v0.3.x / ADR-028). Runs at build time; writes JSON files to
 * `static/data/porkchop/earth-to-{id}.json`.
 *
 * Invoked via `npm run precompute-porkchops` (and chained into
 * `npm run build`). Idempotent — same inputs produce identical bytes
 * because the Lambert solver is deterministic and we round to a
 * fixed precision before serialising.
 *
 * Per ADR-016 the resulting JSON files are committed to the repo:
 * /plan loads them via `$lib/data#getPorkchopGrid` for instant first
 * paint and full offline capability.
 *
 * Run with: npx tsx scripts/precompute-porkchops.ts
 */

import {
  DEFAULT_MOON_SITE,
  MOON_SITES,
  MOON_SITE_IDS,
  type MoonSiteId,
} from '../src/lib/physics/transfer/moon-launch-sites';
import { writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import type {
  DestinationId,
  PlanDestinationId,
} from '../src/lib/physics/transfer/lambert-grid.constants';
import { MISSION_KINDS, missionDvAll } from '../src/lib/physics/transfer/mission-dv';
import { loopTofRange } from '../src/lib/physics/transfer/lambert-grid';
import { DESTINATIONS as HELIO } from '../src/lib/physics/transfer/lambert-grid.constants';
import {
  LOOP_DESTINATIONS,
  LOOP_FAMILIES,
  NO_LOOPS,
  familyKey,
  type LoopFamily,
} from '../src/lib/physics/transfer/loops';
import type { MissionType } from '../src/types/porkchop-grid';
import { MOONS } from '../src/lib/physics/transfer/moon-transfer.constants';
import { loadHorizonsOrbitsFromDisk } from '../src/lib/physics/ephemeris/horizons-orbits-disk';
import { loadMoonFromDisk } from '../src/lib/physics/ephemeris/moon-horizons-disk';

loadHorizonsOrbitsFromDisk();
loadMoonFromDisk();

interface DestinationSpec {
  id: DestinationId;
  /** Transfer-time range [start, end] in days. */
  tof_range_days: [number, number];
  /** "days" for inner planets, "years" for outer (auto-switch
   *  threshold: tof_range_days[1] > 730 per ADR-026 §Y-axis units). */
  tof_axis_unit: 'days' | 'years';
}

const DESTINATIONS: DestinationSpec[] = [
  {
    id: 'mercury',
    tof_range_days: [80, 250],
    tof_axis_unit: 'days',
  },
  {
    id: 'venus',
    tof_range_days: [80, 320],
    tof_axis_unit: 'days',
  },
  {
    id: 'mars',
    tof_range_days: [80, 520],
    tof_axis_unit: 'days',
  },
  {
    id: 'jupiter',
    tof_range_days: [400, 1500],
    tof_axis_unit: 'years',
  },
  {
    id: 'saturn',
    tof_range_days: [800, 3000],
    tof_axis_unit: 'years',
  },
  {
    id: 'uranus',
    tof_range_days: [3000, 6500],
    tof_axis_unit: 'years',
  },
  {
    id: 'neptune',
    tof_range_days: [10000, 20000],
    tof_axis_unit: 'years',
  },
  {
    id: 'pluto',
    tof_range_days: [6000, 22000],
    tof_axis_unit: 'years',
  },
  {
    id: 'ceres',
    // Short-way Lambert (ADR-008) only converges for ~100–500 d TOF on this
    // geometry; [800, 1800] (ADR-028 draft) yields an all-failed grid.
    tof_range_days: [120, 480],
    tof_axis_unit: 'days',
  },
  {
    id: 'vesta',
    // Inner-belt at 2.36 AU: a slightly shorter window than Ceres (a is smaller).
    tof_range_days: [100, 620],
    tof_axis_unit: 'days',
  },
  {
    id: 'psyche',
    // Outer-belt at 2.92 AU: the window stretches longer than Ceres'.
    tof_range_days: [140, 720],
    tof_axis_unit: 'days',
  },
  {
    id: 'bennu',
    // Near-Earth asteroid at 1.13 AU: very short flight times; eccentric arrival (e = 0.20).
    tof_range_days: [60, 450],
    tof_axis_unit: 'days',
  },
];

const DEP_RANGE_DAYS: [number, number] = [0, 1460];
const STEPS: [number, number] = [112, 100];
const OUT_DIR = 'static/data/porkchop';

/** Round to 4 decimal places so the JSON serialises deterministically
 *  across runs (avoids 0.30000000000000004 noise that breaks
 *  byte-identical idempotency). */
function quantise(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/** The colour window every chart but Earth→Moon uses: its cheapest cell (rounded down to 0.1 km/s)
 *  to 6 km/s above it (RFC-044 decision 16). Deep blue is this chart's cheapest. */
const COLOUR_SPAN_KMS = 6;
function colourRange(grid: (number | null)[][]): [number, number] {
  let min = Infinity;
  for (const row of grid) for (const v of row) if (v !== null && v < min) min = v;
  const lo = Math.floor(min * 10) / 10;
  return [quantise(lo), quantise(lo + COLOUR_SPAN_KMS)];
}

/** Earth→Moon keeps its narrow window, the cheapest to the dearest cell with a touch of headroom, so
 *  its porkchop is not a flat blob (ADR-085). */
function moonColourRange(grid: (number | null)[][]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const row of grid)
    for (const v of row)
      if (v !== null) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
  return [quantise(min - 0.1), quantise(max + 0.1)];
}

const GEO_MOON: DestinationSpec = {
  id: 'moon' as DestinationId,
  // Full #308 band [3, 14 d]: the low branch covers the fast side up to the ~5 d minimum-energy
  // ceiling; the high branch (α → 2π − α, ADR-085) the slow, phasing transfers out to 14 d.
  tof_range_days: [3, 14],
  tof_axis_unit: 'days',
};
const MOON_DEP_RANGE_DAYS: [number, number] = [0, 365];

function specFor(id: PlanDestinationId): { spec: DestinationSpec; dep: [number, number] } {
  if (id === 'moon') return { spec: GEO_MOON, dep: MOON_DEP_RANGE_DAYS };
  const moon = MOONS.find((m) => m.id === id);
  const specId = moon ? moon.host : id;
  const spec = DESTINATIONS.find((d) => d.id === specId);
  if (!spec) throw new Error(`no DestinationSpec for '${id}'`);
  return { spec, dep: DEP_RANGE_DAYS };
}

function credit(
  id: PlanDestinationId,
  failed: number,
  cells: number,
  site: MoonSiteId = DEFAULT_MOON_SITE,
): string {
  const burns =
    'Each cell is what the mission burns after a 200 km Earth parking orbit (src/lib/physics/transfer/mission-dv.ts, RFC-044): the departure burn, then per type a capture at periapsis into a long ellipse (1.1 planet radii × a third of the sphere of influence), a rendezvous at a small body, a moon-orbit insertion, a descent from orbit, or for Venus, Mars and Titan an entry and landing with the propulsive part only (Mars ~0.3 km/s, derived); a flyby burns nothing at the destination. Planet GM and radii: JPL DE440 and IAU 2015 (NAIF).';
  const cellsNote = `${failed} of ${cells} cells have no transfer.`;
  if (id === 'moon') {
    const st = MOON_SITES[site];
    const planes = st.azimuthsDeg
      ? `launch azimuths ${st.azimuthsDeg[0]}–${st.azimuthsDeg[1]}°`
      : `parking-orbit inclinations ${st.inclinationsDeg!.join(' / ')}°`;
    return `Computed at build time via the geocentric Lambert model (src/lib/physics/transfer/lambert-geocentric.ts, ADR-085, RFC-046) in 3D, solved by the kernel's Lambert solver (Izzo 2015, RFC-043): launched from ${site} (${st.latDeg}° N; ${planes}, ${st.source}${st.secondary ? ', a secondary source' : ''}) at the best time of day, the parking orbit turned into the Moon's plane where the site reaches it, else the plane change in the TLI; the ascent's cost against a due-east launch included; LOI into a 100 km lunar orbit (patched conic). Moon: JPL Horizons (RFC-046). Checked against Apollo 11's TLI and LOI. ${burns} Earth→Moon: ${cellsNote}`;
  }
  const moon = MOONS.find((m) => m.id === id);
  if (moon)
    return `Computed at build time via the multi-leg patched-conic model (src/lib/physics/transfer/moon-transfer.ts, ADR-086): the Earth→${moon.host} leg by the kernel's 3D Lambert solver (Izzo 2015, RFC-043), the moon leg the best 3D approach to ${moon.id}, timed to meet it (#681). ${burns} Earth→${moon.host}→${moon.id}: ${cellsNote} Two-body teaching estimate, a direct capture; real missions use gravity-assist tours to reduce the moon leg.`;
  return `Computed at build time by the kernel's 3D Lambert solver (Izzo 2015; src/lib/physics/transfer/lambert.ts, RFC-043) between JPL positions: planets from JPL's approximate Keplerian elements, Pluto and the small bodies from JPL Horizons orbits. ${burns} ${id}: ${cellsNote}`;
}

/** One chart: every mission type the destination allows, from one transfer per cell. */
/** A loop family's axis over the departure window (the kernel's `loopTofRange`, as the Lab's). */
const loopTofRangeFor = (id: (typeof LOOP_DESTINATIONS)[number], family: LoopFamily) =>
  loopTofRange(HELIO[id], family, DEP_RANGE_DAYS);

function precompute(
  id: PlanDestinationId,
  family: LoopFamily = NO_LOOPS,
  tofRange?: [number, number],
  site: MoonSiteId = DEFAULT_MOON_SITE,
): string {
  const { spec, dep } = specFor(id);
  const [w, h] = STEPS;
  const [depStart, depEnd] = dep;
  const [tofStart, tofEnd] = tofRange ?? spec.tof_range_days;
  const grids: Partial<Record<MissionType, (number | null)[][]>> = {};
  let failed = 0;
  for (let j = 0; j < h; j++) {
    const tof = tofStart + (j / (h - 1)) * (tofEnd - tofStart);
    for (let i = 0; i < w; i++) {
      const d = depStart + (i / (w - 1)) * (depEnd - depStart);
      const all = missionDvAll(id, d, tof, family, site);
      if (!all.FLYBY?.feasible) failed++;
      for (const k of MISSION_KINDS) {
        const m = all[k];
        if (!m) continue;
        const g = (grids[k] ??= Array.from({ length: h }, () => new Array(w).fill(null)));
        g[j][i] = m.feasible ? quantise(m.total) : null;
      }
    }
  }
  const types = MISSION_KINDS.filter((k) => grids[k]);
  const range = id === 'moon' ? moonColourRange : colourRange;
  const loops =
    family.loops > 0
      ? ` Loops: ${family.loops} full loop${family.loops > 1 ? 's' : ''} round the Sun first, the ${family.branch} of the two orbits (RFC-045).`
      : '';
  const out = {
    destination: id,
    ...(family.loops > 0 ? { loops: family.loops, branch: family.branch } : {}),
    ...(id === 'moon' ? { site } : {}),
    dep_range_days: dep,
    tof_range_days: tofRange ?? spec.tof_range_days,
    steps: STEPS,
    mission_types: types,
    tof_axis_unit: spec.tof_axis_unit,
    dv_color_range: Object.fromEntries(types.map((k) => [k, range(grids[k]!)])),
    model: '3d',
    solver: 'izzo',
    grids,
    credit: credit(id, failed, w * h, site) + loops,
  };
  // One grid row a line: the file stays diffable at a third of the indented size.
  return (
    JSON.stringify(out, null, 2).replace(
      /\[\s*(-?[\d.]+|null)(?:,\s*(-?[\d.]+|null))*\s*\]/g,
      (m) => m.replace(/\s+/g, ''),
    ) + '\n'
  );
}

/** One moon grid, written by a child process: `--moon=<id>`. */
async function writeMoon(id: string) {
  if (!MOONS.some((m) => m.id === id)) throw new Error(`unknown moon '${id}'`);
  const json = precompute(id as PlanDestinationId);
  await writeFile(join(OUT_DIR, `earth-to-${id}.json`), json);
  return json.length;
}

/** The moon grids in parallel child processes: the 3D moon leg (#681) costs ~1 ms a cell, about
 *  13 s a grid, two minutes in series. */
function moonsInParallel(): Promise<void[]> {
  return Promise.all(
    MOONS.map(
      (moon) =>
        new Promise<void>((resolve, reject) => {
          const child = spawn(
            process.execPath,
            [...process.execArgv, process.argv[1], `--moon=${moon.id}`],
            {
              stdio: ['ignore', 'inherit', 'inherit'],
            },
          );
          child.on('exit', (code) =>
            code === 0 ? resolve() : reject(new Error(`moon grid ${moon.id} exited ${code}`)),
          );
        }),
    ),
  );
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const only = process.argv.find((a) => a.startsWith('--moon='));
  if (only) {
    const id = only.slice('--moon='.length);
    const bytes = await writeMoon(id);
    process.stdout.write(`  ${id} (moon grid)… ${(bytes / 1024).toFixed(0)} KB\n`);
    return;
  }
  console.log('Pre-computing porkchop grids:');
  const moons = moonsInParallel();
  for (const spec of DESTINATIONS) {
    const path = join(OUT_DIR, `earth-to-${spec.id}.json`);
    process.stdout.write(`  ${spec.id}…`);
    const json = precompute(spec.id);
    await writeFile(path, json);
    process.stdout.write(` ${(json.length / 1024).toFixed(0)} KB\n`);
  }
  // The Earth→Moon grids, one a launch site (RFC-046): Kennedy's is the default file.
  for (const site of MOON_SITE_IDS) {
    process.stdout.write(`  moon from ${site}…`);
    const moonJson = precompute('moon', NO_LOOPS, undefined, site);
    const file = site === DEFAULT_MOON_SITE ? 'earth-to-moon.json' : `earth-to-moon-${site}.json`;
    await writeFile(join(OUT_DIR, file), moonJson);
    process.stdout.write(` ${(moonJson.length / 1024).toFixed(0)} KB\n`);
  }

  // Loop families (RFC-045): each on its own axis, from its shortest transfer.
  let loopGrids = 0;
  for (const id of LOOP_DESTINATIONS) {
    for (const family of LOOP_FAMILIES) {
      const range = loopTofRangeFor(id, family);
      const key = familyKey(family);
      if (!range) {
        process.stdout.write(`  ${id} ${key}: no transfer, not baked\n`);
        continue;
      }
      process.stdout.write(`  ${id} ${key} (${range[0]}-${range[1]} d)…`);
      const json = precompute(id, family, range);
      await writeFile(join(OUT_DIR, `earth-to-${id}-${key}.json`), json);
      process.stdout.write(` ${(json.length / 1024).toFixed(0)} KB\n`);
      loopGrids++;
    }
  }

  // Planetary-moon multi-leg grids (ADR-086), started above.
  await moons;

  console.log(
    `Done. ${DESTINATIONS.length + MOON_SITE_IDS.length + MOONS.length + loopGrids} grids written to ${OUT_DIR}/`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

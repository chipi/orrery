/**
 * Bake the bank schedules of the predictor-corrector entries (RFC-047): for each descent profile
 * with `entryGuidance: "predictor-corrector"`, fly the predictor (`systems/entry-predictor.ts`) at
 * the integrator's own step and write the bank it commanded into the profile as
 * `entryBankSchedule`. The browser flies that schedule; no guidance runs there.
 *
 *   npx tsx scripts/descent/bake-entry-schedules.ts [--check] [ids…]
 *
 * --check re-runs the predictor and exits 1 if a baked schedule differs (the staleness test runs the
 * same comparison in `src/lib/physics/systems/entry-predictor.test.ts`).
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { bakeEntrySchedule } from '../../src/lib/physics/descent/entry-schedule-bake';
import type { RawDescentProfile } from '../../src/lib/physics/descent/descent-profile-registry';

const DIR = 'static/data/descent-profiles';
const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));

let stale = 0;
for (const f of readdirSync(DIR).sort()) {
  const path = `${DIR}/${f}`;
  const raw = JSON.parse(readFileSync(path, 'utf8')) as RawDescentProfile;
  if (raw.entryGuidance !== 'predictor-corrector' && raw.entryGuidance !== 'predguid') continue;
  const id = f.replace('.json', '');
  if (only.length && !only.includes(id)) continue;
  const t0 = performance.now();
  const r = bakeEntrySchedule(raw);
  const secs = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(
    `${id}: ${r.schedule.length} commands, ${r.flights} look-aheads, ${secs} s; baked flight lands ` +
      `${r.bakedKm.toFixed(1)} km (target ${raw.targetDownrangeKm}), peak ${r.peakG.toFixed(2)} g; ` +
      `initial roll to ${r.initialRollEndS.toFixed(1)} s`,
  );
  const same = JSON.stringify(raw.entryBankSchedule ?? null) === JSON.stringify(r.schedule);
  if (check) {
    if (!same) {
      console.error(`  STALE: ${id}'s baked schedule differs from the predictor's`);
      stale++;
    }
    continue;
  }
  if (!same) {
    writeFileSync(path, `${JSON.stringify({ ...raw, entryBankSchedule: r.schedule }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
if (stale) process.exit(1);

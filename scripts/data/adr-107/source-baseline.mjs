#!/usr/bin/env node
// ADR-107: every mission event needs a `source`, except the ones migrated without one, listed in
// scripts/data/event-source-baseline.json with a hash of the event as it was migrated. An event
// that changes leaves the baseline and needs a source; the baseline only shrinks (R8).
//   node scripts/data/adr-107/source-baseline.mjs          write the baseline (migration only)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { eventHash } from '../../lib/event-source.mjs';

const out = {};
let n = 0;
for (const d of readdirSync('static/data/missions')) {
  if (d.endsWith('.json')) continue;
  for (const f of readdirSync(`static/data/missions/${d}`).sort()) {
    const m = JSON.parse(readFileSync(`static/data/missions/${d}/${f}`, 'utf8'));
    for (const e of m.flight?.events ?? []) {
      if (e.source) continue;
      (out[`${d}/${f.replace(/\.json$/, '')}`] ??= {})[e.id] = eventHash(e);
      n++;
    }
  }
}
writeFileSync('scripts/data/event-source-baseline.json', JSON.stringify(out, null, 2) + '\n');
console.log(`${n} events without a source in ${Object.keys(out).length} missions`);

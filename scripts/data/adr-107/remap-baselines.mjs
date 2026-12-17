#!/usr/bin/env node
// After the ADR-107 migration: move the i18n baselines that key on a field's path (events.3.note,
// flight_events.1.label) to the event's id (events.first-step.note), with remap.json from
// migrate.mjs. The text is the same, so every hash in them still holds.
import { readFileSync, writeFileSync } from 'node:fs';

const remap = JSON.parse(readFileSync('scripts/data/adr-107/remap.json', 'utf8'));
const T = 'scripts/i18n-tools';
const moveOf = (loc, rel, at) => remap[`${loc}|${rel}`]?.[at];
const stats = {};
const count = (f, k) => ((stats[f] ??= {})[k] = (stats[f][k] ?? 0) + 1);

/** Rewrite the keys of a flat object, keeping its order. */
function rekey(file, keyOf) {
  const p = `${T}/${file}`;
  const j = JSON.parse(readFileSync(p, 'utf8'));
  const out = {};
  for (const [k, v] of Object.entries(j)) {
    const nk = keyOf(k);
    if (nk === null) {
      count(file, 'dropped');
      continue;
    }
    if (nk !== k) count(file, 'moved');
    out[nk] = v;
  }
  writeFileSync(p, JSON.stringify(out, null, 2) + '\n');
}
const isOld = (at) => /^(events|flight_events)\.\d+\./.test(at);

// loc|missions/…/x.json|events.3.note
for (const f of ['coverage-reviewed.json', 'length-ratio-reviewed.json', 'number-drift-reviewed.json'])
  rekey(f, (k) => {
    const [loc, rel, ...rest] = k.split('|');
    const at = rest.join('|');
    if (!rel?.startsWith('missions/') || !isOld(at)) return k;
    const nu = moveOf(loc, rel, at);
    return nu ? `${loc}|${rel}|${nu}` : null;
  });

// term|loc|missions/…/x.json :: events.3.note
rekey('term-keeps.json', (k) => {
  const m = k.match(/^([^|]+)\|([^|]+)\|(missions\/\S+) :: (.+)$/);
  if (!m || !isOld(m[4])) return k;
  const nu = moveOf(m[2], m[3], m[4]);
  return nu ? `${m[1]}|${m[2]}|${m[3]} :: ${nu}` : null;
});

// { rel: { at: hash } }, English only.
{
  const p = `${T}/en-source-hashes.json`;
  const j = JSON.parse(readFileSync(p, 'utf8'));
  for (const [rel, h] of Object.entries(j)) {
    if (!rel.startsWith('missions/')) continue;
    const out = {};
    for (const [at, v] of Object.entries(h)) {
      if (!isOld(at)) {
        out[at] = v;
        continue;
      }
      const nu = moveOf('en-US', rel, at);
      if (!nu) {
        count('en-source-hashes.json', 'dropped');
        continue;
      }
      count('en-source-hashes.json', 'moved');
      out[nu] = v;
    }
    j[rel] = Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  }
  writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
}
console.log(JSON.stringify(stats));

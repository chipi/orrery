#!/usr/bin/env node
// After the ADR-107 migration: an event a locale has no text for (a structural event the old
// overlays never translated; the page showed the English) gets the en-US text, and the paths are
// written as a retranslate-fields manifest so the translator replaces them.
//
//   node scripts/data/adr-107/seed-missing-text.mjs <manifest-out.json>
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { spliceSet } from './json-splice.mjs';

/** The file's text, or null when it is not there (read once: no check-then-read race). */
function readIfThere(p) {
  try {
    return readFileSync(p, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

const out = process.argv[2];
if (!out) throw new Error('usage: seed-missing-text.mjs <manifest-out.json>');
const locs = readdirSync('i18n-src').filter((l) => l !== 'en-US' && existsSync(`i18n-src/${l}/missions`));
const manifest = [];
let fields = 0;
for (const d of readdirSync('static/data/missions')) {
  if (d.endsWith('.json')) continue;
  for (const f of readdirSync(`static/data/missions/${d}`)) {
    const ev = JSON.parse(readFileSync(`static/data/missions/${d}/${f}`, 'utf8')).flight?.events ?? [];
    const enRaw = readIfThere(`i18n-src/en-US/missions/${d}/${f}`);
    if (enRaw === null) continue;
    const en = JSON.parse(enRaw).events ?? {};
    for (const l of locs) {
      const p = `i18n-src/${l}/missions/${d}/${f}`;
      let raw = readIfThere(p);
      if (raw === null) continue;
      const doc = JSON.parse(raw);
      const paths = [];
      for (const e of ev) {
        const a = en[e.id];
        if (!a) continue;
        const have = doc.events?.[e.id] ?? {};
        // Only an event with no text at all: one with an editorial label keeps showing it (the
        // loader falls back from title to label, description to note, as getMission did).
        if (doc.events?.[e.id]) continue;
        const add = a;
        if (!Object.keys(add).length) continue;
        raw = doc.events ? spliceSet(raw, ['events', e.id], { ...have, ...add }) : spliceSet(raw, ['events'], { [e.id]: add });
        doc.events = { ...(doc.events ?? {}), [e.id]: { ...have, ...add } };
        for (const k of Object.keys(add)) paths.push(`events.${e.id}.${k}`);
      }
      if (!paths.length) continue;
      if (JSON.stringify(JSON.parse(raw).events) !== JSON.stringify(doc.events)) throw new Error(`seed of ${p} went wrong`);
      writeFileSync(p, raw);
      manifest.push({ loc: l, file: `missions/${d}/${f.replace(/\.json$/, '')}`, paths });
      fields += paths.length;
    }
  }
}
writeFileSync(out, JSON.stringify(manifest, null, 1) + '\n');
console.log(`${fields} field(s) seeded in ${manifest.length} file(s); manifest ${out}`);

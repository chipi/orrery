#!/usr/bin/env node
/**
 * Free, read-only scan for translation gaps across every locale.
 *
 *   node scripts/i18n-coverage-scan.mjs [--json=out.json] [--examples=3]
 *
 * Overlays (i18n-src/<loc>/** vs i18n-src/en-US/**):
 *   missingFile  en-US file with no locale file          → readers get English
 *   missingKey   string in en-US absent from the locale   → readers get English
 *   empty        locale "" where en-US has text
 *   typeMismatch string vs list vs object differ
 *   lengthMismatch list length differs from en-US
 *   extraKey     key only in the locale (orphan, never shown or stale)
 *   sameAsEnglish  prose identical to en-US (not just names/designations)
 *   rosterMissing  program roster note / name-only name (English in static/data/programs) with no
 *                  text in the locale overlay's `roster` map; reported, not gated
 * UI messages (messages/<loc>.json vs messages/en-US.json): missingKey, empty,
 *   extraKey, sameAsEnglish, placeholder ({x} sets differ).
 * nativeNameMissing: in a name's origin locale the English form is still used
 *   (Soyuz in ru where «Союз» belongs — src/lib/name-origins.js).
 * Base data (static/data/*.json not under i18n/): prose strings in data sets
 *   that have no en-US overlay directory or file — English with no translation path.
 *
 * --gate (validate-data, check-i18n-coverage): exits 1 on a missing file or key, empty, placeholder
 * text, type or length mismatch, a string left identical to the English (overlays), and the same
 * for messages. extraKey, extraFile, nameOverride and base data are reported, not gated.
 * An identical string that is right (a name kept in English, a word spelled the same) is recorded
 * in scripts/i18n-tools/coverage-reviewed.json as locale|file|field with a reason and a hash of
 * the English and the translation, so an edit to either brings it back:
 *   node scripts/i18n-coverage-scan.mjs --accept=<locale|*>|<file>|<field> --why="reason"
 * (* records every locale where that field is flagged now). A stale exception fails the gate too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SKIP_KEY } from './i18n-manifest.mjs';
import { designations, knownNamesIn } from './lib/translate-quality.mjs';
import { ORIGIN_NAMES, nativeName } from '../src/lib/name-origins.js';
import { KEEP_ENGLISH_FILES, keepEnglish } from './lib/native-skip.mjs';
import { textHash } from './i18n-tools/term-match.mjs';
import { rosterKey } from '../src/lib/program-roster-overlay.js';

const ROOT = process.env.I18N_COVERAGE_ROOT ?? path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'i18n-src');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.join('=') || true];
  }),
);
const GATED = new Set([
  'missingFile',
  'missingKey',
  'empty',
  'placeholderText',
  'typeMismatch',
  'lengthMismatch',
  'sameAsEnglish',
  'messages:missingFile',
  'messages:missingKey',
  'messages:empty',
  'messages:sameAsEnglish',
  'messages:placeholder',
]);
const REVIEWED_FILE =
  process.env.I18N_COVERAGE_REVIEWED ??
  path.join(ROOT, 'scripts/i18n-tools/coverage-reviewed.json');
const EX = args.gate || args.accept ? Infinity : Number(args.examples ?? 3);
const LOCALES = fs
  .readdirSync(SRC)
  .filter((d) => d !== 'en-US' && fs.statSync(path.join(SRC, d)).isDirectory())
  .sort();

const walk = (dir, out = []) => {
  for (const n of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (n.endsWith('.json')) out.push(p);
  }
  return out;
};
const kind = (v) => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
// Prose = at least three lowercase words of 3+ letters; names and designations
// ("Apollo 11", "LM Eagle", "SLC-4E") are legitimately identical across locales.
const isProse = (s) => (s.match(/\b[a-z]{3,}\b/g) || []).length >= 3;
// Identifier-valued fields are identical across locales by design.
const ID_FIELDS =
  /^(tab|paths?|diagram|mission_id|status|short|id|slug|url|u|t|kind|icon|image|src)$/;
// An identical string is untranslated when it holds an ordinary word: any lowercase
// word ("Saturn IB from Cape Kennedy", "Mercury capsule"), or — for event labels,
// which are written in capitals — any all-caps word ("LAUNCH", "SPLASHDOWN").
// Title-Case headings ("Vis-Viva Equation") hide from both rules: for title-like
// fields, any word of 4+ letters left after removing known names and designations
// counts as ordinary English.
const TITLE_FIELDS = /^(title|short_title|heading|subtitle|section_title)$/;
const titleWords = (s) => {
  let rest = s;
  for (const n of [...knownNamesIn(s), ...designations(s)]) rest = rest.split(n).join(' ');
  return /\b[A-Za-z]{4,}\b/.test(rest);
};
// Identical on purpose: a proper name kept in English (NAME_POLICY), or a word
// spelled the same in that language.
const NAMES_KEPT = [
  'DSN — Deep Space Network',
  'JWST — James Webb Space Telescope',
  'Chandra X-ray Observatory',
  'Mons Rümker (Oceanus Procellarum)',
  'Venera 7-class',
  // Lucy's asteroid targets, upper-case event labels
  'EURYBATES + QUETA',
  'POLYMELE',
  'PATROCLUS-MENOETIUS',
  'ORUS',
  'LEUCUS',
  'DONALDJOHANSON',
  'DINKINESH',
];
const SAME_OK = {
  '*': NAMES_KEPT,
  de: ['RENDEZVOUS', 'CONE CRATER + GOLF', 'ASTEROID 2867 ŠTEINS', 'ASTEROID 21 LUTETIA'],
  es: ['CONE CRATER + GOLF'],
  fr: ['Biosignatures', 'IMPACT', 'CONE CRATER + GOLF'],
  it: ['RENDEZVOUS', 'CONE CRATER + GOLF'],
  nl: ['LANDING', 'RENDEZVOUS', 'CONE CRATER + GOLF'],
};
const untranslated = (field, s) =>
  !ID_FIELDS.test(field) &&
  (/\b[a-z]{3,}\b/.test(s) ||
    (field === 'label' && /[A-Z]{4,}/.test(s)) ||
    (TITLE_FIELDS.test(field) && titleWords(s)));
const sameByField = {};

const report = {};
const found = []; // gated findings: { loc, kind, rel, at, en, tr }
const add = (loc, kindName, where, rec) => {
  const r = (report[loc] ||= {});
  const k = (r[kindName] ||= { n: 0, ex: [] });
  k.n++;
  if (k.ex.length < EX) k.ex.push(where);
  if (GATED.has(kindName)) found.push({ loc, kind: kindName, ...rec });
};

/** True when a value holds at least one non-empty string. */
const hasText = (v) =>
  typeof v === 'string'
    ? v.trim() !== ''
    : v && typeof v === 'object'
      ? Object.values(v).some(hasText)
      : false;

function compare(loc, rel, en, tr, at = '') {
  const ke = kind(en);
  const kt = kind(tr);
  if (kt === 'undefined') {
    if (ke === 'string' && en.trim() && !SKIP_KEY.test(at))
      add(loc, 'missingKey', `${rel} :: ${at}`, { rel, at, en, tr: '' });
    else if ((ke === 'list' || ke === 'object') && hasText(en)) {
      // Count the strings inside a missing container once, as one missing key. An empty
      // en-US list (six launch pads carry `hotspot_annotations: []`) has nothing to
      // translate, so a locale without it shows no English.
      add(loc, 'missingKey', `${rel} :: ${at} (whole ${ke})`, { rel, at, en: '', tr: '' });
    }
    return;
  }
  if (ke !== kt)
    return add(loc, 'typeMismatch', `${rel} :: ${at} en=${ke} tr=${kt}`, {
      rel,
      at,
      en: '',
      tr: '',
    });
  if (ke === 'string') {
    if (/^<[A-Z_ ]+>$/.test(tr.trim()))
      return add(loc, 'placeholderText', `${rel} :: ${at} = ${tr}`, { rel, at, en, tr });
    if (SKIP_KEY.test(at)) return;
    // Origin-language rule: in a name's own locale the native form is used, so the
    // English form left in the text is a miss (link labels are English source titles).
    if (!/(^|\.)(l|u)$/.test(at) && !KEEP_ENGLISH_FILES.test(rel))
      for (const n of [
        ...new Set([
          ...designations(en),
          ...knownNamesIn(en),
          // people and places in the origin table that the data gazetteer lacks;
          // "Persei" is the Angara upper stage but also a Bayer genitive (Beta Persei)
          ...Object.keys(ORIGIN_NAMES[loc] ?? {}).filter((k) => k !== 'Persei' && en.includes(k)),
        ]),
      ]) {
        const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const nat = nativeName(loc, n);
        if (!nat) continue;
        // Count only uses convert-native would change (not Latin phrases or CJK glosses).
        const hit = [...tr.matchAll(new RegExp(`(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`, 'g'))].some(
          (m) => !keepEnglish(tr.slice(0, m.index), tr.slice(m.index + n.length), nat),
        );
        if (hit) add(loc, 'nativeNameMissing', `${rel} :: ${at} — ${n} → ${nat}`);
      }
    if (en.trim() && !tr.trim()) add(loc, 'empty', `${rel} :: ${at}`, { rel, at, en, tr });
    else if (tr === en) {
      const field =
        at
          .split('.')
          .filter((s) => !/^\d+$/.test(s))
          .pop() ?? '';
      if (untranslated(field, en) && !SAME_OK[loc]?.includes(en) && !SAME_OK['*'].includes(en)) {
        add(loc, 'sameAsEnglish', `${rel} :: ${at} — ${en.slice(0, 70)}`, { rel, at, en, tr });
        sameByField[field] = (sameByField[field] || 0) + 1;
      }
    }
    return;
  }
  if (ke === 'list') {
    if (en.length !== tr.length && !(en.length === 0 && rel.startsWith('hotspot-metadata/')))
      add(loc, 'lengthMismatch', `${rel} :: ${at} en=${en.length} tr=${tr.length}`, {
        rel,
        at,
        en: '',
        tr: '',
      });
    // Lists of objects with ids are matched by id; plain lists by index.
    const byId = en.every((x) => x && typeof x === 'object' && 'id' in x);
    en.forEach((x, i) => {
      const t = byId ? tr.find((y) => y && y.id === x.id) : tr[i];
      if (t !== undefined || !byId) compare(loc, rel, x, t, `${at}.${byId ? x.id : i}`);
      else
        add(loc, 'missingKey', `${rel} :: ${at}.${x.id} (list item)`, {
          rel,
          at: `${at}.${x.id}`,
          en: '',
          tr: '',
        });
    });
    return;
  }
  if (ke === 'object') {
    for (const k of Object.keys(en)) {
      // A mission event's longer label and structural description fall back to the locale's own
      // label and note (getMission, ADR-107), so a locale that has those shows no English.
      if (
        tr[k] === undefined &&
        /^events\.[^.]+$/.test(at) &&
        ((k === 'title' && hasText(tr.label)) || (k === 'description' && hasText(tr.note)))
      )
        continue;
      compare(loc, rel, en[k], tr[k], at ? `${at}.${k}` : k);
    }
    for (const k of Object.keys(tr)) {
      if (k in en) continue;
      const where = `${rel} :: ${at ? `${at}.${k}` : k}`;
      // A locale-only `name` overrides the English name from the base data, and
      // names are never translated (NAME_POLICY) — so any such override is wrong.
      if (k === 'name' && !at && typeof tr[k] === 'string')
        add(loc, 'nameOverride', `${where} = ${tr[k]}`);
      else if (typeof tr[k] === 'string' && /^<[A-Z_ ]+>$/.test(tr[k].trim()))
        add(loc, 'placeholderText', `${where} = ${tr[k]}`, {
          rel,
          at: at ? `${at}.${k}` : k,
          en: '',
          tr: tr[k],
        });
      else if (k === 'roster' && !at && rel.startsWith('programs/'))
        continue; // checked against the base roster in section 1b
      else add(loc, 'extraKey', where);
    }
  }
}

// 1. Overlays.
const enFiles = walk(path.join(SRC, 'en-US')).map((p) => path.relative(path.join(SRC, 'en-US'), p));
for (const loc of LOCALES) {
  for (const rel of enFiles) {
    const lp = path.join(SRC, loc, rel);
    if (!fs.existsSync(lp)) {
      add(loc, 'missingFile', rel, { rel, at: '', en: '', tr: '' });
      continue;
    }
    const en = JSON.parse(fs.readFileSync(path.join(SRC, 'en-US', rel), 'utf8'));
    const tr = JSON.parse(fs.readFileSync(lp, 'utf8'));
    compare(loc, rel, en, tr);
  }
  const have = new Set(enFiles);
  for (const p of walk(path.join(SRC, loc))) {
    const rel = path.relative(path.join(SRC, loc), p);
    // hotspot-metadata overlays legitimately exist without an en-US twin
    // (English comes from static/data/surface-hotspots.json).
    if (!have.has(rel) && !rel.startsWith('hotspot-metadata/')) add(loc, 'extraFile', rel);
  }
}

// 1b. Program roster text. The English is in static/data/programs/<id>.json (note on any row,
// name on a name-only row); a locale's text is the overlay's `roster` map keyed by rosterKey().
// A row with no locale text shows English, so it is counted as rosterMissing — reported, not
// gated: translating the roster is decided per program, not by a red gate.
const PROGRAMS = path.join(ROOT, 'static', 'data', 'programs');
if (fs.existsSync(PROGRAMS)) {
  for (const f of fs
    .readdirSync(PROGRAMS)
    .filter((n) => n.endsWith('.json') && n !== 'index.json')
    .sort()) {
    const rows = JSON.parse(fs.readFileSync(path.join(PROGRAMS, f), 'utf8')).roster ?? [];
    const rel = `programs/${f}`;
    for (const loc of LOCALES) {
      const lp = path.join(SRC, loc, rel);
      const have = fs.existsSync(lp) ? (JSON.parse(fs.readFileSync(lp, 'utf8')).roster ?? {}) : {};
      const keys = new Set();
      for (const row of rows) {
        const key = rosterKey(row);
        keys.add(key);
        for (const field of [row.note && 'note', !row.linked_id && row.name && 'name'])
          if (field && !String(have[key]?.[field] ?? '').trim())
            add(loc, 'rosterMissing', `${rel} :: roster.${key}.${field}`);
      }
      for (const k of Object.keys(have))
        if (!keys.has(k)) add(loc, 'extraKey', `${rel} :: roster.${k}`);
    }
  }
}

// 2. UI messages.
const msgEn = JSON.parse(fs.readFileSync(path.join(ROOT, 'messages', 'en-US.json'), 'utf8'));
const ph = (s) =>
  [...String(s).matchAll(/\{[^}]+\}/g)]
    .map((m) => m[0])
    .sort()
    .join(' ');
for (const loc of LOCALES) {
  const p = path.join(ROOT, 'messages', `${loc}.json`);
  if (!fs.existsSync(p)) {
    add(loc, 'messages:missingFile', `messages/${loc}.json`, {
      rel: 'messages.json',
      at: '',
      en: '',
      tr: '',
    });
    continue;
  }
  const m = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const [k, v] of Object.entries(msgEn)) {
    if (k.startsWith('$')) continue;
    const rec = { rel: 'messages.json', at: k, en: String(v), tr: String(m[k] ?? '') };
    if (!(k in m)) add(loc, 'messages:missingKey', k, rec);
    else if (typeof v === 'string' && v.trim() && !String(m[k]).trim())
      add(loc, 'messages:empty', k, rec);
    else if (m[k] === v && isProse(v))
      add(loc, 'messages:sameAsEnglish', `${k} — ${v.slice(0, 70)}`, rec);
    else if (typeof v === 'string' && ph(v) !== ph(m[k]))
      add(loc, 'messages:placeholder', `${k} en=[${ph(v)}] tr=[${ph(m[k])}]`, rec);
  }
  for (const k of Object.keys(m))
    if (!k.startsWith('$') && !(k in msgEn)) add(loc, 'messages:extraKey', k);
}

// 3. Base data sets with prose but no en-US overlay of the same name.
const DATA = path.join(ROOT, 'static', 'data');
const overlayNames = new Set(
  fs.readdirSync(path.join(SRC, 'en-US')).map((n) => n.replace(/\.json$/, '')),
);
const prose = (v, at, out) => {
  if (typeof v === 'string') {
    if (v.length >= 40 && isProse(v) && !/^(https?:|\/|data:)/.test(v)) out.push([at, v]);
  } else if (Array.isArray(v)) v.forEach((x, i) => prose(x, `${at}[${i}]`, out));
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) prose(x, at ? `${at}.${k}` : k, out);
  return out;
};
const base = [];
for (const d of fs
  .readdirSync(DATA, { withFileTypes: true })
  .sort((a, b) => (a.name < b.name ? -1 : 1))) {
  const n = d.name;
  const p = path.join(DATA, n);
  if (n === 'i18n' || !n.endsWith('.json') || !d.isFile()) continue;
  const name = n.replace(/\.json$/, '');
  if (overlayNames.has(name)) continue;
  let j;
  try {
    j = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    continue;
  }
  const found = prose(j, '', []);
  if (found.length) {
    const keys = [
      ...new Set(
        found.map(([at]) => at.replace(/\[\d+\]/g, '[]').replace(/^[^.]+\.(?=[^.]+$)/, '*.')),
      ),
    ];
    base.push({
      file: `static/data/${n}`,
      strings: found.length,
      keys: keys.slice(0, 6),
      example: found[0][1].slice(0, 90),
    });
  }
}

const reviewedKey = (loc, rel, at) => `${loc}|${rel}|${at}`;
const loadReviewed = () =>
  fs.existsSync(REVIEWED_FILE) ? JSON.parse(fs.readFileSync(REVIEWED_FILE, 'utf8')) : {};
const matches = (ok, f) => ok && ok.en === textHash(f.en) && ok.tr === textHash(f.tr);

if (args.accept) {
  const [who, rel, at] = String(args.accept).split('|');
  if (!who || !rel || at === undefined || !args.why || args.why === true)
    throw new Error('--accept=<locale|*>|<file>|<field> --why="reason"');
  const hits = found.filter((f) => f.rel === rel && f.at === at && (who === '*' || f.loc === who));
  if (!hits.length) throw new Error(`no finding at ${args.accept}`);
  const all = loadReviewed();
  for (const f of hits)
    all[reviewedKey(f.loc, f.rel, f.at)] = {
      why: args.why,
      en: textHash(f.en),
      tr: textHash(f.tr),
    };
  const sorted = Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)));
  fs.writeFileSync(REVIEWED_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(`reviewed ${hits.length}: ${hits.map((f) => f.loc).join(' ')} ${rel} ${at}`);
  process.exit(0);
}

if (args.gate) {
  const reviewed = loadReviewed();
  const seen = new Set();
  const left = [];
  for (const f of found) {
    const key = reviewedKey(f.loc, f.rel, f.at);
    if (matches(reviewed[key], f)) seen.add(key);
    else left.push(f);
  }
  for (const f of left) console.log(`${f.loc}\t${f.kind}\t${f.rel} ${f.at}\t${f.en.slice(0, 70)}`);
  const stale = Object.keys(reviewed).filter((k) => !seen.has(k));
  for (const k of stale) console.log(`stale exception (no longer matches a finding): ${k}`);
  console.log(
    `i18n-coverage: ${left.length} unreviewed, ${seen.size} reviewed, ${stale.length} stale — ${left.length || stale.length ? 'FAIL' : 'PASS'}`,
  );
  process.exit(left.length || stale.length ? 1 : 0);
}

// Output.
const order = [
  'missingFile',
  'missingKey',
  'empty',
  'placeholderText',
  'nameOverride',
  'typeMismatch',
  'lengthMismatch',
  'sameAsEnglish',
  'rosterMissing',
  'extraKey',
  'extraFile',
  'messages:missingFile',
  'messages:missingKey',
  'messages:empty',
  'messages:sameAsEnglish',
  'messages:placeholder',
  'messages:extraKey',
];
for (const loc of LOCALES) {
  const r = report[loc] || {};
  const total = Object.values(r).reduce((a, k) => a + k.n, 0);
  console.log(`\n${loc.padEnd(8)} ${total} findings`);
  for (const k of order) {
    if (!r[k]) continue;
    console.log(`  ${String(r[k].n).padStart(5)}  ${k}`);
    for (const e of r[k].ex) console.log(`           e.g. ${e}`);
  }
}
console.log('\nsameAsEnglish by field (all locales):');
for (const [f, n] of Object.entries(sameByField).sort((a, b) => b[1] - a[1]))
  console.log(`  ${String(n).padStart(5)}  ${f}`);
console.log(
  `\nBase data with English prose and no en-US overlay of the same name: ${base.length} files`,
);
for (const b of base)
  console.log(
    `  ${String(b.strings).padStart(5)}  ${b.file}  keys: ${b.keys.join(', ')}\n         e.g. ${b.example}`,
  );
if (args.json)
  fs.writeFileSync(String(args.json), JSON.stringify({ report, sameByField, base }, null, 1));

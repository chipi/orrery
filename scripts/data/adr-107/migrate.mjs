#!/usr/bin/env node
// ADR-107 migration: one event list per mission (static/data/missions/<dest>/<id>.json
// flight.events), text keyed by id in every locale overlay. Plan and decisions:
// docs/wip/2026-12-14-0.9.14/adr-107-migration.md.
//
//   node scripts/data/adr-107/migrate.mjs            dry run: writes the trail only
//   node scripts/data/adr-107/migrate.mjs --write    rewrites the base records and overlays
//
// The trail (scripts/data/adr-107/trail.json) lists every pair, every MET that moved, every
// precision guess and every translation that could not be placed.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { MET as AUDIT_MET } from '../../../docs/wip/2026-12-14-0.9.14/event-audit-changes.mjs';
import * as round2 from '../../../docs/wip/2026-12-14-0.9.14/event-audit-round2.mjs';
import { spliceSet, spliceDelete } from './json-splice.mjs';

/** Write `raw` spliced, after checking it parses to exactly `want`. */
function writeChecked(path, raw, want) {
  const got = JSON.parse(raw);
  const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
  if (canon(got) !== canon(want)) throw new Error(`splice of ${path} does not give the intended document`);
  writeFileSync(path, raw);
}

const WRITE = process.argv.includes('--write');

// The migration ran once (2026-12-16); on migrated data it would pair events with themselves.
if (JSON.parse(readFileSync('static/data/missions/moon/apollo11.json', 'utf8')).flight.events[0].id) {
  console.error('already migrated: static/data/missions holds ADR-107 events (ids)');
  process.exit(1);
}
const ROOT = 'static/data/missions';
const I18N = 'i18n-src';
const LOCALES = readdirSync(I18N).filter((l) => existsSync(`${I18N}/${l}/missions`));
const TOL = 0.05;

// The audit rows that set a MET with a source: [mission, old, new, source].
const AUDIT = [...AUDIT_MET, ...(round2.MET ?? [])];
const auditFor = (id, met) => AUDIT.find((r) => r[0] === id && Math.abs(r[2] - met) < 1e-6);

const KIND_WORDS = {
  launch: /LAUNCH|LIFTOFF/,
  tli_or_tmi: /\bTLI\b|\bTMI\b|TRANS-?(LUNAR|MARS|EARTH)|INJECTION|DEPARTURE|ESCAPE/,
  tcm: /\bTCM|MCC|CORRECTION/,
  loi: /\bLOI\b|LUNAR ORBIT|ORBIT INSERTION|CAPTURE/,
  tei: /\bTEI\b|TRANS-?EARTH|LEAVES|HOMEWARD/,
  descent_start: /DESCENT|PDI|DEORBIT/,
  ascent: /ASCENT|LIFTOFF FROM|LEAVES THE (MOON|SURFACE)/,
  separation: /SEPARAT|RELEASE|DEPLOY|JETTISON/,
  earth_return: /SPLASH|LANDING|TOUCHDOWN|RETURN|REENTRY|RE-ENTRY|RECOVER/,
  edl_or_oi: /\bEDL\b|LANDING|TOUCHDOWN|ORBIT INSERTION|\bMOI\b|\bJOI\b|\bSOI\b|ENTRY|ARRIV/,
  flyby: /FLYBY|FLY-BY|CLOSEST|ENCOUNTER|SWING|ASSIST|PASS/,
  arrival: /ARRIV|RENDEZVOUS|APPROACH|REACHES|ORBIT/,
  anomaly: /ANOMAL|FAIL|STUCK|LOSS|LOST|LEAK|ABORT/,
  max_q: /MAX-?Q/,
  meco: /MECO/,
  seco: /SECO/,
  fairing_jettison: /FAIRING/,
  parking_orbit_exit: /PARKING|INJECTION/,
  phasing: /PHASING/,
};
const words = (s) =>
  new Set(
    String(s ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9 ]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !/^(THE|AND|FOR|WITH|FROM|INTO|ITS)$/.test(w)),
  );
function compat(e, s) {
  const kindOk = (KIND_WORDS[s.type] ?? /$^/).test(String(e.label).toUpperCase());
  const b = words(s.label);
  let overlap = 0;
  for (const w of words(e.label)) if (b.has(w)) overlap++;
  return { kindOk, overlap };
}

/** One-to-one pairs of editorial and structural events: time first, then the labels' sense. */
function pairEvents(ed, st) {
  const span = Math.max(1, ...st.map((s) => s.met_days), ...ed.map((e) => e.met));
  const cands = [];
  ed.forEach((e, i) =>
    st.forEach((s, j) => {
      const d = Math.abs(e.met - s.met_days);
      const c = compat(e, s);
      const sense = d <= 0.002 || (c.kindOk && s.type !== 'milestone') || c.overlap > 0;
      if (!sense) return;
      const near = d <= TOL;
      const drift =
        !near &&
        d <= Math.max(0.5, span * 0.01) &&
        (c.overlap > 0 || (c.kindOk && s.type !== 'milestone'));
      if (!near && !drift) return;
      const cost =
        (d <= 0.002 ? 0 : 1 + d / Math.max(TOL, span * 0.01)) -
        (c.kindOk ? 0.3 : 0) -
        0.2 * Math.min(c.overlap, 2) +
        (drift ? 2 : 0);
      cands.push({ i, j, d, drift, cost });
    }),
  );
  cands.sort((a, b) => a.cost - b.cost);
  const ue = new Set();
  const us = new Set();
  const pairs = [];
  for (const k of cands) {
    if (ue.has(k.i) || us.has(k.j)) continue;
    ue.add(k.i);
    us.add(k.j);
    pairs.push(k);
  }
  return pairs;
}

const decimals = (x) => {
  const s = String(x);
  return s.includes('.') ? s.split('.')[1].length : 0;
};
/** How well a MET is known: the audit's source says, else how finely it is written. */
function precisionOf(met, audit) {
  if (audit && /time of day unknown|day only|date only/i.test(audit[3])) return ['day', 'audit'];
  if (audit) return ['minute', 'audit'];
  if (met === 0) return ['minute', 'launch'];
  // 0.001 d is 86 s, 0.01 d is 14 min: a MET written to three places is known to the minute, to
  // two places to the hour, coarser to the day.
  const d = decimals(met);
  return d >= 3 ? ['minute', 'written'] : d === 2 ? ['hour', 'written'] : ['day', 'written'];
}

const slug = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
    .replace(/-$/, '') || 'event';

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
/** loc|missions/<dest>/<file> → { old path → new path }: for the i18n baselines keyed by path. */
const remap = {};
const trail = { missions: 0, pairs: [], moved: [], dayGuesses: [], unplaced: [], counts: {} };
const bump = (k) => (trail.counts[k] = (trail.counts[k] ?? 0) + 1);

for (const dest of readdirSync(ROOT)) {
  const dir = `${ROOT}/${dest}`;
  if (dest.endsWith('.json') || !existsSync(dir)) continue;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const id = file.replace(/\.json$/, '');
    const basePath = `${dir}/${file}`;
    const base = readJson(basePath);
    const ov = {};
    for (const loc of LOCALES) {
      const p = `${I18N}/${loc}/missions/${dest}/${file}`;
      try {
        ov[loc] = { path: p, json: readJson(p) };
      } catch (e) {
        if (e.code !== 'ENOENT') throw e;
      }
    }
    const en = ov['en-US']?.json ?? {};
    const st = base.flight?.events ?? [];
    const ed = Array.isArray(en.events) ? en.events : [];
    if (!st.length && !ed.length) continue;
    trail.missions++;

    const pairs = pairEvents(ed, st);
    const pairOfEd = new Map(pairs.map((p) => [p.i, p]));
    const pairOfSt = new Map(pairs.map((p) => [p.j, p]));

    // Today's rule (mission-event-merge, getMission): structural events with no editorial one
    // within TOL; each locale's flight_events translates these, in this order.
    const oldStructOnly = st
      .map((s, j) => ({ s, j }))
      .filter(({ s }) => !ed.some((e) => Math.abs(e.met - s.met_days) <= TOL));

    /** @type {Array<any>} */
    const events = [];
    ed.forEach((e, i) => {
      const p = pairOfEd.get(i);
      const s = p ? st[p.j] : null;
      const audit = auditFor(id, e.met);
      const met = s ? (audit ? e.met : s.met_days) : e.met;
      if (s && Math.abs(met - e.met) > 1e-9)
        trail.moved.push({ id, label: e.label, editorial: e.met, structural: s.met_days, kept: met });
      if (s && audit && Math.abs(s.met_days - e.met) > 1e-9)
        trail.moved.push({ id, label: e.label, editorial: e.met, structural: s.met_days, kept: met, audit: true });
      if (s) trail.pairs.push({ id, ed: e.label, st: s.label ?? s.type, d: +Math.abs(e.met - s.met_days).toFixed(4), drift: p.drift });
      bump(s ? 'paired' : 'editorial-only');
      events.push({ ei: i, sj: s ? p.j : null, met, e, s, audit });
    });
    st.forEach((s, j) => {
      if (pairOfSt.has(j)) return;
      bump('structural-only');
      events.push({ ei: null, sj: j, met: s.met_days, e: null, s, audit: null });
    });
    events.sort((a, b) => a.met - b.met || (a.sj ?? 1e9) - (b.sj ?? 1e9));

    // Ids: from the kind, or the English label for an editorial-only note.
    const used = new Map();
    for (const ev of events) {
      const kind = ev.s ? ev.s.type : 'note';
      const stem = kind === 'note' ? slug(ev.e.label) : kind.replace(/_/g, '-');
      const n = (used.get(stem) ?? 0) + 1;
      used.set(stem, n);
      ev.id = n === 1 ? stem : `${stem}-${n}`;
      ev.kind = kind;
    }
    // A stem used more than once numbers every use, so `flyby` is never next to `flyby-2`.
    for (const ev of events) {
      const stem = ev.id.replace(/-\d+$/, '');
      if ((used.get(stem) ?? 0) > 1 && ev.id === stem) ev.id = `${stem}-1`;
    }

    const newEvents = events.map((ev) => {
      const [time_precision, why] = precisionOf(ev.met, ev.audit);
      if (time_precision === 'day') trail.dayGuesses.push({ id, event: ev.id, met: ev.met, why });
      const out = { id: ev.id, met_days: ev.met, time_precision };
      if (ev.audit) out.source = ev.audit[3];
      out.kind = ev.kind;
      // A structural-only event keeps the colour the wall gives its kind today (mergeFlightEvents).
      out.severity = ev.e ? ev.e.type : ev.kind === 'anomaly' ? 'warning' : ev.kind === 'tcm' ? 'info' : 'nominal';
      if (ev.s?.dv_km_s != null) out.dv_km_s = ev.s.dv_km_s;
      return out;
    });

    // Text per locale, keyed by id.
    const texts = {};
    for (const [loc, { json }] of Object.entries(ov)) {
      const led = Array.isArray(json.events) ? json.events : [];
      const lfe = Array.isArray(json.flight_events) ? json.flight_events : [];
      if (loc !== 'en-US' && led.length && led.length !== ed.length)
        trail.unplaced.push({ id, loc, what: `events length ${led.length} vs en-US ${ed.length}` });
      const zip = lfe.length === oldStructOnly.length;
      if (lfe.length && !zip)
        trail.unplaced.push({ id, loc, what: `flight_events ${lfe.length} vs structural-only ${oldStructOnly.length}` });
      const feFor = (j) => {
        if (zip) {
          const k = oldStructOnly.findIndex((o) => o.j === j);
          if (k < 0) return null;
          const t = lfe[k];
          // An entry whose MET is off was never shown (getMission matched by MET), and it was
          // translated from an English the base record has since changed (Hera's DSM-2 at day 300,
          // now 509): it is not placed; the event gets the English and goes to the translator.
          if (t?.met != null && Math.abs(t.met - st[j].met_days) > TOL) {
            trail.unplaced.push({ id, loc, what: `flight_events[${k}] at ${t.met}: no event there (${st[j].label ?? st[j].type} is at ${st[j].met_days}); dropped`, level: 'note' });
            return null;
          }
          return t;
        }
        return lfe.find((o) => o.met === st[j].met_days) ?? lfe.find((o) => Math.abs((o.met ?? -1) - st[j].met_days) <= TOL) ?? null;
      };
      const obj = {};
      const rm = (remap[`${loc}|missions/${dest}/${file}`] = {});
      for (const ev of events) {
        const t = {};
        const le = ev.ei != null ? led[ev.ei] : null;
        if (loc === 'en-US') {
          if (ev.e) {
            t.label = ev.e.label;
            if (ev.e.note) t.note = ev.e.note;
            rm[`events.${ev.ei}.label`] = `events.${ev.id}.label`;
            rm[`events.${ev.ei}.note`] = `events.${ev.id}.note`;
          }
          if (ev.s?.label) {
            if (!t.label) t.label = ev.s.label;
            else if (ev.s.label !== t.label) t.title = ev.s.label;
          }
          if (ev.s?.description) t.description = ev.s.description;
        } else {
          if (le) {
            t.label = le.label;
            if (le.note) t.note = le.note;
            rm[`events.${ev.ei}.label`] = `events.${ev.id}.label`;
            rm[`events.${ev.ei}.note`] = `events.${ev.id}.note`;
          }
          const fe = ev.sj != null ? feFor(ev.sj) : null;
          if (fe) {
            const k = lfe.indexOf(fe);
            if (!t.label) {
              t.label = fe.label;
              rm[`flight_events.${k}.label`] = `events.${ev.id}.label`;
            } else if (fe.label && fe.label !== t.label) {
              t.title = fe.label;
              rm[`flight_events.${k}.label`] = `events.${ev.id}.title`;
            }
            if (fe.description) {
              t.description = fe.description;
              rm[`flight_events.${k}.description`] = `events.${ev.id}.description`;
            }
          }
          if (!t.label && ev.e) trail.unplaced.push({ id, loc, what: `no text for ${ev.id}` });
        }
        if (Object.keys(t).length) obj[ev.id] = t;
      }
      texts[loc] = obj;
    }

    if (WRITE) {
      const rawBase = readFileSync(basePath, 'utf8');
      const wantBase = { ...base, flight: { ...(base.flight ?? {}), events: newEvents } };
      writeChecked(
        basePath,
        base.flight ? spliceSet(rawBase, ['flight', 'events'], newEvents) : spliceSet(rawBase, ['flight'], { events: newEvents }),
        wantBase,
      );
      for (const [loc, { path, json }] of Object.entries(ov)) {
        let raw = readFileSync(path, 'utf8');
        const want = { ...json };
        delete want.flight_events;
        raw = spliceDelete(raw, ['flight_events']);
        if (Object.keys(texts[loc] ?? {}).length) {
          want.events = texts[loc];
          raw = spliceSet(raw, ['events'], texts[loc]);
        } else {
          delete want.events;
          raw = spliceDelete(raw, ['events']);
        }
        writeChecked(path, raw, want);
      }
    }
  }
}

writeFileSync('scripts/data/adr-107/trail.json', JSON.stringify(trail, null, 1) + '\n');
// remap.json (1.5 MB) fed remap-baselines.mjs once and is not kept.
writeFileSync('scripts/data/adr-107/remap.json', JSON.stringify(remap, null, 1) + '\n');
console.log(
  JSON.stringify({ missions: trail.missions, ...trail.counts, moved: trail.moved.length, dayGuesses: trail.dayGuesses.length, unplaced: trail.unplaced.filter((u) => u.level !== 'note').length, zipNotes: trail.unplaced.filter((u) => u.level === 'note').length }),
);
console.log(WRITE ? 'written' : 'dry run (trail only)');

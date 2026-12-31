import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  expandDescentProfile,
  hasDescentProfile,
  loadDescentProfile,
  loadDescentProfileFile,
  DESCENT_MISSION_IDS,
  type RawDescentProfile,
} from './descent-profile-registry';
import { integrateDescent } from './descent-physics';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');

function loadRaw(missionId: string): RawDescentProfile {
  return JSON.parse(
    readFileSync(resolve(ROOT, `static/data/descent-profiles/${missionId}.json`), 'utf-8'),
  ) as RawDescentProfile;
}

const MVP_IDS = ['apollo11', 'curiosity', 'perseverance', 'viking1'];
const MVP: [string, RawDescentProfile][] = MVP_IDS.map((id) => [id, loadRaw(id)]);
const viking1 = loadRaw('viking1');
const apollo11 = loadRaw('apollo11');

// A provenance note once landed inside a profile's beats (0.9.17), where it flew as a beat with
// no type and turned the descent's duration into NaN: every beat names its type.
describe('every descent profile beat has a type', () => {
  const dir = resolve(ROOT, 'static/data/descent-profiles');
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    it(f, () => {
      const raw = JSON.parse(readFileSync(resolve(dir, f), 'utf-8')) as {
        beats?: { type?: unknown }[];
        afterTouchdown?: { beats?: { type?: unknown }[] };
      };
      for (const b of [...(raw.beats ?? []), ...(raw.afterTouchdown?.beats ?? [])])
        expect(typeof b.type, JSON.stringify(b).slice(0, 80)).toBe('string');
    });
  }
});

describe('hasDescentProfile gate', () => {
  it('covers the landers + Tier-1 Earth re-entry (incl. apollo8 lunar return), rejects the rest', () => {
    // Moon/Mars/Venus + outer/small-body + Earth-orbit capsules + apollo8 (10.8 km/s lunar return).
    expect(DESCENT_MISSION_IDS.size).toBe(93); // + apollo10, apollo13, shenzhou-5 and soyuz-t-13 (2026-12-09, guided entries), + soyuz-19 (2026-12-01), + crew-dragon-demo-2, shenzhou-12, soyuz-tm-31 and soyuz-t-15 (W9), + chandrayaan2 (Vikram, to contact lost), + starship-flight-5, + the five private landers (F10)
    expect(hasDescentProfile('apollo11')).toBe(true);
    expect(hasDescentProfile('curiosity')).toBe(true);
    expect(hasDescentProfile('friendship-7')).toBe(true);
    // Orbiters / flybys must NOT play a descent act.
    expect(hasDescentProfile('juno')).toBe(false);
    expect(hasDescentProfile('voyager1')).toBe(false);
    expect(hasDescentProfile(undefined)).toBe(false);
    expect(hasDescentProfile(null)).toBe(false);
  });
  it("Cassini plays Huygens' descent", async () => {
    expect(hasDescentProfile('cassini')).toBe(true);
    const asked: string[] = [];
    const fetchFn = (async (url: string) => {
      asked.push(url);
      return new Response(null, { status: 404 });
    }) as unknown as typeof fetch;
    await loadDescentProfile('cassini', fetchFn);
    expect(asked).toEqual(['/data/descent-profiles/huygens.json']);
  });
});

describe('MVP descent profiles expand + fly to a soft touchdown', () => {
  for (const [id, raw] of MVP) {
    it(`${id} expands via its archetype and lands survivably`, () => {
      const profile = expandDescentProfile(raw);
      expect(profile.missionId).toBe(id);
      expect(profile.phases.length).toBeGreaterThan(0);
      // The last phase always ends on the ground.
      expect(profile.phases.at(-1)!.endTrigger.type).toBe('ground');

      const s = integrateDescent(profile);
      expect(s.touchdownSuccess).toBe(true);
      expect(s.states.at(-1)!.altM).toBe(0);
      // A descent beat sequence always opens with entry and closes on touchdown.
      expect(s.events[0].type).toBe('entry');
      expect(s.events.at(-1)!.type).toBe('touchdown');
    });
  }

  it('viking1 hands off to its distinct surface-site id', () => {
    // The mission id is viking1 but the surface site is viking1-lander.
    expect(expandDescentProfile(viking1).siteId).toBe('viking1-lander');
  });

  it('rejects an unknown archetype', () => {
    expect(() => expandDescentProfile({ ...apollo11, archetype: 'NOPE' as never })).toThrow();
  });
});

describe('loadDescentProfileFile: a second descent that is not a mission landing', () => {
  const serve = (id: string) =>
    (async (url: string) => {
      const file = url.split('/').pop()!.replace('.json', '');
      return file === id
        ? { ok: true, json: async () => loadRaw(id) }
        : { ok: false, json: async () => ({}) };
    }) as unknown as typeof fetch;

  it('loads Apollo 11 splashdown by file id, without it being a mission with a descent act', async () => {
    const p = await loadDescentProfileFile('apollo11-splashdown', serve('apollo11-splashdown'));
    expect(p?.body).toBe('earth');
    expect(p?.siteId).toBe('apollo11-splashdown');
    expect(hasDescentProfile('apollo11-splashdown')).toBe(false);
    const s = integrateDescent(p!);
    expect(s.touchdownSuccess).toBe(true);
    expect(s.events.some((e) => e.type === 'parachute_deploy')).toBe(true);
  });
  it.each([
    'apollo12-splashdown',
    'apollo14-splashdown',
    'apollo15-splashdown',
    'apollo16-splashdown',
    'apollo17-splashdown',
  ])('loads %s by file id', async (id) => {
    const p = await loadDescentProfileFile(id, serve(id));
    expect(p?.body).toBe('earth');
    expect(p?.siteId).toBe(id);
    expect(hasDescentProfile(id)).toBe(false);
    expect(integrateDescent(p!).touchdownSuccess).toBe(true);
  });
  // The sample-return capsules come home on ballistic entries: nothing steers them, so no sample
  // names a flight computer. Peak g against the sources: OSIRIS-REx "approximately 40 g's"
  // predicted (NASA EDL paper); Hayabusa about 48-50 g (secondary); Luna 16 and 24 "350 g's"
  // (NASA TM-77654), the speed and angle fitted to it.
  it.each([
    ['osiris-rex-return', 40],
    ['hayabusa1-return', 48],
    ['hayabusa2-return', 50],
    ['luna16-return', 350],
    ['luna24-return', 350],
  ] as const)('%s lands ballistic, no computer, near %d g', async (id, g) => {
    const p = await loadDescentProfileFile(id, serve(id));
    expect(p?.body).toBe('earth');
    expect(hasDescentProfile(id)).toBe(false);
    const s = integrateDescent(p!);
    expect(s.touchdownSuccess).toBe(true);
    expect(s.states.every((x) => x.guidanceMode === undefined)).toBe(true);
    expect(s.peakDecel.g).toBeGreaterThan(g * 0.8);
    expect(s.peakDecel.g).toBeLessThan(g * 1.1);
  });
  // The skip entries come home guided: Artemis I on PredGuid (the CMC with a numeric predictor in
  // up control and the coast), Chang'e 5 and 6 on the predictor-corrector, both baked as a bank
  // schedule (RFC-047, ADR-113); their gates are in skip-entries.test.ts.
  it.each([
    ['artemis1-return', 'orion', 'predguid'],
    ['change5-return', 'change', 'predictor-corrector'],
    ['change6-return', 'change', 'predictor-corrector'],
  ] as const)('loads %s, a guided skip entry named as %s', async (id, names, guidance) => {
    const p = await loadDescentProfileFile(id, serve(id));
    expect(p?.body).toBe('earth');
    expect(hasDescentProfile(id)).toBe(false);
    expect(p?.entryGuidance).toBe(guidance);
    expect(p?.entryComputerNames).toBe(names);
    expect(p?.entryBankSchedule?.length).toBeGreaterThan(0);
  });
  it('loads artemis2-return, a direct entry on PredGuid (no skip), baked', async () => {
    const p = await loadDescentProfileFile('artemis2-return', serve('artemis2-return'));
    expect(p?.body).toBe('earth');
    expect(p?.entryGuidance).toBe('predguid');
    expect(p?.entryComputerNames).toBe('orion');
    expect(p?.targetDownrangeKm).toBe(3148);
    expect(p?.entryBankSchedule?.length).toBeGreaterThan(0);
  });
  it('fails closed on a bad id, a missing file', async () => {
    expect(await loadDescentProfileFile('../secret', serve('x'))).toBeNull();
    expect(await loadDescentProfileFile(null)).toBeNull();
    expect(await loadDescentProfileFile('nope', serve('x'))).toBeNull();
  });
});

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { missionLauncherId, LAUNCHER_ID_CANON } from '$lib/physics/ascent/launch-profile-registry';
import { elevationAt, lunarSkyAt } from '$lib/orbital/lunar-sky';
import { buildDirectorPlan } from '$lib/orbital/ascent-director';
import {
  CURATED,
  eraOf,
  missionDirection,
  missionTone,
  missionLaunchCover,
  missionOpening,
  missionSignature,
  OPENING_VARIETY,
  signatureFactsHold,
  type CatalogueEntry,
  type SignatureFacts,
} from './mission-direction';
import { readMissionFile } from '$lib/test-helpers/mission-file';

const DATA = resolve(__dirname, '../../../static/data');
const json = (p: string) => JSON.parse(readFileSync(resolve(DATA, p), 'utf-8'));

const index: CatalogueEntry[] = json('missions/index.json');
const missionFiles = new Map<string, string>();
for (const dir of readdirSync(resolve(DATA, 'missions'), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  for (const f of readdirSync(resolve(DATA, 'missions', dir.name)))
    if (f.endsWith('.json'))
      missionFiles.set(f.replace(/\.json$/, ''), `missions/${dir.name}/${f}`);
}

function factsOf(id: string): SignatureFacts {
  const facts: SignatureFacts = {};
  if (existsSync(resolve(DATA, `descent-profiles/${id}.json`))) {
    const d = json(`descent-profiles/${id}.json`);
    facts.descentBody = d.body;
    facts.descentArchetype = d.archetype;
    if (d.body === 'moon' && d.touchdownUtc)
      facts.sunElevationDeg = elevationAt(
        lunarSkyAt(new Date(d.touchdownUtc)).sun,
        d.landingSite.lat,
        d.landingSite.lon,
      );
  }
  const file = missionFiles.get(id);
  const raw = missionLauncherId(file ? json(file).fleet_refs : undefined);
  const launcher = raw ? (LAUNCHER_ID_CANON[raw] ?? raw) : undefined;
  if (launcher && existsSync(resolve(DATA, `launch-profiles/${launcher}.json`))) {
    facts.launchVehicle = launcher;
    facts.recoveries = json(`launch-profiles/${launcher}.json`).recoveryByMission?.[id] ?? [];
  }
  facts.hasReturnProfile = existsSync(resolve(DATA, `return-profiles/${id}.json`));
  const events: { type?: string; met_days?: number }[] = file
    ? (readMissionFile(resolve(DATA, file)).flight?.events ?? [])
    : [];
  const loi = events.find((e) => e.type === 'loi')?.met_days;
  const tei = events.find((e) => e.type === 'tei')?.met_days;
  if (loi != null && tei != null) facts.lunarOrbit = { fromMet: loi, toMet: tei };
  return facts;
}

describe('mission direction (ADR-101)', () => {
  it('every catalogue mission has a direction', () => {
    expect(index.length).toBeGreaterThan(150);
    for (const m of index) {
      const d = missionDirection(m);
      expect(d.id).toBe(m.id);
      expect(['film16', 'video', 'digital']).toContain(d.era);
      expect(d.eyes.includes('crew')).toBe(m.crewed);
    }
  });

  it('curates only missions in the catalogue, each with a source', () => {
    const ids = new Set(index.map((m) => m.id));
    for (const [id, c] of Object.entries(CURATED)) {
      expect(ids.has(id), id).toBe(true);
      expect(c.source.length, id).toBeGreaterThan(20);
    }
  });

  it('claims a signature only where its facts hold', () => {
    const wrong = index
      .map((m) => missionDirection(m))
      .filter((d) => !signatureFactsHold(d, factsOf(d.id)))
      .map((d) => `${d.id}: ${d.signature}`);
    expect(wrong).toEqual([]);
  });

  it('reads the facts from the real data', () => {
    expect(factsOf('apollo11').launchVehicle).toBe('saturn-v');
    expect(factsOf('perseverance').descentArchetype).toBe('MARS_SKYCRANE');
    expect(factsOf('blue-ghost-m1').descentBody).toBe('moon');
    expect(factsOf('blue-ghost-m1').sunElevationDeg).toBeCloseTo(3.7, 0);
    expect(factsOf('starship-flight-5').recoveries).toEqual([
      expect.objectContaining({ site: 'tower', outcome: 'caught' }),
    ]);
    expect(factsOf('apollo17').hasReturnProfile).toBe(true);
  });

  it('refuses a signature whose facts do not hold', () => {
    const apollo11 = missionDirection({ id: 'apollo11', year: 1969, crewed: true });
    expect(signatureFactsHold(apollo11, { launchVehicle: 'saturn-v' })).toBe(true);
    expect(signatureFactsHold(apollo11, { launchVehicle: 'falcon-9' })).toBe(false);
    const sel = {
      ...missionDirection({ id: 'x', year: 2020, crewed: false }),
      signature: 'shadow' as const,
    };
    expect(
      signatureFactsHold(sel, { descentBody: 'mars', descentArchetype: 'MARS_SKYCRANE' }),
    ).toBe(false);
    const moon = { descentBody: 'moon', descentArchetype: 'LUNAR_POWERED' };
    expect(signatureFactsHold(sel, { ...moon, sunElevationDeg: 4 })).toBe(true);
    // A high sun casts a short shadow: no shadow shot (nor without a known touchdown time).
    expect(signatureFactsHold(sel, { ...moon, sunElevationDeg: 40 })).toBe(false);
    expect(signatureFactsHold(sel, moon)).toBe(false);
  });

  it('no two missions of a family in a row share a signature', () => {
    const family = (id: string) => {
      const f = factsOf(id);
      return f.descentArchetype ?? f.launchVehicle ?? 'none';
    };
    const last = new Map<string, string | null>();
    const clashes: string[] = [];
    for (const m of index) {
      const d = missionDirection(m);
      const fam = family(m.id);
      if (d.signature && last.get(fam) === d.signature)
        clashes.push(`${m.id} (${fam}: ${d.signature})`);
      last.set(fam, d.signature);
    }
    expect(clashes).toEqual([]);
  });

  it('reads the tone by id', () => {
    expect(missionTone('beresheet')).toBe('loss');
    expect(missionTone('perseverance')).toBe('triumph');
    expect(missionTone('apollo12')).toBe('routine');
  });

  it('no rocket family repeats an opening and signature back to back (variety rule)', () => {
    const last = new Map<string, string>();
    const clashes: string[] = [];
    let launches = 0;
    for (const m of index) {
      const v = factsOf(m.id).launchVehicle;
      if (!v) continue;
      launches++;
      const o = buildDirectorPlan({
        vehicleId: v,
        missionId: m.id,
        opening: missionOpening(m.id),
        events: [],
        maxQt: 80,
        duration: 700,
        altAt: (t) => t * 0.1,
        hasBoosters: false,
      }).opening;
      const key = `${o}|${missionSignature(m.id)}`;
      if (last.get(v) === key) clashes.push(`${m.id} (${v}: ${o})`);
      last.set(v, key);
    }
    expect(launches).toBeGreaterThan(120);
    expect(clashes).toEqual([]);
    for (const [id, o] of Object.entries(OPENING_VARIETY)) {
      expect(
        index.some((m) => m.id === id),
        id,
      ).toBe(true);
      expect(o).not.toBe('pad_dusk');
    }
  });

  it('dates its era by the flight year', () => {
    expect(eraOf(1969)).toBe('film16');
    expect(eraOf(1985)).toBe('film16');
    expect(eraOf(1997)).toBe('video');
    expect(eraOf(2021)).toBe('digital');
  });
});

describe('launch cover from the weather record', () => {
  it('Apollo 8 launches with no low cloud deck (NWS: scattered cirrus only)', () => {
    expect(missionLaunchCover('apollo8')).toBe('clear');
    const plan = buildDirectorPlan({
      vehicleId: 'saturn-v',
      missionId: 'apollo8',
      seed: 'apollo8',
      events: [],
      maxQt: 80,
      duration: 700,
      altAt: () => 0,
      force: { cover: missionLaunchCover('apollo8') },
    } as never);
    expect(plan.conditions.cover).toBe('clear');
    expect(plan.conditions.coverage).toBeLessThan(0.13);
  });
  it('a mission with no record keeps the seeded cover', () => {
    expect(missionLaunchCover('apollo10')).toBeUndefined();
  });
});

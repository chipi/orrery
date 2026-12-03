import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  hasEarthOrbitCoast,
  getEarthOrbitCoast,
  coastAltitudeKm,
  type EarthOrbitCoast,
} from './earth-orbit-registry';
import { CAPSULE_FAMILY_IDS } from '../three/capsule-models';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../');

describe('earth-orbit-registry pure functions', () => {
  it('hasEarthOrbitCoast gates known missions + rejects the rest', () => {
    expect(hasEarthOrbitCoast('friendship-7')).toBe(true);
    expect(hasEarthOrbitCoast('gemini7')).toBe(true);
    expect(hasEarthOrbitCoast('cassini')).toBe(false);
    expect(hasEarthOrbitCoast(undefined)).toBe(false);
    expect(hasEarthOrbitCoast(null)).toBe(false);
  });

  it('getEarthOrbitCoast returns the descriptor or null', () => {
    const c = getEarthOrbitCoast('friendship-7');
    expect(c?.missionId).toBe('friendship-7');
    expect(c?.revolutions).toBe(3);
    expect(getEarthOrbitCoast('cassini')).toBeNull();
    expect(getEarthOrbitCoast(null)).toBeNull();
  });

  it('coastAltitudeKm is the apogee/perigee mean', () => {
    const c: EarthOrbitCoast = {
      missionId: 'x',
      capsuleId: 'mercury',
      apogeeKm: 300,
      perigeeKm: 200,
      inclinationDeg: 30,
      revolutions: 1,
      coastDurationS: 5400,
    };
    expect(coastAltitudeKm(c)).toBe(250);
  });

  it('a suborbital arc peaks at its apogee (Flight 5: -15 x 212 km)', () => {
    const f5 = getEarthOrbitCoast('starship-flight-5')!;
    expect(f5.suborbital).toBe(true);
    expect(coastAltitudeKm(f5)).toBe(212);
    expect(coastAltitudeKm(getEarthOrbitCoast('freedom-7')!)).toBe(187);
  });
});

// Every mission the coast registry knows, resolved for the join checks below.
const COAST_IDS = [
  'friendship-7',
  'vostok-1',
  'apollo7',
  'aurora-7',
  'sigma-7',
  'faith-7',
  'freedom-7',
  'liberty-bell-7',
  'gemini3',
  'gemini4',
  'gemini6a',
  'gemini7',
  'gemini8',
  'gemini12',
  'vostok-2',
  'vostok-3',
  'vostok-4',
  'vostok-5',
  'vostok-6',
  'voskhod-1',
  'voskhod-2',
  'apollo9',
  'apollo-soyuz',
  'skylab-2',
  'skylab-3',
  'skylab-4',
  'soyuz-1',
  'soyuz-11',
  'inspiration4',
  'polaris-dawn',
  'shenzhou-1',
];

describe('Space Shuttle flights coast in Earth orbit (no cislunar arc after the climb)', () => {
  it('STS-1 carries its mission record: 166 nmi (307 km), 40.3 degrees, 37 revolutions', () => {
    const c = getEarthOrbitCoast('sts-1')!;
    expect(c.winged).toBe(true);
    expect(c.apogeeKm).toBe(307);
    expect(c.perigeeKm).toBe(307);
    expect(c.inclinationDeg).toBe(40.3);
    expect(c.revolutions).toBe(37);
    // 54 h 20 min 53 s on the record (the climb is the first 9 min of it)
    expect(c.coastDurationS / 3600).toBeGreaterThan(53.5);
    expect(c.coastDurationS / 3600).toBeLessThan(54.4);
  });

  it('STS-107 and STS-51-L have no Fly: no coast descriptor, and the records are flightless', () => {
    expect(getEarthOrbitCoast('sts-107')).toBeNull();
    expect(getEarthOrbitCoast('sts-51-l')).toBeNull();
    for (const id of ['sts-107', 'sts-51-l']) {
      const rec = JSON.parse(
        readFileSync(resolve(ROOT, `static/data/missions/earth/${id}.json`), 'utf8'),
      ) as Record<string, unknown>;
      // /fly's noFlight guard (fly-mission-apply.ts) hides the launch for exactly this shape
      expect(rec.flight, id).toBeUndefined();
      expect(rec.flight_data_quality, id).toBeUndefined();
    }
  });

  it.each(['sts-1'])('%s: a consistent LEO period and a runway, not a capsule', (id) => {
    const c = getEarthOrbitCoast(id)!;
    const min = c.coastDurationS / c.revolutions / 60;
    expect(min).toBeGreaterThan(85);
    expect(min).toBeLessThan(115);
    expect(c.capsuleId).toBe('orbiter');
    expect(CAPSULE_FAMILY_IDS).not.toContain(c.capsuleId); // never built as a capsule
  });
});

// A dest-EARTH mission that can launch, and has a Fly chip, must continue after the climb into the
// Earth-orbit coast: with no descriptor the router falls through to the cislunar view (a Moon arc
// for a 2-day Shuttle flight). Missions that still fall through are listed, so a new Earth mission
// without a descriptor fails here until it is handled or listed.
describe('X-37B flights coast in Earth orbit from their records (no cislunar fall-through)', () => {
  const OTV = [1, 2, 3, 4, 5, 6, 7].map((n) => `otv-${n}`);
  const rec = (id: string) =>
    JSON.parse(readFileSync(resolve(ROOT, `static/data/missions/earth/${id}.json`), 'utf8')) as {
      transit_days: number;
    };

  it.each(OTV)("%s: a winged descriptor whose coast is the record's days on orbit", (id) => {
    const c = getEarthOrbitCoast(id)!;
    expect(c.winged).toBe(true);
    expect(c.capsuleId).toBe('orbiter');
    expect(c.coastDurationS).toBe(rec(id).transit_days * 86400);
  });

  it.each(OTV.slice(0, 6))('%s: a LEO orbit with a 88-95 min period', (id) => {
    const c = getEarthOrbitCoast(id)!;
    const min = c.coastDurationS / c.revolutions / 60;
    expect(min).toBeGreaterThan(88);
    expect(min).toBeLessThan(95);
    expect(c.apogeeKm).toBeLessThan(500);
  });

  it("OTV-5 carries its record's 54.5 degrees; OTV-7 is highly elliptical to the GEO belt", () => {
    expect(getEarthOrbitCoast('otv-5')!.inclinationDeg).toBe(54.5);
    const c = getEarthOrbitCoast('otv-7')!;
    expect(c.apogeeKm).toBeGreaterThan(30000);
    expect(c.perigeeKm).toBeLessThan(500);
  });
});

describe('Shenzhou 5 coasts from its record', () => {
  it('14 orbits on the 343 km circle in 21 h 23 min (CMSE), a capsule with a Shenzhou model', () => {
    const c = getEarthOrbitCoast('shenzhou-5')!;
    expect(c.revolutions).toBe(14);
    expect(c.perigeeKm).toBe(343);
    expect(c.apogeeKm).toBe(343);
    expect(c.coastDurationS).toBe(21 * 3600 + 23 * 60);
    expect(c.capsuleId).toBe('shenzhou');
    expect(CAPSULE_FAMILY_IDS).toContain(c.capsuleId);
    expect(c.winged).toBeUndefined();
    const min = c.coastDurationS / c.revolutions / 60;
    expect(min).toBeGreaterThan(85);
    expect(min).toBeLessThan(115);
  });
});

describe('every launchable Earth mission has a coast descriptor (never the cislunar fall-through)', () => {
  // Sputnik 1 has no flight (flightless record: no Fly), so it is not launchable and needs no entry.
  // Add a new Earth mission's id here only with a reason:
  // - ixv: a suborbital lifting body that re-entered and splashed down in the Pacific; no coast type
  //   draws an arc that ends in a guided entry (2026-12-03).
  // - lisa-pathfinder: it flew to Sun–Earth L1, and the only transfer view is the L2 one, which would
  //   put it on the wrong side of the Earth (2026-12-03).
  const KNOWN_GAPS = new Set<string>(['ixv', 'lisa-pathfinder']);
  const dir = resolve(ROOT, 'static/data/missions/earth');
  const missions = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as Record<string, unknown>);

  it('the Shuttle and every other launchable flown Earth mission is covered or listed', () => {
    const missing: string[] = [];
    for (const m of missions) {
      const refs = (m.fleet_refs as { role: string }[] | undefined) ?? [];
      const launchable = refs.some((r) => r.role === 'launcher') && m.status === 'FLOWN';
      const hasChip = typeof m.flight_data_quality === 'string';
      if (!launchable || !hasChip) continue;
      if (!getEarthOrbitCoast(m.id as string) && !KNOWN_GAPS.has(m.id as string))
        missing.push(m.id as string);
    }
    expect(missing).toEqual([]);
  });

  it('the listed gaps really are gaps (the list shrinks as they are fixed)', () => {
    for (const id of KNOWN_GAPS) expect(getEarthOrbitCoast(id), id).toBeNull();
  });
});

describe('coast ↔ descent ↔ capsule join guard', () => {
  it('every listed id resolves to a coast descriptor (catches a dropped entry)', () => {
    for (const id of COAST_IDS) expect(getEarthOrbitCoast(id), id).not.toBeNull();
  });

  it.each(COAST_IDS)('%s: capsuleId resolves to a real capsule builder', (id) => {
    const c = getEarthOrbitCoast(id)!;
    expect(CAPSULE_FAMILY_IDS).toContain(c.capsuleId);
  });

  it.each(COAST_IDS)('%s: has an Earth re-entry descent profile (no coast → nowhere)', (id) => {
    const p = resolve(ROOT, `static/data/descent-profiles/${id}.json`);
    expect(existsSync(p), `${id}.json`).toBe(true);
    const raw = JSON.parse(readFileSync(p, 'utf8')) as { body: string };
    expect(raw.body).toBe('earth');
  });

  it('orbital coasts have a consistent ~85–115 min LEO period', () => {
    for (const id of COAST_IDS) {
      const c = getEarthOrbitCoast(id)!;
      if (c.suborbital || c.revolutions === 0) continue;
      const minPerOrbit = c.coastDurationS / c.revolutions / 60;
      expect(minPerOrbit, `${id} min/orbit`).toBeGreaterThan(85);
      expect(minPerOrbit, `${id} min/orbit`).toBeLessThan(115);
    }
  });
});

describe('winged coast ↔ winged return join guard (W12)', () => {
  // Winged coasts whose runway landing is not built yet: the act holds at the end of the coast.
  // Empty since the X-37B returns (0.9.12): their approach is estimated and marked on the HUD.
  const WINGED_PENDING = new Set<string>();
  const dir = resolve(ROOT, 'static/data/missions/earth');
  const winged = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -'.json'.length))
    .filter((id) => getEarthOrbitCoast(id)?.winged);
  const hasProfile = (id: string) =>
    existsSync(resolve(ROOT, `static/data/winged-profiles/${id}.json`));

  it('every winged coast has a winged-return profile or is listed as pending', () => {
    expect(winged).toContain('sts-1');
    expect(winged).toContain('otv-7');
    expect(winged.filter((id) => !hasProfile(id) && !WINGED_PENDING.has(id))).toEqual([]);
  });

  it('the pending list shrinks as returns are built', () => {
    for (const id of WINGED_PENDING) {
      expect(winged, id).toContain(id);
      expect(hasProfile(id), id).toBe(false);
    }
  });

  it('a winged return is never also a capsule descent', () => {
    for (const id of winged.filter(hasProfile))
      expect(existsSync(resolve(ROOT, `static/data/descent-profiles/${id}.json`)), id).toBe(false);
  });
});

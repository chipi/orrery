import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  isMissionDestination,
  MISSION_CATALOG_DESTS,
  missionDestToDataFolder,
  missionDestToHeliocentricDestinationId,
  MISSION_DEST_CHIPS,
  missionMatchesDest,
} from './mission-dest';

describe('mission-dest (3.0a-5)', () => {
  it('isMissionDestination recognises the extended enum', () => {
    expect(isMissionDestination('MARS')).toBe(true);
    expect(isMissionDestination('JUPITER')).toBe(true);
    // #306 A.2 — VENUS / SATURN / MERCURY / URANUS added to the
    // catalogue. VENUS still has no mission file but the enum accepts it.
    expect(isMissionDestination('VENUS')).toBe(true);
    expect(isMissionDestination('SATURN')).toBe(true);
    expect(isMissionDestination('MERCURY')).toBe(true);
    // #306 expansion (2026-06-07) — non-planetary targets for the
    // global iconic-missions roster (Rosetta + Giotto comets,
    // Hayabusa asteroid, Ulysses polar Sun).
    expect(isMissionDestination('COMET')).toBe(true);
    expect(isMissionDestination('ASTEROID')).toBe(true);
    expect(isMissionDestination('SUN')).toBe(true);
    expect(isMissionDestination('NEPHEW')).toBe(false);
  });

  it('maps every catalogue dest to a data folder slug', () => {
    for (const d of MISSION_CATALOG_DESTS) {
      expect(missionDestToDataFolder(d)).toBe(d.toLowerCase());
    }
  });

  it('maps heliocentric missions to porkchop DestinationId; Moon is null', () => {
    expect(missionDestToHeliocentricDestinationId('MARS')).toBe('mars');
    expect(missionDestToHeliocentricDestinationId('MOON')).toBeNull();
    expect(missionDestToHeliocentricDestinationId('JUPITER')).toBe('jupiter');
    expect(missionDestToHeliocentricDestinationId('NEPTUNE')).toBe('neptune');
    expect(missionDestToHeliocentricDestinationId('PLUTO')).toBe('pluto');
    expect(missionDestToHeliocentricDestinationId('CERES')).toBe('ceres');
  });
});

describe('/missions destination chips', () => {
  const index = JSON.parse(readFileSync('static/data/missions/index.json', 'utf8')) as {
    id: string;
    dest: string;
  }[];

  it('every catalogue mission falls under a chip', () => {
    const lost = index.filter(
      (m) => !MISSION_DEST_CHIPS.some((c) => missionMatchesDest(m.dest, c)),
    );
    expect(lost.map((m) => `${m.id}:${m.dest}`)).toEqual([]);
  });

  it('the ASTEROID chip takes in the named asteroids; ALL takes everything', () => {
    expect(missionMatchesDest('BENNU', 'ASTEROID')).toBe(true);
    expect(missionMatchesDest('DIMORPHOS', 'ASTEROID')).toBe(true);
    expect(missionMatchesDest('BENNU', 'MARS')).toBe(false);
    expect(missionMatchesDest('COMET', 'ASTEROID')).toBe(false);
    expect(missionMatchesDest('L2', 'L2')).toBe(true);
    expect(missionMatchesDest('VENUS', 'ALL')).toBe(true);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allDefaultPayloads, defaultPayload } from './default-payloads';

const launchMass = (dest: string, id: string) =>
  JSON.parse(readFileSync(`static/data/missions/${dest}/${id}.json`, 'utf8')).flight?.launch as
    { mass_at_tli_kg?: number; source?: string } | undefined;

describe('default payloads (RFC-044 round 2)', () => {
  it('every default names a mission whose file carries a sourced launch mass', () => {
    for (const [dest, type, p] of allDefaultPayloads()) {
      const l = launchMass(p.missionDest, p.missionId);
      expect(l?.mass_at_tli_kg, `${dest} ${type} ${p.missionId}`).toBeGreaterThan(0);
      expect(l?.source?.length, `${p.missionId} source`).toBeGreaterThan(10);
    }
  });

  it('Mars: an orbiter for Orbit, a lander for Landing, a flyby craft for Flyby', () => {
    expect(defaultPayload('mars', 'ORBIT')?.missionId).toBe('mro');
    expect(defaultPayload('mars', 'LANDING')?.missionId).toBe('curiosity');
    expect(defaultPayload('mars', 'FLYBY')?.missionId).toBe('mariner4');
    expect(launchMass('mars', 'mro')?.mass_at_tli_kg).toBe(2180);
  });

  it('where no mission went, no default: the reader types a mass', () => {
    for (const d of ['uranus', 'neptune', 'io', 'callisto', 'enceladus', 'triton'] as const)
      expect(defaultPayload(d, 'ORBIT')).toBeNull();
    expect(defaultPayload('venus', 'LANDING')).toBeNull();
  });
});

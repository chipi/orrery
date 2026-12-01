import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  hasDockingProfile,
  isDockingProfile,
  isValidDockingProfile,
  loadDockingProfile,
  type DockingProfileRaw,
} from './docking-profile';

const raw = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../static/data/docking-profiles/crew-dragon-demo-2.json'),
    'utf-8',
  ),
) as DockingProfileRaw;

describe('docking profiles (W9)', () => {
  it('lists the missions with a profile file', () => {
    expect(hasDockingProfile('crew-dragon-demo-2')).toBe(true);
    expect(hasDockingProfile('shenzhou-12')).toBe(true);
    expect(hasDockingProfile('hubble')).toBe(false);
    expect(hasDockingProfile(null)).toBe(false);
  });

  it('rejects a wrong port, a hold that is not a range, an unknown neighbour', () => {
    expect(isValidDockingProfile(raw)).toBe(true);
    expect(isValidDockingProfile(null)).toBe(false);
    expect(isValidDockingProfile({ ...raw, port: 'zvezda-aft' })).toBe(false);
    expect(isValidDockingProfile({ ...raw, stationDate: 'soon' })).toBe(false);
    expect(isValidDockingProfile({ ...raw, holds: [{ id: 'x', rangeM: -1, from: 'axis' }] })).toBe(
      false,
    );
    expect(isValidDockingProfile({ ...raw, holds: [{ id: 'x', rangeM: 10, from: 'above' }] })).toBe(
      false,
    );
    expect(isValidDockingProfile({ ...raw, neighbours: [{ id: 'cygnus' }] })).toBe(false);
    expect(isValidDockingProfile({ ...raw, neighbours: [{ id: 'htv', port: 'zvezda-aft' }] })).toBe(
      false,
    );
    // two ships on one port
    expect(
      isValidDockingProfile({
        ...raw,
        neighbours: [
          { id: 'soyuz-ms', port: 'poisk-zenith' },
          { id: 'progress-ms', port: 'poisk-zenith' },
        ],
      }),
    ).toBe(false);
    expect(isValidDockingProfile({ ...raw, lastBurn: { id: 'x', met: 'never', burnS: 1 } })).toBe(
      false,
    );
    // a port of another station; a ship on another station's port
    expect(isValidDockingProfile({ ...raw, port: 'tianhe-forward' })).toBe(false);
    expect(
      isValidDockingProfile({ ...raw, neighbours: [{ id: 'tianzhou', port: 'zvezda-aft' }] }),
    ).toBe(false);
    const wp = raw.holds;
    // a hold's arrival: a MET or minutes before the capture, not both, not neither
    expect(
      isValidDockingProfile({ ...raw, holds: [{ ...wp[0], met: '17:00:00' }, wp[1], wp[2]] }),
    ).toBe(false);
    expect(
      isValidDockingProfile({
        ...raw,
        holds: [{ id: 'wp0', rangeM: 400, from: 'below' }, wp[1], wp[2]],
      }),
    ).toBe(false);
    // the arrivals in time order; a stop needs its end; a go/no-go only on a stop
    expect(
      isValidDockingProfile({ ...raw, holds: [{ ...wp[0], minBeforeCapture: 40 }, wp[1], wp[2]] }),
    ).toBe(false);
    expect(
      isValidDockingProfile({
        ...raw,
        holds: [wp[0], wp[1], { ...wp[2], holdUntilMinBeforeCapture: undefined }],
      }),
    ).toBe(false);
    expect(
      isValidDockingProfile({ ...raw, holds: [wp[0], { ...wp[1], goNoGo: true }, wp[2]] }),
    ).toBe(false);
    // no burn and no hard-dock time is a valid profile (Shenzhou 12)
    const { lastBurn: _b, hardDockMet: _h, ...bare } = raw;
    expect(isValidDockingProfile(bare)).toBe(true);
  });

  it('plays Soyuz 19 from the craft docked with; no other point of view', () => {
    expect(hasDockingProfile('soyuz-19')).toBe(true);
    const s19 = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../static/data/docking-profiles/soyuz-19.json'),
        'utf-8',
      ),
    ) as DockingProfileRaw;
    expect(isValidDockingProfile(s19)).toBe(true);
    expect(s19.viewFrom).toBe('target');
    expect(isValidDockingProfile({ ...raw, viewFrom: 'target' })).toBe(true);
    expect(isValidDockingProfile({ ...raw, viewFrom: 'chaser' })).toBe(false);
  });

  it('loads and expands the profile; null on a miss, a failed fetch or junk', async () => {
    const ok = (async () => ({ ok: true, json: async () => raw })) as unknown as typeof fetch;
    const p = await loadDockingProfile('crew-dragon-demo-2', ok);
    expect(p && isDockingProfile(p)).toBe(true);
    expect(p?.captureS).toBe(18 * 3600 + 53 * 60 + 15);
    expect(await loadDockingProfile('hubble', ok)).toBeNull();
    const notOk = (async () => ({ ok: false })) as unknown as typeof fetch;
    expect(await loadDockingProfile('crew-dragon-demo-2', notOk)).toBeNull();
    const junk = (async () => ({ ok: true, json: async () => ({}) })) as unknown as typeof fetch;
    expect(await loadDockingProfile('crew-dragon-demo-2', junk)).toBeNull();
    const boom = (async () => {
      throw new Error('net');
    }) as unknown as typeof fetch;
    expect(await loadDockingProfile('crew-dragon-demo-2', boom)).toBeNull();
  });
});

describe('the Sun at each docking (W8-S21)', () => {
  const ids = [
    'crew-dragon-demo-2',
    'sts-71',
    'soyuz-tm-31',
    'soyuz-t-15',
    'soyuz-t-13',
    'shenzhou-12',
  ];
  const load = (id: string) =>
    JSON.parse(
      readFileSync(resolve(__dirname, `../../../static/data/docking-profiles/${id}.json`), 'utf-8'),
    ) as DockingProfileRaw;

  it('every docking says where the Sun stood and how much of that is sourced', () => {
    for (const id of ids) {
      const p = load(id);
      expect(isValidDockingProfile(p), id).toBe(true);
      expect(p.sun, id).toBeDefined();
      expect(p.sun!.note.length, id).toBeGreaterThan(40);
      expect(p.estimatedFields, id).toContain('sun');
    }
  });

  it('lights every station: the Sun above the Earth’s limb (its dip at the orbit’s height)', () => {
    for (const id of ids) {
      const p = load(id);
      const dipDeg = (Math.acos(6371 / (6371 + p.altitudeKm)) * 180) / Math.PI;
      expect(p.sun!.elevDeg, id).toBeGreaterThan(-dipDeg);
    }
  });

  it('Demo-2 docked minutes before orbital sunset: the ground below in night, the station lit', () => {
    expect(load('crew-dragon-demo-2').sun!.elevDeg).toBeLessThan(-6);
  });

  it('rejects a Sun outside the sky', () => {
    const base = load('sts-71');
    expect(isValidDockingProfile({ ...base, sun: { ...base.sun!, elevDeg: 95 } })).toBe(false);
    expect(isValidDockingProfile({ ...base, sun: { ...base.sun!, bearingDeg: 360 } })).toBe(false);
    expect(isValidDockingProfile({ ...base, sun: { ...base.sun!, note: '' } })).toBe(false);
  });
});

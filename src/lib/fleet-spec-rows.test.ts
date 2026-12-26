import { describe, it, expect } from 'vitest';
import { fleetSpecRows } from './fleet-spec-rows';
import type { FleetEntry } from '$types/fleet';

const entry = (specs: FleetEntry['specs']) => ({ id: 'x', specs }) as unknown as FleetEntry;

describe('fleetSpecRows', () => {
  it('lists only the specs the entry has, in the fixed order', () => {
    const rows = fleetSpecRows(entry({ stages: 3, height_m: 110.6, crew_capacity: '' }));
    expect(rows.map((r) => r.key)).toEqual(['height_m', 'stages']);
  });

  it('formats numbers for the given locale', () => {
    const [mass] = fleetSpecRows(entry({ mass_kg: 2970000 }), 'de');
    expect(mass.value).toContain('2.970.000');
  });

  it('translates known engine cycle words and keeps unknown ones', () => {
    const rows = fleetSpecRows(entry({ cycle: 'gas-generator' }));
    expect(rows[0].value).not.toBe('gas-generator');
    expect(fleetSpecRows(entry({ cycle: 'pressure-fed' }))[0].value).toBe('pressure-fed');
  });

  it('returns nothing for an entry without specs', () => {
    expect(fleetSpecRows({ id: 'x' } as unknown as FleetEntry)).toEqual([]);
  });

  it('a launcher with published escape performance shows what it sends to C3 10, from its curve (RFC-044)', () => {
    const lm = fleetSpecRows({ id: 'long-march-3b', specs: {} } as unknown as FleetEntry, 'en-US');
    expect(lm.find((r) => r.key === 'payload_escape')).toMatchObject({
      label: 'Payload to C3 10',
      value: '2,600 kg',
    });
    // A single flown case: its own C3, a lower bound, the configuration named on a family page.
    const atlas = fleetSpecRows({ id: 'atlas-v', specs: {} } as unknown as FleetEntry, 'en-US');
    expect(atlas.find((r) => r.key === 'payload_escape')).toMatchObject({
      label: 'Payload to C3 10.78',
      value: '≥ 3,893 kg · Atlas V 541',
    });
    // No published escape performance: no row.
    expect(
      fleetSpecRows({ id: 'starship', specs: {} } as unknown as FleetEntry).some(
        (r) => r.key === 'payload_escape',
      ),
    ).toBe(false);
  });
});

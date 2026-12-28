import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareFlights, failingChecks, metricsOf, type FlightMetrics } from './physics-ledger';
import { integrateDescent } from '../src/lib/physics/descent/descent-physics';
import {
  expandDescentProfile,
  type RawDescentProfile,
} from '../src/lib/physics/descent/descent-profile-registry';

const m = (o: Partial<FlightMetrics>): FlightMetrics => ({
  peakG: 6,
  peakS: 80,
  pulsesG: null,
  landingKm: 2400,
  missKm: 1,
  chuteS: 500,
  touchdownS: 860,
  skip: false,
  ...o,
});

describe('the physics change ledger', () => {
  it('lists only the flights that moved past the tolerance, with the metric and its change', () => {
    const rows = compareFlights(
      { a: m({}), b: m({}), c: m({}) },
      { a: m({}), b: m({ peakG: 6.02 }), c: m({ peakG: 6.6, touchdownS: 900, skip: true }) },
      0.5,
    );
    expect(rows.map((r) => r.id)).toEqual(['c']);
    expect(rows[0].changes).toEqual([
      'peak 6.00 → 6.60 g (+10.0 %)',
      'touchdown 860 → 900 s (+4.7 %)',
      'skip no → yes',
    ]);
  });

  it('notes a flight new in this tree or gone from it', () => {
    const rows = compareFlights({ old: m({}) }, { fresh: m({}) });
    expect(rows).toEqual([
      { id: 'fresh', changes: ['new in this tree'] },
      { id: 'old', changes: ['gone from this tree'] },
    ]);
  });

  it("measures a skip entry's two pulses (Chang'e 5)", () => {
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/change5-return.json', 'utf8'),
    ) as RawDescentProfile;
    const x = metricsOf(raw, integrateDescent(expandDescentProfile(raw)));
    expect(x.skip).toBe(true);
    expect(x.pulsesG![0]).toBeGreaterThan(x.pulsesG![1]);
    expect(Math.abs(x.missKm!)).toBeLessThan(10);
  });

  it("splits Artemis I's pulses at its coast: its skip stays under the skip-out line", () => {
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/artemis1-return.json', 'utf8'),
    ) as RawDescentProfile;
    const s = integrateDescent(expandDescentProfile(raw));
    expect(s.events.some((e) => e.type === 'skip_out')).toBe(false);
    expect(metricsOf(raw, s).pulsesG).not.toBeNull();
  });

  it('reads the failing checks out of a vitest JSON report, first line of each message', () => {
    const fails = failingChecks({
      testResults: [
        {
          name: '/x/descent-profiles.test.ts',
          assertionResults: [
            { status: 'passed', fullName: 'ok' },
            {
              status: 'failed',
              fullName: 'apollo12 lands on target',
              failureMessages: [
                'Error: apollo12 first pulse (6.57 g flown): computed 5.878 outside [5.913, 7.227]\n at …',
              ],
            },
          ],
        },
      ],
    });
    expect(fails).toEqual([
      'descent-profiles.test.ts › apollo12 lands on target: apollo12 first pulse (6.57 g flown): computed 5.878 outside [5.913, 7.227]',
    ]);
  });
});

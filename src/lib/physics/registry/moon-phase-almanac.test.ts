import { describe, expect, it } from 'vitest';
import { REGISTRY } from './index';

// Every new and full Moon of 2027 from the U.S. Naval Observatory's API
// (aa.usno.navy.mil/api/moon/phases/year?year=2027, fetched 2026-12-08), UTC to the minute.
const USNO_2027: ['full' | 'new', string][] = [
  ['new', '2027-01-07T20:24Z'],
  ['full', '2027-01-22T12:17Z'],
  ['new', '2027-02-06T15:56Z'],
  ['full', '2027-02-20T23:23Z'],
  ['new', '2027-03-08T09:29Z'],
  ['full', '2027-03-22T10:44Z'],
  ['new', '2027-04-06T23:51Z'],
  ['full', '2027-04-20T22:27Z'],
  ['new', '2027-05-06T10:58Z'],
  ['full', '2027-05-20T10:59Z'],
  ['new', '2027-06-04T19:40Z'],
  ['full', '2027-06-19T00:44Z'],
  ['new', '2027-07-04T03:02Z'],
  ['full', '2027-07-18T15:45Z'],
  ['new', '2027-08-02T10:05Z'],
  ['full', '2027-08-17T07:29Z'],
  ['new', '2027-08-31T17:41Z'],
  ['full', '2027-09-15T23:03Z'],
  ['new', '2027-09-30T02:36Z'],
  ['full', '2027-10-15T13:47Z'],
  ['new', '2027-10-29T13:36Z'],
  ['full', '2027-11-14T03:26Z'],
  ['new', '2027-11-28T03:24Z'],
  ['full', '2027-12-13T16:09Z'],
  ['new', '2027-12-27T20:12Z'],
];

const MIN = 60_000;

describe("the Moon card's next full and new Moon against the USNO almanac", () => {
  it('each 2027 phase, asked for from two days before, lands within 10 minutes (was 32–53 min early before the Sun was precessed to date)', () => {
    const f = REGISTRY.get('moon-phase')!;
    let worst = 0;
    for (const [kind, iso] of USNO_2027) {
      const at = Date.parse(iso);
      const from = new Date(at - 2 * 86_400_000).toISOString();
      const fig = f.compute({ dateIso: from }).figure as {
        nextFullIso?: string;
        nextNewIso?: string;
      };
      const got = Date.parse(kind === 'full' ? fig.nextFullIso! : fig.nextNewIso!);
      worst = Math.max(worst, Math.abs(got - at) / MIN);
    }
    expect(worst).toBeLessThan(10);
  });
});

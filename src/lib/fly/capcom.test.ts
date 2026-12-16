import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  eventUtcMs,
  formatClock,
  formatMet,
  formatTMinus,
  formatTPlus,
  formatUtc,
  metStyle,
  pastEvents,
  reachable,
  tickLabel,
  wallRowUtc,
  wallState,
  wallVisible,
  beatCardDate,
} from './capcom';
import { mergeFlightEvents } from '$lib/mission-event-merge';
import type { MissionEvent } from '$types/mission';
import { readMissionFile } from '$lib/test-helpers/mission-file';
import { markProgress } from './capcom-local-map';

const ev = (met: number, type: MissionEvent['type'] = 'info'): MissionEvent => ({
  met,
  label: `e${met}`,
  note: '',
  type,
});

describe('MET clock', () => {
  it('prints hours for flights under 10 days, days from 10', () => {
    expect(metStyle(8.14)).toBe('hours');
    expect(metStyle(9.99)).toBe('hours');
    expect(metStyle(10)).toBe('days');
  });
  it('prints hhh:mm, padded to three hour digits', () => {
    expect(formatClock(3, 'hours')).toBe('072:00');
    expect(formatClock(0, 'hours')).toBe('000:00');
    expect(formatClock(75.1167 / 24, 'hours')).toBe('075:07');
  });
  it('prints Dn hh:mm', () => {
    expect(formatClock(2200, 'days')).toBe('D2200 00:00');
    expect(formatClock(4387 + 13.5 / 24, 'days')).toBe('D4387 13:30');
  });
  it('does not lose a minute to floating point', () => {
    // 75:50 stored in days reads back as 75:49.9999…
    expect(formatClock((75 * 60 + 50) / 1440, 'hours')).toBe('075:50');
  });
  it('signs T+ and T− with U+2212', () => {
    expect(formatTPlus(3, 'hours')).toBe('T+072:00');
    expect(formatTMinus(0.13, 'hours')).toBe('T−003:07');
    expect(formatTMinus(-0.13, 'hours')).toBe('T−003:07');
  });
  it("prints an event's MET as T− before the launch (ADR-107), T+ from it", () => {
    expect(formatMet(-2.9468, 'hours')).toBe('T−070:43');
    expect(formatMet(0, 'hours')).toBe('T+000:00');
    expect(formatMet(1.0774, 'hours')).toBe('T+025:51');
  });
});

describe('UTC', () => {
  const launch = Date.UTC(1969, 6, 16, 13, 32);
  it('is the launch instant plus MET', () => {
    expect(formatUtc(eventUtcMs(launch, 3)!)).toBe('1969-07-19 13:32');
  });
  it('is null without a launch instant', () => {
    expect(eventUtcMs(null, 3)).toBeNull();
  });

  describe('the wall column, by precision (ADR-107)', () => {
    const row = (met: number, time_precision: MissionEvent['time_precision']) => ({
      met,
      time_precision,
    });
    it('prints the date when the day changes, then the time alone', () => {
      expect(wallRowUtc([row(0, 'minute'), row(0.1, 'second'), row(3, 'minute')], launch)).toEqual([
        '07-16 13:32',
        '15:56',
        '07-19 13:32',
      ]);
    });
    it('prints the hour alone for hour precision, the date alone for day precision', () => {
      expect(wallRowUtc([row(0, 'minute'), row(0.25, 'hour'), row(5, 'day')], launch)).toEqual([
        '07-16 13:32',
        '≈19:00',
        '07-21',
      ]);
      // A day-precision event prints its date even when the row above shares it.
      expect(wallRowUtc([row(5, 'minute'), row(5.01, 'day')], launch)).toEqual([
        '07-21 13:32',
        '07-21',
      ]);
    });
    it('prints a pre-launch event on its own date', () => {
      const gt6 = Date.UTC(1965, 11, 15, 13, 37, 26);
      expect(wallRowUtc([row(-2.9468, 'minute'), row(0, 'minute')], gt6)).toEqual([
        '12-12 14:54',
        '12-15 13:37',
      ]);
    });
    it('prints "—" for every row without a launch instant', () => {
      expect(wallRowUtc([row(0, 'minute'), row(1, 'day')], null)).toEqual(['—', '—']);
    });
    it('treats an event without a precision (hand-built flights) as minute', () => {
      expect(wallRowUtc([{ met: 0 }], launch)).toEqual(['07-16 13:32']);
    });
  });
});

describe('the local map', () => {
  it('puts a pre-launch event at the start of the path and a late one at its end', () => {
    expect(markProgress(-2.9468, 1.0774)).toBe(0);
    expect(markProgress(0.5, 1)).toBe(0.5);
    expect(markProgress(3, 1)).toBe(1);
    expect(markProgress(1, 0)).toBe(0);
  });
});

describe('wallState', () => {
  const events = [ev(0), ev(0.13), ev(1.1), ev(3.13), ev(8.5)];
  it('numbers rows by their place in the merged list', () => {
    expect(wallState(events, 0, 8.2).rows.map((r) => r.n)).toEqual([1, 2, 3, 4, 5]);
  });
  it('counts an event at the current MET as flown', () => {
    const s = wallState(events, 1.1, 8.2);
    expect(s.last?.n).toBe(3);
    expect(s.next?.n).toBe(4);
    expect(s.rows.map((r) => r.state)).toEqual(['past', 'past', 'past', 'next', 'after']);
  });
  it('never makes an event after the film the next one', () => {
    const s = wallState(events, 4, 8.2);
    expect(s.next).toBeNull();
    expect(s.rows[4].state).toBe('after');
  });
  it('has no last row before the first event', () => {
    expect(wallState([ev(0.5)], 0, 1).last).toBeNull();
  });
});

describe('reachable / tickLabel / wallVisible', () => {
  it('reaches an event on the film’s last day', () => {
    expect(reachable(ev(8.2), 8.2)).toBe(true);
    expect(reachable(ev(8.21), 8.2)).toBe(false);
  });
  it('prints one event as "n · label", a collapsed tick as "n–m"', () => {
    expect(tickLabel([4], 'LOI')).toBe('4 · LOI');
    expect(tickLabel([5, 6], 'TOUCHDOWN')).toBe('5–6');
  });
  it('shows the wall over the cruise and the coast only, never over a beat', () => {
    expect(wallVisible('cruise', false)).toBe(true);
    expect(wallVisible('coast', false)).toBe(true);
    expect(wallVisible('cruise', true)).toBe(false);
    for (const act of ['opening', 'ascent', 'descent', 'recovery'] as const)
      expect(wallVisible(act, false)).toBe(false);
  });
});

describe('pastEvents', () => {
  const events = [ev(1), ev(5), ev(9)];
  it('keeps events at or before the current MET, newest first', () => {
    expect(pastEvents(events, 5).map((e) => e.met)).toEqual([5, 1]);
  });
  it('does not mutate its input', () => {
    pastEvents(events, 9);
    expect(events.map((e) => e.met)).toEqual([1, 5, 9]);
  });
});

describe('every mission file', () => {
  const BASE = resolve(process.cwd(), 'static/data/missions');
  const files = readdirSync(BASE, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(resolve(BASE, d.name))
        .filter((f) => f.endsWith('.json'))
        .map((f) => `${d.name}/${f}`),
    );

  it('finds the mission files', () => {
    expect(files.length).toBeGreaterThan(150);
  });

  it('numbers each merged list 1..n in MET order, and walks NEXT forward one event at a time', () => {
    for (const f of files) {
      const m = readMissionFile(resolve(BASE, f));
      const merged = mergeFlightEvents(m.events, m.flight?.events);
      const mets = merged.map((e) => e.met);
      expect(mets, f).toEqual([...mets].sort((a, b) => a - b));
      const film = Math.max(0, ...mets);
      let prev = 0;
      for (const e of merged) {
        const s = wallState(merged, e.met - 1e-9, film);
        // The next event at an instant just before an event is that event (or one sharing its MET).
        expect(s.next, f).not.toBeNull();
        expect(s.next!.event.met, f).toBe(e.met);
        expect(s.next!.n, f).toBeGreaterThanOrEqual(prev);
        prev = s.next!.n;
      }
      expect(wallState(merged, film, film).next, f).toBeNull();
    }
  });
});

describe('beatCardDate — the UTC day of a beat, its MET counted from liftoff', () => {
  it('adds the MET to the launch instant, not to the departure date at midnight', () => {
    // Cassini lifted off 1997-10-15 08:43 UTC; Huygens left at MET 2627.7201, 02:00 UTC on
    // 2004-12-25 (ESA). From midnight the card read 2004-12-24.
    const liftoff = Date.parse('1997-10-15T08:43:00Z');
    expect(beatCardDate('1997-10-15', liftoff, 2627.7201)).toBe('2004-12-25');
  });
  it('falls back to the departure date until the launch instant is known', () => {
    expect(beatCardDate('1997-10-15', null, 1)).toBe('1997-10-16');
  });
  it('no date for a flight without one (the demo, a Plan pick)', () => {
    expect(beatCardDate('ORRERY-1', null, 3)).toBe('');
    expect(beatCardDate(undefined, null, 3)).toBe('');
  });
});

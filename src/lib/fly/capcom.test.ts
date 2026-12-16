import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  eventUtcMs,
  formatClock,
  formatTMinus,
  formatTPlus,
  formatUtc,
  metStyle,
  pastEvents,
  reachable,
  tickLabel,
  wallState,
  wallVisible,
} from './capcom';
import { mergeFlightEvents } from '$lib/mission-event-merge';
import type { MissionEvent } from '$types/mission';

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
});

describe('UTC', () => {
  const launch = Date.UTC(1969, 6, 16, 13, 32);
  it('is the launch instant plus MET', () => {
    expect(formatUtc(eventUtcMs(launch, 3)!)).toBe('1969-07-19 13:32');
  });
  it('is null without a launch instant', () => {
    expect(eventUtcMs(null, 3)).toBeNull();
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
  const OVERLAY = resolve(process.cwd(), 'i18n-src/en-US/missions');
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
      const base = JSON.parse(readFileSync(resolve(BASE, f), 'utf-8'));
      const ovPath = resolve(OVERLAY, f);
      const overlay = existsSync(ovPath) ? JSON.parse(readFileSync(ovPath, 'utf-8')) : {};
      const merged = mergeFlightEvents(overlay.events, base.flight?.events);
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

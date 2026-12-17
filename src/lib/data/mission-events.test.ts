import { describe, expect, it } from 'vitest';
import type { EventText, StoredFlightEvent } from '$types/mission';
import { missionEventViews } from './mission-events';
import { flightHasParams } from './flight-record';

const stored: StoredFlightEvent[] = [
  { id: 'first-step', met_days: 4.56, time_precision: 'hour', kind: 'note', severity: 'info' },
  { id: 'launch', met_days: 0, time_precision: 'minute', kind: 'launch', severity: 'nominal' },
  {
    id: 'loi',
    met_days: 3.16,
    time_precision: 'minute',
    source: 'NASA',
    kind: 'loi',
    severity: 'nominal',
    dv_km_s: 0.89,
  },
  { id: 'tcm', met_days: 1.115, time_precision: 'minute', kind: 'tcm', severity: 'info' },
];
const en: Record<string, EventText> = {
  launch: { label: 'LAUNCH', title: 'Launch — Saturn V', description: 'Pad 39A.' },
  loi: { label: 'LOI', note: 'Behind the Moon.', title: 'Lunar orbit insertion' },
  'first-step': { label: 'FIRST STEP', note: 'One small step.' },
};
const de: Record<string, EventText> = {
  launch: { label: 'START' },
  loi: { label: 'LOI', note: 'Hinter dem Mond.' },
};

describe('missionEventViews (ADR-107)', () => {
  it('lists every event in MET order for the wall, with its text, precision and source', () => {
    const { events } = missionEventViews(stored, en, en);
    expect(events.map((e) => e.id)).toEqual(['launch', 'tcm', 'loi', 'first-step']);
    expect(events[2]).toEqual({
      id: 'loi',
      met: 3.16,
      label: 'LOI',
      note: 'Behind the Moon.',
      type: 'nominal',
      kind: 'loi',
      time_precision: 'minute',
      source: 'NASA',
    });
    expect(events[1].label).toBe('');
    expect(events[1].type).toBe('info');
  });

  it("gives /fly's scene every kind but note, with the structural label and description", () => {
    const { flight } = missionEventViews(stored, en, en);
    expect(flight.map((e) => e.id)).toEqual(['launch', 'tcm', 'loi']);
    expect(flight[0]).toMatchObject({
      type: 'launch',
      label: 'Launch — Saturn V',
      label_en: 'Launch — Saturn V',
      description: 'Pad 39A.',
    });
    expect(flight[2].dv_km_s).toBe(0.89);
    // English with no description does not fall back to the editorial note.
    expect(flight[2].description).toBeUndefined();
  });

  it('falls back in a locale: its label and note, then the English', () => {
    const { events, flight } = missionEventViews(stored, de, en);
    expect(events.find((e) => e.id === 'first-step')?.label).toBe('FIRST STEP');
    expect(flight[0]).toMatchObject({ label: 'START', label_en: 'Launch — Saturn V' });
    expect(flight[0].description).toBeUndefined();
    expect(flight[2]).toMatchObject({ label: 'LOI', description: 'Hinter dem Mond.' });
  });
});

describe('flightHasParams', () => {
  it('is false for no flight or one holding only its event list', () => {
    expect(flightHasParams(undefined)).toBe(false);
    expect(flightHasParams(null)).toBe(false);
    expect(flightHasParams({ events: [] })).toBe(false);
    expect(flightHasParams({ events: [], launch: {} })).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { destinationLabel } from './destination-label';
import {
  MOON_MISSION_DEST_IDS,
  type DestinationId,
  type PlanDestinationId,
} from '$lib/physics/transfer/lambert-grid.constants';

// Every member of the DestinationId union; the `Record` makes a new id a type error here.
const DESTINATIONS: Record<DestinationId, true> = {
  mercury: true,
  venus: true,
  mars: true,
  jupiter: true,
  saturn: true,
  uranus: true,
  neptune: true,
  pluto: true,
  ceres: true,
  vesta: true,
  psyche: true,
  bennu: true,
  arrokoth: true,
  halley: true,
  '67p': true,
  itokawa: true,
  didymos: true,
  dimorphos: true,
  donaldjohanson: true,
  eurybates: true,
  polymele: true,
  leucus: true,
  orus: true,
  patroclus: true,
  menoetius: true,
  ryugu: true,
  eros: true,
};

const ALL: PlanDestinationId[] = [
  'moon',
  ...(Object.keys(DESTINATIONS) as DestinationId[]),
  ...MOON_MISSION_DEST_IDS,
];

describe('destinationLabel', () => {
  it('names every destination /plan and /fly can show', () => {
    for (const id of ALL) expect(destinationLabel(id), id).toMatch(/\S/);
  });

  it('gives each destination its own name', () => {
    const names = ALL.map(destinationLabel);
    expect(new Set(names).size).toBe(names.length);
  });

  it('reads the English names in en-US', () => {
    expect(destinationLabel('mars')).toBe('Mars');
    expect(destinationLabel('67p')).toMatch(/67P/);
  });
});

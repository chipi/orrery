import { describe, expect, it } from 'vitest';
import { findCatalogMatch, type CatalogMission } from './catalog-match';

const catalogue: CatalogMission[] = [
  { id: 'voskhod-1', year: 1964, departureDate: '1964-10-12' },
  { id: 'vostok-3', year: 1962, departureDate: '1962-08-11' },
  { id: 'opportunity', year: 2003, departureDate: '2003-07-07' },
  { id: 'gemini12', year: 1966 },
];

describe('findCatalogMatch', () => {
  it('links the launch on the departure date', () => {
    expect(
      findCatalogMatch(
        { net: '1964-10-12T07:30:01Z', name: 'Voskhod 11A57', mission_name: 'Voskhod 3KV No. 3' },
        catalogue,
      ),
    ).toBe('voskhod-1');
  });
  it('does not link another launch of the same rocket in the same year', () => {
    expect(
      findCatalogMatch(
        { net: '1964-05-18T09:00:00Z', name: 'Voskhod 11A57', mission_name: 'Zenit-4 No. 2' },
        catalogue,
      ),
    ).toBeNull();
    expect(
      findCatalogMatch(
        { net: '1962-08-12T08:02:17Z', name: 'Vostok 8K72', mission_name: 'Vostok-3A No. 6' },
        catalogue,
      ),
    ).toBeNull();
  });
  it('needs the exact UTC date (a local-date mission takes a curated link)', () => {
    expect(
      findCatalogMatch(
        { net: '2003-07-08T03:18:15Z', name: 'Delta 7925H', mission_name: 'Opportunity' },
        catalogue,
      ),
    ).toBeNull();
  });
  it('keeps the year rule for a mission without a date', () => {
    expect(
      findCatalogMatch(
        { net: '1966-11-11T20:46:33Z', name: 'Titan II', mission_name: 'Gemini 12' },
        catalogue,
      ),
    ).toBe('gemini12');
  });
});

import { describe, it, expect } from 'vitest';
import { mergeCrew } from './crew';
import type { CrewMember } from '$types/mission';

const base: CrewMember[] = [
  { name: 'Leonid Kizim', surname: 'Kizim', role: 'commander' },
  { name: 'Vladimir Solovyov', surname: 'Solovyov', role: 'flight-engineer' },
];

describe('mergeCrew: localized names by position, the record keeps roles and order', () => {
  it('takes the overlay names and surnames, keeps the roles', () => {
    const ru = [
      { name: 'Леонид Кизим', surname: 'Кизим' },
      { name: 'Владимир Соловьёв', surname: 'Соловьёв' },
    ];
    expect(mergeCrew(base, ru)).toEqual([
      { name: 'Леонид Кизим', surname: 'Кизим', role: 'commander' },
      { name: 'Владимир Соловьёв', surname: 'Соловьёв', role: 'flight-engineer' },
    ]);
  });
  it('a list of another length, or none, leaves the English', () => {
    expect(mergeCrew(base, [{ name: 'X', surname: 'X' }])).toBe(base);
    expect(mergeCrew(base, undefined)).toBe(base);
    expect(mergeCrew(undefined, [{ name: 'X', surname: 'X' }])).toBeUndefined();
  });
});

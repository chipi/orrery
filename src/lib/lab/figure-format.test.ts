import { describe, expect, it } from 'vitest';
import { fmtFixed, fmtNumber, ltrNumbers } from './figure-format';

describe('fmtFixed', () => {
  it("keeps exactly the asked decimals, in the reader's locale", () => {
    expect(fmtFixed(1.5, 2, 'en-US')).toBe('1.50');
    expect(fmtFixed(10.44, 1, 'de')).toBe('10,4');
    expect(fmtFixed(232.6, 0, 'en-US')).toBe('233');
  });

  it('says "—" for a number that is not finite', () => {
    expect(fmtFixed(Number.NaN, 1, 'en-US')).toBe('—');
  });
});

describe('ltrNumbers: numbers and their units stay whole in a right-to-left sentence', () => {
  const show = (s: string): string => ltrNumbers(s).replace(/⁦/g, '[').replace(/⁩/g, ']');
  it('isolates a number with the unit beside it, whether the unit came from a template or not', () => {
    expect(show('Venus 10°')).toBe('Venus [10°]');
    expect(show('Entry, 5.55 d')).toBe('Entry, [5.55 d]');
    expect(show('passes you 12 min in, at most 45° up.')).toBe(
      'passes you [12 min] in, at most [45°] up.',
    );
    expect(show('(20.3°, 420 km)')).toBe('([20.3°], [420 km])');
    expect(show('−6.48°')).toBe('[−6.48°]');
  });
  it('leaves a word that starts like a unit alone, and keeps a grouped number whole', () => {
    expect(show('2 dias')).toBe('[2] dias');
    expect(show(`${fmtNumber(1234.5, 'fr')} km`)).toBe(`[${fmtNumber(1234.5, 'fr')} km]`);
  });
});

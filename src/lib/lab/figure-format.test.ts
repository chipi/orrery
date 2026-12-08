import { describe, expect, it } from 'vitest';
import { fmtFixed } from './figure-format';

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

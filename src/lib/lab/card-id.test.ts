import { describe, expect, it } from 'vitest';
import { cardIdSuffix } from './card-id';

describe('cardIdSuffix', () => {
  it('leaves the first card of a formula alone and numbers a repeat by its place', () => {
    const cells = [{ formulaId: 'a' }, { formulaId: 'porkchop' }, { formulaId: 'porkchop' }];
    expect(cells.map((_, i) => cardIdSuffix(cells, i))).toEqual(['', '', '-3']);
  });
});

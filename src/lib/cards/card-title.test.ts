import { describe, expect, it } from 'vitest';
import { titleRuns } from './card-title';

const show = (t: string) =>
  titleRuns(t)
    .map((r) => (r.lower ? `[${r.text}]` : r.text))
    .join('');

describe('titleRuns: the lowercase of mixed-case names on the capitals-only card face', () => {
  it('marks the lowercase of a mixed-case name', () => {
    expect(show('SPHEREx')).toBe('SPHERE[x]');
    expect(show('NuSTAR')).toBe('N[u]STAR');
    expect(show('OSIRIS-REx')).toBe('OSIRIS-RE[x]');
    expect(show('BepiColombo')).toBe('B[epi]C[olombo]');
  });

  it('leaves ordinary words, numbers and caseless scripts whole', () => {
    expect(titleRuns('Roman Space Telescope')).toEqual([
      { text: 'Roman Space Telescope', lower: false },
    ]);
    expect(show('Apollo 11')).toBe('Apollo 11');
    expect(show("Chang'e 5")).toBe("Chang'e 5");
    expect(show('天问一号')).toBe('天问一号');
    expect(show('Weltraumteleskop SPHEREx')).toBe('Weltraumteleskop SPHERE[x]');
  });

  it('keeps every character in order', () => {
    for (const t of ['SPHEREx mission', 'X-37B', 'eROSITA', 'Mars 2020'])
      expect(
        titleRuns(t)
          .map((r) => r.text)
          .join(''),
      ).toBe(t);
  });
});

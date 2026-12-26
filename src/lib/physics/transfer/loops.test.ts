import { describe, expect, it } from 'vitest';
import {
  familyFor,
  familyKey,
  familyTofRange,
  hasLoops,
  LOOP_FAMILIES,
  NO_LOOPS,
  parseFamily,
  setFamilyParams,
} from './loops';
import { missionDv } from './mission-dv';

describe('loop families (RFC-045)', () => {
  it('reads loops and branch from parameters; anything else is no loops', () => {
    expect(parseFamily('1', 'higher')).toEqual({ loops: 1, branch: 'higher' });
    expect(parseFamily(2, undefined)).toEqual({ loops: 2, branch: 'lower' });
    expect(parseFamily('3', 'lower')).toEqual(NO_LOOPS);
    expect(parseFamily(null, null)).toEqual(NO_LOOPS);
  });

  it('names the files 1l … 2h, and only the four destinations have loops', () => {
    expect(familyKey({ loops: 1, branch: 'lower' })).toBe('1l');
    expect(familyKey({ loops: 2, branch: 'higher' })).toBe('2h');
    expect(familyKey(NO_LOOPS)).toBe('');
    expect(['mercury', 'venus', 'mars', 'bennu'].every(hasLoops)).toBe(true);
    expect(hasLoops('jupiter')).toBe(false);
  });

  it("a family's axis runs from its shortest transfer to 1.5 periods beyond, in 10-day steps", () => {
    // Venus 1 loop: shortest 164 d, transfer orbit 292 d: 160-600 d, holding its cheapest cell and
    // Magellan's 463 d.
    expect(familyTofRange(164, 292)).toEqual([160, 600]);
  });
});

describe('the mission formula with loops', () => {
  const ONE_LOWER = { loops: 1, branch: 'lower' } as const;

  it("Venus' cheapest 1-loop window (2029, 460 d): an ordinary launch, against no direct transfer", () => {
    const loop = missionDv('venus', 'FLYBY', 1210, 460, ONE_LOWER);
    const direct = missionDv('venus', 'FLYBY', 1210, 460);
    expect(loop.feasible).toBe(true);
    expect(loop.c3!).toBeGreaterThan(6);
    expect(loop.c3!).toBeLessThan(8);
    expect(direct.c3!).toBeGreaterThan(loop.c3! * 3);
  });

  it('a destination without loops ignores the family', () => {
    expect(missionDv('jupiter', 'ORBIT', 300, 900, ONE_LOWER)).toEqual(
      missionDv('jupiter', 'ORBIT', 300, 900),
    );
  });
});

describe('the one guard and the one URL writer', () => {
  it('familyFor drops a family where loops are not charted', () => {
    expect(familyFor('venus', LOOP_FAMILIES[0])).toEqual(LOOP_FAMILIES[0]);
    expect(familyFor('jupiter', LOOP_FAMILIES[0])).toBe(NO_LOOPS);
    expect(familyFor('phobos', LOOP_FAMILIES[3])).toBe(NO_LOOPS);
  });

  it('setFamilyParams round-trips through parseFamily, and writes nothing for no loops', () => {
    for (const f of [NO_LOOPS, ...LOOP_FAMILIES]) {
      const p = new URLSearchParams();
      setFamilyParams(p, f);
      expect(parseFamily(p.get('loops'), p.get('branch'))).toEqual(f);
    }
    const none = new URLSearchParams();
    setFamilyParams(none, NO_LOOPS);
    expect(none.size).toBe(0);
    const lower = new URLSearchParams();
    setFamilyParams(lower, LOOP_FAMILIES[0]);
    expect(lower.toString()).toBe('loops=1');
  });
});

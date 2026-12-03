import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The HUD names strap-ons SRB or LRB from `boosters.solid`: every solid-motor launcher carries it,
// and no liquid one does (Energia's Block A, Soyuz's Blok B–D and Falcon Heavy's cores read LRB).
const SOLID = [
  'ariane-5',
  'ariane-5g',
  'atlas-v',
  'delta-ii',
  'h-iia',
  'h3',
  'lvm3',
  'pslv',
  'sls-block-1',
  'space-shuttle-stack',
  'titan-iiie-centaur',
  'titan-ivb-centaur',
];

describe('launch profiles say whether their boosters are solid', () => {
  const dir = join(process.cwd(), 'static/data/launch-profiles');
  const boosted = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ id: f.slice(0, -5), p: JSON.parse(readFileSync(join(dir, f), 'utf8')) }))
    .filter(({ p }) => p.boosters);

  it('marks exactly the solid-motor launchers', () => {
    const solid = boosted.filter(({ p }) => p.boosters.solid === true).map(({ id }) => id);
    expect(solid.sort()).toEqual([...SOLID].sort());
    expect(boosted.map(({ id }) => id)).toEqual(expect.arrayContaining(['energia', 'soyuz']));
  });
});

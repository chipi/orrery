// @vitest-environment jsdom
// Every /fly mission flies its own craft: a dedicated model in cruise (interplanetary,
// lander-cruise or showcase), or its capsule in Earth orbit. A mission listed in GENERIC rides a
// shared stand-in on purpose (the operator's rule: share a model where the differences are small).
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildInterplanetarySpacecraft } from './interplanetary-spacecraft-models';
import { buildLanderCruiseCraft } from './lander-cruise-models';
import { flyCraft, preloadFlyCraft } from './fly-craft';
import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';

const ROOT = join(process.cwd(), 'static/data/missions');
const missions = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) =>
    readdirSync(join(ROOT, d.name))
      .filter((f) => f.endsWith('.json'))
      .map(
        (f) =>
          JSON.parse(readFileSync(join(ROOT, d.name, f), 'utf8')) as {
            id: string;
            status?: string;
          },
      ),
  );

/** Shared stand-ins, by decision — each with the model it rides. */
const GENERIC: Record<string, string> = {
  'apollo-1': 'never flew (pad fire)',
  escapade:
    'two small Mars orbiters with no dedicated model yet; rides the generic spacecraft glyph',
  // The Vega payloads (2026-12-03): no 3D model exists for any of them yet.
  ixv: 'suborbital lifting body with no model and no coast; rides the generic glyph',
  'lisa-pathfinder': 'L1 probe with no model and no coast; rides the generic glyph',
  'spectrum-flight-1': 'a rocket lost at 30 s, with no flight block and so no Fly',
};

describe('/fly mission models', () => {
  it('every mission resolves to its own craft', async () => {
    const missing: string[] = [];
    for (const m of missions) {
      if (GENERIC[m.id]) continue;
      const own =
        buildInterplanetarySpacecraft(m.id) ??
        buildLanderCruiseCraft(m.id) ??
        ((await preloadFlyCraft(m.id)) ? flyCraft(m.id) : null) ??
        (getEarthOrbitCoast(m.id) ? 'capsule' : null);
      if (!own) missing.push(m.id);
    }
    expect(missing).toEqual([]);
    // Builds every mission's craft at full detail: ~1.5 s alone, past the 5 s default under
    // coverage with the whole suite running.
  }, 30_000);
});

import { describe, it, expect } from 'vitest';
import { LAUNCHER_ENGINES } from './launcher-engines';
import { ENGINE_REGISTRY } from './engine-registry';
import { ENGINE_PROPELLANT_CLASS, propellantClassOf, type PropellantClass } from './propellant';
import { ENGINE_PROPELLANT_SOURCE } from './propellant-sources';

const CLASS_OF_REGISTRY: [RegExp, PropellantClass][] = [
  [/LH2/, 'hydrolox'],
  [/methane/i, 'methalox'],
  [/RP-1|kerosene/i, 'kerosene'],
  [/UDMH|UH25|Aerozine|MMH/, 'hypergolic'],
  [/ethyl alcohol/i, 'alcohol'],
];

describe('every launch flame has a sourced propellant', () => {
  it('covers every engine on every launcher stage', () => {
    const missing: string[] = [];
    for (const [id, spec] of Object.entries(LAUNCHER_ENGINES))
      for (const st of spec.stages)
        if (!propellantClassOf(st.engine)) missing.push(`${id}: ${st.stage} (${st.engine})`);
    expect(missing).toEqual([]);
  });

  it('gives every class its propellant and a source', () => {
    expect(Object.keys(ENGINE_PROPELLANT_SOURCE).sort()).toEqual(
      Object.keys(ENGINE_PROPELLANT_CLASS).sort(),
    );
    for (const [engine, p] of Object.entries(ENGINE_PROPELLANT_SOURCE)) {
      expect(p.propellant, engine).not.toBe('');
      expect(p.source, engine).not.toBe('');
    }
  });

  it('agrees with the engine registry wherever both name the propellant', () => {
    for (const e of ENGINE_REGISTRY) {
      const want = CLASS_OF_REGISTRY.find(([re]) => re.test(e.propellant))?.[1];
      for (const d of e.designations) {
        const got = propellantClassOf(d);
        if (got && want) expect(got, `${e.id} / ${d}`).toBe(want);
      }
    }
  });
});

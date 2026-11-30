import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createRocketFlame, JET_RAMP } from './rocket-flame';
import { boosterPropellant } from './landing-inset';
import { RETURN_SPECS } from './booster-return-scene';
import { propellantClassOf } from '$lib/physics/propulsion/propellant';

// Operator 2026-11-30: every landing burns as its propellant does, not Super Heavy's methane
// ramp on every booster.
describe('a landing flame burns as its engines do', () => {
  const tailOf = (cls: keyof typeof JET_RAMP): number[] => {
    const f = createRocketFlame([[0, 0]], 1, 10, cls);
    const mesh = f.group.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh;
    const v = (mesh.material as THREE.ShaderMaterial).uniforms.uTail.value as THREE.Vector3;
    f.dispose();
    return v.toArray();
  };

  it('the jet takes its ramp from the propellant', () => {
    expect(tailOf('kerosene')).toEqual(JET_RAMP.kerosene.tail);
    expect(tailOf('methalox')).toEqual(JET_RAMP.methalox.tail);
    expect(tailOf('kerosene')).not.toEqual(tailOf('methalox'));
  });

  it('Merlins burn kerosene, BE-4s methane', () => {
    expect(propellantClassOf(RETURN_SPECS['falcon-9'].engine)).toBe('kerosene');
    expect(propellantClassOf(RETURN_SPECS['falcon-heavy'].engine)).toBe('kerosene');
    expect(propellantClassOf(RETURN_SPECS['new-glenn'].engine)).toBe('methalox');
    expect(boosterPropellant('falcon-9')).toBe('kerosene');
    expect(boosterPropellant('falcon-heavy')).toBe('kerosene');
    expect(boosterPropellant('new-glenn')).toBe('methalox');
    expect(boosterPropellant('starship')).toBe('methalox');
  });
});

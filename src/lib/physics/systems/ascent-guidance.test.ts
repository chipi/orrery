import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { LaunchProfile } from '../ascent/ascent-physics';
import {
  GUIDANCE,
  closedLoopPitchRad,
  newAscentGuidanceState,
  steerAscent,
  type AscentGuidanceInput,
} from './ascent-guidance';

const profile = (id: string): LaunchProfile =>
  JSON.parse(readFileSync(`static/data/launch-profiles/${id}.json`, 'utf8')) as LaunchProfile;

/** A final stage lit above the handover, climbing, on its way to orbit. */
function input(p: LaunchProfile, over: Partial<AscentGuidanceInput> = {}): AscentGuidanceInput {
  const altM = 120_000;
  const r = 6_371_000 + altM;
  return {
    profile: p,
    openLoop: false,
    t: 400,
    altM,
    r,
    velUpMs: 300,
    horizSpeedMs: 6_000,
    gravityMs2: 9.45,
    massKg: 20_000,
    energy: -2.4e7,
    apoapsisAltM: 150_000,
    perigeeAltM: -2_000_000,
    orbitGatePerigeeM: 140_000,
    stageIndex: p.stages.length - 1,
    isFinalStage: true,
    coreThrustLitN: 100_000,
    boostThrustN: 0,
    remainingPropKg: 15_000,
    exhaustVelocityMs: () => 4_400,
    targetAltM: 180_000,
    raisingApogee: false,
    mecoAltM: null,
    mecoState: null,
    circulariseAtM: null,
    flownBurnT: undefined,
    insertionBurnLit: false,
    lastPitchRad: 0.1,
    ...over,
  };
}

describe('the ascent computer, flown on its own', () => {
  it('flies the pitch table below the handover, the closed-loop law above it', () => {
    const table = 0.7;
    const low = GUIDANCE.handoverAltM - 1_000;
    expect(closedLoopPitchRad(table, low, 500, 1_500, 20, 9.6, 180_000)).toBe(table);
    const high = GUIDANCE.handoverAltM + GUIDANCE.blendM + 10_000;
    // apoapsis below target: prograde, along the velocity
    expect(closedLoopPitchRad(table, high, 500, 2_000, 20, 9.6, 400_000)).toBeCloseTo(
      Math.atan2(500, 2_000),
      12,
    );
  });

  it('with guidance off, every stage flies the table', () => {
    const cmd = steerAscent(
      newAscentGuidanceState(),
      input(profile('saturn-v'), { openLoop: true }),
    );
    expect(cmd.mode).toBe('table');
    expect(cmd.engineOn).toBe(true);
  });

  it('a lofted upper stage latches onto PEG at ignition and keeps it', () => {
    const p = profile('atlas-v');
    expect(p.loftBoost).toBe(true);
    const gs = newAscentGuidanceState();
    const cmd = steerAscent(gs, input(p));
    expect(gs.pegLatched).toBe(true);
    expect(cmd.mode).toBe('peg');
    expect(gs.peg).not.toBeNull();
  });

  it('a well-powered final stage short of its apoapsis target stays on the closed-loop law', () => {
    const p = profile('saturn-v');
    expect(p.loftBoost).toBeFalsy();
    const gs = newAscentGuidanceState();
    const cmd = steerAscent(gs, input(p, { apoapsisAltM: 150_000, targetAltM: 180_000 }));
    expect(gs.pegLatched).toBe(false);
    expect(cmd.mode).toBe('closed-loop');
  });

  it('asks the integrator to light the circularising burn once, at its flown time', () => {
    const p = profile('saturn-v');
    const at = input(p, { circulariseAtM: 300_000, flownBurnT: 400 });
    const first = steerAscent(newAscentGuidanceState(), at);
    expect(first).toMatchObject({
      mode: 'insertion-burn',
      lightsInsertionBurn: true,
      engineOn: true,
    });
    const lit = steerAscent(newAscentGuidanceState(), { ...at, insertionBurnLit: true });
    expect(lit).toMatchObject({ lightsInsertionBurn: false, engineOn: true });
    const early = steerAscent(newAscentGuidanceState(), { ...at, t: 399 });
    expect(early).toMatchObject({ lightsInsertionBurn: false, engineOn: false });
  });
});

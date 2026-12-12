import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { GOALS } from '$lib/physics/registry/goals';
import {
  FLIGHT_COMPUTERS,
  ascentComputer,
  descentComputer,
  descentComputerFor,
} from './flight-computers';

describe('flight computers: the table /fly reads', () => {
  it('each computer links a real /science section, a real Lab goal and a real kernel module', () => {
    for (const c of Object.values(FLIGHT_COMPUTERS)) {
      expect(
        existsSync(`i18n-src/en-US/science/${c.science.tab}/${c.science.section}.json`),
        c.id,
      ).toBe(true);
      expect(GOALS.has(c.labGoal), c.id).toBe(true);
      expect(existsSync(`src/lib/physics/${c.module}.ts`), c.id).toBe(true);
    }
  });

  it('maps the ascent modes onto the computer a reader meets', () => {
    expect(ascentComputer({ guidanceMode: 'table', stageIndex: 0 })?.id).toBe('pitch-table');
    expect(ascentComputer({ guidanceMode: 'lofted-boost', stageIndex: 0 })?.id).toBe('closed-loop');
    expect(ascentComputer({ guidanceMode: 'peg-coast', stageIndex: 1 })?.id).toBe('peg');
  });

  it('names no computer on the pad, past SECO or on an unguided descent', () => {
    expect(ascentComputer({ stageIndex: 0 })).toBeNull();
    expect(ascentComputer({ guidanceMode: 'peg', stageIndex: -1 })).toBeNull();
    // a coast between burns names nothing (the Shuttle at MECO, its coast to OMS-2); PEG's own
    // coast is PEG timing the relight
    expect(ascentComputer({ guidanceMode: 'closed-loop', stageIndex: 1, thrustN: 0 })).toBeNull();
    expect(ascentComputer({ guidanceMode: 'table', stageIndex: 0, thrustN: 0 })).toBeNull();
    expect(ascentComputer({ guidanceMode: 'closed-loop', stageIndex: 1, thrustN: 1e6 })?.id).toBe(
      'closed-loop',
    );
    expect(ascentComputer({ guidanceMode: 'peg-coast', stageIndex: 1, thrustN: 0 })?.id).toBe(
      'peg',
    );
    expect(descentComputer({})).toBeNull();
    expect(descentComputer({ guidanceMode: 'range' })?.id).toBe('entry-range');
  });

  it("names each of the Apollo CMC's entry programs (ADR-104)", () => {
    expect(descentComputer({ guidanceMode: 'constant-drag' })?.id).toBe('cmc-constant-drag');
    expect(descentComputer({ guidanceMode: 'upcontrol' })?.id).toBe('cmc-upcontrol');
    expect(descentComputer({ guidanceMode: 'kepler' })?.id).toBe('cmc-kepler');
    expect(descentComputer({ guidanceMode: 'final' })?.module).toBe(
      'systems/apollo-entry-guidance',
    );
  });
});

describe("the skip entries name the CMC's programs as Orion and Chang'e do (ADR-105)", () => {
  it("Artemis I reads PredGuid phase names, Chang'e its skip phases", () => {
    const orion = {
      siteId: 'artemis1-return',
      liftToDragRatio: 0.27,
      entryComputerNames: 'orion' as const,
    };
    expect(descentComputerFor({ guidanceMode: 'lift-up' }, orion)?.id).toBe('orion-initial-roll');
    expect(descentComputerFor({ guidanceMode: 'constant-drag' }, orion)?.id).toBe(
      'orion-energy-management',
    );
    expect(descentComputerFor({ guidanceMode: 'upcontrol' }, orion)?.id).toBe('orion-up-control');
    expect(descentComputerFor({ guidanceMode: 'kepler' }, orion)?.id).toBe('orion-ballistic');
    expect(descentComputerFor({ guidanceMode: 'final' }, orion)?.module).toBe(
      'systems/apollo-entry-guidance',
    );
    const change = {
      siteId: 'change5-return',
      liftToDragRatio: 0.35,
      entryComputerNames: 'change' as const,
    };
    expect(descentComputerFor({ guidanceMode: 'upcontrol' }, change)?.id).toBe(
      'change-first-entry',
    );
    expect(descentComputerFor({ guidanceMode: 'kepler' }, change)?.id).toBe('change-coast');
    expect(descentComputerFor({ guidanceMode: 'final' }, change)?.id).toBe('change-second-entry');
    expect(descentComputerFor({}, change)).toBeNull();
  });
});

describe('the ballistic returns name the computer that is not there', () => {
  it('a sample capsule with no lift reads "nothing"; a guided or arrival descent does not', () => {
    expect(descentComputerFor({}, { siteId: 'osiris-rex-return' })?.id).toBe('ballistic');
    expect(descentComputerFor({}, { siteId: 'vostok-1' })).toBeNull();
    expect(descentComputerFor({}, { siteId: 'x-return', liftToDragRatio: 0.3 })).toBeNull();
    expect(descentComputerFor({ guidanceMode: 'range' }, { siteId: 'apollo8' })?.id).toBe(
      'entry-range',
    );
  });
});

describe('the landing throttle is named only while the engine burns', () => {
  it('Hakuto-R falling dry after its propellant ran out names no computer', () => {
    expect(descentComputer({ guidanceMode: 'throttle', thrustN: 2000 })?.id).toBe(
      'landing-throttle',
    );
    expect(descentComputer({ guidanceMode: 'throttle', thrustN: 0 })).toBeNull();
    expect(descentComputer({ guidanceMode: 'kepler', thrustN: 0 })?.id).toBe('cmc-kepler');
  });
});

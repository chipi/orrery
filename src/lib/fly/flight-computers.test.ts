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

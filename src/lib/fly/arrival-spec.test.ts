import { describe, expect, it } from 'vitest';
import { planArrivalEvents, planArrivalSpec } from './arrival-spec';
import { computePlanApply } from '$lib/fly-mission-apply';

describe('planArrivalSpec (RFC-044 step 6a)', () => {
  it("a Mars Orbit plan flies /plan's capture from the trip's own arrival speed", () => {
    const s = planArrivalSpec('mars', 'ORBIT', 303, 292)!;
    expect(s.body).toBe('mars');
    expect(s.input.kind).toBe('capture');
    expect(s.input.vInf).toBeCloseTo(2.729, 3);
    expect(s.input.rp).toBeCloseTo(1.1 * 3396.19, 1);
  });

  it("a Mars flyby passes at the capture rule's periapsis, with no burn (6b)", () => {
    const s = planArrivalSpec('mars', 'FLYBY', 303, 292)!;
    expect(s.input.kind).toBe('flyby');
    expect(s.input.rp).toBeCloseTo(1.1 * 3396.19, 1);
    expect(s.input.ra).toBeUndefined();
  });

  it('none yet for a landing, a moon trip or a small body', () => {
    expect(planArrivalSpec('mars', 'LANDING', 303, 292)).toBeNull();
    expect(planArrivalSpec('bennu', 'ORBIT', 300, 400)).toBeNull();
  });

  it('computePlanApply carries it on the mission', () => {
    const d = {
      dvFallback: 0,
      depFallback: 0,
      depLabelFallback: '',
      arrLabelFallback: '',
    } as never;
    expect(computePlanApply('mars', 'ORBIT', 303, 292, d).missionMeta.arrival?.body).toBe('mars');
    expect(computePlanApply('mars', 'LANDING', 303, 292, d).missionMeta.arrival).toBeUndefined();
  });
});

describe('planArrivalEvents', () => {
  it('the wall lists the SOI entry 2.35 d before periapsis and the burn at the flight time', () => {
    const ev = planArrivalEvents(planArrivalSpec('mars', 'ORBIT', 303, 292)!, 292);
    expect(ev.map((e) => e.met)).toEqual([expect.closeTo(292 - 2.355, 2), 292]);
    expect(ev[1].note).toContain('0.77');
  });
});

describe('a moon trip (6c)', () => {
  it("Europa: the host leg ends at Europa's orbit, the moon leg is the act's", () => {
    const s = planArrivalSpec('jupiter', 'ORBIT', 1092, 1000, 'europa')!;
    expect(s.body).toBe('jupiter');
    expect(s.input.kind).toBe('meet');
    expect(s.input.rp).toBeGreaterThan(660000);
    expect(s.input.rp).toBeLessThan(680000);
    expect(s.moon).toEqual({ id: 'europa', depDay: 1092, tofDays: 1000 });
  });

  it('Phobos and Deimos wait for 6d (a rendezvous); a moon landing too', () => {
    expect(planArrivalSpec('mars', 'ORBIT', 303, 292, 'phobos')).toBeNull();
    expect(planArrivalSpec('jupiter', 'LANDING', 1092, 1000, 'europa')).toBeNull();
  });
});

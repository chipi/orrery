import { describe, expect, it } from 'vitest';
import { missionDvFormula, rocketLift, MISSION_DEST_IDS } from './mission';
import { GOALS } from './goals';

describe('mission-dv and rocket-lift cards (RFC-044 step 5)', () => {
  it('Mars Orbit at NASA’s 2026 Type II dates: the same 4.40 km/s /plan shows', () => {
    const r = missionDvFormula.compute({
      destination: 'mars',
      type: 'ORBIT',
      departIso: '2026-10-31',
      tofDays: 292,
    });
    expect(r.status.ok).toBe(true);
    expect(r.values.totalKms.value).toBeCloseTo(4.4, 2);
    expect(r.values.departKms.value).toBeCloseTo(3.63, 2);
    expect(r.values.c3.value).toBeCloseTo(9.15, 1);
    expect(r.figure?.kind).toBe('dv-waterfall');
  });

  it('refuses a landing faster than any entry flown, and a landing on a gas giant', () => {
    const fast = missionDvFormula.compute({
      destination: 'mars',
      type: 'LANDING',
      departIso: '2026-10-31',
      tofDays: 150,
    });
    expect(fast.status).toEqual({ ok: false, reasonKey: 'lab.f.missiondv.err-entry' });
    const giant = missionDvFormula.compute({
      destination: 'jupiter',
      type: 'LANDING',
      departIso: '2028-12-28',
      tofDays: 1100,
    });
    expect(giant.status).toEqual({ ok: false, reasonKey: 'lab.f.missiondv.err-no-surface' });
  });

  it('offers every destination /plan bakes', () => {
    expect(MISSION_DEST_IDS).toHaveLength(22);
    expect(MISSION_DEST_IDS).toContain('europa');
  });

  it('Falcon Heavy cannot send Clipper’s 5,800 kg to the direct Europa trip; SLS Block 1 can', () => {
    const c3 = missionDvFormula.compute({
      destination: 'europa',
      type: 'ORBIT',
      departIso: '2028-12-28',
      tofDays: 1000,
    }).values.c3.value;
    const fh = rocketLift.compute({ rocket: 'falcon-heavy', c3, massKg: 5800 });
    expect(fh.status).toEqual({ ok: false, reasonKey: 'lab.f.rocketlift.err-short' });
    expect(fh.values.liftKg.value).toBeLessThan(3000);
    const sls = rocketLift.compute({ rocket: 'sls-block-1', c3, massKg: 5800 });
    expect(sls.status.ok).toBe(true);
    expect(sls.values.marginKg.value).toBeGreaterThan(0);
  });

  it('a single flown case says nothing above its mass; past a curve nothing is published', () => {
    expect(rocketLift.compute({ rocket: 'atlas-v-541', c3: 9, massKg: 5000 }).status).toEqual({
      ok: false,
      reasonKey: 'lab.f.rocketlift.err-unknown',
    });
    expect(rocketLift.compute({ rocket: 'soyuz-fregat', c3: 40, massKg: 500 }).status).toEqual({
      ok: false,
      reasonKey: 'lab.f.rocketlift.err-beyond',
    });
  });

  it('Reach Europa: the direct trip, then the rocket and the tank both fall short', () => {
    const g = GOALS.get('reach-europa')!;
    expect(g.path.map((s) => s.formulaId)).toEqual([
      'mission-dv',
      'rocket-lift',
      'rocket-lift',
      'tsiolkovsky',
      'delta-v-margin',
    ]);
    // The spacecraft verdict: Clipper's whole tank (Isp 300 s assumed) against the Europa insertion.
    const trip = missionDvFormula.compute({
      destination: 'europa',
      type: 'ORBIT',
      departIso: '2028-12-28',
      tofDays: 1000,
    });
    const tank = (300 * 9.80665 * Math.log(5800 / 3050)) / 1000;
    expect(tank).toBeCloseTo(1.89, 2);
    expect(trip.values.arriveKms.value).toBeGreaterThan(5);
    expect(tank).toBeLessThan(trip.values.arriveKms.value);
  });
});

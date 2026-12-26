import { describe, expect, it, vi } from 'vitest';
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

  it('a small-body flyby has no act yet (it keeps the free return)', () => {
    expect(planArrivalSpec('bennu', 'FLYBY', 300, 400)).toBeNull();
  });

  it('computePlanApply carries it on the mission', () => {
    const d = {
      dvFallback: 0,
      depFallback: 0,
      depLabelFallback: '',
      arrLabelFallback: '',
    } as never;
    expect(computePlanApply('mars', 'ORBIT', 303, 292, d).missionMeta.arrival?.body).toBe('mars');
    expect(computePlanApply('mars', 'LANDING', 303, 150, d).missionMeta.arrival).toBeUndefined();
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

  it('the wall: the SOI row says where the craft falls, the meet row why the moon is there', () => {
    const s = planArrivalSpec('jupiter', 'ORBIT', 1092, 1000, 'europa')!;
    const [soi, meet] = planArrivalEvents(s, 1000);
    expect(soi.note).toContain('Jupiter');
    expect(soi.note).not.toBe(meet.note);
  });

  it("Phobos: Mars's leg, then a rendezvous 20 km above it; a landing is Hayabusa2's touch-and-go", async () => {
    const { arrivalLegs } = await import('./arrival-legs');
    const o = planArrivalSpec('mars', 'ORBIT', 303, 292, 'phobos')!;
    const legs = arrivalLegs(o);
    expect(legs[1].path.kind).toBe('rendezvous');
    expect(legs[1].path.rp - legs[1].radiusKm).toBeCloseTo(20, 6);
    expect(planArrivalSpec('mars', 'LANDING', 303, 292, 'phobos')!.lander?.missionId).toBe(
      'hayabusa2',
    );
  });

  it("Bennu: a rendezvous whose burn is /plan's 'match its speed'; a landing is OSIRIS-REx's", async () => {
    const { arrivalPath } = await import('$lib/physics/transfer/arrival-path');
    const { missionDv } = await import('$lib/physics/transfer/mission-dv');
    const s = planArrivalSpec('bennu', 'ORBIT', 300, 400);
    if (s) {
      const priced = missionDv('bennu', 'ORBIT', 300, 400).burns.find(
        (b) => b.kind === 'rendezvous',
      )!;
      expect(arrivalPath(s.input).dv).toBeCloseTo(priced.dv, 4);
      expect(planArrivalSpec('bennu', 'LANDING', 300, 400)!.lander?.missionId).toBe('osiris-rex');
    }
  });
});

describe('landings through an atmosphere (6d)', () => {
  it('the reference landers carry their own profiles’ entry angle and speed', async () => {
    const fs = await import('node:fs');
    const { REFERENCE_LANDERS } = await import('./arrival-spec');
    for (const l of Object.values(REFERENCE_LANDERS)) {
      const raw = JSON.parse(
        fs.readFileSync(`static/data/descent-profiles/${l.missionId}.json`, 'utf8'),
      );
      expect(raw.entryState.flightPathAngleDeg).toBe(l.entryAngleDeg);
      expect(raw.entryState.velocityMs / 1000).toBeCloseTo(l.flownKms, 4);
    }
  });

  it("a Mars landing on NASA's 2026 dates ends at the entry interface, Curiosity's angle, 5.64 km/s", async () => {
    const { arrivalPath } = await import('$lib/physics/transfer/arrival-path');
    const s = planArrivalSpec('mars', 'LANDING', 303, 292)!;
    expect(s.input.kind).toBe('entry');
    expect(s.lander?.missionId).toBe('curiosity');
    expect(arrivalPath(s.input).entrySpeed).toBeCloseTo(5.64, 2);
  });

  it('no landing faster than any entry flown (/plan refuses those cells too)', async () => {
    const { missionDv } = await import('$lib/physics/transfer/mission-dv');
    // a fast short transfer: /plan's own refusal and the act's agree
    const fast = missionDv('mars', 'LANDING', 303, 150);
    expect(fast.limit).toBe('entry-speed');
    expect(planArrivalSpec('mars', 'LANDING', 303, 150)).toBeNull();
  });

  it("Titan: Saturn's leg, then Huygens' entry", () => {
    const s = planArrivalSpec('saturn', 'LANDING', 1100, 2400, 'titan');
    expect(s?.moon?.id).toBe('titan');
    expect(s?.lander?.missionId).toBe('huygens');
  });
});

describe('airless landings on Chandrayaan-3 as built (6d, decision 11)', () => {
  it("the no-landing table is the descent integrator's verdict at every airless body", async () => {
    const fs = await import('node:fs');
    const { expandDescentProfile } = await import('$lib/physics/descent/descent-profile-registry');
    const { integrateDescent } = await import('$lib/physics/descent/descent-physics');
    const { POWERED_NO_LANDING, poweredDescentStartMs } = await import('./arrival-spec');
    const raw = JSON.parse(
      fs.readFileSync('static/data/descent-profiles/chandrayaan3.json', 'utf8'),
    );
    const bodies = [
      'mercury',
      'io',
      'europa',
      'ganymede',
      'callisto',
      'enceladus',
      'triton',
      'pluto',
      'ceres',
      'vesta',
      'psyche',
    ] as const;
    for (const body of bodies) {
      const s = integrateDescent(
        expandDescentProfile({
          ...raw,
          body,
          entryState: { ...raw.entryState, velocityMs: poweredDescentStartMs(body) },
        }),
      );
      expect(s.touchdownSuccess, body).toBe(!(body in POWERED_NO_LANDING));
    }
  });

  it('Europa: a moon trip ending in orbit, then Chandrayaan-3; Mercury: captured, no landing', () => {
    const eu = planArrivalSpec('jupiter', 'LANDING', 1092, 1000, 'europa')!;
    expect(eu.lander?.kind).toBe('powered');
    expect(eu.lander?.noLanding).toBeUndefined();
    const me = planArrivalSpec('mercury', 'LANDING', 300, 150);
    if (me) {
      expect(me.input.kind).toBe('capture');
      expect(me.lander?.noLanding).toBe('thrust');
    }
    expect(planArrivalSpec('jupiter', 'LANDING', 1092, 1000, 'ganymede')?.lander?.noLanding).toBe(
      'propellant',
    );
  });
});

describe('when /fly could not load the JPL Horizons orbits', () => {
  it('a body on them gets no act instead of throwing; the planets still do', async () => {
    const ho = await import('$lib/physics/ephemeris/horizons-orbits');
    const spy = vi.spyOn(ho, 'horizonsOrbitsLoaded').mockReturnValue(false);
    try {
      expect(planArrivalSpec('bennu', 'ORBIT', 1368, 367)).toBeNull();
      expect(planArrivalSpec('mars', 'ORBIT', 303, 292)?.body).toBe('mars');
    } finally {
      spy.mockRestore();
    }
  });
});

describe("a small body's station follows its catalog mission (decision 5)", () => {
  it("Bennu: about where OSIRIS-REx first orbited (1.75 km from the centre); Phobos: Hayabusa2's 20 km", async () => {
    const { rendezvousInput } = await import('./arrival-spec');
    expect(rendezvousInput('bennu', 0.5).rp).toBeCloseTo(1.75, 6);
    const { R_BODY_M } = await import('$lib/physics/descent/descent-physics-constants');
    expect(rendezvousInput('phobos', 0.5).rp! - R_BODY_M.phobos / 1000).toBeCloseTo(20, 6);
  });
});

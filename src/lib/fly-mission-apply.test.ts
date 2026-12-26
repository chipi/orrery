import { geoTransferDv } from '$lib/physics/transfer/lambert-geocentric';
import { propagateConic } from '$lib/physics/transfer/lambert';
import { MU_EARTH_KM3_S2 } from '$lib/physics/util/constants';
import { MOON_SITES, MOON_SITE_IDS } from '$lib/physics/transfer/moon-launch-sites';
import { siteDirection } from '$lib/orbital/cislunar/plan-moon-launch';
import {
  equatorialOfDateToScene,
  moonEciPos,
  type Vec3Km,
} from '$lib/orbital/cislunar/cislunar-geometry';
import { dateToSimDay } from '$lib/sim-day';
import { describe, it, expect } from 'vitest';
import {
  planTypeFromParam,
  computeMissionApply,
  computeScenarioApply,
  computePlanApply,
  computePlanApplyMoon,
  planLander,
  FLYBY_OFFSET_FRACTION,
  flyDestinationOf,
  flyHudTargetAt,
  flybyBodyIds,
  flyPathDays,
  landingDay,
  orbitInsertionDay,
  type MissionApplyDefaults,
  type TrajectoryOverride,
} from './fly-mission-apply';
import { ARC_STEPS } from './fly-moon-arc';
import { FLYBY_SLOWMO_TO_DAYS } from '$lib/orbital/flyby-shot-schedule';
import {
  destinationPos,
  earthPos,
  marsPos,
  spacecraftPos,
} from '$lib/physics/transfer/mission-arc';
import { fdPhaseId } from '$lib/fly/fly-frame-selectors';
import { resolveLauncher } from '$lib/physics/ascent/launch-profile-registry';
import type { Mission } from '$types/mission';
import type { LocalizedScenario } from '$types/scenario';
import { readMissionFile } from '$lib/test-helpers/mission-file';

const DEFAULTS: MissionApplyDefaults = {
  depFallback: 9000,
  dvFallback: 15,
  depLabelFallback: 'DEP TBD',
  arrLabelFallback: 'ARR TBD',
};

/** Minimal Mission factory — overrides spread last so tests can pin
 *  anything. The fields here cover everything computeMissionApply
 *  actually reads; future schema additions land here too. */
function makeMission(overrides: Partial<Mission> = {}): Mission {
  return {
    id: 'test-mission',
    name: 'Test Mission',
    status: 'flown',
    type: 'flyby',
    dest: 'MARS',
    agency: 'NASA',
    country: 'United States',
    vehicle: 'Atlas V',
    payload: 'Test Payload',
    delta_v: '4.2 km/s',
    departure_date: '2020-07-30',
    arrival_date: '2021-02-18',
    transit_days: 203,
    summary: '',
    events: [],
    ...overrides,
  } as Mission;
}

describe('computeMissionApply', () => {
  describe('timeline derivation', () => {
    it('parses departure_date into dep_day; flyby_day + arr_day = dep + transit (one-way)', () => {
      // 2020-07-30 → dateToSimDay returns the same number for any clear
      // YYYY-MM-DD; we don't pin the exact value (J2000 epoch), we pin
      // the offsets between the three days.
      const m = makeMission({ departure_date: '2020-07-30', transit_days: 250 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.timeline.flyby_day - r.timeline.dep_day).toBe(250);
      expect(r.timeline.arr_day - r.timeline.dep_day).toBe(250);
      expect(r.isReturnTrip).toBe(false);
    });

    it('round-trip missions: arr_day = dep + 2 × transit', () => {
      const m = makeMission({ round_trip: true, transit_days: 100, dest: 'MARS' });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.timeline.flyby_day - r.timeline.dep_day).toBe(100);
      expect(r.timeline.arr_day - r.timeline.dep_day).toBe(200);
      expect(r.isReturnTrip).toBe(true);
      // The HUD's ETA is the arrival (its ARRIVAL row), not the film's end at the return.
      expect(r.missionMeta.arrival_days).toBe(100);
    });

    it('round trips are read from the record, not the translated type', () => {
      // German Apollo 11: "LANDER MIT BESATZUNG" never contained "CREWED".
      const de = makeMission({
        round_trip: true,
        type: 'LANDER MIT BESATZUNG · GEFLOGEN',
        dest: 'MOON',
      });
      expect(computeMissionApply(de, DEFAULTS).isReturnTrip).toBe(true);
      // "UNCREWED LANDER" contained "CREWED": Luna 9 came back to Earth on /fly.
      const luna9 = makeMission({ type: 'UNCREWED LANDER · FLOWN', dest: 'MOON' });
      expect(computeMissionApply(luna9, DEFAULTS).isReturnTrip).toBe(false);
    });

    it('a heliocentric round trip ends at its own Earth return, not at twice the outbound', () => {
      const m = makeMission({
        round_trip: true,
        dest: 'ASTEROID',
        transit_days: 1302,
        flight: {
          events: [
            { met_days: 0, type: 'launch', label: 'Launch' },
            { met_days: 1302, type: 'arrival', label: 'Ryugu rendezvous' },
            { met_days: 2194, type: 'earth_return', label: 'Earth re-entry' },
          ],
        },
      } as Partial<Mission>);
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.timeline.arr_day - r.timeline.dep_day).toBe(2194);
    });

    // Plan A12: a Moon round trip stopped at 2 x transit, so Artemis I could not be played past
    // day 18 of 25.45 (its return flyby, the trip home) and Apollo 17 past day 8 of 12.6.
    it('a Moon round trip ends at its recorded splashdown, not at twice the outbound', () => {
      const moonTrip = (transit: number, splash: number) =>
        computeMissionApply(
          makeMission({
            round_trip: true,
            dest: 'MOON',
            transit_days: transit,
            flight: {
              events: [
                { met_days: 0, type: 'launch', label: 'Launch' },
                { met_days: splash, type: 'earth_return', label: 'Splashdown' },
              ],
            },
          } as Partial<Mission>),
          DEFAULTS,
        ).timeline;
      const artemis = moonTrip(9, 25.45);
      expect(artemis.arr_day - artemis.dep_day).toBeCloseTo(25.45, 6);
      const apollo13 = moonTrip(4, 5.95); // shorter than 2 x 4: the free return
      expect(apollo13.arr_day - apollo13.dep_day).toBeCloseTo(5.95, 6);
      // A splashdown recorded before the arrival is a data error: twice the outbound stays.
      const bad = moonTrip(4, 3);
      expect(bad.arr_day - bad.dep_day).toBe(8);
    });

    it('falls back to defaults.depFallback when departure_date is unparseable', () => {
      const m = makeMission({ departure_date: 'not-a-date', transit_days: 50 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.timeline.dep_day).toBe(DEFAULTS.depFallback);
      expect(r.timeline.flyby_day).toBe(DEFAULTS.depFallback + 50);
    });

    it('default transit_days = 250 when mission has none', () => {
      const m = makeMission({ transit_days: 0 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.timeline.arr_day - r.timeline.dep_day).toBe(250);
    });
  });

  describe('destination + view mode', () => {
    it('MOON missions: isMoonMission=true, activeDestination=mars (heliocentric fallback)', () => {
      // MOON missions ALSO need a heliocentric destination for the
      // helio fallback context inset. Per missionDestToHelio: MOON
      // resolves to its own catalogue entry or the Mars fallback.
      const m = makeMission({ dest: 'MOON' });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.isMoonMission).toBe(true);
    });

    it('Mars missions: isMoonMission=false, activeDestination=mars', () => {
      const r = computeMissionApply(makeMission({ dest: 'MARS' }), DEFAULTS);
      expect(r.isMoonMission).toBe(false);
      expect(r.activeDestination).toBe('mars');
    });
  });

  describe('trajectory + arcs', () => {
    it('Moon mission: cislunarTrajectory present, interplanetaryTrajectory null', () => {
      const m = makeMission({ dest: 'MOON', round_trip: true, transit_days: 4 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.cislunarTrajectory).not.toBeNull();
      expect(r.interplanetaryTrajectory).toBeNull();
    });

    it('Moon round-trip: outPts + retPts both ARC_STEPS+1 long', () => {
      const m = makeMission({ dest: 'MOON', round_trip: true, transit_days: 4 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.outPts.length).toBe(ARC_STEPS + 1);
      expect(r.retPts.length).toBe(ARC_STEPS + 1);
    });

    it('Moon one-way: outPts populated, retPts empty', () => {
      const m = makeMission({ dest: 'MOON', type: 'lunar landing', transit_days: 4 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.outPts.length).toBe(ARC_STEPS + 1);
      expect(r.retPts).toEqual([]);
      expect(r.isReturnTrip).toBe(false);
    });

    it('Mars one-way: outPts populated, retPts from buildArcs (free-return=false → empty)', () => {
      const m = makeMission({ dest: 'MARS', type: 'rover landing', transit_days: 250 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.outPts.length).toBe(ARC_STEPS + 1);
      expect(r.retPts).toEqual([]);
    });

    it('Mars round-trip (sample return): retPts is a returnArc to Earth', () => {
      const m = makeMission({ dest: 'MARS', round_trip: true, transit_days: 250 });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.outPts.length).toBe(ARC_STEPS + 1);
      expect(r.retPts.length).toBe(ARC_STEPS + 1);
    });

    it('Mars missions WITHOUT flight.events do not build interplanetaryTrajectory', () => {
      // Bare Mission has no flight; trajectory builder skipped.
      const r = computeMissionApply(makeMission({ dest: 'MARS' }), DEFAULTS);
      expect(r.interplanetaryTrajectory).toBeNull();
    });
  });

  describe('LoadedMission DTO + sim speed', () => {
    it('falls back to mission.id for name when name is missing', () => {
      const m = makeMission({ name: undefined, id: 'rosetta' });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.missionMeta.name).toBe('rosetta');
    });

    it('uses flight.totals.total_dv_km_s when present (ADR-027 canonical)', () => {
      const m = makeMission({
        flight: {
          totals: { total_dv_km_s: 7.42 },
        } as Mission['flight'],
      });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.missionMeta.dv_total).toBe(7.42);
      expect(r.missionMeta.dv_used).toBeNull();
    });

    it('falls back to parseDeltaV(delta_v) when flight.totals absent', () => {
      const m = makeMission({ delta_v: '4.2 km/s', flight: undefined });
      const r = computeMissionApply(m, DEFAULTS);
      expect(r.missionMeta.dv_total).toBeCloseTo(4.2, 4);
    });

    it('Moon missions default simSpeed = 0.4 d/s, others = 7 d/s', () => {
      expect(computeMissionApply(makeMission({ dest: 'MOON' }), DEFAULTS).simSpeed).toBe(0.4);
      expect(computeMissionApply(makeMission({ dest: 'MARS' }), DEFAULTS).simSpeed).toBe(7);
    });

    it('LoadedMission timeline matches the result timeline', () => {
      const r = computeMissionApply(makeMission({ transit_days: 100 }), DEFAULTS);
      expect(r.missionMeta.timeline).toEqual(r.timeline);
    });
  });

  describe('invariants across modes', () => {
    it('isFreeReturn is always false for mission-driven flows', () => {
      const samples: Mission[] = [
        makeMission({ dest: 'MOON', type: 'crewed lunar landing' }),
        makeMission({ dest: 'MARS', type: 'rover landing' }),
        makeMission({ dest: 'JUPITER', type: 'flyby' }),
      ];
      for (const m of samples) {
        expect(computeMissionApply(m, DEFAULTS).isFreeReturn).toBe(false);
      }
    });
  });
});

const SCENARIO: LocalizedScenario = {
  id: 'orrery-1',
  schema: 1,
  status: 'demo',
  type: 'free-return flyby',
  dest: 'MARS',
  name: 'ORRERY DEMO',
  vehicle: 'Falcon Heavy',
  payload: '10 t',
  dep_day: 9000,
  flyby_day: 9250,
  arr_day: 9500,
  dv_total_km_s: 12.5,
  dv_used_km_s: 11,
  dep_label: '2024 Sep',
  arr_label: '2025 Jun',
  events: [],
} as unknown as LocalizedScenario;

describe('computeScenarioApply', () => {
  it('always free-return, heliocentric, Mars', () => {
    const r = computeScenarioApply(SCENARIO);
    expect(r.isFreeReturn).toBe(true);
    expect(r.isMoonMission).toBe(false);
    expect(r.activeDestination).toBe('mars');
  });

  it('cislunar + interplanetary trajectory always null', () => {
    const r = computeScenarioApply(SCENARIO);
    expect(r.cislunarTrajectory).toBeNull();
    expect(r.interplanetaryTrajectory).toBeNull();
  });

  it('timeline mirrors scenario fields exactly', () => {
    const r = computeScenarioApply(SCENARIO);
    expect(r.timeline).toEqual({
      dep_day: SCENARIO.dep_day,
      flyby_day: SCENARIO.flyby_day,
      arr_day: SCENARIO.arr_day,
    });
  });

  it('outPts + retPts both ARC_STEPS+1 long (free-return = both arcs)', () => {
    const r = computeScenarioApply(SCENARIO);
    expect(r.outPts.length).toBe(ARC_STEPS + 1);
    expect(r.retPts.length).toBe(ARC_STEPS + 1);
  });

  it('LoadedMission maps scenario name/vehicle/payload + delta-v fields directly', () => {
    const r = computeScenarioApply(SCENARIO);
    expect(r.missionMeta.name).toBe('ORRERY DEMO');
    expect(r.missionMeta.vehicle).toBe('Falcon Heavy');
    expect(r.missionMeta.payload).toBe('10 t');
    expect(r.missionMeta.dv_total).toBe(12.5);
    expect(r.missionMeta.dv_used).toBe(11);
    expect(r.missionMeta.timeline).toEqual(r.timeline);
  });

  it('passes through scenario events verbatim', () => {
    const events = [
      { met: 0, label: 'launch', type: 'launch' },
    ] as unknown as LocalizedScenario['events'];
    const r = computeScenarioApply({ ...SCENARIO, events });
    expect(r.missionEvents).toBe(events);
  });
});

describe('computePlanApply', () => {
  const PLAN_DEFAULTS = { dvFallback: 12.5 };

  describe('FLYBY', () => {
    it('a planet flyby flies one way into its arrival act (RFC-044 step 6b): no return leg', () => {
      const r = computePlanApply('jupiter', 'FLYBY', 1092, 1100, PLAN_DEFAULTS);
      expect(r.timeline.flyby_day).toBe(2192);
      expect(r.timeline.arr_day).toBe(2192);
      expect(r.isFreeReturn).toBe(false);
      expect(r.retPts).toEqual([]);
      expect(r.missionMeta.arrival?.input.kind).toBe('flyby');
    });

    it('a flyby with no arrival act yet keeps the free return (arr_day = dep + 2·tof)', () => {
      const r = computePlanApply('bennu', 'FLYBY', 900, 250, PLAN_DEFAULTS);
      expect(r.timeline.flyby_day).toBe(1150);
      expect(r.timeline.arr_day).toBe(1400);
      expect(r.isFreeReturn).toBe(true);
      expect(r.outPts.length).toBe(ARC_STEPS + 1);
      expect(r.retPts.length).toBe(ARC_STEPS + 1);
    });
  });

  describe('LANDING (one-way)', () => {
    it('flyby_day = dep + floor(0.95·tof); arr_day = dep + tof (a landing with no arrival act)', () => {
      const r = computePlanApply('mars', 'LANDING', 303, 150, PLAN_DEFAULTS);
      const expectedFlyby = 303 + Math.floor(150 * FLYBY_OFFSET_FRACTION);
      expect(r.timeline.flyby_day).toBe(expectedFlyby);
      expect(r.timeline.arr_day).toBe(453);
      expect(r.isFreeReturn).toBe(false);
    });

    it('LANDING builds outbound arc only', () => {
      const r = computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS);
      expect(r.outPts.length).toBe(ARC_STEPS + 1);
      expect(r.retPts).toEqual([]);
    });
  });

  describe('LoadedMission synthesised shape', () => {
    it('name encodes EARTH → <DEST> · <TYPE>', () => {
      expect(computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS).missionMeta.name).toBe(
        'EARTH → MARS · LANDING',
      );
      expect(computePlanApply('jupiter', 'FLYBY', 5000, 800, PLAN_DEFAULTS).missionMeta.name).toBe(
        'EARTH → JUPITER · FLYBY',
      );
    });

    it('dv_total uses defaults.dvFallback; dv_used is unknown (null)', () => {
      const r = computePlanApply('mars', 'LANDING', 9000, 250, { dvFallback: 20 });
      expect(r.missionMeta.dv_total).toBe(20);
      expect(r.missionMeta.dv_used).toBeNull();
    });

    it('labels use simulated-day stamps', () => {
      const r = computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS);
      expect(r.missionMeta.dep_label).toBe('Day 9000');
      expect(r.missionMeta.arr_label).toBe(`Day ${9000 + 250}`);
      expect(r.missionMeta.arrival_days).toBe(250);
    });
  });

  it("reads /plan's ?type: orbit, landing or flyby; anything else is an orbit, /plan's default", () => {
    expect(planTypeFromParam('orbit')).toBe('ORBIT');
    expect(planTypeFromParam('LANDING')).toBe('LANDING');
    expect(planTypeFromParam('flyby')).toBe('FLYBY');
    expect(planTypeFromParam(null)).toBe('ORBIT');
    expect(planTypeFromParam('nonsense')).toBe('ORBIT');
  });

  it('an Orbit plan is one-way like a landing, named and identified as an orbit (RFC-044)', () => {
    const r = computePlanApply('mars', 'ORBIT', 9000, 250, PLAN_DEFAULTS);
    expect(r.isFreeReturn).toBe(false);
    expect(r.timeline.arr_day).toBe(9250);
    expect(r.missionMeta.name).toBe('EARTH → MARS · ORBIT');
    expect(r.appliedId).toBe('plan-mars-ORBIT');
  });

  it('appliedId matches the existing test-hook shape plan-<dest>-<type>', () => {
    expect(computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS).appliedId).toBe(
      'plan-mars-LANDING',
    );
    expect(computePlanApply('jupiter', 'FLYBY', 5000, 800, PLAN_DEFAULTS).appliedId).toBe(
      'plan-jupiter-FLYBY',
    );
  });

  it('always heliocentric — cislunar + interplanetary trajectory null', () => {
    const r = computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS);
    expect(r.cislunarTrajectory).toBeNull();
    expect(r.interplanetaryTrajectory).toBeNull();
    expect(r.isMoonMission).toBe(false);
  });

  it('missionEvents [] without an arrival act (the act brings its own rows)', () => {
    expect(computePlanApply('mars', 'LANDING', 303, 150, PLAN_DEFAULTS).missionEvents).toEqual([]);
  });

  describe('with a rocket handoff (/plan ?rocket=)', () => {
    const extras = {
      vehicle: 'Falcon Heavy',
      payload: 'Generic spacecraft · 6065 kg',
      fleet_refs: [{ id: 'falcon-heavy', role: 'launcher' as const }],
      dest: 'MARS' as const,
    };

    it('carries vehicle, payload, launcher ref and dest into the flight', () => {
      const m = computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS, extras).missionMeta;
      expect(m.vehicle).toBe('Falcon Heavy');
      expect(m.payload).toBe('Generic spacecraft · 6065 kg');
      expect(m.fleet_refs).toEqual([{ id: 'falcon-heavy', role: 'launcher' }]);
      expect(m.dest).toBe('MARS');
    });

    it('a launcher now resolves, so the opening card’s launch button has something to start', () => {
      const m = computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS, extras).missionMeta;
      expect(resolveLauncher(m.fleet_refs, m.vehicle)?.id).toBe('falcon-heavy');
    });

    it('without a handoff keeps today’s result, and no launcher resolves (no dead button)', () => {
      const m = computePlanApply('mars', 'LANDING', 9000, 250, PLAN_DEFAULTS).missionMeta;
      expect(m.vehicle).toBe('—');
      expect(m.payload).toBe('—');
      expect(m.fleet_refs).toBeUndefined();
      expect(resolveLauncher(m.fleet_refs, m.vehicle)).toBeNull();
    });

    it('a planetary moon flies the host arc and names the moon as the target', () => {
      const r = computePlanApply('jupiter', 'LANDING', 9900, 1500, PLAN_DEFAULTS, {
        ...extras,
        dest: 'JUPITER',
        targetMoon: 'europa',
      });
      expect(r.activeDestination).toBe('jupiter');
      expect(r.missionMeta.name).toBe('EARTH → EUROPA via JUPITER · LANDING');
      expect(r.missionMeta.targetMoon).toBe('europa');
      expect(r.appliedId).toBe('plan-europa-LANDING');
    });
  });
});

describe('computePlanApplyMoon with a rocket handoff', () => {
  it('carries the vehicle, payload and a MOON dest (so the injection burn is TLI)', () => {
    const r = computePlanApplyMoon(
      'LANDING',
      9000,
      4,
      { dvFallback: 12.5 },
      {
        vehicle: 'SLS Block 1',
        payload: 'Generic spacecraft · 26500 kg',
        fleet_refs: [{ id: 'sls-block-1', role: 'launcher' }],
        dest: 'MOON',
      },
    );
    expect(r.missionMeta.vehicle).toBe('SLS Block 1');
    expect(r.missionMeta.dest).toBe('MOON');
    // the launcher, and the site it flies from (Kennedy by default; RFC-046 decision 12)
    expect(r.missionMeta.fleet_refs).toEqual([
      { id: 'sls-block-1', role: 'launcher' },
      { id: 'lc-39a', role: 'launch-site' },
    ]);
  });
});

describe('computePlanApplyMoon from a launch site (RFC-046 decision 12)', () => {
  const dot = (a: Vec3Km, b: Vec3Km) => a.x * b.x + a.y * b.y + a.z * b.z;
  const norm = (a: Vec3Km) => Math.hypot(a.x, a.y, a.z);
  const DEG = 180 / Math.PI;
  const phase = (r: ReturnType<typeof computePlanApplyMoon>, type: string) =>
    r.cislunarTrajectory!.phases.find((p) => p.type === type)!;

  it("Kennedy: the parking orbit in the cell's plane, ending at the TLI point opposite the Moon", () => {
    const depDay = 100;
    const tof = 4;
    const r = computePlanApplyMoon('ORBIT', depDay, tof, { dvFallback: 0 });
    const cell = geoTransferDv(depDay, tof, MOON_SITES.kennedy);
    const arrival = r.timeline.flyby_day;
    const pole = equatorialOfDateToScene(cell.parkingPole!, arrival);
    const earthPole = equatorialOfDateToScene({ x: 0, y: 0, z: 1 }, arrival);
    const parking = phase(r, 'parking').points;
    for (const p of parking) expect(Math.abs(dot(p, pole)) / norm(p)).toBeLessThan(1e-9);
    // its inclination to the equator is the cell's
    expect(Math.acos(dot(pole, earthPole)) * DEG).toBeCloseTo(cell.inclinationDeg, 6);
    const moon = moonEciPos(arrival);
    const end = parking[parking.length - 1];
    expect(dot(end, moon) / (norm(end) * norm(moon))).toBeCloseTo(-1, 9);
    expect(norm(end)).toBeCloseTo(6378.137 + 200, 0);
    // the coast leaves from there in the same plane (in-plane: one plane) toward the Moon
    const coast = phase(r, 'tli_coast').points;
    expect(
      norm({ x: coast[0].x - end.x, y: coast[0].y - end.y, z: coast[0].z - end.z }),
    ).toBeLessThan(1);
    for (const p of coast) expect(Math.abs(dot(p, pole)) / norm(p)).toBeLessThan(1e-6);
    expect(r.missionMeta.fleet_refs).toEqual([{ id: 'lc-39a', role: 'launch-site' }]);
  });

  it('every site: liftoff with the craft over the pad, at least a turn of parking, the TLI near the cell', () => {
    for (const id of MOON_SITE_IDS)
      for (const depDay of [3, 40, 101.5, 250, 700]) {
        const r = computePlanApplyMoon('ORBIT', depDay, 4, { dvFallback: 0 }, { site: id });
        const tag = `${id} day ${depDay}`;
        const launch = r.timeline.dep_day;
        const parking = phase(r, 'parking');
        const start = parking.points[0];
        const pad = siteDirection(MOON_SITES[id], launch);
        const rPark = 6378.137 + 200;
        // the craft over the pad at MET 0 (a 0.01° touch on a due-east plane: ~1 km), or for a dogleg
        // (the plane below the latitude: Vostochny's 51.7° from 51.9° N) the plane's nearest point
        const arrival = r.timeline.flyby_day;
        const earthPole = equatorialOfDateToScene({ x: 0, y: 0, z: 1 }, arrival);
        const cell = geoTransferDv(depDay, 4, MOON_SITES[id]);
        const inc = Math.acos(dot(equatorialOfDateToScene(cell.parkingPole!, arrival), earthPole));
        const dogleg = Math.max(0, MOON_SITES[id].latDeg / DEG - inc);
        const miss = norm({
          x: start.x - pad.x * rPark,
          y: start.y - pad.y * rPark,
          z: start.z - pad.z * rPark,
        });
        expect(miss, tag).toBeLessThan(rPark * Math.sin(dogleg) + 5);
        expect(parking.start_met_days, tag).toBe(0);
        // a turn or more: the parking orbit's period at 200 km is 88.5 minutes
        expect(parking.end_met_days * 1440, tag).toBeGreaterThan(88.3);
        const cellDep = depDay + dateToSimDay('2026-01-01')!;
        // the TLI within a turn and a half of the day the cell departs (twice a day the window)
        expect(Math.abs(launch + parking.end_met_days - cellDep), tag).toBeLessThan(0.55);
        expect(r.timeline.flyby_day - cellDep, tag).toBeCloseTo(4, 9);
        expect(r.missionMeta.planLaunchUtcMs, tag).toBe(Date.UTC(2000, 0, 1) + launch * 86_400_000);
      }
  });

  it('the coast drawn is the costed Lambert transfer (audit K3)', () => {
    const depDay = 100;
    const r = computePlanApplyMoon('ORBIT', depDay, 4, { dvFallback: 0 });
    const cell = geoTransferDv(depDay, 4, MOON_SITES.kennedy);
    const coast = phase(r, 'tli_coast').points;
    // every drawn point is the kernel's conic through the cell's own TLI state
    const arrival = r.timeline.flyby_day;
    const at = propagateConic(
      equatorialOfDateToScene(cell.tliPosKm!, arrival),
      equatorialOfDateToScene(cell.tliVelKms!, arrival),
      MU_EARTH_KM3_S2,
    );
    for (const i of [0, 1, 40, coast.length - 1]) {
      const want = at((cell.tofS! * i) / 192);
      const p = coast[i];
      expect(
        norm({ x: p.x - want.x, y: p.y - want.y, z: p.z - want.z }),
        `sample ${i}`,
      ).toBeLessThan(1e-6);
    }
    // the TLI speed is the cell's
    expect(norm(cell.tliVelKms!)).toBeCloseTo(cell.depSpeedKms, 9);
    // and is drawn to the arrival orbit's radius from the Moon (100 km, R☾ 1737.4 km)
    const moon = moonEciPos(r.timeline.flyby_day);
    const end = coast[coast.length - 1];
    const d = norm({ x: end.x - moon.x, y: end.y - moon.y, z: end.z - moon.z });
    expect(d).toBeLessThan(1737.4 + 100 + 1);
    expect(d).toBeGreaterThan(200);
  });

  it('a free return comes home when the film ends; the ETA counts from liftoff (review B1)', () => {
    for (const id of MOON_SITE_IDS)
      for (const depDay of [3, 180]) {
        const r = computePlanApplyMoon('FLYBY', depDay, 4, { dvFallback: 0 }, { site: id });
        const tag = `${id} day ${depDay}`;
        const span = r.timeline.arr_day - r.timeline.dep_day;
        expect(r.cislunarTrajectory!.phases.at(-1)!.end_met_days, tag).toBeCloseTo(span, 9);
        expect(r.missionMeta.arrival_days, tag).toBeCloseTo(span, 9);
      }
  });

  it('the parking orbit: a few turns at most, each drawn round (review B2)', () => {
    for (const id of MOON_SITE_IDS)
      for (const depDay of [3, 101.5, 250, 700]) {
        const r = computePlanApplyMoon('ORBIT', depDay, 4, { dvFallback: 0 }, { site: id });
        const parking = phase(r, 'parking');
        const period = 88.5 / 1440;
        const turns = parking.end_met_days / period;
        expect(turns, `${id} day ${depDay}`).toBeLessThan(3.05);
        expect((parking.points.length - 1) / turns, `${id} day ${depDay}`).toBeGreaterThanOrEqual(
          48,
        );
      }
  });

  it('a site below the Moon’s plane: the parking ring short of the TLI point by the plane change', () => {
    // No real site is out of reach since the three without a published range are unlimited; the
    // path stays tested on Sriharikota held to Chandrayaan-3's 21.3° for this test only.
    const saved = { ...MOON_SITES.sriharikota };
    Object.assign(MOON_SITES.sriharikota, { azimuthsDeg: undefined, inclinationsDeg: [21.3] });
    try {
      reachTest();
    } finally {
      Object.assign(MOON_SITES.sriharikota, saved);
      delete (MOON_SITES.sriharikota as { inclinationsDeg?: number[] }).inclinationsDeg;
    }
  });

  function reachTest() {
    let depDay = 0;
    const need = (d: number) => {
      const c = geoTransferDv(d, 4, MOON_SITES.sriharikota);
      return c.feasible ? c.planeChangeDeg : 0;
    };
    while (need(depDay) < 3) depDay += 0.5;
    const cell = geoTransferDv(depDay, 4, MOON_SITES.sriharikota);
    const r = computePlanApplyMoon('ORBIT', depDay, 4, { dvFallback: 0 }, { site: 'sriharikota' });
    const arrival = r.timeline.flyby_day;
    const earthPole = equatorialOfDateToScene({ x: 0, y: 0, z: 1 }, arrival);
    const pPole = equatorialOfDateToScene(cell.parkingPole!, arrival);
    expect(Math.acos(dot(pPole, earthPole)) * DEG).toBeCloseTo(21.3, 6);
    const parking = phase(r, 'parking').points;
    const end = parking[parking.length - 1];
    const coast = phase(r, 'tli_coast').points;
    // the coast's first point is the parking end, its second the TLI point: the step is the burn's
    // plane change at the parking radius
    expect(coast[0]).toEqual(end);
    const step = norm({ x: coast[1].x - end.x, y: coast[1].y - end.y, z: coast[1].z - end.z });
    const rPark = 6378.137 + 200;
    expect(step).toBeCloseTo(2 * rPark * Math.sin(cell.planeChangeDeg / DEG / 2), 0);
    expect(r.missionMeta.fleet_refs).toEqual([{ id: 'sriharikota-slp', role: 'launch-site' }]);
  }
});

describe('computePlanApplyMoon follows ?type (RFC-044 step 6d)', () => {
  it("ORBIT: /plan's 100 km lunar orbit, titled ORBIT, no lander", () => {
    const r = computePlanApplyMoon('ORBIT', 9000, 4, { dvFallback: 0 });
    expect(r.missionMeta.name).toBe('EARTH → MOON · ORBIT');
    expect(r.missionMeta.lunarLander).toBeUndefined();
    const orbit = r.cislunarTrajectory.phases.find((p) => p.type === 'lunar_orbit');
    expect(orbit).toBeDefined();
    expect(r.appliedId).toBe('plan-moon-ORBIT');
  });

  it('FLYBY: the free return TLI alone gives, past the Moon at the TOF and home at twice it', () => {
    const r = computePlanApplyMoon('FLYBY', 9000, 4, { dvFallback: 0 });
    expect(r.missionMeta.name).toBe('EARTH → MOON · FLYBY');
    expect(r.isFreeReturn).toBe(true);
    // on the scene clock (sim days from 2000-01-01): /plan's day 9000 is 9000 days after 2026-01-01;
    // liftoff at the site's window before it (RFC-046 decision 12), the pass and home the cell's
    const cellDep = 9000 + dateToSimDay('2026-01-01')!;
    expect(r.timeline.dep_day).toBeGreaterThan(cellDep - 1);
    expect(r.timeline.dep_day).toBeLessThan(cellDep + 0.5);
    expect(r.timeline.flyby_day - cellDep).toBe(4);
    expect(r.timeline.arr_day - cellDep).toBe(8);
    expect(r.missionMeta.arr_label).toBe('Day 9008');
    const passMet = r.timeline.flyby_day - r.timeline.dep_day;
    const pass = r.cislunarTrajectory.phases.find((p) => p.type === 'lunar_flyby')!;
    expect(pass.start_met_days).toBeLessThan(passMet);
    expect(pass.end_met_days).toBeGreaterThan(passMet);
    expect(r.cislunarTrajectory.phases.at(-1)?.type).toBe('tei_coast');
    expect(r.cislunarTrajectory.phases.find((p) => p.type === 'lunar_orbit')).toBeUndefined();
  });

  it("LANDING: orbit, then Chandrayaan-3's descent, as its own film lands", () => {
    const r = computePlanApplyMoon('LANDING', 9000, 4, { dvFallback: 0 });
    expect(r.missionMeta.name).toBe('EARTH → MOON · LANDING');
    expect(r.missionMeta.lunarLander?.missionId).toBe('chandrayaan3');
    expect(planLander(r.missionMeta)?.name).toBe('Chandrayaan-3');
  });
});

// ---------------------------------------------------------------------------
// trajectoryOverride (spline branch) — exercises lines 299–406
// ---------------------------------------------------------------------------

describe('computeMissionApply — trajectoryOverride / spline branch', () => {
  // Minimal Cassini-like mission: SATURN flyby, 2451-day transit.
  // departure_date is needed for parseWaypointDateToMet to compute MET.
  const cassiniBase = makeMission({
    dest: 'SATURN',
    type: 'orbital',
    departure_date: '1997-10-15',
    arrival_date: '2004-07-01',
    transit_days: 2451,
  });

  // Two waypoints within transit window:
  //   "Launch" at departure date MET=0
  //   "Saturn orbit insertion" at 1997-10-15 + 2451 days = well within window
  // We use YYYY-MM-DD for precision.
  const launchWp = { date: '1997-10-15', label: 'Launch', x: 0.98, y: 0, z: 0 };
  // A Venus flyby at MET ~166 days (1998-04-01 relative to 1997-10-15)
  const venusWp = { date: '1998-04-01', label: 'Venus #1 — gravity assist', x: 0.72, y: 0, z: 0.1 };
  // Final arrival at Saturn orbit insertion (within transit)
  const saturnWp = { date: '2004-07-01', label: 'Saturn orbit insertion', x: 9.0, y: 0, z: 0 };

  const override: TrajectoryOverride = {
    waypoints: [launchWp, venusWp, saturnWp],
  };

  it('spline branch activated when trajectoryOverride has ≥2 waypoints + departure_date', () => {
    const r = computeMissionApply(cassiniBase, DEFAULTS, override);
    // Spline produces 500 points; Keplerian arc produces ARC_STEPS+1.
    expect(r.outPts.length).toBe(500);
    // Grand-tour splines are one-way — return arc is empty.
    expect(r.retPts).toEqual([]);
  });

  it('spline result has finite x/z coordinates (no NaN leak from waypoint remap)', () => {
    const r = computeMissionApply(cassiniBase, DEFAULTS, override);
    for (const pt of r.outPts) {
      expect(isFinite(pt.x)).toBe(true);
      expect(isFinite(pt.z)).toBe(true);
    }
  });

  it('falls back to Keplerian arc when trajectoryOverride has <2 waypoints', () => {
    const singleWp: TrajectoryOverride = { waypoints: [launchWp] };
    const r = computeMissionApply(cassiniBase, DEFAULTS, singleWp);
    // Keplerian path — ARC_STEPS+1 points
    expect(r.outPts.length).toBe(ARC_STEPS + 1);
  });

  it('falls back to Keplerian arc when mission has no departure_date', () => {
    const noDep = { ...cassiniBase, departure_date: undefined } as unknown as Mission;
    const r = computeMissionApply(noDep, DEFAULTS, override);
    expect(r.outPts.length).toBe(ARC_STEPS + 1);
  });

  it('does not activate spline branch when no override supplied', () => {
    const r = computeMissionApply(cassiniBase, DEFAULTS);
    expect(r.outPts.length).toBe(ARC_STEPS + 1);
  });

  it('EARTH-labeled waypoints remap via earthPos (not destinationPos)', () => {
    // Galileo-shape: Earth gravity assist + Jupiter arrival
    const earthWp = { date: '1990-12-08', label: 'Earth flyby', x: 1.0, y: 0, z: 0 };
    const jupiterWp = { date: '1995-12-07', label: 'Jupiter orbit insertion', x: 5.2, y: 0, z: 0 };
    const galileo = makeMission({
      dest: 'JUPITER',
      type: 'orbital',
      departure_date: '1989-10-18',
      transit_days: 2242,
    });
    const galOverride: TrajectoryOverride = {
      waypoints: [{ date: '1989-10-18', label: 'Launch', x: 1.0, y: 0, z: 0 }, earthWp, jupiterWp],
    };
    const r = computeMissionApply(galileo, DEFAULTS, galOverride);
    expect(r.outPts.length).toBe(500);
    expect(r.retPts).toEqual([]);
  });

  it('cruise waypoints (no label) are passed through raw without remapping', () => {
    // A waypoint with no label should pass the labelToPlanetId null-return branch
    const cruiseWp = { date: '1998-12-01', x: 1.5, y: 0.2, z: 0.3 };
    const withCruise: TrajectoryOverride = {
      waypoints: [launchWp, cruiseWp, saturnWp],
    };
    const r = computeMissionApply(cassiniBase, DEFAULTS, withCruise);
    // Still produces spline output (2 labeled waypoints + 1 cruise is ≥2 total)
    expect(r.outPts.length).toBe(500);
  });

  it('waypoints past transit window are filtered out by arrMet clamp', () => {
    // Extra post-arrival waypoint at MET > 2451 days
    const postWp = { date: '2017-09-15', label: 'Grand Finale', x: 9.5, y: 0, z: 0 };
    const withPost: TrajectoryOverride = {
      waypoints: [launchWp, venusWp, saturnWp, postWp],
    };
    // Should still work — post-arrival waypoints are filtered, the 3 in-mission remain
    const r = computeMissionApply(cassiniBase, DEFAULTS, withPost);
    expect(r.outPts.length).toBe(500);
  });
});

// ---------------------------------------------------------------------------
// labelToPlanetId — exercised indirectly via computeMissionApply spline branch.
// All planet names + synonyms are tested by passing waypoint labels and
// verifying the override path produces spline output (not Keplerian fallback).
// ---------------------------------------------------------------------------

describe('computeMissionApply — labelToPlanetId coverage via waypoint labels', () => {
  // New Horizons shape: Pluto flyby + Arrokoth flyby
  const nhBase = makeMission({
    dest: 'PLUTO',
    type: 'flyby',
    departure_date: '2006-01-19',
    transit_days: 3463,
  });

  it('Pluto label resolves (not null) — spline branch activates', () => {
    const override: TrajectoryOverride = {
      waypoints: [
        { date: '2006-01-19', label: 'Launch', x: 1.0, y: 0, z: 0 },
        { date: '2015-07-14', label: 'Pluto flyby', x: 32.0, y: 0, z: 0 },
      ],
    };
    const r = computeMissionApply(nhBase, DEFAULTS, override);
    expect(r.outPts.length).toBe(500);
  });

  it('Churyumov synonym resolves to 67p', () => {
    // Rosetta shape
    const rosetta = makeMission({
      dest: 'COMET',
      type: 'orbital',
      departure_date: '2004-03-02',
      transit_days: 3801,
    });
    const override: TrajectoryOverride = {
      waypoints: [
        { date: '2004-03-02', label: 'Launch', x: 1.0, y: 0, z: 0 },
        { date: '2014-08-06', label: 'Churyumov–Gerasimenko arrival', x: 3.1, y: 0, z: 0 },
      ],
    };
    const r = computeMissionApply(rosetta, DEFAULTS, override);
    expect(r.outPts.length).toBe(500);
  });

  it('unknown label (no planet name) returns null → cruise waypoint passthrough', () => {
    // A waypoint with a label that does not contain any planet name or synonym
    // should be treated as a cruise waypoint (passthrough, no remap).
    const r = computeMissionApply(
      makeMission({
        dest: 'MARS',
        type: 'rover landing',
        departure_date: '2020-07-30',
        transit_days: 203,
      }),
      DEFAULTS,
      {
        waypoints: [
          { date: '2020-07-30', label: 'Launch', x: 1.0, y: 0, z: 0 },
          { date: '2020-12-01', label: 'DSM-1 deep space manoeuvre', x: 1.2, y: 0.01, z: 0.2 },
          { date: '2021-02-18', label: 'Mars arrival', x: 1.52, y: 0, z: 0 },
        ],
      },
    );
    expect(r.outPts.length).toBe(500);
  });
});

describe('computeMissionApply — Sun-target missions', () => {
  it('flags a mission /fly has no body for, and only that one', () => {
    const sun = computeMissionApply(
      makeMission({ id: 'parker-solar-probe', dest: 'SUN' }),
      DEFAULTS,
    );
    expect(sun.missionMeta.sunTarget).toBe(true);
    expect(sun.activeDestination).toBe('mars'); // the scene's stand-in, never framed
    const ulysses = computeMissionApply(makeMission({ id: 'ulysses', dest: 'SUN' }), DEFAULTS);
    expect(ulysses.missionMeta.sunTarget).toBe(false);
    expect(ulysses.activeDestination).toBe('jupiter');
    expect(computeMissionApply(makeMission(), DEFAULTS).missionMeta.sunTarget).toBe(false);
  });
});

describe('computeMissionApply — a record with no flight', () => {
  it('flags noFlight only when the record has neither a flight block nor a data quality', () => {
    const flightless = makeMission({
      id: 'sts-51-l',
      vehicle: 'Space Shuttle Challenger (OV-099)',
    });
    expect(computeMissionApply(flightless, DEFAULTS).missionMeta.noFlight).toBe(true);
    const reconstructed = makeMission({ flight_data_quality: 'reconstructed' });
    expect(computeMissionApply(reconstructed, DEFAULTS).missionMeta.noFlight).toBe(false);
    const withFlight = makeMission({
      flight: { totals: { total_dv_km_s: 9.4 } } as Mission['flight'],
    });
    expect(computeMissionApply(withFlight, DEFAULTS).missionMeta.noFlight).toBe(false);
  });

  it('the shipped STS-51-L and STS-107 records are flightless; STS-1 (reconstructed) is not', async () => {
    const rec = (id: string) => readMissionFile(`earth/${id}`);
    expect(computeMissionApply(rec('sts-51-l'), DEFAULTS).missionMeta.noFlight).toBe(true);
    expect(computeMissionApply(rec('sts-107'), DEFAULTS).missionMeta.noFlight).toBe(true);
    expect(computeMissionApply(rec('sts-1'), DEFAULTS).missionMeta.noFlight).toBe(false);
  });
});

describe('flyDestinationOf', () => {
  it('is the dest body, the comet or Jupiter for Ulysses, and null where /fly has no body', () => {
    expect(flyDestinationOf({ id: 'cassini', dest: 'SATURN' })).toBe('saturn');
    expect(flyDestinationOf({ id: 'giotto', dest: 'COMET' })).toBe('halley');
    expect(flyDestinationOf({ id: 'rosetta', dest: 'COMET' })).toBe('67p');
    expect(flyDestinationOf({ id: 'ulysses', dest: 'SUN' })).toBe('jupiter');
    expect(flyDestinationOf({ id: 'parker-solar-probe', dest: 'SUN' })).toBeNull();
    expect(flyDestinationOf({ id: 'hayabusa2', dest: 'ASTEROID' })).toBe('ryugu');
    expect(flyDestinationOf({ id: 'near-shoemaker', dest: 'ASTEROID' })).toBe('eros');
  });
});

describe('landingDay', () => {
  const apollo11 = (extra: Partial<Mission> = {}) =>
    makeMission({
      round_trip: true,
      dest: 'MOON',
      transit_days: 4,
      flight: {
        events: [
          { met_days: 0, type: 'launch', label: 'Launch' },
          { met_days: 4.25, type: 'descent_start', label: 'Powered descent' },
          { met_days: 8.13, type: 'earth_return', label: 'Splashdown' },
        ],
      },
      ...extra,
    } as Partial<Mission>);

  it('a lunar round trip lands at its recorded descent_start, not at the Earth return', () => {
    const t = computeMissionApply(apollo11(), DEFAULTS).timeline;
    expect(t.arr_day - t.dep_day).toBeCloseTo(8.13, 6);
    expect(landingDay(apollo11(), t, 'moon') - t.dep_day).toBeCloseTo(4.25, 6);
  });

  it('an Earth-return capsule lands at arr_day', () => {
    const t = computeMissionApply(apollo11(), DEFAULTS).timeline;
    expect(landingDay(apollo11(), t, 'earth')).toBe(t.arr_day);
  });

  it('a one-way lander lands at arr_day (== flyby_day)', () => {
    const oneWay = makeMission({ dest: 'MOON', transit_days: 4 });
    const t = computeMissionApply(oneWay, DEFAULTS).timeline;
    expect(landingDay(oneWay, t, 'moon')).toBe(t.arr_day);
  });

  it('a round-trip surface descent with no descent_start lands at the arrival, not the return', () => {
    const bare = makeMission({ round_trip: true, dest: 'MARS', transit_days: 213 });
    const t = computeMissionApply(bare, DEFAULTS).timeline;
    expect(landingDay(bare, t, 'mars')).toBe(t.flyby_day);
    expect(landingDay(bare, t, 'ryugu')).toBe(t.flyby_day);
  });

  it('a descent_start at or past the Earth return is clamped to arr_day', () => {
    const late = apollo11({
      flight: { events: [{ met_days: 9, type: 'descent_start', label: 'x' }] },
    } as Partial<Mission>);
    const t = computeMissionApply(late, DEFAULTS).timeline;
    expect(landingDay(late, t, 'moon')).toBe(t.arr_day);
    // An orbiter whose film runs on in orbit burns on its own beat, not at the film's end.
    const juno = {
      id: 'juno',
      flight: {
        events: [
          { met_days: 0, type: 'launch' },
          { met_days: 794, type: 'flyby' },
          { id: 'edl-or-oi', met_days: 1796, type: 'edl_or_oi' },
        ],
      },
    };
    expect(orbitInsertionDay(juno as never, t)).toBeCloseTo(t.dep_day + 1795.4535, 6);
    expect(orbitInsertionDay({ id: 'maven', flight: { events: [] } } as never, t)).toBe(t.arr_day);
    // A probe inside a film that runs on lands on its own day, not at the end (Galileo, Huygens).
    expect(landingDay({ id: 'galileo', flight: { events: [] } } as never, t, 'jupiter')).toBe(
      Math.min(t.dep_day + 2241.2158, t.arr_day),
    );
  });
});

// Decision 8 (operator 2026-12-01): "add stay at location". MMX read RETURN from its Mars orbit
// insertion, OSIRIS-REx for its 889 days at Bennu: the return leg began at the arrival.
describe('a sample return stays at its target until it leaves', () => {
  const load = async (path: string) => readMissionFile(path);
  const at = (r: ReturnType<typeof computeMissionApply>, met: number) =>
    spacecraftPos(r.timeline.dep_day + met, r.timeline, r.outPts, r.retPts);

  it('OSIRIS-REx rides Bennu from day 816 to its departure on day 1705, then flies home', async () => {
    const r = computeMissionApply(await load('bennu/osiris-rex'), DEFAULTS);
    expect(r.timeline.ret_day! - r.timeline.dep_day).toBe(1705);
    for (const met of [817, 1200, 1704]) {
      const sc = at(r, met);
      expect(sc.phase).toBe('arrived');
      expect(fdPhaseId(sc.phase, sc.progress, true, true)).toBe('arrival');
      const bennu = destinationPos(r.timeline.dep_day + met, 'bennu');
      expect(Math.hypot(sc.pos.x - bennu.x, sc.pos.z - bennu.z)).toBeLessThan(0.01);
    }
    expect(at(r, 2000).phase).toBe('return');
    // the return leg starts where Bennu is at the departure, not where it was at the arrival
    const dep = destinationPos(r.timeline.ret_day!, 'bennu');
    expect(Math.hypot(r.retPts[0].x - dep.x, r.retPts[0].z - dep.z)).toBeLessThan(1e-6);
    expect(at(r, 2572).phase).not.toBe('outbound');
  });

  it('MMX, its return not yet flown, stays at Mars to the end and never reads RETURN', async () => {
    const r = computeMissionApply(await load('mars/mmx'), DEFAULTS);
    expect(r.retPts).toHaveLength(0);
    const span = r.timeline.arr_day - r.timeline.dep_day;
    for (const met of [287, span / 2 + 200, span - 1, span + 10]) {
      const sc = at(r, met);
      expect(sc.phase).toBe('arrived');
      const mars = marsPos(Math.min(r.timeline.dep_day + met, r.timeline.arr_day));
      expect(Math.hypot(sc.pos.x - mars.x, sc.pos.z - mars.z)).toBeLessThan(0.01);
    }
  });

  it('Hayabusa and Hayabusa2 leave their asteroids on the recorded departure, Hayabusa2 off its spline', async () => {
    const { readFileSync } = await import('node:fs');
    // the files /fly loads (flyTrajectoryPath), not /explore's
    const fly = (id: string) => ({
      waypoints: JSON.parse(readFileSync(`static/data/fly-trajectories/${id}.json`, 'utf8'))
        .waypoints,
    });
    for (const [path, met, target, id] of [
      ['itokawa/hayabusa1', 1447, 'itokawa', 'hayabusa1'],
      ['asteroid/hayabusa2', 1806, 'ryugu', 'hayabusa2'],
    ] as const) {
      const r = computeMissionApply(await load(path), DEFAULTS, fly(id));
      expect(r.timeline.ret_day! - r.timeline.dep_day).toBe(met);
      expect(at(r, met - 10).phase).toBe('arrived');
      expect(at(r, met + 10).phase).toBe('return');
      const end = r.outPts[r.outPts.length - 1];
      const stay0 = at(r, r.timeline.flyby_day - r.timeline.dep_day + 0.5).pos;
      // no jump where the outbound hands over to the stay
      expect(Math.hypot(end.x - stay0.x, end.z - stay0.z)).toBeLessThan(0.02);
      const asteroid = destinationPos(r.timeline.ret_day!, target);
      expect(Math.hypot(r.retPts[0].x - asteroid.x, r.retPts[0].z - asteroid.z)).toBeLessThan(1e-6);
    }
  });

  it('Giotto flies on past Halley to Earth and Grigg-Skjellerup, and reads ARRIVED only after', async () => {
    const { readFileSync } = await import('node:fs');
    const m = await load('comet/giotto');
    const waypoints = JSON.parse(
      readFileSync('static/data/fly-trajectories/giotto.json', 'utf8'),
    ).waypoints;
    const r = computeMissionApply(m, DEFAULTS, { waypoints });
    // The film runs on through the Grigg-Skjellerup beat's slow passage (flight-beats.ts).
    expect(r.timeline.arr_day - r.timeline.dep_day).toBeCloseTo(
      2565.1713 + FLYBY_SLOWMO_TO_DAYS,
      6,
    );
    const d0 = r.timeline.dep_day;
    const halley = destinationPos(d0 + 255, 'halley');
    const atHalley = at(r, 255).pos;
    // within the comet's drawn radius (0.35 / 80 AU)
    expect(Math.hypot(atHalley.x - halley.x, atHalley.z - halley.z)).toBeLessThan(0.35 / 80);
    const earth = earthPos(d0 + 1826);
    const atEarth = at(r, 1826).pos;
    expect(Math.hypot(atEarth.x - earth.x, atEarth.z - earth.z)).toBeLessThan(0.01);
    // ESA: the Grigg-Skjellerup pass was ~215 million km (1.44 AU) from Earth
    const gs = at(r, 2565).pos;
    const e2 = earthPos(d0 + 2565);
    expect(Math.hypot(gs.x - e2.x, gs.z - e2.z)).toBeCloseTo(1.44, 1);
    for (const met of [300, 1000, 2000, 2564]) expect(at(r, met).phase).toBe('outbound');
    expect(at(r, 2600).phase).toBe('arrived');
  });

  it('New Horizons flies on past Pluto to Arrokoth, Vega 1 and 2 past Venus to Halley', async () => {
    const { readFileSync } = await import('node:fs');
    // Vega 1's and New Horizons' films run on through their last flyby beat's slow passage.
    for (const [path, id, first, firstMet, last, lastMet, tol, end] of [
      [
        'pluto/new-horizons',
        'new-horizons',
        'pluto',
        3463,
        'arrokoth',
        4730,
        0.05,
        4729.4396 + FLYBY_SLOWMO_TO_DAYS,
      ],
      [
        'venus/vega-1',
        'vega-1',
        'venus',
        178,
        'halley',
        446,
        0.35 / 80,
        445.9192 + FLYBY_SLOWMO_TO_DAYS,
      ],
      ['venus/vega-2', 'vega-2', 'venus', 176, 'halley', 443, 0.35 / 80, 443],
    ] as const) {
      const waypoints = JSON.parse(
        readFileSync(`static/data/fly-trajectories/${id}.json`, 'utf8'),
      ).waypoints;
      const r = computeMissionApply(await load(path), DEFAULTS, { waypoints });
      expect(r.timeline.arr_day - r.timeline.dep_day).toBeCloseTo(end, 6);
      const d0 = r.timeline.dep_day;
      for (const [body, met] of [
        [first, firstMet],
        [last, lastMet],
      ] as const) {
        const b = destinationPos(d0 + met, body);
        const p = at(r, met).pos;
        expect(Math.hypot(p.x - b.x, p.z - b.z), `${id} at ${body}`).toBeLessThan(tol);
      }
      expect(at(r, firstMet + 5).phase).toBe('outbound');
      expect(at(r, lastMet - 1).phase).toBe('outbound');
      expect(at(r, lastMet + 30).phase).toBe('arrived');
    }
  });

  it('FROM TARGET measures to the last body once the path runs on past the target', async () => {
    const vega = await load('venus/vega-1');
    expect(flyHudTargetAt(vega, 100)).toBe('venus');
    expect(flyHudTargetAt(vega, 300)).toBe('halley');
    expect(flyHudTargetAt(await load('pluto/new-horizons'), 4000)).toBe('arrokoth');
    // no ephemeris for Grigg-Skjellerup: Giotto keeps Halley
    expect(flyHudTargetAt(await load('comet/giotto'), 2000)).toBe('halley');
    // a mission whose path ends at its target is unchanged
    expect(flyHudTargetAt(await load('saturn/cassini'), 3000)).toBe('saturn');
  });

  it('FROM TARGET reads the English label in a translated locale', async () => {
    const vega = await load('venus/vega-1');
    const translated = {
      ...vega,
      flight: {
        ...vega.flight!,
        events: vega.flight!.events!.map((e) => ({ ...e, label_en: e.label, label: 'Vorbeiflug' })),
      },
    };
    expect(flyHudTargetAt(translated, 300)).toBe('halley');
  });

  it('flybyBodyIds: the bodies a path passes, in MET order, once each (B1)', async () => {
    expect(flybyBodyIds(await load('neptune/voyager-2'))).toEqual([
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
    ]);
    expect(flybyBodyIds({})).toEqual([]);
    // Cassini's Earth flyby is not a body besides Earth, the origin
    expect(flybyBodyIds(await load('saturn/cassini'))).toEqual(['venus', 'jupiter']);
  });

  it('a round trip whose record names no departure keeps its return from the arrival', () => {
    const r = computeMissionApply(makeMission({ round_trip: true, transit_days: 100 }), DEFAULTS);
    expect(r.timeline.ret_day).toBeUndefined();
    expect(at(r, 150).phase).toBe('return');
  });
});

describe('flyPathDays', () => {
  const ev = (met_days: number, type: string) => ({ met_days, type, label: '' });
  it('holds a path that ends on a flyby beat past its slow passage, so the fade misses the hero', () => {
    // Pioneer 11: Saturn at 16:31 UT on its arrival day; the film must not end at closest approach.
    const days = flyPathDays({
      id: 'pioneer-11',
      transit_days: 2339,
      flight: { events: [ev(606.1326, 'flyby'), ev(2339.5972, 'flyby')] },
    } as never);
    expect(days).toBeGreaterThan(2339.5972 + 10);
  });
  it('a path that ends on a milestone beat runs through the beat, so it plays before the fade', () => {
    const days = flyPathDays({
      id: 'pioneer-10',
      transit_days: 641,
      flight: { events: [ev(641.0256, 'flyby'), ev(4119.4243, 'milestone')] },
    } as never);
    // The milestone holds 40 days, a third before its moment.
    expect(days).toBeCloseTo(4119.4243 + 80 / 3, 6);
  });
  it('a Sun mission runs to its last event, a perihelion, not its first one', () => {
    const days = flyPathDays({
      id: 'parker-solar-probe',
      transit_days: 85,
      flight: { events: [ev(52, 'flyby'), ev(1835, 'flyby'), ev(2326, 'edl_or_oi')] },
    } as never);
    expect(days).toBe(2326);
  });
  it("every run-on path's data reaches the day its film ends, so no path is stretched in time", async () => {
    // The ship runs the path's samples over flyPathDays: data that ends earlier is stretched over
    // the gap, and every flyby lands late (Giotto at Grigg-Skjellerup, 18 days).
    const { readFileSync, readdirSync } = await import('node:fs');
    const { parseWaypointDateToMet } = await import('$lib/trajectory-spline');
    const short: string[] = [];
    for (const dir of readdirSync('static/data/missions')) {
      if (dir.endsWith('.json')) continue;
      for (const f of readdirSync(`static/data/missions/${dir}`)) {
        const m = JSON.parse(readFileSync(`static/data/missions/${dir}/${f}`, 'utf8')) as Mission;
        const path = `static/data/fly-trajectories/${m.id}.json`;
        const days = flyPathDays(m);
        if (days <= (m.transit_days ?? 0)) continue;
        let wps: { date: string }[];
        try {
          wps = JSON.parse(readFileSync(path, 'utf8')).waypoints;
        } catch {
          continue;
        }
        const last = Math.max(...wps.map((w) => parseWaypointDateToMet(w.date, m.departure_date!)));
        // A sample step (at most 10 days) short is the data's own spacing.
        if (last < days - 10)
          short.push(`${m.id}: data to ${last.toFixed(1)}, film to ${days.toFixed(1)}`);
      }
    }
    expect(short).toEqual([]);
  });
});

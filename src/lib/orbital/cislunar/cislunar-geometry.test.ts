import { describe, it, expect } from 'vitest';
import { moonState } from '$lib/physics/ephemeris/moon-horizons';
import {
  A_MOON_KM,
  R_MOON_KM,
  T_MOON_DAYS,
  moonEciPos,
  eclipticToScene,
  schematicMoon,
  waypointOnRealMoon,
  parkingOrbit,
  translunarCoast,
  transEarthCoast,
  keplerianArcEarthFocus,
  SMOOTH_SAMPLES_PER_SEGMENT,
  buildCislunarTrajectory,
  type CislunarProfile,
  type Vec3Km,
} from './cislunar-geometry';
import { R_EARTH_EQ_KM } from '$lib/physics/util/constants';

describe('cislunar-geometry — Tier 1 phase generators (ADR-058)', () => {
  describe('moonEciPos (RFC-046: the real Moon, JPL Horizons, in the scene axes)', () => {
    it('is the one Moon on the real date: the J2000 ecliptic turned to the scene (x, −z, y)', () => {
      for (let d = 0; d < T_MOON_DAYS; d += 1) {
        const p = moonEciPos(d);
        const e = moonState(2_451_544.5 + d)!.pos;
        expect(p).toEqual(eclipticToScene(e));
        expect(p.y).toBeCloseTo(-e.z, 9);
        // perigee to apogee, never the old fixed circle
        expect(Math.hypot(p.x, p.y, p.z)).toBeGreaterThan(356_000);
        expect(Math.hypot(p.x, p.y, p.z)).toBeLessThan(407_000);
        // within its 5.3° of the ecliptic (the scene's x-z plane)
        expect(Math.abs(p.y) / Math.hypot(p.x, p.y, p.z)).toBeLessThan(
          Math.sin((5.4 * Math.PI) / 180),
        );
      }
    });

    it("goes round the scene's north (−y) once a sidereal month", () => {
      const h = (d: number) => {
        const p = moonEciPos(d);
        return Math.atan2(p.z, p.x);
      };
      let turn = 0;
      for (let d = 0; d < T_MOON_DAYS; d += 0.25) {
        let da = h(d + 0.25) - h(d);
        if (da < -Math.PI) da += 2 * Math.PI;
        if (da > Math.PI) da -= 2 * Math.PI;
        turn += da;
      }
      expect(turn / (2 * Math.PI)).toBeCloseTo(1, 1);
    });
  });

  describe('parkingOrbit', () => {
    it('places every point at R_EARTH_EQ_KM + altitude', () => {
      const pts = parkingOrbit(185, 28.5, 1.5, 96);
      for (const p of pts) {
        expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(R_EARTH_EQ_KM + 185, 6);
      }
    });

    it('starts at the orbit equatorial line (z=0, y=0) at nu=0', () => {
      const pts = parkingOrbit(185, 28.5, 1.5, 96);
      expect(pts[0].x).toBeCloseTo(R_EARTH_EQ_KM + 185, 6);
      expect(pts[0].y).toBeCloseTo(0, 9);
      expect(pts[0].z).toBeCloseTo(0, 9);
    });

    it('inclination tilts the orbit out of the equator', () => {
      const equatorial = parkingOrbit(185, 0, 1, 24);
      const polar = parkingOrbit(185, 90, 1, 24);
      const eqYMax = Math.max(...equatorial.map((p) => Math.abs(p.y)));
      const polYMax = Math.max(...polar.map((p) => Math.abs(p.y)));
      expect(eqYMax).toBeCloseTo(0, 6);
      expect(polYMax).toBeGreaterThan(R_EARTH_EQ_KM);
    });

    it('produces steps+1 points', () => {
      expect(parkingOrbit(185, 28.5, 1, 100).length).toBe(101);
    });
  });

  describe('translunarCoast', () => {
    const parkingExit = { x: R_EARTH_EQ_KM + 185, y: 0, z: 0 };
    const moonAtArrival = { x: A_MOON_KM, y: 0, z: 0 };

    it('pins endpoint 0 to parkingExit exactly', () => {
      const pts = translunarCoast(parkingExit, moonAtArrival, 110, 64);
      expect(pts[0].x).toBe(parkingExit.x);
      expect(pts[0].y).toBe(parkingExit.y);
      expect(pts[0].z).toBe(parkingExit.z);
    });

    it('pins last endpoint at apogee (Moon + periselene altitude)', () => {
      const periselene = 9200;
      const pts = translunarCoast(parkingExit, moonAtArrival, periselene, 64);
      const last = pts[pts.length - 1];
      const lastMag = Math.hypot(last.x, last.y, last.z);
      expect(lastMag).toBeCloseTo(A_MOON_KM + R_MOON_KM + periselene, 3);
    });

    it('Apollo-class (periselene 110 km) places apogee just past Moon surface', () => {
      const pts = translunarCoast(parkingExit, moonAtArrival, 110, 64);
      const last = pts[pts.length - 1];
      const lastMag = Math.hypot(last.x, last.y, last.z);
      expect(lastMag).toBeCloseTo(A_MOON_KM + R_MOON_KM + 110, 3);
    });

    it('Artemis II hybrid (periselene 9,200 km) places apogee well past Moon', () => {
      const pts = translunarCoast(parkingExit, moonAtArrival, 9200, 64);
      const last = pts[pts.length - 1];
      const lastMag = Math.hypot(last.x, last.y, last.z);
      expect(lastMag).toBeCloseTo(A_MOON_KM + R_MOON_KM + 9200, 3);
    });

    it('intermediate points lie on a sane Earth-bound trajectory (never inside Earth, never beyond apogee+1%)', () => {
      const pts = translunarCoast(parkingExit, moonAtArrival, 110, 64);
      const apogeeR = A_MOON_KM + R_MOON_KM + 110;
      for (const p of pts) {
        const r = Math.hypot(p.x, p.y, p.z);
        expect(r).toBeGreaterThan(R_EARTH_EQ_KM * 0.99);
        expect(r).toBeLessThan(apogeeR * 1.01);
      }
    });
  });

  describe('transEarthCoast', () => {
    it('pins both endpoints', () => {
      const start = { x: A_MOON_KM + R_MOON_KM + 110, y: 0, z: 0 };
      const end = { x: -(R_EARTH_EQ_KM + 120), y: 0, z: 0 };
      const pts = transEarthCoast(start, end, 64);
      expect(pts[0]).toEqual(start);
      expect(pts[pts.length - 1]).toEqual(end);
    });
  });

  describe('buildCislunarTrajectory — composition', () => {
    const baseOpts = { dep_day_sim: 100, transit_days: 5, is_return_trip: false };

    it('produces parking + tli_coast + lunar_flyby for one-way flyby missions', () => {
      // Undefined profile defaults to arrival_type='flyby'. Post-#XX
      // (this slice) the flyby case adds a lunar_flyby phase so the
      // auto-zoom dispatcher can engage during the swing-by beat.
      const traj = buildCislunarTrajectory(undefined, baseOpts);
      expect(traj.phases.map((p) => p.type)).toEqual(['parking', 'tli_coast', 'lunar_flyby']);
    });

    it('adds tei_coast for round-trip flyby missions (Apollo 13)', () => {
      const traj = buildCislunarTrajectory(undefined, { ...baseOpts, is_return_trip: true });
      expect(traj.phases.map((p) => p.type)).toEqual([
        'parking',
        'tli_coast',
        'lunar_flyby',
        'tei_coast',
      ]);
    });

    it('phases are ordered by met_days with no gaps or overlaps', () => {
      const traj = buildCislunarTrajectory(undefined, { ...baseOpts, is_return_trip: true });
      for (let i = 0; i < traj.phases.length - 1; i++) {
        expect(traj.phases[i].end_met_days).toBeCloseTo(traj.phases[i + 1].start_met_days, 9);
      }
      expect(traj.phases[0].start_met_days).toBe(0);
      expect(traj.phases[traj.phases.length - 1].end_met_days).toBeCloseTo(
        baseOpts.transit_days * 2,
        9,
      );
    });

    it('closest_approach_km equals R_MOON + periselene_km', () => {
      const profile: CislunarProfile = {
        source_tier: 'tier_1_analytic',
        lunar_arrival: { type: 'flyby', periselene_km: 9200 },
      };
      const traj = buildCislunarTrajectory(profile, baseOpts);
      expect(traj.closest_approach_km).toBe(R_MOON_KM + 9200);
    });

    it('moon_track samples the full mission duration', () => {
      const traj = buildCislunarTrajectory(undefined, { ...baseOpts, is_return_trip: true });
      for (const p of traj.moon_track) {
        const r = Math.hypot(p.x, p.y, p.z);
        expect(r).toBeGreaterThan(356_000);
        expect(r).toBeLessThan(407_000);
      }
      expect(traj.moon_track.length).toBeGreaterThan(2);
    });

    it('lunar_arrival.type=orbit produces a lunar_orbit phase', () => {
      const profile: CislunarProfile = {
        source_tier: 'tier_1_analytic',
        translunar: { type: 'free_return' },
        lunar_arrival: {
          type: 'orbit',
          altitude_km: 110,
          inclination_deg: 1.25,
          periselene_km: 110,
        },
        return: { type: 'tei_direct' },
      };
      const traj = buildCislunarTrajectory(profile, { ...baseOpts, is_return_trip: true });
      const types = traj.phases.map((p) => p.type);
      expect(types).toContain('parking');
      expect(types).toContain('tli_coast');
      expect(types).toContain('lunar_orbit');
      expect(types).toContain('tei_coast');
    });

    it('translunar.type=spiral produces a spiral_earth phase (no parking)', () => {
      const profile: CislunarProfile = {
        source_tier: 'tier_1_analytic',
        translunar: { type: 'spiral' },
        lunar_arrival: { type: 'orbit', altitude_km: 100, inclination_deg: 90, periselene_km: 100 },
      };
      const traj = buildCislunarTrajectory(profile, baseOpts);
      const types = traj.phases.map((p) => p.type);
      expect(types).toContain('spiral_earth');
      expect(types).toContain('spiral_lunar');
      expect(types).not.toContain('parking');
    });

    it('lunar_arrival.type=impact produces a descent phase ending on lunar surface', () => {
      const profile: CislunarProfile = {
        source_tier: 'tier_1_analytic',
        translunar: { type: 'direct' },
        lunar_arrival: { type: 'impact', periselene_km: 0 },
      };
      const traj = buildCislunarTrajectory(profile, baseOpts);
      const types = traj.phases.map((p) => p.type);
      expect(types).toContain('descent');
    });

    it('hybrid_free_return (Artemis II) renders tli_coast + tei_coast, no LOI', () => {
      const profile: CislunarProfile = {
        source_tier: 'tier_1_analytic',
        translunar: { type: 'hybrid_free_return' },
        lunar_arrival: { type: 'flyby', periselene_km: 9200 },
        return: { type: 'none' },
      };
      const traj = buildCislunarTrajectory(profile, { ...baseOpts, is_return_trip: true });
      const types = traj.phases.map((p) => p.type);
      expect(types).toContain('tli_coast');
      expect(types).toContain('tei_coast');
      expect(types).not.toContain('lunar_orbit');
      expect(traj.closest_approach_km).toBe(R_MOON_KM + 9200);
    });

    it('Tier 2 waypoints override parametric path when present', () => {
      const wp: Array<[number, number, number, number]> = [
        [0, R_EARTH_EQ_KM + 185, 0, 0],
        [2, 200000, 50000, 0],
        [4, A_MOON_KM, 0, 0],
        [6, 200000, -50000, 0],
        [8, -(R_EARTH_EQ_KM + 120), 0, 0],
      ];
      const profile: CislunarProfile = {
        source_tier: 'tier_1_5_hybrid',
        waypoints_km: wp,
      };
      const traj = buildCislunarTrajectory(profile, { ...baseOpts, is_return_trip: true });
      expect(traj.phases.length).toBe(1);
      expect(traj.phases[0].points.length).toBe((wp.length - 1) * SMOOTH_SAMPLES_PER_SEGMENT + 1);
      // Laid on the real Moon on the real departure day (waypoints are authored for sim-day 0).
      const p0 = traj.phases[0].points[0];
      const want = waypointOnRealMoon(wp[0], baseOpts.dep_day_sim);
      expect(p0.x).toBeCloseTo(want.x, 6);
      expect(p0.z).toBeCloseTo(want.z, 6);
    });

    it('hybrid waypoints carry their times to the renderer only when marked flown', () => {
      const wp: Array<[number, number, number, number]> = [
        [0, R_EARTH_EQ_KM + 185, 0, 0],
        [0.5, 100000, 30000, 0],
        [2, 250000, 50000, 0],
        [3, A_MOON_KM - 20000, 10000, 0],
      ];
      const build = (profile: CislunarProfile) =>
        buildCislunarTrajectory(profile, { ...baseOpts, is_return_trip: false }).phases[0];
      const flown = build({
        source_tier: 'tier_1_5_hybrid',
        waypoints_km: wp,
        waypoint_times: 'flown',
      });
      expect(flown.point_met_days?.length).toBe(flown.points.length);
      expect(flown.point_met_days![SMOOTH_SAMPLES_PER_SEGMENT]).toBe(0.5);
      expect(
        build({ source_tier: 'tier_1_5_hybrid', waypoints_km: wp }).point_met_days,
      ).toBeUndefined();
    });

    it('waypoints authored for sim-day 0 meet the Moon on the real departure day', () => {
      // The generator parks the craft at the flyby-day Moon (sim-day 0 frame) for the whole stay;
      // on the real departure day that point must be where the live Moon is.
      const wp: Array<[number, number, number, number]> = [];
      for (let i = 0; i <= 6; i++) {
        const m = schematicMoon(4);
        wp.push(i < 3 ? [i, R_EARTH_EQ_KM + 185 + i * 100000, 0, 0] : [i, m.x, m.y, m.z]);
      }
      const dep = 9137.5;
      const traj = buildCislunarTrajectory(
        { source_tier: 'tier_1_5_hybrid', waypoints_km: wp },
        { ...baseOpts, dep_day_sim: dep, transit_days: 4 },
      );
      const live = moonEciPos(dep + 4);
      const lunar = traj.phases.find((p) => p.type === 'lunar_flyby' || p.type === 'descent');
      expect(lunar).toBeDefined();
      const p = lunar!.points[0];
      expect(Math.hypot(p.x - live.x, p.z - live.z)).toBeLessThan(1000);
    });

    it('cuts a tail that jumps back to the Moon after splashdown', () => {
      const wp: Array<[number, number, number, number]> = [
        [0, R_EARTH_EQ_KM + 185, 0, 0],
        [2, 200000, 0, 50000],
        [4, A_MOON_KM, 0, 0],
        [6, 200000, 0, -50000],
        [8, R_EARTH_EQ_KM + 120, 0, 0],
        [8.1, A_MOON_KM, 0, 0],
      ];
      const traj = buildCislunarTrajectory(
        { source_tier: 'tier_1_5_hybrid', waypoints_km: wp },
        { ...baseOpts, dep_day_sim: 0 },
      );
      const last = traj.phases.at(-1)!;
      expect(last.end_met_days).toBe(8);
    });
  });

  // GH #107 — exported primitive for hybrid Tier 2 Apollo waypoint
  // interpolation. Anchors (NASA-published) carry reality; this fills
  // the gaps between with physics-correct samples.
  describe('keplerianArcEarthFocus (exported primitive for #107)', () => {
    it('starts at p1 and ends at p2 exactly (no FP drift on endpoints)', () => {
      const p1: Vec3Km = { x: 6678, y: 0, z: 0 }; // LEO ~300 km altitude
      const p2: Vec3Km = { x: 0, y: 0, z: 6678 }; // 90° around
      const pts = keplerianArcEarthFocus(p1, p2, 10);
      expect(pts[0]).toEqual(p1);
      expect(pts[pts.length - 1]).toEqual(p2);
    });

    it('returns steps + 1 samples', () => {
      const p1: Vec3Km = { x: 6678, y: 0, z: 0 };
      const p2: Vec3Km = { x: 0, y: 0, z: 384400 };
      for (const steps of [1, 5, 12, 50]) {
        expect(keplerianArcEarthFocus(p1, p2, steps).length).toBe(steps + 1);
      }
    });

    it('intermediate samples stay within both endpoint radii (no crashes into Earth, no escape past p2)', () => {
      // TLI-ellipse approximation: perigee 6,478 km, apogee 384,400 km.
      const p1: Vec3Km = { x: 6478, y: 0, z: 0 };
      const p2: Vec3Km = { x: -384400, y: 0, z: 0 };
      const pts = keplerianArcEarthFocus(p1, p2, 20);
      const r1 = Math.hypot(p1.x, p1.y, p1.z);
      const r2 = Math.hypot(p2.x, p2.y, p2.z);
      const rMin = Math.min(r1, r2);
      const rMax = Math.max(r1, r2);
      for (let i = 1; i < pts.length - 1; i++) {
        const r = Math.hypot(pts[i].x, pts[i].y, pts[i].z);
        // Mild tolerance — the arc is an ellipse with foci at Earth +
        // some second focus; semi-major = (r1 + r2) / 2 = 195,439 km.
        // Apsides can exceed both endpoint radii by a small amount.
        expect(r).toBeGreaterThanOrEqual(rMin * 0.99);
        expect(r).toBeLessThanOrEqual(rMax * 1.05);
      }
    });

    it('samples lie in the plane spanned by p1 and p2 (no out-of-plane drift)', () => {
      const p1: Vec3Km = { x: 6478, y: 0, z: 0 };
      const p2: Vec3Km = { x: -100000, y: 0, z: 350000 };
      const pts = keplerianArcEarthFocus(p1, p2, 15);
      // Normal to the (p1, p2, origin) plane is along ±y. Each sample's
      // y must be ~0 to lie in the plane.
      for (const p of pts) {
        expect(Math.abs(p.y)).toBeLessThan(1e-6);
      }
    });
  });
});

describe('cislunarEventTimes in a translated locale', () => {
  it('finds the lunar flyby from the English base label', async () => {
    const { cislunarEventTimes } = await import('./cislunar-geometry');
    const times = cislunarEventTimes([
      { type: 'tli_or_tmi', met_days: 0.1, label: 'TLI' },
      { type: 'flyby', met_days: 3, label: 'Vorbeiflug am Mond', label_en: 'Lunar flyby' },
    ]);
    expect(times?.arrival).toBe(3);
  });
});

// Backlog F11: a published (JPL Horizons) path is a real flight, not a parked swing-by. Its
// two lunar passes (Artemis I: MET 5.26 and 19.42) must each ride the Moon of their own time,
// not both be pinned to the Moon of transit_days by the hold heuristic.
describe('cislunar-geometry — tier_2_published waypoints (F11)', () => {
  const dep = 100;
  const transit = 9;
  // Data frame: the Moon at MET m sits at schematicMoon(m) (dep 0). A pass 3,000 km off the Moon.
  const off = (m: number, dKm: number): [number, number, number, number] => {
    const p = schematicMoon(m);
    return [m, p.x + dKm, p.y, p.z];
  };
  const waypoints: Array<[number, number, number, number]> = [[0, 6569, 0, 0]];
  for (let m = 0.5; m < 25; m += 0.25) {
    const nearPass = Math.abs(m - 5.25) < 0.3 || Math.abs(m - 19.5) < 0.3;
    if (nearPass) waypoints.push(off(m, 3000));
    else {
      const p = schematicMoon(m);
      waypoints.push([m, p.x * 0.6, 0, p.z * 0.6]); // far from the Moon, between it and the Earth
    }
  }
  const profile: CislunarProfile = { source_tier: 'tier_2_published', waypoints_km: waypoints };
  const traj = buildCislunarTrajectory(profile, {
    dep_day_sim: dep,
    transit_days: transit,
    is_return_trip: false,
  });

  it('draws each pass as its own lunar_flyby, with coasts around them', () => {
    const types = traj.phases.map((p) => p.type);
    expect(types.filter((t) => t === 'lunar_flyby')).toHaveLength(2);
    expect(types[0]).toBe('tli_coast');
    expect(types.at(-1)).toBe('tei_coast');
  });

  it('each pass, shifted as the renderer shifts it, stays 3,000 km off the Moon of its time', () => {
    // sampleCislunarSpacecraftPos adds (live Moon − moonRef) to a lunar_flyby point.
    const moonRef = moonEciPos(dep + transit);
    for (const ph of traj.phases.filter((p) => p.type === 'lunar_flyby')) {
      const mid = (ph.start_met_days + ph.end_met_days) / 2;
      const live = moonEciPos(dep + mid);
      const pt = ph.points[Math.floor(ph.points.length / 2)];
      const shifted = {
        x: pt.x + live.x - moonRef.x,
        y: pt.y + live.y - moonRef.y,
        z: pt.z + live.z - moonRef.z,
      };
      const d = Math.hypot(shifted.x - live.x, shifted.y - live.y, shifted.z - live.z);
      expect(d).toBeGreaterThan(2_500);
      expect(d).toBeLessThan(3_500);
    }
  });
});

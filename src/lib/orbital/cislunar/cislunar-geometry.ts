/**
 * Cislunar trajectory geometry (ADR-058) — pure functions in
 * Earth-Centered Inertial (ECI) coordinates, km. Consumed by /fly's
 * cislunar scene; mirrors the pure-function isolation pattern of
 * src/lib/mission-arc.ts (ADR-030) so the math is unit-testable
 * without Three.js.
 *
 * Tier 1 (analytic) generates phase shapes from parametric inputs.
 * Tier 2 (published) interpolates pre-supplied waypoints. The
 * dispatch lives in buildCislunarTrajectory().
 */
import {
  MOON_SIDEREAL_PERIOD_DAYS,
  MOON_ORBIT_RADIUS_KM as A_MOON_KM,
  MU_EARTH_KM3_S2,
  R_EARTH_EQ_KM,
  R_MOON_KM,
} from '$lib/physics/util/constants';
import { moonState } from '$lib/physics/ephemeris/moon-horizons';
import { propagateConic } from '$lib/physics/transfer/lambert';
import { SIM_DAY_0_JD } from '$lib/physics/ephemeris/bodies';
import * as v3 from '$lib/physics/util/vec3';
import {
  equatorialToEclipticVec,
  precessEclipticDateToJ2000,
} from '$lib/physics/ephemeris/horizontal';
import { MoonNotLoaded } from '$lib/physics/ephemeris/moon';
import { sampleSplineAcrossWaypoints } from '$lib/trajectory-spline';

// bound once: vitest's module transform makes each imported call a property read (vec3.ts)
const { dot: dot3 } = v3;

// ─── Constants (Earth-Moon system) ─────────────────────────────
// the kernel's definitions (physics/util/constants): the equatorial radius, and the Moon's radius and orbit
export { R_MOON_KM, A_MOON_KM };
/** The schematic waypoint frame's lunar month: the sidereal month (kernel). */
export const T_MOON_DAYS = MOON_SIDEREAL_PERIOD_DAYS;

// ─── Types ────────────────────────────────────────────────────
export type Vec3Km = { x: number; y: number; z: number };

export type CislunarPhaseType =
  | 'parking'
  | 'tli_coast'
  | 'lunar_orbit'
  | 'lunar_flyby'
  | 'descent'
  | 'ascent'
  | 'tei_coast'
  | 'reentry'
  | 'spiral_earth'
  | 'spiral_lunar';

export interface CislunarPhase {
  type: CislunarPhaseType;
  start_met_days: number;
  end_met_days: number;
  points: Vec3Km[];
  /** MET (days) of each point, where the source has it (a waypoint path): points are not evenly
   *  spaced in time, so the craft is placed by these. */
  point_met_days?: number[];
}

export interface CislunarTrajectory {
  phases: CislunarPhase[];
  moon_track: Vec3Km[];
  closest_approach_km: number;
}

export interface CislunarProfile {
  source_tier?: 'tier_1_analytic' | 'tier_1_5_hybrid' | 'tier_2_published';
  parking_orbit?: { altitude_km?: number; inclination_deg?: number; revs?: number };
  tli?: { dv_kms?: number; c3_km2_s2?: number };
  translunar?: { type?: 'direct' | 'free_return' | 'hybrid_free_return' | 'spiral' };
  lunar_arrival?: {
    type?: 'impact' | 'orbit' | 'orbit_and_land' | 'flyby' | 'lor_orbit';
    altitude_km?: number;
    inclination_deg?: number;
    periselene_km?: number;
  };
  return?: { type?: 'none' | 'tei_direct' | 'tei_lor'; dv_kms?: number };
  waypoints_km?: Array<[number, number, number, number]>;
  waypoints_source?: string;
  /** 'flown': each waypoint's MET is when the craft was there (generate-hybrid-waypoints.ts
   *  draws each coast as a conic sampled in time), so the renderer places the craft by them.
   *  Absent on older hybrid output, whose METs were stamped evenly by index. */
  waypoint_times?: 'flown';
  /** Published Earth-orbit-raising burns: [met_days, perigee_alt_km, apogee_alt_km] of the orbit each burn leaves. */
  orbit_raising?: Array<[number, number, number]>;
  /** Published lunar orbits after arrival: [met_days, perilune_alt_km, apolune_alt_km]. */
  lunar_orbits?: Array<[number, number, number]>;
}

export interface BuildCislunarOptions {
  dep_day_sim: number;
  transit_days: number;
  is_return_trip: boolean;
  /** The flight's own event times (MET days), when it has them: the phase boundaries follow
   *  these instead of fixed fractions of `transit_days` (Apollo 11 reached the Moon at day 4 with
   *  its LOI event at 3.13). `arrival` = LOI, descent start or landing (or the swing-by). */
  events?: { tli?: number; arrival?: number; tei?: number; earthReturn?: number };
  /** The planes a /plan flight's model solved (RFC-046 decision 12), unit poles in scene axes
   *  (`equatorialOfDateToScene`): the parking orbit ends at the TLI point opposite the Moon at
   *  arrival and the coast is flown in the transfer's plane. Without them, the schematic ring. */
  planes?: {
    parkingPole: Vec3Km;
    transferPole: Vec3Km;
    /** The parking orbit's sweep to the TLI point from over the launch site (its window). */
    sweepRad?: number;
    /** The costed transfer in scene axes: the TLI point, the velocity after the burn (km, km/s)
     *  and its time of flight (s), drawn with the kernel's propagateConic (audit K3). */
    coast: { r1: Vec3Km; v1: Vec3Km; tofS: number };
  };
}

/** Phase-boundary times from a mission's flight events (for BuildCislunarOptions.events). */
export function cislunarEventTimes(
  events:
    readonly { type: string; met_days?: number; label?: string; label_en?: string }[] | undefined,
): NonNullable<BuildCislunarOptions['events']> {
  const first = (
    pred: (e: { type: string; label?: string; label_en?: string }) => boolean,
  ): number | undefined =>
    (events ?? [])
      .filter((e) => typeof e.met_days === 'number' && pred(e))
      .map((e) => e.met_days as number)
      .sort((a, b) => a - b)[0];
  const tli = first((e) => e.type === 'tli_or_tmi');
  const arrival = first(
    (e) =>
      e.type === 'loi' ||
      e.type === 'descent_start' ||
      e.type === 'edl_or_oi' ||
      (e.type === 'flyby' && /moon|lunar/i.test(e.label_en ?? e.label ?? '')) ||
      // Luna 16/21 file their capture with the last correction ("… + lunar orbit insertion").
      /lunar orbit insertion/i.test(e.label_en ?? e.label ?? ''),
  );
  const tei = first((e) => e.type === 'tei');
  const earthReturn = first((e) => e.type === 'earth_return');
  return { tli, arrival, tei, earthReturn };
}

// ─── Moon ephemeris ────────────────────────────────────────────
/** sim-day 0: 2000-01-01T00:00Z (sim-day.ts), as a Julian Day (UT). */

/** The J2000 ecliptic in the scene's axes: y is ecliptic SOUTH (the scene's north is −y, the Moon
 *  running from +x toward +z, clockwise seen from +y), so (x, y, z) → (x, −z, y), a rotation. */
export function eclipticToScene(v: Vec3Km): Vec3Km {
  return { x: v.x, y: -v.z, z: v.y };
}

/** A vector in Earth's equatorial frame of date at a sim day (the Earth→Moon cell's frame,
 *  `moonEquatorialKm`) in the scene's axes: back to the ecliptic of date, then of J2000. */
export function equatorialOfDateToScene(v: Vec3Km, sim_day: number): Vec3Km {
  const jd = SIM_DAY_0_JD + sim_day;
  return eclipticToScene(precessEclipticDateToJ2000(equatorialToEclipticVec(v, jd), jd));
}

/** The Moon at a sim day in the scene's axes (km, km/s): the app's one Moon, JPL Horizons'
 *  (RFC-046), on the real date. Throws MoonNotLoaded before its decade is loaded. */
export function moonSceneState(sim_day: number): { pos: Vec3Km; vel: Vec3Km } {
  const jd = SIM_DAY_0_JD + sim_day;
  const s = moonState(jd);
  if (!s) throw new MoonNotLoaded(jd);
  return { pos: eclipticToScene(s.pos), vel: eclipticToScene(s.vel) };
}

/** The schematic Moon of the stored waypoint data at `met` days after departure (km): the frame
 *  the ingest writes and `waypointOnRealMoon` reads, a circle of A_MOON_KM in the x-z plane. */
export function schematicMoon(met: number): Vec3Km {
  const th = (2 * Math.PI * met) / T_MOON_DAYS;
  return { x: Math.cos(th) * A_MOON_KM, y: 0, z: Math.sin(th) * A_MOON_KM };
}

/** Whether the Moon is loaded for a sim day: a frame drawn before it skips the Moon, never draws
 *  another one. */
export function moonSceneReady(sim_day: number): boolean {
  return moonState(SIM_DAY_0_JD + sim_day) !== null;
}

/** The Moon's geocentric position at a sim day, scene axes, km (`moonSceneState`). */
export function moonEciPos(sim_day: number): Vec3Km {
  return moonSceneState(sim_day).pos;
}

/**
 * A stored waypoint (`flight.cislunar_profile.waypoints_km`) on the real Moon. The data is kept in
 * the schematic Earth-Moon frame the ingest writes (scripts/cislunar/horizons-frame.ts
 * `toSchematicFrame`; generate-hybrid-waypoints.ts): departure at sim-day 0, a circular Moon of
 * radius A_MOON_KM at angle 2π·MET/T_MOON_DAYS. Its coordinates in that Moon's rotating frame (x
 * toward the Moon, y along its motion, z = x × y) are laid on the real Moon's rotating frame at
 * departure + MET and scaled by the real Earth-Moon distance (RFC-046 decision 9): the same path
 * relative to the Moon, with its real direction, tilt and distance.
 */
export function waypointOnRealMoon(
  [met, x, y, z]: [number, number, number, number],
  dep_day_sim: number,
): Vec3Km {
  return onRealMoonFrame(x, y, z, (2 * Math.PI * met) / T_MOON_DAYS, dep_day_sim + met, false);
}

/**
 * A generated hold's sample (a craft parked round a fixed point `c`, the Moon of some MET of the
 * generator's) on the real Moon: the live Moon plus the sample's offset from `c`, turned from the
 * schematic frame at `c`'s direction onto the real Moon's frame of the sample's date.
 */
export function holdSampleOnRealMoon(
  [met, x, y, z]: [number, number, number, number],
  c: { cx: number; cy: number; cz: number },
  dep_day_sim: number,
): Vec3Km {
  const th = Math.atan2(c.cz, c.cx);
  return onRealMoonFrame(x - c.cx, y - c.cy, z - c.cz, th, dep_day_sim + met, true);
}

/** Schematic-frame coordinates at schematic angle `th`, laid on the real Moon's rotating frame on
 *  sim day `day` and scaled by its distance; `fromMoon` adds them to the Moon (an offset). */
function onRealMoonFrame(
  x: number,
  y: number,
  z: number,
  th: number,
  day: number,
  fromMoon: boolean,
): Vec3Km {
  const c = Math.cos(th);
  const s = Math.sin(th);
  // schematic basis: xs = (c, 0, s), ys = (−s, 0, c), zs = xs × ys = (0, −1, 0)
  const a = x * c + z * s;
  const b = -x * s + z * c;
  const n = -y;
  const { pos: m, vel: v } = moonSceneState(day);
  const rM = Math.hypot(m.x, m.y, m.z);
  const xr = { x: m.x / rM, y: m.y / rM, z: m.z / rM };
  const h = {
    x: m.y * v.z - m.z * v.y,
    y: m.z * v.x - m.x * v.z,
    z: m.x * v.y - m.y * v.x,
  };
  const rh = Math.hypot(h.x, h.y, h.z);
  const zr = { x: h.x / rh, y: h.y / rh, z: h.z / rh };
  const yr = {
    x: zr.y * xr.z - zr.z * xr.y,
    y: zr.z * xr.x - zr.x * xr.z,
    z: zr.x * xr.y - zr.y * xr.x,
  };
  const k = rM / A_MOON_KM;
  const o = fromMoon ? m : { x: 0, y: 0, z: 0 };
  return {
    x: o.x + k * (a * xr.x + b * yr.x + n * zr.x),
    y: o.y + k * (a * xr.y + b * yr.y + n * zr.y),
    z: o.z + k * (a * xr.z + b * yr.z + n * zr.z),
  };
}

// ─── Phase generators ─────────────────────────────────────────
/** Earth parking orbit: circle at R_EARTH+altitude with the given
 *  inclination, sweeping `revs` revolutions. Inclination rotates
 *  the orbit plane about the x-axis from the equator. */
export function parkingOrbit(
  altitude_km: number,
  inclination_deg: number,
  revs: number,
  steps: number,
): Vec3Km[] {
  const r = R_EARTH_EQ_KM + altitude_km;
  const inc = (inclination_deg * Math.PI) / 180;
  const total_sweep = revs * 2 * Math.PI;
  const pts: Vec3Km[] = [];
  for (let i = 0; i <= steps; i++) {
    const nu = (total_sweep * i) / steps;
    const xl = r * Math.cos(nu);
    const zl = r * Math.sin(nu);
    pts.push({
      x: xl,
      y: -zl * Math.sin(inc),
      z: zl * Math.cos(inc),
    });
  }
  return pts;
}

/** Where a /plan flight's parking orbit ends: the point of its plane nearest the TLI point (the
 *  TLI point itself when the plane holds it), on the parking radius. */
export function parkingEndPoint(pole: Vec3Km, moonAtArrival: Vec3Km, altitude_km: number): Vec3Km {
  const t = tliPointFor(moonAtArrival, altitude_km);
  const u = inPlaneUnit(t, pole);
  const r = Math.hypot(t.x, t.y, t.z);
  return { x: u.x * r, y: u.y * r, z: u.z * r };
}

/** The unit direction of `v` projected into the plane of unit `pole`. */
export function inPlaneUnit(v: Vec3Km, pole: Vec3Km): Vec3Km {
  const d = dot3(v, pole);
  const p = { x: v.x - d * pole.x, y: v.y - d * pole.y, z: v.z - d * pole.z };
  const m = Math.hypot(p.x, p.y, p.z);
  return { x: p.x / m, y: p.y / m, z: p.z / m };
}

/** The TLI point of a /plan flight: opposite the Moon at arrival, on the parking orbit (the
 *  180° transfer the Earth→Moon cell solves). */
function tliPointFor(moonAtArrival: Vec3Km, altitude_km: number): Vec3Km {
  const r = R_EARTH_EQ_KM + altitude_km;
  const m = Math.hypot(moonAtArrival.x, moonAtArrival.y, moonAtArrival.z);
  return {
    x: (-moonAtArrival.x / m) * r,
    y: (-moonAtArrival.y / m) * r,
    z: (-moonAtArrival.z / m) * r,
  };
}

/**
 * A circular parking orbit in the plane of `pole`, prograde about it, `revs` turns ending at the
 * point of that plane nearest `target` (the TLI point; the point itself when the plane holds it).
 */
export function parkingOrbitTo(
  altitude_km: number,
  pole: Vec3Km,
  target: Vec3Km,
  revs: number,
  steps: number,
): Vec3Km[] {
  const r = R_EARTH_EQ_KM + altitude_km;
  const e1 = inPlaneUnit(target, pole);
  // along the motion at e1: pole × e1
  const e2 = {
    x: pole.y * e1.z - pole.z * e1.y,
    y: pole.z * e1.x - pole.x * e1.z,
    z: pole.x * e1.y - pole.y * e1.x,
  };
  const sweep = revs * 2 * Math.PI;
  const pts: Vec3Km[] = [];
  for (let i = 0; i <= steps; i++) {
    const nu = -sweep + (sweep * i) / steps;
    const c = Math.cos(nu) * r;
    const s = Math.sin(nu) * r;
    pts.push({ x: c * e1.x + s * e2.x, y: c * e1.y + s * e2.y, z: c * e1.z + s * e2.z });
  }
  return pts;
}

/** A /plan flight's coast: from the TLI point in the transfer's plane; where the parking orbit
 *  ends short of it (the site's plane below the Moon's), the burn's plane change is the step
 *  from the parking orbit's last point. */
function coastFromTli(
  parkingEnd: Vec3Km,
  moonAtArrival: Vec3Km,
  periselene_km: number,
  coast: { r1: Vec3Km; v1: Vec3Km; tofS: number },
): Vec3Km[] {
  // The Lambert arc aims at the Moon's centre (a patched conic); it is drawn to the arrival
  // orbit's radius, where the lunar phase takes over.
  const at = propagateConic(coast.r1, coast.v1, MU_EARTH_KM3_S2);
  const stopKm = R_MOON_KM + periselene_km;
  const steps = 192;
  const pts: Vec3Km[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = at((coast.tofS * i) / steps);
    pts.push(p);
    if (
      i > 0 &&
      Math.hypot(p.x - moonAtArrival.x, p.y - moonAtArrival.y, p.z - moonAtArrival.z) <= stopKm
    )
      break;
  }
  const tli = pts[0];
  const gap = Math.hypot(parkingEnd.x - tli.x, parkingEnd.y - tli.y, parkingEnd.z - tli.z);
  return gap > 1 ? [parkingEnd, ...pts] : pts;
}

/** Translunar coast as a Keplerian ellipse with Earth at one focus.
 *  Perigee at parkingExit (TLI burn point); apogee positioned just
 *  past the Moon's far side at periselene_km altitude above the
 *  lunar surface, which is the standard free-return geometry. The
 *  spacecraft and the Moon meet at the apogee point at flyby_day.
 *
 *  For 'direct' / 'free_return' / 'hybrid_free_return' types the
 *  Tier 1 shape is the same — the differentiator is periselene_km
 *  (Apollo: ~110 km; Artemis II: 9,200 km). 'spiral' is handled
 *  separately by spiralEarth(). */
export function translunarCoast(
  parkingExit: Vec3Km,
  moonAtArrival: Vec3Km,
  periselene_km: number,
  steps: number,
): Vec3Km[] {
  const moonMag = Math.hypot(moonAtArrival.x, moonAtArrival.y, moonAtArrival.z);
  if (moonMag < 1e-6) return [parkingExit, moonAtArrival];
  const farSide = R_MOON_KM + periselene_km;
  const scale = 1 + farSide / moonMag;
  const apogee: Vec3Km = {
    x: moonAtArrival.x * scale,
    y: moonAtArrival.y * scale,
    z: moonAtArrival.z * scale,
  };
  return keplerianArcEarthFocus(parkingExit, apogee, steps);
}

/** Trans-Earth coast: mirror of translunar — Keplerian ellipse from
 *  lunar departure back to Earth re-entry interface. */
export function transEarthCoast(
  moonDeparture: Vec3Km,
  earthAtReturn: Vec3Km,
  steps: number,
): Vec3Km[] {
  return keplerianArcEarthFocus(moonDeparture, earthAtReturn, steps);
}

/** Circular orbit around the Moon. When `startPoint` is provided, the
 *  orbit plane is rotated so it contains both moonPos and startPoint,
 *  guaranteeing the first orbit point equals startPoint exactly — this
 *  eliminates the visible gap between an incoming tli_coast arc and the
 *  lunar orbit it should attach to. inclination_deg is then ignored for
 *  Tier 1 simplicity (the plane is chosen by startPoint + a near-polar
 *  bias via projecting y-up). Without startPoint, the legacy behaviour
 *  (orbit in moon-local x/z plane, tilted by inclination_deg around the
 *  x-axis) is preserved. */
export function lunarOrbit(
  moonPos: Vec3Km,
  altitude_km: number,
  inclination_deg: number,
  revs: number,
  steps: number,
  startPoint?: Vec3Km,
): Vec3Km[] {
  const r = R_MOON_KM + altitude_km;
  const total_sweep = revs * 2 * Math.PI;
  const pts: Vec3Km[] = [];

  if (startPoint) {
    const dx = startPoint.x - moonPos.x;
    const dy = startPoint.y - moonPos.y;
    const dz = startPoint.z - moonPos.z;
    const startR = Math.hypot(dx, dy, dz);
    if (startR < 1e-9) return [{ x: moonPos.x, y: moonPos.y, z: moonPos.z }];
    // Radial unit at start.
    const e1 = { x: dx / startR, y: dy / startR, z: dz / startR };
    // Tangent in-plane: project y-up onto the plane perpendicular to e1.
    const dotE1Up = e1.y;
    let e2 = { x: -dotE1Up * e1.x, y: 1 - dotE1Up * e1.y, z: -dotE1Up * e1.z };
    const e2Mag = Math.hypot(e2.x, e2.y, e2.z);
    if (e2Mag < 1e-9) {
      // e1 is parallel to y-axis (rare); fall back to x-axis.
      e2 = { x: 1, y: 0, z: 0 };
    } else {
      e2 = { x: e2.x / e2Mag, y: e2.y / e2Mag, z: e2.z / e2Mag };
    }
    for (let i = 0; i <= steps; i++) {
      const nu = (total_sweep * i) / steps;
      const c = r * Math.cos(nu);
      const s = r * Math.sin(nu);
      pts.push({
        x: moonPos.x + e1.x * c + e2.x * s,
        y: moonPos.y + e1.y * c + e2.y * s,
        z: moonPos.z + e1.z * c + e2.z * s,
      });
    }
    return pts;
  }

  const inc = (inclination_deg * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const nu = (total_sweep * i) / steps;
    const xl = r * Math.cos(nu);
    const zl = r * Math.sin(nu);
    pts.push({
      x: moonPos.x + xl,
      y: moonPos.y + -zl * Math.sin(inc),
      z: moonPos.z + zl * Math.cos(inc),
    });
  }
  return pts;
}

/** Hyperbolic lunar flyby — short swing past the Moon at periselene_km
 *  altitude. Used for Apollo-class free-return where lunar gravity
 *  bends the trajectory in a tight arc near closest approach. For
 *  Tier 1 we approximate the hyperbolic asymptotes with a planar arc
 *  whose apex is at periselene altitude on the anti-Earth side of the
 *  Moon. */
export function lunarFlyby(moonPos: Vec3Km, periselene_km: number, steps: number): Vec3Km[] {
  const moonMag = Math.hypot(moonPos.x, moonPos.y, moonPos.z);
  if (moonMag < 1e-6) return [moonPos];
  // Anti-Earth unit vector at the Moon — periselene is on the far side.
  const ux = moonPos.x / moonMag;
  const uz = moonPos.z / moonMag;
  // Perpendicular (in the x/z plane) for the asymptotic entry/exit.
  const px = -uz;
  const pz = ux;
  const r = R_MOON_KM + periselene_km;
  const asymptote_r = r * 3; // entry/exit points well outside periselene.
  const pts: Vec3Km[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 - 1; // -1 → +1
    // Quadratic blend: t = ±1 → asymptote, t = 0 → periselene at far side.
    const tangential = t * asymptote_r;
    const radial_offset = r + (1 - Math.abs(t)) * (asymptote_r - r) * 0;
    pts.push({
      x: moonPos.x + ux * radial_offset + px * tangential,
      y: moonPos.y,
      z: moonPos.z + uz * radial_offset + pz * tangential,
    });
  }
  return pts;
}

/** Powered descent: short curved path from lunar orbit periselene
 *  down to the surface. For Tier 1 visual purposes this is a
 *  half-ellipse from orbit altitude to landing altitude (taken as
 *  R_MOON surface). */
export function descent(orbitPoint: Vec3Km, moonPos: Vec3Km, steps: number): Vec3Km[] {
  // Surface point directly below orbitPoint on the Moon.
  const dx = orbitPoint.x - moonPos.x;
  const dy = orbitPoint.y - moonPos.y;
  const dz = orbitPoint.z - moonPos.z;
  const radial = Math.hypot(dx, dy, dz);
  if (radial < 1e-6) return [orbitPoint];
  const surfX = moonPos.x + (dx / radial) * R_MOON_KM;
  const surfY = moonPos.y + (dy / radial) * R_MOON_KM;
  const surfZ = moonPos.z + (dz / radial) * R_MOON_KM;
  // Curve via a sideways control point so the descent looks like a
  // real powered descent (sweeping past horizon) rather than a vertical drop.
  const pts: Vec3Km[] = [];
  // Tangent direction in the local orbital plane (cross orbitOffset × y).
  const tangentX = dz;
  const tangentZ = -dx;
  const tangentMag = Math.hypot(tangentX, tangentZ) || 1;
  const sweep = R_MOON_KM * 0.7; // ground track distance
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Bezier-style quadratic: midpoint pulled tangentially.
    const inv = 1 - t;
    const midX = orbitPoint.x + (tangentX / tangentMag) * sweep * 0.5;
    const midZ = orbitPoint.z + (tangentZ / tangentMag) * sweep * 0.5;
    pts.push({
      x: inv * inv * orbitPoint.x + 2 * inv * t * midX + t * t * surfX,
      y: inv * inv * orbitPoint.y + 2 * inv * t * moonPos.y + t * t * surfY,
      z: inv * inv * orbitPoint.z + 2 * inv * t * midZ + t * t * surfZ,
    });
  }
  return pts;
}

/** Lunar ascent — mirror of descent: surface → orbit altitude. */
export function ascent(
  surfacePoint: Vec3Km,
  orbitPoint: Vec3Km,
  moonPos: Vec3Km,
  steps: number,
): Vec3Km[] {
  return descent(orbitPoint, moonPos, steps).reverse();
}

/** Earth-bound spiral (Chandrayaan-class). Multi-burn perigee-raise
 *  manoeuvres turn a LEO into a highly elliptical orbit, eventually
 *  reaching lunar distance. Rendered as a logarithmic spiral with
 *  `burnCount` discontinuities (visual kinks) to suggest the burn
 *  pattern. The endpoint is the start of translunar coast. */
export function spiralEarth(
  startAltitude_km: number,
  endApogee_km: number,
  burnCount: number,
  steps: number,
  endAzimuth = 0,
): Vec3Km[] {
  // endAzimuth rotates the spiral so its final point lands at a
  // specified azimuth (e.g. toward the Moon's position at flyby).
  // Default 0 = +x axis. Without this, the spiral always terminates
  // at azimuth 0 regardless of where the Moon is, forcing tli_coast
  // to arc halfway around Earth to reach it.
  const rStart = R_EARTH_EQ_KM + startAltitude_km;
  const rEnd = R_EARTH_EQ_KM + endApogee_km;
  const pts: Vec3Km[] = [];
  const totalSweep = burnCount * 2 * Math.PI + endAzimuth;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const nu = t * totalSweep;
    const r = rStart * Math.pow(rEnd / rStart, t);
    pts.push({
      x: Math.cos(nu) * r,
      y: 0,
      z: Math.sin(nu) * r,
    });
  }
  return pts;
}

/** Lunar-bound spiral (Chandrayaan-3 phase after TLI). Multi-burn
 *  apoapsis lowering brings a highly elliptical lunar orbit down to
 *  a low circular orbit. Endpoint is the start of descent. */
export function spiralLunar(
  moonPos: Vec3Km,
  startPoint: Vec3Km,
  endAltitude_km: number,
  burnCount: number,
  steps: number,
): Vec3Km[] {
  // Start the spiral exactly at startPoint (where tli_coast deposited
  // the spacecraft), spiraling inward to endAltitude over burnCount
  // revolutions. Eliminates the visible gap between tli_coast endpoint
  // and the lunar approach phase.
  const dx = startPoint.x - moonPos.x;
  const dz = startPoint.z - moonPos.z;
  const rStart = Math.max(R_MOON_KM, Math.hypot(dx, dz));
  const startAngle = Math.atan2(dz, dx);
  const rEnd = R_MOON_KM + endAltitude_km;
  const pts: Vec3Km[] = [];
  const totalSweep = burnCount * 2 * Math.PI;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const nu = startAngle + t * totalSweep;
    const r = rStart * Math.pow(rEnd / rStart, t);
    pts.push({
      x: moonPos.x + Math.cos(nu) * r,
      y: moonPos.y,
      z: moonPos.z + Math.sin(nu) * r,
    });
  }
  return pts;
}

/** Keplerian ellipse from p1 to p2 with Earth at one focus (origin),
 *  taking the prograde sweep. Orbit plane is defined by p1, p2, and
 *  the origin; the function solves the second focus in 2D and projects
 *  back to 3D. Same focus-finding method as transferEllipse() in
 *  src/lib/mission-arc.ts but Earth-centric instead of heliocentric. */
/**
 * Sample `steps + 1` points along an Earth-focused Keplerian arc from
 * `p1` to `p2`. Both endpoints are in ECI km. The returned array starts
 * with `p1` and ends with `p2` (endpoints pinned exactly to avoid
 * floating-point drift biting downstream consumers).
 *
 * Used internally by `translunarCoast` + `transEarthCoast`; exported
 * for the GH #107 hybrid Tier 2 Apollo waypoints work, which anchors
 * NASA-published state vectors at phase boundaries (launch, TLI cutoff,
 * LOI, TEI, reentry) and fills the ~10 between-anchor samples per gap
 * via this primitive. The anchors carry the published reality; the
 * interpolation between is physics-correct by construction.
 *
 * For lunar-orbit segments (LOI → TEI on Apollo) use `lunarOrbit`
 * instead — the focus is the Moon, not Earth.
 */
export function keplerianArcEarthFocus(p1: Vec3Km, p2: Vec3Km, steps: number): Vec3Km[] {
  const r1 = Math.hypot(p1.x, p1.y, p1.z);
  const r2 = Math.hypot(p2.x, p2.y, p2.z);
  const a = (r1 + r2) / 2;
  if (r1 < 1e-9 || r2 < 1e-9) return linear(p1, p2, steps);

  const e1: Vec3Km = { x: p1.x / r1, y: p1.y / r1, z: p1.z / r1 };
  const nx = p1.y * p2.z - p1.z * p2.y;
  const ny = p1.z * p2.x - p1.x * p2.z;
  const nz = p1.x * p2.y - p1.y * p2.x;
  const nMag = Math.hypot(nx, ny, nz);
  if (nMag < 1e-6) return linear(p1, p2, steps);
  const unitN: Vec3Km = { x: nx / nMag, y: ny / nMag, z: nz / nMag };

  const e2: Vec3Km = {
    x: unitN.y * e1.z - unitN.z * e1.y,
    y: unitN.z * e1.x - unitN.x * e1.z,
    z: unitN.x * e1.y - unitN.y * e1.x,
  };

  // p1 in orbit-plane 2D = (r1, 0). p2 projected via (e1, e2).
  const p2x_2d = p2.x * e1.x + p2.y * e1.y + p2.z * e1.z;
  const p2y_2d = p2.x * e2.x + p2.y * e2.y + p2.z * e2.z;
  const p1_2d = { x: r1, y: 0 };
  const p2_2d = { x: p2x_2d, y: p2y_2d };
  const chord_2d = Math.hypot(p2_2d.x - p1_2d.x, p2_2d.y - p1_2d.y);
  if (chord_2d < 1e-9) return linear(p1, p2, steps);

  const rA = 2 * a - r1;
  const rB = 2 * a - r2;
  const aProj = (chord_2d * chord_2d + rA * rA - rB * rB) / (2 * chord_2d);
  const hSqr = rA * rA - aProj * aProj;
  const h = Math.sqrt(Math.max(0, hSqr));
  const mx = p1_2d.x + ((p2_2d.x - p1_2d.x) * aProj) / chord_2d;
  const my = p1_2d.y + ((p2_2d.y - p1_2d.y) * aProj) / chord_2d;
  const perpX = -(p2_2d.y - p1_2d.y) / chord_2d;
  const perpY = (p2_2d.x - p1_2d.x) / chord_2d;

  const ang1 = Math.atan2(p1_2d.y, p1_2d.x);
  const ang2 = Math.atan2(p2_2d.y, p2_2d.x);
  let desiredSweep = ang2 - ang1;
  while (desiredSweep <= 0) desiredSweep += 2 * Math.PI;
  while (desiredSweep > 2 * Math.PI) desiredSweep -= 2 * Math.PI;

  const F2candidates = [
    { x: mx + h * perpX, y: my + h * perpY },
    { x: mx - h * perpX, y: my - h * perpY },
  ];

  let best: { sweep: number; nu1: number; periAngle: number; F2: { x: number; y: number } } | null =
    null;
  for (const F2 of F2candidates) {
    const periAngle = Math.atan2(-F2.y, -F2.x);
    const nu1 = ang1 - periAngle;
    const nu2 = ang2 - periAngle;
    let sweep = nu2 - nu1;
    while (sweep <= 0) sweep += 2 * Math.PI;
    while (sweep > 2 * Math.PI) sweep -= 2 * Math.PI;
    const err = Math.abs(sweep - desiredSweep);
    if (!best || err < Math.abs(best.sweep - desiredSweep)) {
      best = { F2, sweep, nu1, periAngle };
    }
  }
  if (!best) return linear(p1, p2, steps);

  const cMag = Math.hypot(best.F2.x, best.F2.y) / 2;
  const e = cMag / a;
  const p_param = a * (1 - e * e);

  const pts: Vec3Km[] = [];
  for (let i = 0; i <= steps; i++) {
    const nu = best.nu1 + (best.sweep * i) / steps;
    const r = p_param / (1 + e * Math.cos(nu));
    const ang = nu + best.periAngle;
    const x2d = r * Math.cos(ang);
    const y2d = r * Math.sin(ang);
    pts.push({
      x: e1.x * x2d + e2.x * y2d,
      y: e1.y * x2d + e2.y * y2d,
      z: e1.z * x2d + e2.z * y2d,
    });
  }
  // Pin endpoints exactly so consumers depending on out[0] === p1 and
  // out[last] === p2 are not bitten by floating-point drift.
  pts[0] = { x: p1.x, y: p1.y, z: p1.z };
  pts[pts.length - 1] = { x: p2.x, y: p2.y, z: p2.z };
  return pts;
}

function linear(p1: Vec3Km, p2: Vec3Km, steps: number): Vec3Km[] {
  const pts: Vec3Km[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({
      x: p1.x + (p2.x - p1.x) * t,
      y: p1.y + (p2.y - p1.y) * t,
      z: p1.z + (p2.z - p1.z) * t,
    });
  }
  pts[0] = { x: p1.x, y: p1.y, z: p1.z };
  pts[pts.length - 1] = { x: p2.x, y: p2.y, z: p2.z };
  return pts;
}

// ─── Trajectory composition ───────────────────────────────────
/** Compose a full cislunar trajectory from a mission's cislunar_profile
 *  + timeline. Tier 2 (waypoints_km present) takes precedence; Tier 1
 *  falls back to parametric phase generation. */
export function buildCislunarTrajectory(
  profile: CislunarProfile | undefined,
  opts: BuildCislunarOptions,
): CislunarTrajectory {
  const { dep_day_sim, transit_days, is_return_trip } = opts;

  if (profile?.waypoints_km && profile.waypoints_km.length >= 2) {
    return buildFromWaypoints(
      profile.waypoints_km,
      dep_day_sim,
      transit_days,
      profile.source_tier === 'tier_2_published',
      profile.waypoint_times === 'flown',
    );
  }

  // Event times win over the fractions of transit_days, where the flight has them (and they
  // are in order: TLI < arrival < TEI < splashdown).
  const ev = opts.events ?? {};
  const okArrival = ev.arrival != null && ev.arrival > (ev.tli ?? 0) ? ev.arrival : undefined;
  const arrivalMET = okArrival ?? transit_days;
  const okTli = ev.tli != null && ev.tli > 0 && ev.tli < arrivalMET ? ev.tli : undefined;
  const okTei = ev.tei != null && ev.tei > arrivalMET ? ev.tei : undefined;
  const okReturn =
    ev.earthReturn != null && ev.earthReturn > (okTei ?? arrivalMET) ? ev.earthReturn : undefined;

  const phases: CislunarPhase[] = [];
  const flyby_day = dep_day_sim + arrivalMET;
  const moonAtFlyby = moonEciPos(flyby_day);

  const parkingAlt = profile?.parking_orbit?.altitude_km ?? 185;
  const parkingInc = profile?.parking_orbit?.inclination_deg ?? 28.5;
  const parkingRevs = opts.planes?.sweepRad
    ? opts.planes.sweepRad / (2 * Math.PI)
    : (profile?.parking_orbit?.revs ?? 1.5);
  const periselene = profile?.lunar_arrival?.periselene_km ?? 110;
  const lunarAlt = profile?.lunar_arrival?.altitude_km ?? periselene;
  const lunarInc = profile?.lunar_arrival?.inclination_deg ?? 0;
  const arrivalType = profile?.lunar_arrival?.type ?? 'flyby';
  const translunarType = profile?.translunar?.type ?? 'direct';
  const returnType = profile?.return?.type ?? 'none';

  // MET allocation per phase. Each phase's start/end_met_days is the
  // wall-clock fraction of the mission timeline so the scrubber rides
  // the right segment at the right time. Allocations are heuristic for
  // Tier 1; Stage 2 missions with waypoints_km use the precise values.
  let metCursor = 0;
  let lastPoint: Vec3Km;

  // ── 1. Earth-side outbound: parking + spiral OR straight tli_coast ──
  if (translunarType === 'spiral') {
    // Chandrayaan-class multi-burn perigee raise. Compresses to ~50% of
    // outbound MET to leave room for lunar approach phases. Rotate the
    // spiral so it terminates at the Moon's azimuth (otherwise tli_coast
    // has to arc halfway around Earth to bridge the gap).
    const moonAzimuth = Math.atan2(moonAtFlyby.z, moonAtFlyby.x);
    const spiralPts = spiralEarth(
      parkingAlt,
      A_MOON_KM - R_EARTH_EQ_KM - 10000,
      5,
      192,
      moonAzimuth,
    );
    const spiralEndMET = transit_days * 0.5;
    phases.push({
      type: 'spiral_earth',
      start_met_days: metCursor,
      end_met_days: spiralEndMET,
      points: spiralPts,
    });
    metCursor = spiralEndMET;
    lastPoint = spiralPts[spiralPts.length - 1];
  } else {
    const parkingPts = opts.planes
      ? parkingOrbitTo(
          parkingAlt,
          opts.planes.parkingPole,
          tliPointFor(moonAtFlyby, parkingAlt),
          parkingRevs,
          Math.ceil(64 * parkingRevs),
        )
      : parkingOrbit(parkingAlt, parkingInc, parkingRevs, 96);
    // Bumped 0.04 → 0.10 of transit_days so the parking phase plays for
    // enough real-time at default simSpeed for the Earth close-up zoom
    // transition to read. Still a small fraction of total mission time.
    const parkingEndMET = okTli ?? transit_days * 0.1;
    phases.push({
      type: 'parking',
      start_met_days: 0,
      end_met_days: parkingEndMET,
      points: parkingPts,
    });
    metCursor = parkingEndMET;
    lastPoint = parkingPts[parkingPts.length - 1];
  }

  // ── 2. Translunar coast ──
  // For arrival_type='flyby' (Apollo 13 free-return) we truncate the
  // tli_coast end so the new lunar_flyby phase (below) gets a non-
  // overlapping MET window. Same applies for impact landers and orbit
  // arrivals — the lunar phase takes over at periselene-time, not at
  // arr_day. For arrival types we don't add a lunar phase for, the
  // tli_coast continues to its original end.
  const flybyMET = okArrival ?? Math.min(transit_days * 0.5, Math.max(0.5, transit_days - 0.5));
  const flybyDuration = Math.min(1.0, transit_days * 0.2);
  const tliCoastPts =
    opts.planes && translunarType !== 'spiral'
      ? coastFromTli(lastPoint, moonAtFlyby, periselene, opts.planes.coast)
      : translunarCoast(lastPoint, moonAtFlyby, periselene, 192);
  const tliEndMET =
    arrivalType === 'flyby' ? Math.max(metCursor, flybyMET - flybyDuration / 2) : arrivalMET;
  phases.push({
    type: 'tli_coast',
    start_met_days: metCursor,
    end_met_days: tliEndMET,
    points: tliCoastPts,
  });
  metCursor = tliEndMET;
  lastPoint = tliCoastPts[tliCoastPts.length - 1];

  // ── 3. Lunar arrival phase ──
  if (arrivalType === 'flyby') {
    // Free-return / hybrid (Apollo 13): the spacecraft swings past at
    // periselene and (for return_trip) curves back to Earth. PRIOR to
    // this slice we skipped adding a phase, leaving the auto-zoom
    // dispatcher stuck on tli_coast (an EARTH_PHASE_TYPE) through the
    // entire mission — including the iconic swing-by beat — so the
    // camera never zoomed in on the Moon. Now we add a short
    // lunar_flyby phase (LUNAR_PHASE_TYPES recognised) centred on the
    // periselene moment so the hero composition can engage. Phase
    // length is 1 day (~16 % of an Apollo-13-class 6-day mission)
    // which gives the lerp wall-clock time to converge.
    // Apollo 13's transit_days = 6 is the FULL mission duration, not
    // time-to-Moon (Apollo 11 transit_days = 4 = one-way). For round-
    // trip free-return missions the swing-by happens MID-mission, so
    // Moon-at-flyby_day (transit_days end) is the wrong reference —
    // use Moon-at-swingby instead so the phase points sit on the
    // actual periselene location. moonAtFlyby is computed from
    // dep_day_sim + transit_days; we use dep_day_sim + flybyMET.
    const moonAtSwingby = is_return_trip ? moonEciPos(dep_day_sim + flybyMET) : moonAtFlyby;
    const flybyPts = lunarFlyby(moonAtSwingby, periselene, 48);
    phases.push({
      type: 'lunar_flyby',
      start_met_days: tliEndMET,
      end_met_days: tliEndMET + flybyDuration,
      points: flybyPts,
    });
    metCursor = tliEndMET + flybyDuration;
    // lastPoint stays as the tli_coast terminus (already at periselene)
    // — tei_coast will pick up from there if there's a return trip.
  } else if (arrivalType === 'impact') {
    // Direct hard-land (Luna 9). No orbit; tli_coast terminus IS the
    // descent. Add a short impact segment for visual continuity.
    const surfacePoint: Vec3Km = {
      x: moonAtFlyby.x + (lastPoint.x - moonAtFlyby.x) * (R_MOON_KM / (R_MOON_KM + periselene)),
      y: moonAtFlyby.y + (lastPoint.y - moonAtFlyby.y) * (R_MOON_KM / (R_MOON_KM + periselene)),
      z: moonAtFlyby.z + (lastPoint.z - moonAtFlyby.z) * (R_MOON_KM / (R_MOON_KM + periselene)),
    };
    const impactPts = linear(lastPoint, surfacePoint, 48);
    // Widen the impact phase from transit_days * 0.01 (Luna 9's 0.03 d
    // = 43 min — too tight for the camera lerp to converge before the
    // window closes). Use the same fraction the orbit path uses below
    // (0.15) so impact landers have the same on-screen dwell as orbit
    // landers. Caller's lerp 0.022 takes ~7 s wall-clock at 60 fps; at
    // default 1× sim speed that's plenty within a 0.5-d window.
    const impactPhaseMET = Math.min(0.5, transit_days * 0.15);
    phases.push({
      type: 'descent',
      start_met_days: metCursor,
      end_met_days: metCursor + impactPhaseMET,
      points: impactPts,
    });
    metCursor += impactPhaseMET;
    lastPoint = surfacePoint;
  } else if (
    arrivalType === 'orbit' ||
    arrivalType === 'orbit_and_land' ||
    arrivalType === 'lor_orbit'
  ) {
    // Lunar orbit insertion. Pass lastPoint so the orbit / spiral
    // starts at the tli_coast endpoint exactly (no gap). MET budget
    // for the lunar phase bumped from 0.15/0.08 to 0.4/0.15 — Apollo
    // missions actually spent ~30 % of total flight in lunar
    // operations (orbit, surface stay, etc.), so this is closer to
    // physical truth, and it gives the auto-zoom enough on-screen time
    // to read.
    const descentBudget = arrivalType === 'orbit_and_land' ? transit_days * 0.02 : 0;
    const lunarPhaseMET =
      okTei != null
        ? Math.max(0.05, okTei - metCursor - descentBudget)
        : is_return_trip
          ? transit_days * 0.4
          : transit_days * 0.15;
    if (translunarType === 'spiral') {
      const spiralLunarPts = spiralLunar(moonAtFlyby, lastPoint, lunarAlt, 3, 96);
      phases.push({
        type: 'spiral_lunar',
        start_met_days: metCursor,
        end_met_days: metCursor + lunarPhaseMET,
        points: spiralLunarPts,
      });
      lastPoint = spiralLunarPts[spiralLunarPts.length - 1];
    } else {
      const orbitPts = lunarOrbit(moonAtFlyby, lunarAlt, lunarInc, 1.5, 96, lastPoint);
      phases.push({
        type: 'lunar_orbit',
        start_met_days: metCursor,
        end_met_days: metCursor + lunarPhaseMET,
        points: orbitPts,
      });
      lastPoint = orbitPts[orbitPts.length - 1];
    }
    metCursor += lunarPhaseMET;

    // Add descent only for arrivalType === 'orbit_and_land' (the
    // explicit lander signal). Plain 'orbit' is an orbiter-only mission
    // (LRO, Clementine, Chandrayaan-1) — its trajectory ends in orbit,
    // not on the surface.
    let lunarPhaseExitDay = flyby_day + lunarPhaseMET;
    if (arrivalType === 'orbit_and_land') {
      const descentMET = transit_days * 0.02;
      const descentPts = descent(lastPoint, moonAtFlyby, 48);
      phases.push({
        type: 'descent',
        start_met_days: metCursor,
        end_met_days: metCursor + descentMET,
        points: descentPts,
      });
      metCursor += descentMET;
      lunarPhaseExitDay += descentMET;
      lastPoint = descentPts[descentPts.length - 1];
    }

    // Time-consistency: the spacecraft has been co-moving with the Moon
    // throughout the lunar phase. By the time the next (Earth-frame)
    // phase begins, its absolute ECI position has shifted by however
    // far the Moon has drifted in its orbit. Apply that delta to
    // lastPoint here so tei_coast departs from the spacecraft's true
    // current location rather than teleporting back to the flyby point.
    // (Moon-relative phase points themselves stay anchored to
    // moonAtFlyby — the renderer applies the delta via the moonFrameGroup.)
    if (is_return_trip) {
      const moonAtExit = moonEciPos(lunarPhaseExitDay);
      lastPoint = {
        x: lastPoint.x + (moonAtExit.x - moonAtFlyby.x),
        y: lastPoint.y + (moonAtExit.y - moonAtFlyby.y),
        z: lastPoint.z + (moonAtExit.z - moonAtFlyby.z),
      };
    }
  }

  // ── 4. Return: tei_coast (Apollo / Luna sample-return) or LOR + tei_coast ──
  //
  // Re-entry interface point matters: picking it directly anti-parallel
  // to the apogee makes the chord pass through Earth's centre and the
  // Keplerian arc degenerates to a straight line. Real free-return
  // geometry brings the spacecraft back from ~150° prograde of where it
  // left (Earth-Moon system rotates during the coast). Offsetting the
  // azimuth here breaks the collinearity and produces a visibly curved
  // return leg.
  const buildReentryPoint = (apogee: Vec3Km): Vec3Km => {
    const apogeeAzimuth = Math.atan2(apogee.z, apogee.x);
    const returnAzimuth = apogeeAzimuth + (150 * Math.PI) / 180;
    const reentryR = R_EARTH_EQ_KM + 120;
    return {
      x: Math.cos(returnAzimuth) * reentryR,
      y: 0,
      z: Math.sin(returnAzimuth) * reentryR,
    };
  };

  if (is_return_trip && returnType !== 'none') {
    const reentry = buildReentryPoint(lastPoint);
    const teiPts = transEarthCoast(lastPoint, reentry, 192);
    const teiEndMET = okReturn ?? transit_days * 2;
    phases.push({
      type: 'tei_coast',
      start_met_days: metCursor,
      end_met_days: teiEndMET,
      points: teiPts,
    });
  } else if (is_return_trip && arrivalType === 'flyby') {
    // Free-return: tli_coast terminus → back to Earth. No explicit
    // TEI burn; lunar gravity bends the trajectory back.
    const reentry = buildReentryPoint(lastPoint);
    const teiPts = transEarthCoast(lastPoint, reentry, 192);
    phases.push({
      type: 'tei_coast',
      start_met_days: metCursor,
      end_met_days: okReturn ?? transit_days * 2,
      points: teiPts,
    });
  }

  const total_days = is_return_trip ? transit_days * 2 : transit_days;
  const moon_track: Vec3Km[] = [];
  const moonSteps = 96;
  for (let i = 0; i <= moonSteps; i++) {
    const t = i / moonSteps;
    moon_track.push(moonEciPos(dep_day_sim + t * total_days));
  }

  return {
    phases,
    moon_track,
    closest_approach_km: R_MOON_KM + periselene,
  };
}

/**
 * The data's holds: runs of 3+ consecutive stored samples (schematic frame) at one point. A lunar
 * orbit sampled every ~2 h moves ±~2,000 km between samples (Apollo 11's stay), so near the Moon
 * (> 300,000 km from Earth) consecutive samples within 5,000 km count as the same hold; elsewhere
 * within 10 km.
 */
function findHolds(
  waypoints: Array<[number, number, number, number]>,
): Array<{ start: number; end: number }> {
  const IDENTICAL_TOL_KM = 10;
  const LUNAR_HOLD_TOL_KM = 5000;
  const MIN_RUN = 3;
  const holds: Array<{ start: number; end: number }> = [];
  let curStart = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const [, x, y, z] = waypoints[i];
    const [, px, py, pz] = waypoints[i - 1];
    const tol =
      Math.hypot(x, y, z) > 300000 && Math.hypot(px, py, pz) > 300000
        ? LUNAR_HOLD_TOL_KM
        : IDENTICAL_TOL_KM;
    const same = Math.abs(x - px) < tol && Math.abs(y - py) < tol && Math.abs(z - pz) < tol;
    if (!same) {
      if (i - curStart >= MIN_RUN) holds.push({ start: curStart, end: i - 1 });
      curStart = i;
    }
  }
  if (waypoints.length - curStart >= MIN_RUN)
    holds.push({ start: curStart, end: waypoints.length - 1 });
  return holds;
}

function buildFromWaypoints(
  waypoints: Array<[number, number, number, number]>,
  dep_day_sim: number,
  transit_days: number,
  published = false,
  timesFlown = false,
): CislunarTrajectory {
  // The waypoints are kept in the schematic Earth-Moon frame (departure at sim-day 0, a circular
  // Moon); each is laid on the real Moon at its real date (waypointOnRealMoon, RFC-046).
  // Climbing or falling faster than 25 km/s between two samples cannot be flown (Earth escape
  // is 11): older generator output clamped its last samples back to the Moon after splashdown.
  // Cut the list there. Radial speed, not distance: a lunar stay is held at the arrival-day
  // Moon and the trip home starts where the Moon has moved to — a big sideways jump in the
  // data that the renderer's hold (pinned to the live Moon) makes continuous on screen.
  let end = waypoints.length;
  for (let i = 1; i < waypoints.length; i++) {
    const [ta, ax, ay, az] = waypoints[i - 1];
    const [tb, bx, by, bz] = waypoints[i];
    const dtS = Math.max(1, (tb - ta) * 86400);
    if (Math.abs(Math.hypot(bx, by, bz) - Math.hypot(ax, ay, az)) / dtS > 25) {
      end = i;
      break;
    }
  }
  // A hold (the data's run of near-identical samples: a craft parked at the Moon) is found in the
  // stored coordinates; the generator parks the craft at the flyby-day Moon (MET transit_days), so
  // its samples are read against that Moon and each laid on the real Moon at its own date: the
  // parked craft rides the live Moon.
  // A published path (JPL Horizons, toSchematicFrame) is written sample by sample against the
  // Moon of its own date, holds included. A generated hold parks the craft round a fixed point,
  // where the Moon was at whatever MET the generator chose (Luna 16: its LOI, MET 5): its samples
  // are the Moon plus their offset from the hold's centre, laid on the real Moon's frame by the
  // centre's direction (holdSampleOnRealMoon), as the circle drew them.
  const raw = waypoints.slice(0, end);
  const holds = published ? [] : findHolds(raw);
  const inHold: Array<{ cx: number; cy: number; cz: number } | null> = raw.map(() => null);
  for (const h of holds) {
    const n = h.end - h.start + 1;
    const c = { cx: 0, cy: 0, cz: 0 };
    for (let i = h.start; i <= h.end; i++) {
      c.cx += raw[i][1] / n;
      c.cy += raw[i][2] / n;
      c.cz += raw[i][3] / n;
    }
    for (let i = h.start; i <= h.end; i++) inHold[i] = c;
  }
  waypoints = raw.map((w, i) => {
    const c = inHold[i];
    const p = c ? holdSampleOnRealMoon(w, c, dep_day_sim) : waypointOnRealMoon(w, dep_day_sim);
    return [w[0], p.x, p.y, p.z];
  });
  const points: Vec3Km[] = waypoints.map(([, x, y, z]) => ({ x, y, z }));

  // First pass — per-waypoint distance to Moon (just for
  // closest_approach_km; hold-pattern detection below uses
  // waypoint coordinates directly).
  let closest_approach_km = Infinity;
  for (let i = 0; i < waypoints.length; i++) {
    const [metDays, x, y, z] = waypoints[i];
    const m = moonEciPos(dep_day_sim + metDays);
    const d = Math.hypot(x - m.x, y - m.y, z - m.z);
    if (d < closest_approach_km) {
      closest_approach_km = d;
    }
  }

  if (published) {
    const phases = publishedPhases(waypoints, points, dep_day_sim, transit_days);
    const moon_track = waypoints.map(([metDays]) => moonEciPos(dep_day_sim + metDays));
    attachPointTimes(phases, points, waypoints);
    for (const ph of phases) smoothPhase(ph);
    return { phases, moon_track, closest_approach_km };
  }

  // Synthesize phases by detecting the data designer's "swing-by hold"
  // pattern: a run of 3+ consecutive waypoints with identical (or near-
  // identical) (x, y, z) coordinates. Tier 1.5 hybrid mission data
  // (Apollo 13 et al.) "parks" the spacecraft at periselene during the
  // swing-by since the analytic model can't compute the dynamic
  // periselene pass — leaving a stuck-position signature that's a
  // robust detector regardless of whether the stylized moonEciPos model
  // happens to align with the waypoint's absolute coords.
  //
  // Pre-this-slice we returned a single tli_coast spanning the whole
  // trajectory, so findActiveCislunarPhase saw an EARTH_PHASE_TYPE
  // through the lunar swing-by / impact / descent and never zoomed in.
  const phases: CislunarPhase[] = [];
  // Find ALL hold runs (3+ consecutive identical waypoints within
  // ~10 km tolerance). Apollo missions park the spacecraft at LOI,
  // surface stay, AND TEI — earlier "pick the longest" approach
  // missed the LOI hero for Apollo 17 because surface-stay was
  // longer than LOI.
  // The holds were found in the stored coordinates above (findHolds).
  if (holds.length > 0) {
    const moonAtFlyby = moonEciPos(dep_day_sim + transit_days);
    // Surface contact only when closest_approach was logged at the
    // surface (Luna 9 impact, Apollo 11 landing — closest ≤ R_MOON +
    // ~50 km). Otherwise default to lunar_flyby. Same flag applies
    // to all holds in the mission — can't distinguish per-hold
    // without per-event signal.
    const isSurfaceContact = closest_approach_km <= R_MOON_KM + 50;
    const lunarPhaseType: CislunarPhase['type'] = isSurfaceContact ? 'descent' : 'lunar_flyby';
    // Phases interleave: tli_coast (outbound) → hold[0] →
    // tli_coast (between) → hold[1] → … → tei_coast (after last).
    // First segment: 0 → first hold start.
    if (holds[0].start > 0) {
      phases.push({
        type: 'tli_coast',
        start_met_days: waypoints[0][0],
        end_met_days: waypoints[holds[0].start][0],
        points: points.slice(0, holds[0].start + 1),
      });
    }
    for (let h = 0; h < holds.length; h++) {
      const { start: lo, end: hi } = holds[h];
      // lunar_flyby / descent are MOON_LOCAL_PHASE_TYPES — caller
      // hard-codes moonRefPos = moonEciPos(flyby_day = dep + transit_days).
      // Points = moonAtFlyby + the sample's offset from the live Moon at its own date, so it rides
      // the Moon AND keeps the lunar orbit the generator drew (110 km up for Apollo).
      const lunarLocalPoints: Vec3Km[] = [];
      for (let i = lo; i <= hi; i++) {
        const m = moonEciPos(dep_day_sim + waypoints[i][0]);
        lunarLocalPoints.push({
          x: moonAtFlyby.x + points[i].x - m.x,
          y: moonAtFlyby.y + points[i].y - m.y,
          z: moonAtFlyby.z + points[i].z - m.z,
        });
      }
      phases.push({
        type: lunarPhaseType,
        start_met_days: waypoints[lo][0],
        end_met_days: waypoints[hi][0],
        points: lunarLocalPoints,
      });
      // Inter-hold cruise OR final return.
      const isLast = h === holds.length - 1;
      if (isLast) {
        if (hi < waypoints.length - 1) {
          phases.push({
            type: 'tei_coast',
            start_met_days: waypoints[hi][0],
            end_met_days: waypoints[waypoints.length - 1][0],
            // The hold sits on the arrival-day Moon; the trip home leaves the Moon where it is
            // when the stay ends. Starting from the held point drew a chord across the plot
            // (Apollo 11: 245,000 km) that no spacecraft flew.
            points: [moonEciPos(dep_day_sim + waypoints[hi][0]), ...points.slice(hi + 1)],
          });
        }
      } else {
        const nextStart = holds[h + 1].start;
        if (nextStart > hi) {
          phases.push({
            type: 'tli_coast',
            start_met_days: waypoints[hi][0],
            end_met_days: waypoints[nextStart][0],
            points: points.slice(hi, nextStart + 1),
          });
        }
      }
    }
  } else {
    // No lunar proximity (deep cruise like Pioneer-class; fallback).
    phases.push({
      type: 'tli_coast',
      start_met_days: waypoints[0][0],
      end_met_days: waypoints[waypoints.length - 1][0],
      points,
    });
  }

  const moon_track: Vec3Km[] = waypoints.map(([metDays]) => moonEciPos(dep_day_sim + metDays));

  // Older hybrid (tier 1.5) waypoints are stamped evenly by index, not by when the craft was
  // there (Apollo 11's sat 10,000 km out a day after TLI): their coasts are placed by Kepler's
  // second law instead (sample-cislunar-spacecraft.ts). Output marked 'flown' carries real times.
  if (timesFlown) attachPointTimes(phases, points, waypoints);
  for (const ph of phases) smoothPhase(ph);
  return { phases, moon_track, closest_approach_km };
}

/** A waypoint coast's points are slices of the waypoint path: give each its waypoint's MET (a
 *  point the builder made up, like a coast's first point at the Moon, takes the phase start). */
function attachPointTimes(
  phases: CislunarPhase[],
  points: Vec3Km[],
  waypoints: Array<[number, number, number, number]>,
): void {
  const metOf = new Map<Vec3Km, number>();
  points.forEach((p, i) => metOf.set(p, waypoints[i][0]));
  for (const ph of phases) {
    if (ph.type !== 'tli_coast' && ph.type !== 'tei_coast') continue;
    const t = ph.points.map((p, i) => metOf.get(p) ?? (i === 0 ? ph.start_met_days : NaN));
    if (t.every((v, i) => Number.isFinite(v) && (i === 0 || v >= t[i - 1]))) ph.point_met_days = t;
  }
}

/** Smooth a phase's points; its point times follow, linear within each authored segment. */
function smoothPhase(ph: CislunarPhase): void {
  const n = ph.points.length;
  ph.points = smoothPhasePoints(ph.points);
  const t = ph.point_met_days;
  if (!t || ph.points.length === n) return;
  const per = SMOOTH_SAMPLES_PER_SEGMENT;
  const out = [t[0]];
  for (let k = 0; k < n - 1; k++)
    for (let j = 1; j <= per; j++) out.push(t[k] + ((t[k + 1] - t[k]) * j) / per);
  ph.point_met_days = out.length === ph.points.length ? out : undefined;
}

/** The Moon's sphere of influence (km): inside it a published path is drawn Moon-relative. */
export const MOON_SOI_KM = 66_100;

/**
 * Phases of a published (tier_2_published) ephemeris path: a real flight is not parked at the
 * Moon, so the "swing-by hold" heuristic does not apply (it would pin both Artemis I flybys to
 * the Moon of `transit_days`). Each run inside the Moon's sphere of influence is a lunar_flyby
 * phase stored Moon-relative: the point's offset from the Moon at its own MET, added to the
 * reference Moon the renderer subtracts (moonEciPos(dep + transit_days)), so a pass rides the
 * live Moon. Outside, the absolute points already sit on the drawn Moon's frame: tli_coast
 * before the last pass, tei_coast after it.
 */
function publishedPhases(
  waypoints: Array<[number, number, number, number]>,
  points: Vec3Km[],
  dep_day_sim: number,
  transit_days: number,
): CislunarPhase[] {
  const moonRef = moonEciPos(dep_day_sim + transit_days);
  const near = waypoints.map(([met], i) => {
    const m = moonEciPos(dep_day_sim + met);
    return Math.hypot(points[i].x - m.x, points[i].y - m.y, points[i].z - m.z) < MOON_SOI_KM;
  });
  const runs: Array<{ lo: number; hi: number; near: boolean }> = [];
  for (let i = 0; i < near.length; i++) {
    const last = runs[runs.length - 1];
    if (last && last.near === near[i]) last.hi = i;
    else runs.push({ lo: i, hi: i, near: near[i] });
  }
  const lastNear = runs.reduce((acc, r, idx) => (r.near ? idx : acc), -1);
  const phases: CislunarPhase[] = [];
  runs.forEach((r, idx) => {
    // Coast runs share their end points with the neighbouring runs so the line is continuous.
    const lo = r.near ? r.lo : Math.max(0, r.lo - 1);
    const hi = r.near ? r.hi : Math.min(points.length - 1, r.hi + 1);
    if (hi <= lo && !r.near) return;
    if (r.near) {
      const pts: Vec3Km[] = [];
      for (let i = lo; i <= hi; i++) {
        const m = moonEciPos(dep_day_sim + waypoints[i][0]);
        pts.push({
          x: moonRef.x + points[i].x - m.x,
          y: moonRef.y + points[i].y - m.y,
          z: moonRef.z + points[i].z - m.z,
        });
      }
      phases.push({
        type: 'lunar_flyby',
        start_met_days: waypoints[lo][0],
        end_met_days: waypoints[hi][0],
        points: pts,
      });
    } else {
      phases.push({
        type: lastNear >= 0 && idx > lastNear ? 'tei_coast' : 'tli_coast',
        start_met_days: waypoints[lo][0],
        end_met_days: waypoints[hi][0],
        points: points.slice(lo, hi + 1),
      });
    }
  });
  return phases;
}

/** Samples per authored segment when a waypoint phase is drawn. */
export const SMOOTH_SAMPLES_PER_SEGMENT = 8;

/** A segment whose spline strays further than this fraction of its own length from the straight
 *  chord stays a chord: Catmull-Rom overshoots where a long hop sits between short ones (a spiral
 *  ending in a 400,000 km leap sent Chandrayaan-3's path to twice the Moon's distance). */
const MAX_SPLINE_DEVIATION = 0.25;

/** A waypoint phase is a coarse polyline (about 30 points over days, with chords up to 60,000 km);
 *  drawn as is, it shows corners and polygon spirals. This runs it through the same Catmull-Rom
 *  sampler /fly uses for heliocentric paths (`sampleSplineAcrossWaypoints`), uniform in point index,
 *  passing through every authored point. */
export function smoothPhasePoints(
  points: Vec3Km[],
  perSegment = SMOOTH_SAMPLES_PER_SEGMENT,
): Vec3Km[] {
  const n = points.length;
  if (n < 3) return points;
  const sampled = sampleSplineAcrossWaypoints(
    points.map((p, i) => ({ x: p.x, y: p.y, z: p.z, met_days: i })),
    0,
    n - 1,
    (n - 1) * perSegment + 1,
  );
  const out: Vec3Km[] = [points[0]];
  for (let k = 0; k < n - 1; k++) {
    const a = points[k];
    const b = points[k + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const seg: Vec3Km[] = [];
    let straight = false;
    for (let j = 1; j <= perSegment; j++) {
      const s = sampled[k * perSegment + j];
      const t = j / perSegment;
      const lerp = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
      if (Math.hypot(s.x - lerp.x, s.y - lerp.y, s.z - lerp.z) > MAX_SPLINE_DEVIATION * len) {
        straight = true;
      }
      seg.push(j === perSegment ? { x: b.x, y: b.y, z: b.z } : { x: s.x, y: s.y, z: s.z });
      if (straight) break;
    }
    if (straight) {
      seg.length = 0;
      for (let j = 1; j <= perSegment; j++) {
        const t = j / perSegment;
        seg.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    out.push(...seg);
  }
  return out;
}

/**
 * Mission Arc geometry — free-return Mars flyby (ADR-009) via two
 * Keplerian half-ellipses (ADR-010). Pure functions only; the /fly
 * route consumes them and renders into Three.js / Canvas 2D.
 *
 * Coordinate system: heliocentric, ecliptic plane (Y=0 in 3D), x/z
 * spans the orbital plane. Distances in AU. Angles in radians, CCW
 * positive. Time in days from epoch.
 *
 * Constants (μ, Earth/Mars a, T, L0) are sourced from
 * static/data/planets.json via the same lambert-grid.constants
 * module the worker uses, so a single source of truth governs every
 * trajectory in the app.
 */

import { R_EARTH_AU, R_MARS_AU, type DestinationId } from './lambert-grid.constants';
import { bodyOrbit, bodyPosition } from '../ephemeris/bodies';
import { lambert, propagateConic } from './lambert';
import { circularSpeed, visViva } from '../mechanics/orbits';
import { NO_LOOPS, type LoopFamily } from './loops';
import { MU_SUN_AU3_YR2, MU_SUN_AU3_D2, AUPYR_TO_KMS, SIM_DAY_EPOCH_MS } from '../util/constants';

/** Mars-specific Hohmann transfer constants — kept as named exports for
 *  back-compat with /fly free-return rendering (ORRERY DEMO scenario). */
export const A_TRANSFER = (R_EARTH_AU + R_MARS_AU) / 2;
export const E_TRANSFER = (R_MARS_AU - R_EARTH_AU) / (R_MARS_AU + R_EARTH_AU);

/** A position in heliocentric AU coordinates. The historical name is
 *  Vec2 because the Keplerian-arc generation puts every point in the
 *  ecliptic plane (y = 0). The optional `y` carries the out-of-plane
 *  component for missions whose trajectory data does describe a 3D
 *  path — Cassini's VVEJGA, Voyager's grand tour, etc., where the
 *  spline samples carry the small inclination climb from the
 *  `/static/data/trajectories/<id>.json` waypoints. Consumers that
 *  don't care about Y simply read x + z; consumers that do (the
 *  tube geometry and the spacecraft glyph) read `y ?? 0`. */
export type Vec2 = { x: number; z: number; y?: number };

/** Ecliptic AU → the arc frame: x, z in the ecliptic plane, y the height above it. */
const toArc = (p: { x: number; y: number; z: number }): Vec2 => ({ x: p.x, z: p.y, y: p.z });

/** Today as a simulation day (days from 2000-01-01): the default date a ring is drawn for. */
const todaySimDay = () => (Date.now() - SIM_DAY_EPOCH_MS) / 86_400_000;

/** Earth on `day` (days from 2000-01-01): JPL's Keplerian elements, the point the porkchop grids
 *  depart from. */
export function earthPos(day: number): Vec2 {
  return toArc(bodyPosition('earth', day));
}

/** Earth's orbit as it stands on `day`. */
export function earthOrbitPath(steps = 256, day = todaySimDay()): Vec2[] {
  return bodyOrbit('earth', day, steps).map(toArc);
}

/** Mars on `day`. */
export function marsPos(day: number): Vec2 {
  return destinationPos(day, 'mars');
}

/** A destination's orbit as it stands on `day` (JPL elements for a planet, the Horizons
 *  snapshot for a small body), so a drawn ring passes through the body. */
export function orbitPath(id: DestinationId, steps = 256, day = todaySimDay()): Vec2[] {
  return bodyOrbit(id, day, steps).map(toArc);
}

/** Where a destination is on `day`: the planets from JPL's Keplerian elements, Pluto and the
 *  small bodies from their JPL Horizons orbits. y is the height above the ecliptic. */
export function destinationPos(day: number, id: DestinationId): Vec2 {
  return toArc(bodyPosition(id, day));
}

/**
 * Outbound half-ellipse from Earth (ν=0) to the destination (ν=π).
 * The ellipse's line of apsides is rotated so the start sits at
 * Earth's actual launch position (depPos).
 *
 * Outer destinations (Mars, Jupiter, Saturn): perihelion at Earth
 * (ν=0), aphelion at destination (ν=π). e is the standard positive
 * eccentricity.
 *
 * Inner destinations (Mercury, Venus): the geometry flips — aphelion
 * at Earth (ν=0), perihelion at destination (ν=π). We encode this
 * with a signed eccentricity (negative for inner targets) so the
 * conic equation r = a(1−e²)/(1+e·cos ν) gives r = R_EARTH at ν=0
 * regardless of direction.
 *
 * Defaults to Mars's transfer ellipse for back-compat with the
 * original Mars-only signature.
 *
 * Returns `steps + 1` points sweeping ν: 0 → π.
 */
export function outboundArc(
  depPos: Vec2,
  steps: number,
  destA = R_MARS_AU,
  arrivalVInfKms?: number,
): Vec2[] {
  const depAngle = Math.atan2(depPos.z, depPos.x);
  const a = (R_EARTH_AU + destA) / 2;
  // Signed eccentricity: positive for outer destinations, negative
  // for inner. Both keep ν=0 at Earth, ν=π at destination.
  let eSigned = (destA - R_EARTH_AU) / (destA + R_EARTH_AU);

  // V∞ shaping (v0.1.10 / closes carry-over from v0.1.9 ADR-027). When
  // a real arrival V∞ is supplied (from `mission.flight.arrival
  // .v_infinity_km_s`), bend the arc slightly so two missions to the
  // same dest+dates render visibly distinct trajectories. The bend is
  // a visual approximation, not a true Lambert solution — full
  // re-solve would belong in the Lambert worker.
  if (arrivalVInfKms != null && arrivalVInfKms > 0) {
    // Compute the Hohmann-baseline V∞ for the destination via vis-viva.
    // µ_Sun = 4π² in AU³/yr²; AU/yr → km/s = 4.7404 (IAU 2012). Both from ../util/constants (D10).
    const vTransferArrival = visViva(destA, a, MU_SUN_AU3_YR2) * AUPYR_TO_KMS;
    const vDestCircular = circularSpeed(destA, MU_SUN_AU3_YR2) * AUPYR_TO_KMS;
    const hohmannVInfKms = Math.abs(vTransferArrival - vDestCircular);
    if (hohmannVInfKms > 0.1) {
      const ratio = arrivalVInfKms / hohmannVInfKms;
      // Clamp the bend so a 3× V∞ doesn't render an unphysical loop.
      const bend = Math.max(-0.4, Math.min(0.6, ratio - 1));
      eSigned += Math.sign(eSigned || 1) * bend * 0.12;
    }
  }

  const eSqr = eSigned * eSigned;
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const nu = (Math.PI * i) / steps;
    const r = (a * (1 - eSqr)) / (1 + eSigned * Math.cos(nu));
    const xl = r * Math.cos(nu);
    const zl = r * Math.sin(nu);
    pts.push({
      x: xl * Math.cos(depAngle) - zl * Math.sin(depAngle),
      z: xl * Math.sin(depAngle) + zl * Math.cos(depAngle),
    });
  }
  return pts;
}

/**
 * Transfer ellipse — true Keplerian arc from p1 to p2 with Sun at
 * one focus. Both endpoints land EXACTLY on the input positions, so
 * /fly can pin the arc start to live earthPos(dep_day) and the arc
 * end to live destPos(arr_day) without drift.
 *
 * Semi-major axis is the Hohmann-style baseline a = (r1 + r2) / 2.
 * Not a Lambert solution — TOF is not constrained — but visually a
 * proper ellipse with Sun at focus, sweeping from p1 to p2 in the
 * CCW (prograde) direction. Replaces the older outboundArc +
 * post-hoc rotation, which could only pin one endpoint.
 *
 * Direction: prograde (CCW) sweep from p1's heliocentric angle to
 * p2's heliocentric angle. For inner planets (Venus, Mercury) where
 * p2's r is smaller than p1's, the arc still works — perihelion
 * shifts toward the inner planet automatically.
 *
 * Optional `arrivalVInfKms` (from `mission.flight.arrival.v_infinity_km_s`)
 * applies the same visual bend model as `outboundArc`: endpoints stay
 * fixed (sin² envelope along the chord normal); mid-arc shifts so two
 * missions with the same dates but different V∞ do not draw identical
 * curves. Not a Lambert re-solve — ADR-027 / GitHub #30.
 */
export function transferEllipse(
  p1: Vec2,
  p2: Vec2,
  steps: number,
  arrivalVInfKms?: number | null,
): Vec2[] {
  const r1 = Math.hypot(p1.x, p1.z);
  const r2 = Math.hypot(p2.x, p2.z);
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const chord = Math.hypot(dx, dz);
  const a = (r1 + r2) / 2;

  // F2 (other focus) lies at the intersection of two circles:
  //   |P - p1| = 2a - r1
  //   |P - p2| = 2a - r2
  // Solved in the chord's local frame.
  const rA = 2 * a - r1;
  const rB = 2 * a - r2;
  const aProj = (chord * chord + rA * rA - rB * rB) / (2 * chord);
  const hSqr = rA * rA - aProj * aProj;
  const h = Math.sqrt(Math.max(0, hSqr));
  const mx = p1.x + (dx * aProj) / chord;
  const mz = p1.z + (dz * aProj) / chord;
  const perpX = -dz / chord;
  const perpZ = dx / chord;
  const F2candidates: Vec2[] = [
    { x: mx + h * perpX, z: mz + h * perpZ },
    { x: mx - h * perpX, z: mz - h * perpZ },
  ];

  // CCW transfer angle in heliocentric frame, in [0, 2π).
  const ang1 = Math.atan2(p1.z, p1.x);
  const ang2 = Math.atan2(p2.z, p2.x);
  let desiredSweep = ang2 - ang1;
  while (desiredSweep <= 0) desiredSweep += 2 * Math.PI;
  while (desiredSweep > 2 * Math.PI) desiredSweep -= 2 * Math.PI;

  // Pick the F2 whose resulting elliptic CCW sweep from p1 to p2
  // matches the desired heliocentric transfer angle most closely.
  // The two candidates produce mirror-image ellipses; only one has
  // the CCW arc that flows in the prograde direction.
  let best: { F2: Vec2; sweep: number; nu1: number; periAngle: number } | null = null;
  for (const F2 of F2candidates) {
    const periAngle = Math.atan2(-F2.z, -F2.x);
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
  // Guaranteed by the loop above; assert for type narrowing.
  if (!best) throw new Error('transferEllipse: no focus solution');

  const cMag = Math.hypot(best.F2.x, best.F2.z) / 2;
  const e = cMag / a;
  const p = a * (1 - e * e);

  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const nu = best.nu1 + (best.sweep * i) / steps;
    const r = p / (1 + e * Math.cos(nu));
    const ang = nu + best.periAngle;
    pts.push({ x: r * Math.cos(ang), z: r * Math.sin(ang) });
  }

  if (
    arrivalVInfKms != null &&
    arrivalVInfKms > 0 &&
    chord > 1e-15 &&
    Number.isFinite(arrivalVInfKms)
  ) {
    const vTransferArrival = visViva(r2, a, MU_SUN_AU3_YR2) * AUPYR_TO_KMS;
    const vDestCircular = circularSpeed(r2, MU_SUN_AU3_YR2) * AUPYR_TO_KMS;
    const hohmannVInfKms = Math.abs(vTransferArrival - vDestCircular);
    if (hohmannVInfKms > 0.1) {
      const ratio = arrivalVInfKms / hohmannVInfKms;
      const bend = Math.max(-0.4, Math.min(0.6, ratio - 1));
      const px = -dz / chord;
      const pz = dx / chord;
      const amp = chord * 0.15 * bend;
      for (let i = 0; i <= steps; i++) {
        const w = Math.sin((Math.PI * i) / steps) ** 2;
        pts[i] = { x: pts[i].x + px * amp * w, z: pts[i].z + pz * amp * w };
      }
    }
  }

  return pts;
}

/**
 * Return arc — parametric sweep from Mars flyby to Earth arrival.
 * Per ADR-009 + the P03 prototype's implementation, this takes the
 * LONG CCW path (≈321.5°) so the spacecraft loops around most of the
 * Sun rather than cutting across, matching the actual free-return
 * geometry.
 *
 * Radius follows a cosine profile: R_MARS at start → A_TRANSFER at
 * midpoint → R_EARTH at end. Not strictly Keplerian (the true
 * solution involves a second ellipse with shifted perihelion), but
 * visually correct for the educational view at the prototype's level
 * of fidelity.
 */
export function returnArc(marsArr: Vec2, earthRet: Vec2, steps: number): Vec2[] {
  const marsAngle = Math.atan2(marsArr.z, marsArr.x);
  const earthAngle = Math.atan2(earthRet.z, earthRet.x);
  let sweep = earthAngle - marsAngle;
  if (sweep > 0) sweep -= 2 * Math.PI;
  const longSweep = 2 * Math.PI + sweep;

  const pts: Vec2[] = [];
  // Radius eases from the endpoints' own distances (Mars is eccentric, not at R_MARS_AU).
  const rMars = Math.hypot(marsArr.x, marsArr.z);
  const rEarth = Math.hypot(earthRet.x, earthRet.z);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = marsAngle + longSweep * t;
    const c = Math.cos(Math.PI * t);
    const r = (rMars * (1 + c) + rEarth * (1 - c)) / 2;
    pts.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r });
  }
  return pts;
}

/**
 * Spacecraft heliocentric position at the given simulation day, given
 * the mission timeline. Linearly interpolates between adjacent
 * waypoints on whichever arc we're currently on (out vs return) so
 * the spacecraft glides smoothly along the rendered curve instead of
 * snapping to one waypoint at a time. Endpoints (depDay, arrDay)
 * still resolve to exact waypoint values, preserving the trajectory-
 * soundness invariants that depend on `pos === out[0]` at depDay.
 */
export interface MissionTimeline {
  dep_day: number;
  flyby_day: number;
  arr_day: number;
  /** A sample return's departure from its target, when it stays there (OSIRIS-REx at Bennu
   *  for 889 days): from flyby_day to ret_day the craft rides `stay`, the target's own track,
   *  and the return leg starts here, not at the arrival. Absent: the return starts at arrival. */
  ret_day?: number;
  /** The target's position from flyby_day to ret_day, evenly in time. */
  stay?: Vec2[];
}

function lerpPoint(arc: Vec2[], t: number): Vec2 {
  if (arc.length === 0) return { x: 0, y: 0, z: 0 };
  if (arc.length === 1) return { x: arc[0].x, y: arc[0].y ?? 0, z: arc[0].z };
  const last = arc.length - 1;
  const f = Math.max(0, Math.min(1, t)) * last;
  const i = Math.min(last - 1, Math.max(0, Math.floor(f)));
  const frac = f - i;
  const a = arc[i];
  const b = arc[i + 1];
  const ay = a.y ?? 0;
  const by = b.y ?? 0;
  return {
    x: a.x + (b.x - a.x) * frac,
    y: ay + (by - ay) * frac,
    z: a.z + (b.z - a.z) * frac,
  };
}

export function spacecraftPos(
  day: number,
  timeline: MissionTimeline,
  out: Vec2[],
  ret: Vec2[],
): { pos: Vec2; phase: 'pre-launch' | 'outbound' | 'return' | 'arrived'; progress: number } {
  // One-way mission detection — ret arc is empty, so flyby_day == arr_day.
  const isOneWay = ret.length === 0;
  const stay = timeline.stay && timeline.stay.length > 0 ? timeline.stay : null;
  const retStart = stay && timeline.ret_day != null ? timeline.ret_day : timeline.flyby_day;
  const outTerminus = stay
    ? stay[stay.length - 1]
    : out.length > 0
      ? out[out.length - 1]
      : { x: 0, z: 0 };

  if (day <= timeline.dep_day) {
    return { pos: out.length > 0 ? out[0] : { x: 0, z: 0 }, phase: 'pre-launch', progress: 0 };
  }
  if (day <= timeline.flyby_day) {
    const span = timeline.flyby_day - timeline.dep_day;
    const t = span > 0 ? (day - timeline.dep_day) / span : 1;
    return { pos: lerpPoint(out, t), phase: 'outbound', progress: t * 0.5 };
  }
  // At the target: ARRIVED, at the leg's midpoint (progress 0.5), until it leaves.
  if (stay && day <= retStart) {
    const span = retStart - timeline.flyby_day;
    const t = span > 0 ? (day - timeline.flyby_day) / span : 1;
    return { pos: lerpPoint(stay, t), phase: 'arrived', progress: 0.5 };
  }
  if (isOneWay) {
    return { pos: outTerminus, phase: 'arrived', progress: 1 };
  }
  if (day <= timeline.arr_day) {
    const span = timeline.arr_day - retStart;
    const t = span > 0 ? (day - retStart) / span : 1;
    return { pos: lerpPoint(ret, t), phase: 'return', progress: 0.5 + t * 0.5 };
  }
  return { pos: ret[ret.length - 1], phase: 'arrived', progress: 1 };
}

/**
 * Heading of the spacecraft along its current path — used to orient
 * the rocket icon in 3D and the chevron in 2D. Returns the unit
 * direction vector pointing forward.
 */
export function spacecraftHeading(
  day: number,
  timeline: MissionTimeline,
  out: Vec2[],
  ret: Vec2[],
): Vec2 {
  const { phase } = spacecraftPos(day, timeline, out, ret);
  if (phase === 'pre-launch') return tangent(out, 0);
  if (phase === 'outbound') {
    const t = (day - timeline.dep_day) / (timeline.flyby_day - timeline.dep_day);
    const i = Math.min(out.length - 2, Math.floor(t * (out.length - 1)));
    return tangent(out, i);
  }
  if (phase === 'return' && ret.length >= 2) {
    const retStart =
      timeline.stay?.length && timeline.ret_day != null ? timeline.ret_day : timeline.flyby_day;
    const t = (day - retStart) / (timeline.arr_day - retStart);
    const i = Math.min(ret.length - 2, Math.floor(t * (ret.length - 1)));
    return tangent(ret, i);
  }
  // Arrived (or empty return): hold last outbound heading.
  // At the target: along the stretch of its track the craft rides now (OSIRIS-REx's 889 days at
  // Bennu go a quarter of the way round the Sun; the last stretch pointed it far off its motion).
  if (timeline.stay && timeline.stay.length >= 2 && day <= (timeline.ret_day ?? -Infinity)) {
    const span = timeline.ret_day! - timeline.flyby_day;
    const t = span > 0 ? (day - timeline.flyby_day) / span : 1;
    return tangent(timeline.stay, Math.floor(Math.max(0, t) * (timeline.stay.length - 1)));
  }
  if (ret.length >= 2) return tangent(ret, ret.length - 2);
  if (out.length >= 2) return tangent(out, out.length - 2);
  return { x: 1, z: 0 };
}

function tangent(arc: Vec2[], i: number): Vec2 {
  if (arc.length < 2) return { x: 1, z: 0 };
  const safeI = Math.max(0, Math.min(arc.length - 2, i));
  const a = arc[safeI];
  const b = arc[safeI + 1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const mag = Math.hypot(dx, dz) || 1;
  return { x: dx / mag, z: dz / mag };
}

/**
 * The transfer a coasting craft flies from `from` (on `depDay`) to `to` (on `arrDay`): Lambert's
 * problem in 3D between the two true positions, prograde, within one revolution or after the
 * `family`'s loops round the Sun (RFC-045), sampled at
 * `steps` + 1 evenly spaced times (a point per index is a point per time step, so the ship speeds
 * up near perihelion as it should). Null only for degenerate input (no time, coincident or exactly
 * opposite points): the caller then keeps its drawn shape.
 */
export function lambertArc(
  from: Vec2,
  to: Vec2,
  depDay: number,
  arrDay: number,
  steps: number,
  family: LoopFamily = NO_LOOPS,
): Vec2[] | null {
  const tof = arrDay - depDay;
  if (!(tof > 0)) return null;
  const r1 = { x: from.x, y: from.z, z: from.y ?? 0 };
  const s = lambert(r1, { x: to.x, y: to.z, z: to.y ?? 0 }, tof, MU_SUN_AU3_D2, {
    revs: family.loops,
    branch: family.branch,
  });
  if (!s) return null;
  const leg = propagateConic(r1, s.v1, MU_SUN_AU3_D2);
  return Array.from({ length: steps + 1 }, (_, i) => {
    if (i === 0) return { ...from };
    if (i === steps) return { ...to };
    const q = leg((tof * i) / steps);
    return { x: q.x, z: q.y, y: q.z };
  });
}

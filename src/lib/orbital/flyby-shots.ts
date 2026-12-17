/**
 * Flyby montage shot-rig library (#371).
 *
 * A flyby plays as a short EDITED SEQUENCE of distinct camera shots that
 * the scene CUTS between on beats — the cinematic grammar of real space
 * animation (Wernquist's Cassini Grand Finale, NASA mission-art) — rather
 * than one continuously-repositioning camera. Each shot here is a pure
 * function of the flyby geometry returning a `ShotFrame` (camera position
 * + look-at + optional fov/roll). The scene adopts the active shot's
 * transform; the schedule + selector (separate module) decides which shot
 * is active at a given MET.
 *
 * Why shots instead of one clever camera: each shot is simple and
 * purpose-built, so constraints that fight inside a single composed angle
 * (ship off the limb, planet dominant, ship not occluded, all at once)
 * are satisfied trivially per-shot — the CHASE shot is locked behind the
 * ship, so the ship can never be occluded; the HERO shot is the composed
 * planet-dominant frame; ESTABLISH is wide; DEPART is the reverse.
 *
 * No Three.js. No DOM. Pure functions over plain data — same testability
 * contract as flyby-camera-plan.ts, which produces the HERO shot.
 */

import { sunSideCamT } from './helio-non-flyby-frame';
import {
  planFlybyShot,
  classifyShot,
  type PlanetComposition,
  type PlanetId,
  type Vec3,
} from './flyby-camera-plan';

/** Ship glyph radius (scene units) used for the hero shot's self-check. */
const HERO_SHIP_VIS_RADIUS = 0.4;

export type ShotKind = 'establish' | 'approach' | 'hero' | 'depart';

export interface ShotFrame {
  /** Camera world position (scene units). */
  position: Vec3;
  /** Camera look-at target (scene units). */
  lookAt: Vec3;
  /** Vertical FOV in degrees (Three.js default 50). Per-shot so the wide
   *  establishing shot can breathe and the hero shot stays tight. */
  fovDeg: number;
  /** Camera roll in radians (e.g. Saturn ring-plane lean). Default 0. */
  rollRad: number;
}

export interface FlybyShotContext {
  planetId: PlanetId;
  /** Planet scene-space xz (at the flyby peak — the body barely moves
   *  over the encounter window). */
  planetPos: { x: number; z: number };
  /** Planet scene render radius. */
  planetRadius: number;
  /** Ship scene-space position sampler (xyz at a MET, or null). */
  shipPosAtMet: (met: number) => Vec3 | null;
  /** Closest-approach MET — the HERO shot composes around this. */
  peakMet: number;
  /** MET to render the moving shots (approach/establish/depart) at — the
   *  live sim MET. The HERO shot ignores this (it holds the iconic frame). */
  met: number;
  /** Optional composition override forwarded to the hero shot (e.g. the
   *  arrival composition for orbit-insertion events). */
  heroComposition?: PlanetComposition;
  /** Optional spatial lead forwarded to the hero shot. */
  heroSeparationRadii?: number;
  /** How many earlier gravity-assist passes of the same body this flight made (0 = the first).
   *  A repeat pass holds a different hero angle (`heroVariant`), so a run of passes of one body
   *  (BepiColombo's six at Mercury) never shows the same frame twice in a row. */
  repeatIndex?: number;
  /** The source puts closest approach over the body's lit side (Rosetta over Java in the
   *  afternoon): the hero frames the full disc. The path's daily samples cannot say which side a
   *  2,000 km pass was on, and the repeat cycle had put Rosetta's third Earth pass on the night
   *  side. */
  daySide?: boolean;
}

/** The hero angle a pass holds (runbook rule 3: repetition varies its shot). Each repeat changes
 *  how the Sun lights the planet or how much of the frame it fills, not only where the camera
 *  stands: a camera merely moved round a half-lit disc gave BepiColombo six Mercury passes that
 *  read as one (storyboard 10). The order follows BepiColombo's real passes: the fourth at 165 km
 *  (the closest, a horizon skim), the fifth at 37,626 km (Mercury small in the black), the sixth
 *  over the night side (a crescent). */
export type HeroVariant = 'composed' | 'fullDisc' | 'lowSun' | 'horizon' | 'distant' | 'crescent';
const HERO_VARIANTS: readonly HeroVariant[] = [
  'composed',
  'fullDisc',
  'lowSun',
  'horizon',
  'distant',
  'crescent',
];
/** Sun-relative heroes: phase angle at the planet (0 = Sun behind the camera), camera distance
 *  in planet radii, elevation off the orbital plane. */
const SUN_FRAMED: Record<
  'fullDisc' | 'lowSun' | 'distant' | 'crescent',
  { phaseDeg: number; distR: number; elDeg: number }
> = {
  fullDisc: { phaseDeg: 22, distR: 7, elDeg: 12 },
  lowSun: { phaseDeg: 112, distR: 2.6, elDeg: 8 },
  distant: { phaseDeg: 60, distR: 18, elDeg: 15 },
  crescent: { phaseDeg: 152, distR: 7, elDeg: 10 },
};
// Horizon: a long lens three planet radii back along the local horizontal, so the limb crosses
// the frame as a horizon with the ship just over it. Closer, the helio camera's 0.5-unit near plane
// clipped the ground and the ship filled the frame.
const HORIZON_BACK_R = 3;
const HORIZON_FOV = 22;
export function heroVariant(repeatIndex = 0): HeroVariant {
  return HERO_VARIANTS[Math.max(0, Math.floor(repeatIndex)) % HERO_VARIANTS.length];
}

// Per-shot camera distance (× planet radius) + pitch above the orbital
// plane. Establishing is wide + high; approach/depart are mid + low for
// the over-the-shoulder read; hero distance is owned by PLANET_COMPOSITION.
// Establish is a wide overhead that frames BOTH actors (distance scales
// with their separation), viewed from behind the ship's heading so the
// trajectory arc reads as it sweeps toward the planet.
const ESTABLISH_MIN_DIST_MULT = 10;
const ESTABLISH_PITCH = 0.6;
const ESTABLISH_FOV = 55;
const ESTABLISH_FRAME_MARGIN = 1.5;
const APPROACH_DIST_MULT = 5;
const APPROACH_PITCH = 0.32;
// Approach (chase) looks just AHEAD of the ship toward the planet — a
// FIXED lead distance (capped), not a fraction of the ship→planet gap, so
// the ship stays centred even when the planet is very far (fast inner
// flybys). The planet enters frame as the approach aligns.
const APPROACH_LOOK_LEAD_RADII = 1.5;
// Depart is a pulled-back CATAPULT shot: it frames the planet AND the
// departing ship together (distance scales with their separation) and
// views the encounter off the trajectory plane so the gravity-assist
// curve reads. Floor distance keeps it sane right after peak.
const DEPART_MIN_DIST_MULT = 6;
const DEPART_PITCH = 0.5;
const DEPART_FOV = 55;
const DEPART_FRAME_MARGIN = 1.4;
const DEFAULT_FOV = 50;
interface Kinematics {
  pos: Vec3;
  /** Unit heliocentric approach direction in xz (ship's motion). */
  approachX: number;
  approachZ: number;
}

/** Ship position + motion direction at a MET. Direction is sampled over a
 *  MULTI-DAY baseline (not 1 day) so it reads as a stable "approach
 *  corridor" instead of jerking at every trajectory waypoint — near a
 *  flyby the spline curves sharply and a 1-day tangent whips the chase
 *  camera around. Falls back to shorter baselines (then forward) so a
 *  clamped/degenerate sample still yields a usable direction. */
function shipKinematics(ctx: FlybyShotContext, atMet: number): Kinematics | null {
  const pos = ctx.shipPosAtMet(atMet);
  if (!pos) return null;
  for (const back of [6, 4, 2, 1]) {
    const prev = ctx.shipPosAtMet(Math.max(0, atMet - back));
    if (!prev) continue;
    const vx = pos.x - prev.x;
    const vz = pos.z - prev.z;
    const m = Math.hypot(vx, vz);
    if (m > 1e-6) return { pos, approachX: vx / m, approachZ: vz / m };
  }
  // Forward fallback (event at the arc start): direction toward a later sample.
  for (const fwd of [2, 4, 6]) {
    const next = ctx.shipPosAtMet(atMet + fwd);
    if (!next) continue;
    const vx = next.x - pos.x;
    const vz = next.z - pos.z;
    const m = Math.hypot(vx, vz);
    if (m > 1e-6) return { pos, approachX: vx / m, approachZ: vz / m };
  }
  return null;
}

/** HERO — the composed planet-dominant frame (flyby-camera-plan), held at
 *  the iconic moment. Returns null when the trajectory can't compose it. */
export function heroShot(ctx: FlybyShotContext): ShotFrame | null {
  const variant = ctx.daySide ? 'fullDisc' : heroVariant(ctx.repeatIndex);
  if (variant === 'horizon') {
    const h = horizonShot(ctx);
    if (h) return h;
  } else if (variant !== 'composed') {
    const f = sunFramedShot(ctx, SUN_FRAMED[variant]);
    if (f) return f;
  }
  const plan = planFlybyShot({
    planetId: ctx.planetId,
    planetPos: ctx.planetPos,
    planetRadius: ctx.planetRadius,
    shipPosAtMet: ctx.shipPosAtMet,
    peakMet: ctx.peakMet,
    composition: ctx.heroComposition,
    iconicSeparationRadii: ctx.heroSeparationRadii,
  });
  if (!plan) return null;
  // Self-check: if the planet-dominant composition loses the ship (the
  // hard gravity-assist geometries where it's occluded or off-frame —
  // both perp sides hide it), fall back to a SHIP-HERO: the chase
  // composition held at the iconic moment. Ship prominent, planet behind,
  // never occluded. The montage's approach shot uses the same rig, so the
  // climax stays coherent. Most flybys keep the planet-dominant hero.
  const q = classifyShot(
    plan,
    { x: ctx.planetPos.x, y: 0, z: ctx.planetPos.z },
    ctx.planetRadius,
    HERO_SHIP_VIS_RADIUS,
  );
  if (q.shipBehindPlanet || q.shipInsidePlanetDisk || q.shipOutOfFrame) {
    const shipHero = approachShot({ ...ctx, met: plan.iconicMet });
    if (shipHero) return shipHero;
  }
  const rollRad = ctx.planetId === 'saturn' ? (17 * Math.PI) / 180 : 0;
  return { position: plan.cameraPos, lookAt: plan.cameraTarget, fovDeg: DEFAULT_FOV, rollRad };
}

/** APPROACH / CHASE — camera locked BEHIND the ship along its velocity,
 *  looking ahead toward the planet. The ship rides the foreground and the
 *  planet swells ahead; the ship can NEVER be occluded by construction. */
export function approachShot(ctx: FlybyShotContext): ShotFrame | null {
  const k = shipKinematics(ctx, ctx.met);
  if (!k) return null;
  const dist = ctx.planetRadius * APPROACH_DIST_MULT;
  const cp = Math.cos(APPROACH_PITCH);
  const sp = Math.sin(APPROACH_PITCH);
  // Fixed, capped lead toward the planet so the look-point hugs the ship.
  const pdx = ctx.planetPos.x - k.pos.x;
  const pdz = ctx.planetPos.z - k.pos.z;
  const pd = Math.hypot(pdx, pdz);
  const lead = Math.min(ctx.planetRadius * APPROACH_LOOK_LEAD_RADII, pd);
  const ux = pd > 1e-6 ? pdx / pd : 0;
  const uz = pd > 1e-6 ? pdz / pd : 0;
  return {
    position: {
      x: k.pos.x - k.approachX * dist * cp,
      y: k.pos.y + dist * sp,
      z: k.pos.z - k.approachZ * dist * cp,
    },
    lookAt: {
      x: k.pos.x + ux * lead,
      y: k.pos.y, // ship's own height — no vertical tilt off the ship
      z: k.pos.z + uz * lead,
    },
    fovDeg: DEFAULT_FOV,
    rollRad: 0,
  };
}

function visible(
  ctx: FlybyShotContext,
  ship: Vec3,
  position: Vec3,
  lookAt: Vec3,
  needPlanetInFrame: boolean,
  occlusionMargin = 1.02,
): boolean {
  const q = classifyShot(
    { shipPos: ship, cameraPos: position, cameraTarget: lookAt } as Parameters<
      typeof classifyShot
    >[0],
    { x: ctx.planetPos.x, y: 0, z: ctx.planetPos.z },
    ctx.planetRadius,
    HERO_SHIP_VIS_RADIUS,
    DEFAULT_FOV,
  );
  return (
    !shipOccluded(ctx, ship, position, occlusionMargin) &&
    !q.shipOutOfFrame &&
    !(needPlanetInFrame && q.planetOutOfFrame)
  );
}

/** The planet stands on the line from the camera to the ship (classifyShot's test measures from
 *  the view axis, which only holds when the camera looks at the ship). */
function shipOccluded(ctx: FlybyShotContext, ship: Vec3, cam: Vec3, margin: number): boolean {
  const dx = ship.x - cam.x;
  const dy = ship.y - cam.y;
  const dz = ship.z - cam.z;
  const len2 = dx * dx + dy * dy + dz * dz;
  if (len2 < 1e-12) return false;
  const px = ctx.planetPos.x - cam.x;
  const py = -cam.y;
  const pz = ctx.planetPos.z - cam.z;
  const t = (px * dx + py * dy + pz * dz) / len2;
  if (t <= 0 || t >= 1) return false;
  const ox = px - t * dx;
  const oy = py - t * dy;
  const oz = pz - t * dz;
  return Math.hypot(ox, oy, oz) < ctx.planetRadius * margin;
}

/** A hero placed by the Sun: the camera stands at `phaseDeg` from the planet's sunward
 *  direction, on the side and at the lowest elevation that keep the ship clear of the planet, and
 *  looks between the two.
 *  Null when no side shows the ship (the caller falls back to the composed hero). */
export function sunFramedShot(
  ctx: FlybyShotContext,
  o: { phaseDeg: number; distR: number; elDeg: number },
): ShotFrame | null {
  const ship = ctx.shipPosAtMet(ctx.peakMet);
  if (!ship) return null;
  const pd = Math.hypot(ctx.planetPos.x, ctx.planetPos.z);
  if (pd < 1e-6) return null;
  // Sun at the scene origin: u points from the planet to the Sun, s across it in the plane.
  const ux = -ctx.planetPos.x / pd;
  const uz = -ctx.planetPos.z / pd;
  const lookAt = {
    x: (ship.x + ctx.planetPos.x) / 2,
    y: ship.y / 2,
    z: (ship.z + ctx.planetPos.z) / 2,
  };
  const ph = (o.phaseDeg * Math.PI) / 180;
  const shipSide =
    Math.sign((ship.x - ctx.planetPos.x) * -uz + (ship.z - ctx.planetPos.z) * ux) || 1;
  // A ship on the day side sits behind the planet from a backlit camera at the plane: climb
  // until it clears the limb.
  for (const elDeg of [o.elDeg, 25, 40, 50, 60])
    for (const side of [shipSide, -shipSide])
      for (const up of [1, -1]) {
        const el = (up * elDeg * Math.PI) / 180;
        const h = Math.cos(el) * o.distR * ctx.planetRadius;
        const position = {
          x: ctx.planetPos.x + h * (Math.cos(ph) * ux + side * Math.sin(ph) * -uz),
          y: Math.sin(el) * o.distR * ctx.planetRadius,
          z: ctx.planetPos.z + h * (Math.cos(ph) * uz + side * Math.sin(ph) * ux),
        };
        if (visible(ctx, ship, position, lookAt, true))
          return { position, lookAt, fovDeg: DEFAULT_FOV, rollRad: 0 };
      }
  return null;
}

/** HORIZON — a long lens off the ship along the local horizontal, looking at it: the planet is a
 *  curved horizon across the frame, the ship just above it. Tried first from the sunward
 *  side, so the ground in view is lit. */
export function horizonShot(ctx: FlybyShotContext): ShotFrame | null {
  const ship = ctx.shipPosAtMet(ctx.peakMet);
  if (!ship) return null;
  const nx = ship.x - ctx.planetPos.x;
  const ny = ship.y;
  const nz = ship.z - ctx.planetPos.z;
  const nl = Math.hypot(nx, ny, nz);
  const pd = Math.hypot(ctx.planetPos.x, ctx.planetPos.z);
  if (nl < 1e-6 || pd < 1e-6) return null;
  const n = { x: nx / nl, y: ny / nl, z: nz / nl };
  // Sunward tangent at the point under the ship, and the one across it.
  const sx = -ctx.planetPos.x / pd;
  const sz = -ctx.planetPos.z / pd;
  const k = sx * n.x + sz * n.z;
  let t = { x: sx - k * n.x, y: -k * n.y, z: sz - k * n.z };
  let tl = Math.hypot(t.x, t.y, t.z);
  if (tl < 1e-6) {
    t = { x: -n.z, y: 0, z: n.x };
    tl = Math.hypot(t.x, t.z) || 1;
  }
  t = { x: t.x / tl, y: t.y / tl, z: t.z / tl };
  const c = { x: n.y * t.z - n.z * t.y, y: n.z * t.x - n.x * t.z, z: n.x * t.y - n.y * t.x };
  const back = ctx.planetRadius * HORIZON_BACK_R;
  for (const [a, sign] of [
    [t, 1],
    [c, 1],
    [c, -1],
    [t, -1],
  ] as const) {
    const position = {
      x: ship.x + sign * back * a.x,
      y: ship.y + sign * back * a.y,
      z: ship.z + sign * back * a.z,
    };
    if (visible(ctx, ship, position, ship, false, 1))
      return { position, lookAt: { ...ship }, fovDeg: HORIZON_FOV, rollRad: 0 };
  }
  return null;
}

/** ESTABLISH — wide overhead that frames BOTH the planet and the incoming
 *  ship together (distance scales with their separation, like depart),
 *  viewed from behind the ship's heading + elevated so the trajectory arc
 *  reads as it sweeps toward the planet. Previously a fixed 14×r behind the
 *  ship looking only at the planet, which dropped the ship out of frame on
 *  fast inner flybys where the ship is far out at the establish beat. */
export function establishShot(ctx: FlybyShotContext): ShotFrame | null {
  const k = shipKinematics(ctx, ctx.met);
  if (!k) return null;
  const sx = k.pos.x - ctx.planetPos.x;
  const sz = k.pos.z - ctx.planetPos.z;
  const sep = Math.hypot(sx, sz);
  const halfExtent = sep / 2 + ctx.planetRadius * 1.5;
  const fitDist = (halfExtent / Math.tan((ESTABLISH_FOV * Math.PI) / 360)) * ESTABLISH_FRAME_MARGIN;
  const camDist = Math.max(ctx.planetRadius * ESTABLISH_MIN_DIST_MULT, fitDist);
  const cp = Math.cos(ESTABLISH_PITCH);
  const sp = Math.sin(ESTABLISH_PITCH);
  const cx = (k.pos.x + ctx.planetPos.x) / 2;
  const cy = k.pos.y / 2;
  const cz = (k.pos.z + ctx.planetPos.z) / 2;
  return {
    // Behind the ship's heading (−approach) + elevated, looking at the pair.
    position: {
      x: cx - k.approachX * camDist * cp,
      y: cy + camDist * sp,
      z: cz - k.approachZ * camDist * cp,
    },
    lookAt: { x: cx, y: cy, z: cz },
    fovDeg: ESTABLISH_FOV,
    rollRad: 0,
  };
}

/** DEPART — the CATAPULT shot. Frames the planet AND the departing ship
 *  TOGETHER and pulls back as they separate so both stay in frame, viewed
 *  off the trajectory plane (perpendicular + elevated) so the gravity-
 *  assist curve reads. Replaces the old too-close "chase the ship away"
 *  depart where both actors ran out of frame. Look-at is the pair's
 *  midpoint — fine here because the camera is WIDE, so the midpoint's
 *  drift is gentle in-frame (the close midpoint-look was what jerked). */
export function departShot(ctx: FlybyShotContext): ShotFrame | null {
  // After a one-way mission's arrival the trajectory ends at the body: hold the ship where it was
  // at the peak, so the beat still frames the body.
  const pos = shipKinematics(ctx, ctx.met)?.pos ?? ctx.shipPosAtMet(ctx.peakMet);
  if (!pos) return null;
  const sx = pos.x - ctx.planetPos.x;
  const sz = pos.z - ctx.planetPos.z;
  const sep = Math.hypot(sx, sz);
  // Frame both: the pair's half-extent (half their separation + the planet
  // disc) must fit the vertical FOV, with margin. Distance grows with the
  // separation → the camera pulls back as the ship slingshots away.
  const halfExtent = sep / 2 + ctx.planetRadius * 1.5;
  const fitDist = (halfExtent / Math.tan((DEPART_FOV * Math.PI) / 360)) * DEPART_FRAME_MARGIN;
  const camDist = Math.max(ctx.planetRadius * DEPART_MIN_DIST_MULT, fitDist);
  // View axis perpendicular to the planet→ship line (so the curve is seen
  // broadside, not edge-on) + elevation for the catapult read.
  const cx = (pos.x + ctx.planetPos.x) / 2;
  const cy = pos.y / 2;
  const cz = (pos.z + ctx.planetPos.z) / 2;
  // Of the two broadside views, the one from the Sun's side (the Sun is the scene origin): the
  // planet shows its day side and the Sun stays behind the camera, out of frame.
  // A ship at the body (a depart beat after the mission's arrival) has no line to view across:
  // look from the Sun's side, as the arrival does.
  const apart = sep > ctx.planetRadius * 0.05;
  const flip = apart && -sz * -cx + sx * -cz < 0 ? -1 : 1;
  const t = sunSideCamT(cx, cz);
  const u = apart
    ? { x: (flip * -sz) / sep, z: (flip * sx) / sep }
    : { x: Math.sin(t), z: Math.cos(t) };
  const cp = Math.cos(DEPART_PITCH);
  const sp = Math.sin(DEPART_PITCH);
  return {
    position: {
      x: cx + u.x * camDist * cp,
      y: cy + camDist * sp,
      z: cz + u.z * camDist * cp,
    },
    lookAt: { x: cx, y: cy, z: cz },
    fovDeg: DEPART_FOV,
    rollRad: 0,
  };
}

/** Dispatch a shot kind to its rig. Returns null when the shot can't be
 *  composed (degenerate trajectory) — the caller cuts to the next shot or
 *  falls back to cruise framing. */
export function composeShot(kind: ShotKind, ctx: FlybyShotContext): ShotFrame | null {
  switch (kind) {
    case 'establish':
      return establishShot(ctx);
    case 'approach':
      return approachShot(ctx);
    case 'hero':
      return heroShot(ctx);
    case 'depart':
      return departShot(ctx);
  }
}

/**
 * Earthrise (ADR-101 signature, Apollo 8): Earth coming up over the lunar horizon, seen the way
 * Anders saw it, from the spacecraft through a 250 mm lens on a Hasselblad (a 56 mm square frame,
 * 12.8 degrees across). The camera is the crew's eye at the craft, looking at Earth, its up the
 * local vertical so the horizon lies level under Earth.
 *
 * The flight's simulated orbit is not phased to the minute, so the shot is timed by its geometry:
 * the moment Earth clears the limb as seen from the craft, nearest the photograph's time. The
 * clock slows through it (about nine seconds of screen time for six minutes of orbit).
 *
 * Positions are Earth-centred km (Earth at the origin), as the cislunar samplers return them.
 */
import { R_MOON_KM } from './cislunar-geometry';

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** 250 mm on a 56 mm frame. */
export const EARTHRISE_FOV_DEG = (2 * Math.atan(28 / 250) * 180) / Math.PI;
/** The shot opens on the bare horizon a minute and a half before Earth's centre clears it, and
 *  holds while Earth climbs through the frame (about 3 degrees a minute from a 2 h orbit). */
export const EARTHRISE_BEFORE_D = 0.001;
export const EARTHRISE_AFTER_D = 0.003;
/** Screen time for the shot's window, and the mission days either side over which the clock
 *  eases down to it and back. */
export const EARTHRISE_WALL_S = 9;
export const EARTHRISE_RAMP_D = 0.012;
/** The horizon sits this far below the frame's centre: the lower quarter of the frame. */
const HORIZON_BELOW_CENTRE_DEG = 3.2;
/** How far either side of the photograph's time a rise is looked for: one Apollo 8 orbit. */
const SEARCH_D = 0.09;
const STEP_D = 0.0005;

const sub = (a: P3, b: P3): P3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: P3, b: P3) => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: P3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: P3): P3 => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** Earth's centre above the lunar limb as seen from the craft (deg; negative while hidden). */
export function earthOverLimbDeg(craft: P3, moon: P3): number {
  const r = sub(craft, moon);
  const d = len(r);
  const up = unit(r);
  const toEarth = unit(sub({ x: 0, y: 0, z: 0 }, craft));
  const dip = Math.acos(Math.min(1, R_MOON_KM / d));
  return ((Math.asin(dot(toEarth, up)) + dip) * 180) / Math.PI;
}

/** The mission time Earth's centre clears the limb nearest `aroundMet`, or null if it does not
 *  within an orbit either side (the craft is not in a low lunar orbit then). */
export function findEarthriseMet(
  craftAt: (met: number) => P3 | null,
  moonAt: (met: number) => P3,
  aroundMet: number,
): number | null {
  let best: number | null = null;
  let prev: { met: number; el: number } | null = null;
  for (let met = aroundMet - SEARCH_D; met <= aroundMet + SEARCH_D; met += STEP_D) {
    const c = craftAt(met);
    if (!c) {
      prev = null;
      continue;
    }
    const el = earthOverLimbDeg(c, moonAt(met));
    if (prev && prev.el < 0 && el >= 0) {
      const at = prev.met + (STEP_D * -prev.el) / (el - prev.el);
      if (best == null || Math.abs(at - aroundMet) < Math.abs(best - aroundMet)) best = at;
    }
    prev = { met, el };
  }
  return best;
}

/** Whether mission time `met` is inside the shot around a rise at `riseMet`. */
export function inEarthrise(met: number, riseMet: number): boolean {
  return met >= riseMet - EARTHRISE_BEFORE_D && met <= riseMet + EARTHRISE_AFTER_D;
}

/** The clock rate (days per second) at `met`: the user's rate away from the rise, the shot's
 *  rate through it, eased between on a log scale so the slow-down reads as a lens, not a stop. */
export function earthriseSpeed(met: number, riseMet: number, simSpeed: number): number {
  const slow = Math.min(simSpeed, (EARTHRISE_BEFORE_D + EARTHRISE_AFTER_D) / EARTHRISE_WALL_S);
  const from = riseMet - EARTHRISE_BEFORE_D;
  const to = riseMet + EARTHRISE_AFTER_D;
  let t: number;
  if (met >= from && met <= to) t = 1;
  else if (met < from) t = 1 - (from - met) / EARTHRISE_RAMP_D;
  else t = 1 - (met - to) / EARTHRISE_RAMP_D;
  t = Math.max(0, Math.min(1, t));
  const s = t * t * (3 - 2 * t);
  return Math.exp(Math.log(simSpeed) + (Math.log(slow) - Math.log(simSpeed)) * s);
}

export interface EarthriseFrame {
  pos: P3;
  look: P3;
  up: P3;
  fovDeg: number;
}

/** The crew's view at the craft: level, on Earth's bearing, the horizon in the lower quarter, so
 *  Earth comes up out of the Moon and climbs through the frame. */
export function earthriseFrame(craft: P3, moon: P3): EarthriseFrame {
  const r = sub(craft, moon);
  const up = unit(r);
  const toEarth = unit(sub({ x: 0, y: 0, z: 0 }, craft));
  const k = dot(up, toEarth);
  const ahead = unit({ x: toEarth.x - up.x * k, y: toEarth.y - up.y * k, z: toEarth.z - up.z * k });
  const dip = Math.acos(Math.min(1, R_MOON_KM / len(r)));
  const el = -dip + (HORIZON_BELOW_CENTRE_DEG * Math.PI) / 180;
  const dir = {
    x: ahead.x * Math.cos(el) + up.x * Math.sin(el),
    y: ahead.y * Math.cos(el) + up.y * Math.sin(el),
    z: ahead.z * Math.cos(el) + up.z * Math.sin(el),
  };
  return {
    pos: craft,
    look: { x: craft.x + dir.x * 1000, y: craft.y + dir.y * 1000, z: craft.z + dir.z * 1000 },
    up,
    fovDeg: EARTHRISE_FOV_DEG,
  };
}

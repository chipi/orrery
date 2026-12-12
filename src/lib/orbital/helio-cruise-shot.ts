/**
 * The craft-led interplanetary cruise shot (flyby review call 9, 2026-11-26). The cruise held the
 * whole inner system, so it read as a map with no craft. Through the cruise the camera now sits a
 * few units behind the craft, looking past it at the body it flies to: the craft in the
 * foreground, low and to the left, the destination ahead in the distance. The frame runner sizes
 * the craft to the frame as the flyby hero does. The wide frame keeps the departure and the
 * approach; the shot cuts in and out, as the cislunar coast's does (cislunar-craft-shot.ts).
 *
 * Scene units are the helio scene's (1 AU = SCALE_3D units). Pure: a scrub lands on the frame play
 * shows.
 */
import type { P3 } from './cislunar-craft-shot';
import { ARRIVAL_SMALL_BODY_RADIUS } from './flyby-camera-plan';
import type { ShotKind } from './flyby-shots';

export interface CruiseShot {
  pos: P3;
  look: P3;
  fovDeg: number;
}

/** Camera distance behind the craft, scene units: close enough that the craft fills its share of
 *  the frame at any destination, far enough to stay clear of the drawn model. */
export const CRUISE_SHOT_BACK = 8;
const CRUISE_SHOT_FOV = 40;
/** Camera offset up and to the right, as a fraction of `back`: the craft sits low and left. */
const CRAFT_LOW = 0.16;
const CRAFT_LEFT = 0.22;
/** No cruise shot within this many `back` lengths of the body ahead: the approach frame takes it. */
const NEAR_TARGET_BACKS = 6;
/** The look-back past the last encounter (Voyager 1 after Saturn): no body ahead to balance, so
 *  the craft sits nearer the centre, clear of the side panel and the caption. */
export const LOOK_BACK_OFFSET = { low: 0.12, left: 0.17 } as const;

export function cruiseCraftShot(
  craft: P3,
  target: P3,
  nearTargetBacks = NEAR_TARGET_BACKS,
  aspect = 1,
  offset: { low: number; left: number } = { low: CRAFT_LOW, left: CRAFT_LEFT },
): CruiseShot | null {
  let fx = target.x - craft.x;
  let fy = target.y - craft.y;
  let fz = target.z - craft.z;
  const f = Math.hypot(fx, fy, fz);
  if (f < nearTargetBacks * CRUISE_SHOT_BACK || f === 0) return null;
  fx /= f;
  fy /= f;
  fz /= f;
  // side = forward × up(0,1,0); up' = side × forward
  let sx = -fz;
  let sz = fx;
  const s = Math.hypot(sx, sz) || 1;
  sx /= s;
  sz /= s;
  const ux = -sz * fy;
  const uy = sz * fx - sx * fz;
  const uz = sx * fy;
  const back = CRUISE_SHOT_BACK;
  const up = offset.low * back;
  // A tall phone frame keeps the height and loses most of the width (phone-framing.ts): the craft
  // drawn at its hero share then reached past the left edge. Move it in with the width.
  const right = offset.left * back * Math.min(1, aspect * aspect);
  return {
    pos: {
      x: craft.x - fx * back + ux * up + sx * right,
      y: craft.y - fy * back + uy * up,
      z: craft.z - fz * back + uz * up + sz * right,
    },
    look: target,
    fovDeg: CRUISE_SHOT_FOV,
  };
}

/**
 * A comet or asteroid the craft passes (Giotto at Halley, Galileo at Gaspra) closes at tens of
 * km/s: ten days out it is 0.4 AU away, where the planet rigs, sized in body radii, frame empty
 * space and a craft too small to see (flyby review, 2026-11-26). Its approach and depart are the
 * craft-led shot instead: the craft in the foreground, the body ahead, then receding behind it.
 * Planets, arrivals (the craft stays at the body) and the establish and hero beats keep the
 * montage rigs: null.
 */
export function smallBodyPassShot(
  kind: ShotKind,
  craft: P3,
  body: P3,
  bodyRadius: number,
  arrival: boolean,
  aspect = 1,
): CruiseShot | null {
  if (arrival || bodyRadius >= ARRIVAL_SMALL_BODY_RADIUS) return null;
  if (kind !== 'approach' && kind !== 'depart') return null;
  return cruiseCraftShot(craft, body, 0, aspect);
}

/** The side-on view of the line from the Sun out to the craft (Ulysses in comet Hyakutake's tail):
 *  the camera stands off that line, level with it, far enough to hold the Sun at one side of the
 *  frame and the craft at the other. Looking back from the craft the tail would run straight at
 *  the lens. */
export function sideOnShot(craft: P3, aspect = 1, fovDeg = 50, also?: P3): CruiseShot | null {
  const L = Math.hypot(craft.x, craft.y, craft.z);
  if (L === 0) return null;
  // A comet the craft watches from afar (Juice and 3I/ATLAS, 0.4 AU): frame the Sun, the craft and
  // the comet together, from the side of the plane they span.
  if (also) return sideOnOfThree(craft, also, aspect, fovDeg);
  const fx = craft.x / L;
  const fz = craft.z / L;
  // side = forward x up(0, 1, 0), level with the plane of the planets
  let sx = -fz;
  let sz = fx;
  const s = Math.hypot(sx, sz) || 1;
  sx /= s;
  sz /= s;
  const look = { x: craft.x * 0.55, y: craft.y * 0.55, z: craft.z * 0.55 };
  // Half the Sun-craft line plus a margin must fit half the frame. The line can run steeply (Ulysses
  // was 45 degrees north of the plane of the planets), so fit it to the narrower half-angle.
  const halfH = ((fovDeg / 2) * Math.PI) / 180;
  const halfW = Math.atan(Math.tan(halfH) * aspect);
  const dist = (0.62 * L) / Math.tan(Math.min(halfH, halfW));
  return {
    pos: { x: look.x + sx * dist, y: look.y, z: look.z + sz * dist },
    look,
    fovDeg,
  };
}

function sideOnOfThree(a: P3, b: P3, aspect: number, fovDeg: number): CruiseShot | null {
  const pts = [{ x: 0, y: 0, z: 0 }, a, b];
  const mid = (k: 'x' | 'y' | 'z') =>
    (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2;
  const look = { x: mid('x'), y: mid('y'), z: mid('z') };
  const R = Math.max(...pts.map((p) => Math.hypot(p.x - look.x, p.y - look.y, p.z - look.z)));
  if (R === 0) return null;
  // The normal of the Sun-craft-comet plane, turned to the north side.
  let nx = a.y * b.z - a.z * b.y;
  let ny = a.z * b.x - a.x * b.z;
  let nz = a.x * b.y - a.y * b.x;
  const n = Math.hypot(nx, ny, nz);
  if (n === 0) return null;
  const sign = ny < 0 ? -1 : 1;
  nx = (nx / n) * sign;
  ny = (ny / n) * sign;
  nz = (nz / n) * sign;
  const halfH = ((fovDeg / 2) * Math.PI) / 180;
  const halfW = Math.atan(Math.tan(halfH) * aspect);
  const dist = (1.15 * R) / Math.tan(Math.min(halfH, halfW));
  return {
    pos: { x: look.x + nx * dist, y: look.y + ny * dist, z: look.z + nz * dist },
    look,
    fovDeg,
  };
}

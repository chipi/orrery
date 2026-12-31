/**
 * The descent's camera director (operator 2026-11-23: "operate the camera more here as on
 * launch … more angles … big frames, rotate around, over and under, zoom in/out").
 *
 * A shot list cut on the descent's own beats (entry flip, chute, heat-shield and backshell
 * separation, sky crane, touchdown) and filled between them with varied shots, each a pure
 * function of trajectory time so a scrub shows exactly what play shows. Poses are relative to
 * the craft (at the origin, +y up, the surface at y = −altKm), sized from the subject's radius
 * so a 7 m LM and a 50 m parachute both fill the frame as the shot intends.
 */
import { fnv1a32, mulberry32 } from './ascent-director';

export type DescentShotKind =
  | 'wide' // big frame: the craft small over the horizon
  | 'orbit' // a fast arc around the craft
  | 'under' // from below, looking up the plume or the lines
  | 'over' // from above, the surface beneath
  | 'pushIn' // zoom from wide to close
  | 'pullOut' // zoom from close to wide
  | 'belly' // Starship's belly-flop, side-on and close so the flaps and RCS puffs read
  | 'flipOrbit' // a close orbit through Starship's landing flip
  | 'legs' // from below and the side, up into an open backshell where the legs swing out
  | 'close' // tight on the hardware
  | 'ground' // a tracking telephoto from the surface (the last seconds, touchdown)
  | 'shadow' // W8 shot 4: from the deck down the landed craft's long shadow, tilting up to Earth
  | 'crane' // W8 shot 12: from under the sky crane, straight down the bridles at the rover
  | 'leg' // W8 shot 5: a camera on the craft looking down a landing leg at the ground coming up
  | 'still' // W8 shot 15: the Apollo surface photo, from eye height on the ground
  | 'selfie'; // W8 shot 11: the rover from its own arm camera, the plain behind it

export interface DescentShot {
  kind: DescentShotKind;
  t0: number;
  t1: number;
  /** Azimuth the shot starts from (rad), and the direction it sweeps (±1). */
  az: number;
  dir: 1 | -1;
}

/** What to frame, relative to the craft's origin (scene units). `core`: the craft itself;
 *  `whole`: everything worth keeping in a wide frame (a chute, a departing CSM). */
export interface DescentSubject {
  core: { cy: number; r: number };
  whole: { cy: number; r: number };
  /** A capsule under its main chute: the shot stays on the capsule, off the canopy. */
  capsule?: boolean;
  /** An establishing opening for a big-body descent: the first `s` s are a wide shot of the craft
   *  small over its landing region, easing into the cut shots. */
  openingS?: number;
  /** An Earth capsule's chute still opening: side-on, the whole chute and capsule in frame. */
  opening?: boolean;
  /** A sky crane over its rover: the stage's and the rover's heights (scene units, the craft's
   *  frame), for the crane shot. */
  crane?: { stageY: number; roverY: number };
  /** The leg the craft's camera looked down: where it leaves the body and its footpad (scene
   *  units, the craft's frame, attitude included), for the leg shot. */
  leg?: { hip: [number, number, number]; foot: [number, number, number]; side?: 1 | -1 };
  /** Scene units per metre, for shots framed in the crew's own measures (the surface still). */
  metre?: number;
}

export interface DescentPose {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/** Beats that start their own shot, and the shot that suits each. */
const BEAT_SHOT: Record<string, DescentShotKind> = {
  entry_flip: 'close',
  parachute_deploy: 'under',
  heatshield_sep: 'orbit',
  backshell_sep: 'pullOut',
  retro_ignition: 'under',
  skycrane_lower: 'close',
  airbag_deploy: 'orbit',
  bridle_lower: 'under',
  bridle_cut: 'pullOut',
  leg_deploy: 'legs',
  constant_descent: 'close',
  // Chang'e 3 and Tianwen-1 hold at 100 m to pick a clear spot: held close, the craft filling the frame.
  hover: 'close',
  landing_flip: 'orbit',
  // Apollo's gates: the pitchover read from the side, the final descent pushed in on.
  high_gate: 'orbit',
  low_gate: 'pushIn',
  // Vostok: the hatch blows, the seat goes out, then the cosmonaut parts from it.
  eject: 'orbit',
  seat_sep: 'close',
  apex_cover_jettison: 'close',
};
const FILL: DescentShotKind[] = ['wide', 'orbit', 'under', 'over', 'pushIn', 'pullOut', 'close'];
/** The lit side: azimuths near this keep the sun behind the camera. */
const LIT_AZ = 0.6;
/** The shadow shot's length (s) in the landed hold, before the landed orbit. */
export const SHADOW_SHOT_S = 8;

/** Landed shots a mission's facts allow (ADR-101): `shadow` carries the sun's azimuth in the
 *  scene (rad, the shots' azimuth convention). */
export interface LandedShots {
  shadow?: { sunAz: number };
  /** The sky crane's own down-look camera filmed the lowering to touchdown (Perseverance). */
  crane?: boolean;
  /** A camera on the craft looked down a landing leg in the last metres (IM-1). */
  leg?: boolean;
  /** The crew's surface photo of the LM, flag and rover (Apollo 15): the sun's azimuth, as for
   *  the shadow shot. */
  still?: { sunAz: number };
  /** The rover's arm camera took its own portrait on the surface (Curiosity's MAHLI selfies). */
  selfie?: boolean;
  /** The descent ends in an impact: the craft falls hundreds of m/s at the end (Hakuto-R fell
   *  over 500), so the ground shot's last 18 s would start kilometres up with the craft a speck. */
  impact?: boolean;
}

/** The rover selfie's length (s) in the landed hold. */
export const SELFIE_SHOT_S = 10;

/** The surface still's length (s) in the landed hold. */
export const STILL_SHOT_S = 10;
/** How far the surface still may swing round from the front of the LM (rad) to stand with the
 *  sun behind: the flag stands to the left of the ladder and the rover to the right, so a frame
 *  from far round the side would line them up behind each other. */
const STILL_SWING = 0.7;

/** The leg camera's share of the end: from this long before touchdown to just after it. */
export const LEG_SHOT_S = 7;
export const LEG_AFTER_S = 1.5;
/** The leg camera's fisheye, corner to corner (deg). ESTIMATE: the released frames are
 *  "ultra-wide-angle"; no source gives the lens, and 180° keeps the leg and the hull edge in frame. */
export const LEG_FISHEYE_DEG = 180;

/** The crane shot runs on past touchdown this long (s), to the bridles going slack. */
export const CRANE_AFTER_S = 1.5;

/** The last seconds before touchdown are filmed from the ground. */
export const GROUND_SHOT_S = 18;
/** A lander that hovered to pick its spot is held close from the hover down; the ground shot takes
 *  only the last seconds, the craft near its own dust, not high in a black sky (board 12). */
export const GROUND_SHOT_AFTER_HOVER_S = 8;
/** An impact is filmed close for its last seconds, to contact; the landed orbit follows as usual. */
export const IMPACT_CLOSE_S = 12;

/**
 * The shot list for a descent `duration` s long with its beats at `events` (trajectory time).
 * Gaps between beats are cut into shots of about `duration / 26` s (12–30 s).
 */
export function buildDescentShots(
  duration: number,
  events: { type: string; t: number }[],
  seedKey: string,
  landed: LandedShots = {},
): DescentShot[] {
  const r = mulberry32(fnv1a32(`descent:${seedKey}`));
  const touchdown = events.find((e) => e.type === 'touchdown')?.t ?? duration;
  const lowerT = events.find((e) => e.type === 'skycrane_lower')?.t;
  const crane = landed.crane && lowerT != null && lowerT < touchdown;
  // A sky crane with its own camera is filmed from it from the lowering on, not from the ground.
  const hovered = events.some((e) => e.type === 'hover' && e.t < touchdown);
  const groundS = hovered ? GROUND_SHOT_AFTER_HOVER_S : GROUND_SHOT_S;
  const groundT = crane
    ? lowerT!
    : Math.max(0, touchdown - (landed.impact ? IMPACT_CLOSE_S : groundS));
  const anchors = events
    .filter((e) => BEAT_SHOT[e.type] && e.t > 0 && e.t < groundT - 4)
    .sort((a, b) => a.t - b.t);
  const len = Math.min(30, Math.max(12, duration / 26));
  const shots: DescentShot[] = [];
  let dir: 1 | -1 = r() < 0.5 ? 1 : -1;
  const push = (kind: DescentShotKind, t0: number, t1: number): void => {
    dir = (dir === 1 ? -1 : 1) as 1 | -1;
    shots.push({ kind, t0, t1, az: LIT_AZ + (r() * 2 - 1) * 1.1, dir });
  };
  const fill = (a: number, b: number, first?: DescentShotKind): void => {
    const n = Math.max(1, Math.round((b - a) / len));
    for (let i = 0; i < n; i++) {
      let kind = i === 0 && first ? first : FILL[Math.floor(r() * FILL.length)];
      const prev = shots[shots.length - 1]?.kind;
      if (kind === prev) kind = FILL[(FILL.indexOf(kind) + 1 + Math.floor(r() * 3)) % FILL.length];
      push(kind, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n);
    }
  };
  let t = 0;
  let first: DescentShotKind | undefined = 'pushIn';
  for (const e of anchors) {
    if (e.t - t > 3) fill(t, e.t, first);
    else if (shots.length) shots[shots.length - 1].t1 = e.t;
    first = BEAT_SHOT[e.type];
    t = e.t;
  }
  if (groundT - t > 3) fill(t, groundT, first);
  else if (shots.length) shots[shots.length - 1].t1 = groundT;
  // An airbag ball keeps the ground shot through its bounces and roll, to rest; then a close
  // shot while its petals open.
  const rest = events.find((e) => e.type === 'at_rest')?.t ?? touchdown;
  if (crane) {
    shots.push({ kind: 'crane', t0: groundT, t1: touchdown + CRANE_AFTER_S, az: 0, dir: 1 });
    if (rest > touchdown + CRANE_AFTER_S) push('ground', touchdown + CRANE_AFTER_S, rest);
  } else if (landed.leg) {
    // The ground shot sees the dust start; the last seconds are seen down the leg, to contact.
    const legT = Math.max(groundT, touchdown - LEG_SHOT_S);
    if (legT > groundT) push('ground', groundT, legT);
    shots.push({ kind: 'leg', t0: legT, t1: touchdown + LEG_AFTER_S, az: 0, dir: 1 });
    if (rest > touchdown + LEG_AFTER_S) push('ground', touchdown + LEG_AFTER_S, rest);
  } else if (landed.impact) push('close', groundT, touchdown);
  else push('ground', groundT, rest);
  const petals = events.find((e) => e.type === 'petals_open' || e.type === 'arrays_open')?.t;
  let settled = rest;
  if (petals != null && petals >= rest) {
    push('close', rest, petals + 8);
    settled = petals + 8;
  }
  // A rover that drives off its platform (Tianwen-1): close on the ramps unfolding and the egress.
  const egress = events.find((e) => e.type === 'rover_egress')?.t;
  if (egress != null && egress >= settled) {
    push('close', settled, egress + 24);
    settled = egress + 24;
  }
  if (landed.shadow) {
    shots.push({
      kind: 'shadow',
      t0: settled,
      t1: settled + SHADOW_SHOT_S,
      az: landed.shadow.sunAz,
      dir: 1,
    });
    settled += SHADOW_SHOT_S;
  }
  if (landed.still) {
    const az = Math.max(
      -STILL_SWING,
      Math.min(STILL_SWING, Math.atan2(Math.sin(landed.still.sunAz), Math.cos(landed.still.sunAz))),
    );
    shots.push({ kind: 'still', t0: settled, t1: settled + STILL_SHOT_S, az, dir: 1 });
    settled += STILL_SHOT_S;
  }
  if (landed.selfie) {
    shots.push({ kind: 'selfie', t0: settled, t1: settled + SELFIE_SHOT_S, az: 0, dir: 1 });
    settled += SELFIE_SHOT_S;
  }
  // After touchdown: a slow orbit of the landed craft.
  push('orbit', settled, Infinity);
  const flipT = events.find((e) => e.type === 'landing_flip')?.t;
  return flipT != null && flipT > 4 ? starshipShots(shots, flipT) : shots;
}

/** Starship: one close side-on shot for the belly-flop, a close orbit through the flip, then the
 *  rest of the list. */
function starshipShots(shots: DescentShot[], flipT: number): DescentShot[] {
  const FLIP_S = 9;
  const rest = shots
    .filter((s) => s.t1 > flipT + FLIP_S)
    .map((s) => ({
      ...s,
      t0: Math.max(s.t0, flipT + FLIP_S),
      // The landing burn stays close: a wide pull-back shrinks the ship to a speck.
      kind: s.kind === 'ground' || !Number.isFinite(s.t1) ? s.kind : ('close' as DescentShotKind),
    }));
  return [
    { kind: 'belly', t0: 0, t1: flipT, az: 0.95, dir: 1 },
    { kind: 'flipOrbit', t0: flipT, t1: flipT + FLIP_S, az: 0.2, dir: 1 },
    ...rest,
  ];
}

export function shotAt(shots: DescentShot[], t: number): DescentShot {
  for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].t0) return shots[i];
  return shots[0];
}

const smooth = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
const DEG = Math.PI / 180;

/**
 * The camera at trajectory time `t`. `altKm`: the craft's height above the surface (scene
 * units); `aspect`: width / height, so a phone's narrow frame still fits the subject.
 */
export function descentPoseAt(
  shots: DescentShot[],
  t: number,
  subject: DescentSubject,
  altKm: number,
  aspect: number,
): DescentPose {
  const base = shotPoseAt(shots, t, subject, altKm, aspect);
  const openS = subject.openingS ?? 0;
  if (openS <= 0 || t >= openS || shots[0]?.kind === 'belly') return base;
  // The landing region below the craft fills the frame; the craft is a speck at its top. The
  // eased blend into the cut shot is a pure function of t, so a scrub is exact.
  const R = altKm * 0.55 + subject.whole.r * 3;
  const ty = lerp(subject.core.cy, -altKm, 0.5);
  const el = 14 * DEG;
  const az = LIT_AZ + 0.5;
  const fov = 40;
  const d = R / (0.5 * Math.tan((fov * DEG) / 2) * Math.min(1, aspect));
  const wide: DescentPose = {
    pos: [
      Math.sin(az) * Math.cos(el) * d,
      Math.max(ty + Math.sin(el) * d, -altKm + subject.core.r * 0.15),
      Math.cos(az) * Math.cos(el) * d,
    ],
    target: [0, ty, 0],
    fov,
  };
  const u = smooth(t / openS);
  const mix = (a: number[], b: number[]): [number, number, number] => [
    lerp(a[0], b[0], u),
    lerp(a[1], b[1], u),
    lerp(a[2], b[2], u),
  ];
  return {
    pos: mix(wide.pos, base.pos),
    target: mix(wide.target, base.target),
    fov: lerp(wide.fov, base.fov, u),
  };
}

function shotPoseAt(
  shots: DescentShot[],
  t: number,
  subject: DescentSubject,
  altKm: number,
  aspect: number,
): DescentPose {
  const sh = shotAt(shots, t);
  // The open-ended landed shot circles slowly at a fixed height.
  const open = !Number.isFinite(sh.t1);
  const p = open ? 0.5 : smooth((t - sh.t0) / (sh.t1 - sh.t0));
  const drift = open ? (t - sh.t0) * 0.03 : 0;
  const halfTan = (fov: number): number => Math.tan((fov * DEG) / 2) * Math.min(1, aspect);
  /** Distance at which radius `r` fills `fill` of the frame's smaller dimension. */
  const distFor = (r: number, fill: number, fov: number): number => r / (fill * halfTan(fov));
  const floor = -altKm + subject.core.r * 0.15; // never below the ground

  if (sh.kind === 'ground' && !subject.capsule) {
    // W8 shot 3, landing in its own dust: low on the surface, a lens taking in the craft and the
    // ground under it, so the sheets the engine blows off race out across the lower frame toward
    // the lens (flat on the Moon, billowing on Mars: descent-dust.ts). The aim sits between the
    // craft and the ground beneath it; the camera stands off in proportion to the craft's height,
    // so it never looks steeply up at a craft against the black sky, and closes in to under four
    // radii as it lands. From 9 radii off aimed at the craft, the ground was a strip at the
    // frame's foot and the dust a line on the horizon.
    const { cy, r } = subject.core;
    const ground = -altKm;
    // A phone's narrow frame needs a lens wider than the 80-degree cap for the craft's width at
    // 3.6 radii: there the camera backs off instead, or a wide craft's arrays run past the edges
    // (InSight on a phone, 0.9.17).
    const W_MAX = 40 * DEG;
    const dW = (r * 1.6) / (Math.tan(W_MAX) * Math.min(1, aspect));
    const d = Math.max(r * 3.6, (cy - ground) * 2.2, dW);
    const x = Math.sin(sh.az) * d;
    const z = Math.cos(sh.az) * d;
    const pos: [number, number, number] = [x, floor + r * 0.25, z];
    const target: [number, number, number] = [0, lerp(cy, ground + r * 0.3, 0.55), 0];
    // Tall enough for the craft's top and the ground under it; wide enough for the craft across
    // (a phone's narrow frame cut InSight's arrays), each with a margin.
    const halfV = Math.atan((Math.max(cy + r - target[1], target[1] - ground) * 1.25) / d);
    // the craft about three fifths of the width at most: legs and plumes reach past its radius
    const halfFromW = Math.atan((r * 1.6) / d / Math.min(1, aspect));
    const fov = Math.min(80, Math.max(24, (2 * Math.max(halfV, halfFromW)) / DEG));
    // A frame taller than the craft needs (a phone's) puts the ground under the craft about half
    // way down the lower frame, the dust sheet across it, the craft's top still inside.
    if (halfFromW > halfV) {
      const tanHalf = Math.tan((fov * DEG) / 2) * d;
      target[1] = Math.max(ground + 0.45 * tanHalf, cy + r * 1.1 - 0.9 * tanHalf);
    }
    return { pos, target, fov };
  }

  if (sh.kind === 'ground') {
    // A capsule: fixed on the surface, a few craft-lengths off, tracking it with a long lens.
    const d = subject.core.r * 9;
    const x = Math.sin(sh.az) * d;
    const z = Math.cos(sh.az) * d;
    // A capsule hangs tens of metres up under a canopy far wider than itself: from the ground the
    // canopy fills the frame, so the camera rides level with the capsule until it nears the ground.
    const camY = subject.capsule
      ? Math.max(floor + subject.core.r * 0.25, subject.core.cy - subject.core.r * 0.5)
      : floor + subject.core.r * 0.25;
    const pos: [number, number, number] = [x, camY, z];
    // A capsule sits in the lower third with its risers and the canopy's skirt above it, as the
    // recovery-ship footage shows a splashdown; a lander fills the frame.
    const lift = subject.capsule ? subject.core.r * 1.6 : 0;
    const target: [number, number, number] = [0, subject.core.cy + lift, 0];
    const range = Math.hypot(x, target[1] - pos[1], z);
    const fill = subject.capsule ? 0.2 : 0.4;
    const fov = Math.min(55, Math.max(6, (2 * Math.atan(subject.core.r / (fill * range))) / DEG));
    return { pos, target, fov: fov / Math.min(1, Math.max(0.5, aspect)) ** 0.5 };
  }

  if (sh.kind === 'shadow') {
    // On the deck, a little to the sun's side, looking straight down-sun along the shadow; the
    // tilt runs from the shadow on the ground up to the horizon, where Earth stood (Blue Ghost's
    // deck-camera photo). A wide lens keeps the shadow's root and the sky in one frame.
    const back = subject.core.r * 0.3;
    const pos: [number, number, number] = [
      Math.sin(sh.az) * back,
      subject.core.cy + subject.core.r * 0.75,
      Math.cos(sh.az) * back,
    ];
    const pitch = lerp(-12, 3, p) * DEG;
    const look = sh.az + Math.PI;
    const far = subject.core.r * 40;
    return {
      pos,
      target: [
        pos[0] + Math.sin(look) * Math.cos(pitch) * far,
        pos[1] + Math.sin(pitch) * far,
        pos[2] + Math.cos(look) * Math.cos(pitch) * far,
      ],
      fov: 64,
    };
  }

  if (sh.kind === 'selfie' && subject.metre) {
    // MAHLI on the end of the arm, held out in front of the rover (+z, the arm's side) and to its
    // right a little over 2 m up, looking back down over the deck at the wheels, the mast standing
    // up into the plain behind (NASA's selfies are mosaics with the arm left out; this is one wide
    // frame from the same place).
    const m = subject.metre;
    const ground = -altKm;
    const pos: [number, number, number] = [0.9 * m, ground + 2.1 * m, 2.7 * m];
    const target: [number, number, number] = [-0.25 * m, ground + 0.75 * m, -0.4 * m];
    // wide enough for the whole rover across (about 3 m) at this range on a phone too
    const range = Math.hypot(pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]);
    const halfW = Math.atan((2.2 * m) / range);
    return {
      pos,
      target,
      fov: Math.min(
        100,
        Math.max(84, (2 * Math.atan(Math.tan(halfW) / Math.min(1, aspect))) / DEG),
      ),
    };
  }

  if (sh.kind === 'still' && subject.metre) {
    // AS15-88-11866: from the ground at a crewman's chest height (the Hasselblad rode on the
    // suit's front), some 17 m out (farther on a phone, to keep the flag and the rover in): the LM square in the frame, the flag left of the
    // ladder, the rover parked to its right, the horizon a third of the way up. The 60 mm lens on
    // 55 mm square film sees about 49° across; a phone's narrow frame opens up to keep the flag
    // and the rover (some 14 m apart) in.
    const m = subject.metre;
    const ground = -altKm;
    const d = (17 * m) / Math.min(1, 1.6 * aspect);
    // the flag stands 6 m nearer the lens than the LM: it needs the wider angle
    const halfW = Math.atan((9.5 * m) / d);
    return {
      pos: [Math.sin(sh.az) * d, ground + 1.4 * m, Math.cos(sh.az) * d],
      target: [1.5 * m, ground + 2.2 * m, 0],
      fov: Math.min(84, Math.max(49, (2 * Math.atan(Math.tan(halfW) / Math.min(1, aspect))) / DEG)),
    };
  }

  if (sh.kind === 'leg' && subject.leg) {
    // High on the body's side and off to one side of the leg, a wide lens looking down past it
    // (IM-1's released frames): the whole leg crosses the frame side-on, its pad low in it, the
    // ground rising toward it. Mounted on the strut's own line the camera sat inside the strut.
    const [hx, hy, hz] = subject.leg.hip;
    const [fx, fy, fz] = subject.leg.foot;
    const dx = fx - hx;
    const dy = fy - hy;
    const dz = fz - hz;
    const len = Math.hypot(dx, dy, dz);
    const h = Math.hypot(dx, dz) || 1;
    const ox = dx / h;
    const oz = dz / h;
    // across the leg, horizontal, to the side the scene asks (the lit one)
    const k = subject.leg.side ?? 1;
    const sx = -oz * k;
    const sz = ox * k;
    const u = 0.6 + 0.35 * (1 - Math.min(1, aspect));
    return {
      pos: [
        hx + ox * len * 0.35 + sx * len * 0.35,
        hy - len * 0.1,
        hz + oz * len * 0.35 + sz * len * 0.35,
      ],
      // a phone's narrow frame aims further down the leg, or the footpad fell off its side
      target: [hx + dx * u, hy + dy * u, hz + dz * u],
      fov: 80,
    };
  }

  if (sh.kind === 'crane' && subject.crane) {
    // Just under the stage, a little off its axis as the camera was, looking down the bridles past
    // the rover to the ground it is lowered onto.
    const { stageY, roverY } = subject.crane;
    const gap = Math.max(subject.core.r * 0.5, stageY - roverY);
    return {
      pos: [gap * 0.06, stageY - gap * 0.04, gap * 0.04],
      target: [gap * 0.25, roverY - gap * 2.5, 0],
      fov: 58,
    };
  }

  type Frame = { fill: number; el: number; az: number; fov: number; who: 'core' | 'whole' };
  const a0 = sh.az + sh.dir * drift;
  const sw = sh.dir;
  let f: Frame;
  switch (sh.kind) {
    case 'wide':
      f = { fill: 0.16, el: lerp(6, 11, p), az: a0 + sw * 0.35 * p, fov: 40, who: 'whole' };
      break;
    case 'orbit':
      f = { fill: 0.42, el: lerp(10, 22, p), az: a0 + sw * 2.0 * p, fov: 42, who: 'whole' };
      break;
    case 'under':
      f = subject.opening
        ? { fill: 0.34, el: lerp(6, 14, p), az: a0 + sw * 0.7 * p, fov: 46, who: 'core' }
        : subject.capsule
          ? { fill: 0.62, el: lerp(4, 12, p), az: a0 + sw * 0.7 * p, fov: 46, who: 'core' }
          : { fill: 0.32, el: lerp(-58, -38, p), az: a0 + sw * 0.7 * p, fov: 58, who: 'core' };
      break;
    case 'over':
      f = { fill: 0.34, el: lerp(68, 48, p), az: a0 + sw * 0.6 * p, fov: 46, who: 'whole' };
      break;
    case 'pushIn':
      f = {
        fill: lerp(0.24, 0.6, p),
        el: lerp(14, 6, p),
        az: a0 + sw * 0.3 * p,
        fov: 40,
        who: 'whole',
      };
      break;
    case 'pullOut':
      f = {
        fill: lerp(0.65, 0.13, p),
        el: lerp(4, 16, p),
        az: a0 + sw * 0.4 * p,
        fov: 40,
        who: 'whole',
      };
      break;
    case 'legs':
      f = { fill: 0.7, el: lerp(-24, -12, p), az: a0 + sw * 0.9 * p, fov: 44, who: 'core' };
      break;
    case 'belly':
      // The ship lies along X: seen from +Z, a touch above, it spans the frame.
      f = { fill: 0.95, el: lerp(20, 28, p), az: a0 + sw * 0.15 * p, fov: 36, who: 'core' };
      break;
    case 'flipOrbit':
      f = { fill: 0.6, el: lerp(8, 20, p), az: a0 + sw * 1.6 * p, fov: 36, who: 'core' };
      break;
    default: // close
      f = { fill: 0.85, el: lerp(2, 9, p), az: a0 + sw * 0.5 * p, fov: 32, who: 'core' };
  }
  const subj = subject[f.who];
  let d = distFor(subj.r, f.fill, f.fov);
  // From below the craft looks up the lines toward the canopy: aim a little above the craft.
  const lookUp = sh.kind === 'under' && !subject.capsule && !subject.opening;
  const ty = lookUp ? lerp(subject.core.cy, subject.whole.cy, 0.5) : subj.cy;
  const el = f.el * DEG;
  if (lookUp) {
    // Sized to the craft but aimed above it: on a wide frame (the height limits, not the width)
    // the craft fell out of the bottom. Back off until its bottom is inside the vertical view.
    const drop = ty - (subject.core.cy - subject.core.r);
    const limit = (f.fov / 2) * 0.85 * DEG;
    const off = (dd: number) => {
      const h = Math.cos(el) * dd;
      const v = Math.sin(el) * dd;
      return Math.abs(Math.atan2(-v, h) - Math.atan2(-v - drop, h));
    };
    for (let i = 0; i < 24 && off(d) > limit; i++) d *= 1.25;
  }
  let y = ty + Math.sin(el) * d;
  // Near the ground a shot from below becomes one from just above the surface.
  y = Math.max(y, floor);
  return {
    pos: [Math.sin(f.az) * Math.cos(el) * d, y, Math.cos(f.az) * Math.cos(el) * d],
    target: [0, ty, 0],
    fov: f.fov,
  };
}

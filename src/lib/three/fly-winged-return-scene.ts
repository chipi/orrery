/**
 * The /fly winged return (W12, STS-1 first): the deorbit burn, the entry at a high angle of attack
 * with its roll reversals, then a cut to the runway: the energy-management leg, the heading
 * alignment turn, the steep final approach, the preflare, gear down, main-gear touchdown, the nose
 * coming down and the rollout to the stop. Full frame, in its own scene, after the Earth-orbit
 * coast; pose and camera are pure functions of scene time (the fly-deploy-scene.ts pattern).
 *
 * Time is COMPRESSED, and the HUD says so; the real MET (`metAt`) runs through the profile's
 * times, of which only the touchdown is flown (the rest are the press kit's plan offsets, so the
 * clock reads "~" everywhere else). Sourced (winged-profile.ts): the deorbit burn length, the
 * entry interface height, the touchdown speed, the runway distances (mains, nose gear, stop) and
 * the heading alignment turn's direction and sweep (left, 210 deg: NASA's 40th-anniversary page,
 * Wikipedia). From secondary sources or the plan, shown "~" on the HUD: the Mach numbers of the
 * roll reversals (Wikipedia, "about"), the TAEM point (the 2006 workbook), the 20 deg and 1.5 deg
 * glideslopes, the preflare and gear-down heights and the 18,500 ft turn onto final (the press
 * kit's plan; the flown values were not found). ESTIMATES: the attitudes (40 deg alpha, the
 * pitchover, the bank angles, the pitch at touchdown), the turn's radius, the outer glideslope's
 * aim point, the ground track before the turn, the sky, and every camera move.
 *
 * Two frames. The entry: the orbiter at the origin, the Earth at 1/1000 of its size and distance
 * below. The runway (from TAEM): metres, the landing threshold at the origin, the runway along +z,
 * the craft hung from its main-gear contact point so the touchdown and derotation pivot there.
 */
import * as THREE from 'three';
import type { WingedProfile } from '$lib/fly/winged-profile';
import { plumeCone } from './engine-plume';
import { portraitFit } from './phone-framing';
import {
  MAIN_GROUND_Z,
  MAIN_STN,
  NOSE_STN,
  ORBITER_REST_PITCH_DEG,
  X37B_GROUND_Z,
  X37B_MAIN_STN,
} from './showcase/orbiter-stance';
import { sunAt } from '$lib/orbital/launch-sun';

const FT = 0.3048;
const NMI = 1852;
const EARTH_R_M = 6_371_000;
const EARTH_SCALE = 1 / 1000;
const DEG = Math.PI / 180;

/** Scene seconds of each beat start. */
export const WT = {
  deorbit: 0,
  coast: 8,
  entry: 14,
  rev1: 30,
  rev2: 34,
  rev3: 38,
  rev4: 41,
  taem: 44,
  hac: 50,
  final: 60,
  preflare: 74,
  gear: 79,
  touchdown: 84,
  nose: 88,
  rollout: 90,
  stop: 100,
  end: 103,
} as const;

export type WingedBeat =
  | 'deorbit'
  | 'coast'
  | 'entry'
  | 'reversal'
  | 'taem'
  | 'hac'
  | 'final'
  | 'preflare'
  | 'gear'
  | 'touchdown'
  | 'nose'
  | 'rollout';

const BEATS: { id: WingedBeat; t: number }[] = [
  { id: 'deorbit', t: WT.deorbit },
  { id: 'coast', t: WT.coast },
  { id: 'entry', t: WT.entry },
  { id: 'reversal', t: WT.rev1 },
  { id: 'taem', t: WT.taem },
  { id: 'hac', t: WT.hac },
  { id: 'final', t: WT.final },
  { id: 'preflare', t: WT.preflare },
  { id: 'gear', t: WT.gear },
  { id: 'touchdown', t: WT.touchdown },
  { id: 'nose', t: WT.nose },
  { id: 'rollout', t: WT.rollout },
];
const REV_T = [WT.rev1, WT.rev2, WT.rev3, WT.rev4];

/** What differs between the craft a profile flies, in the model's authored frame (showcase/
 *  winged.ts: metres, nose +y, belly +z). `size` scales the camera, shadow and glow distances,
 *  which are set for the 37 m orbiter. */
export interface CraftRig {
  /** Where the main wheels touch the ground. */
  contact: THREE.Vector3;
  /** Nose-down pitch standing on all three gears (deg). */
  restPitchDeg: number;
  size: number;
  /** The cockpit view's eye: above the forward fuselage, the nose ahead and below it (ESTIMATE). */
  eye: THREE.Vector3;
  /** Engine nozzles fired for the deorbit burn: x, y (along the body), z, plume radius. */
  nozzles: [number, number, number, number][];
}

export function craftRig(vehicle: WingedProfile['vehicle']): CraftRig {
  if (vehicle === 'x37b')
    return {
      // buildX37b: the main wheels' axles 0.12 m behind their legs, the ground under the wheels
      contact: new THREE.Vector3(0, X37B_MAIN_STN - 0.12, X37B_GROUND_Z),
      restPitchDeg: 0,
      size: 8.92 / 37.24,
      // one engine in the tail (ESTIMATE: its place on the model, not a drawing)
      nozzles: [[0, 0.48, 0.02, 0.15]],
      // uncrewed: a camera on the nose
      eye: new THREE.Vector3(0, 7.5, -1.02),
    };
  // Buran is drawn from the Shuttle's authored frame (showcase/winged.ts, scaled to its length),
  // gear included; its tail holds the two ODU orbital engines (buran.ru), not three SSMEs and OMS
  // pods. Uncrewed: the "cockpit" view is the TV camera on the commander's seat (buran.ru).
  const buran = vehicle === 'buran';
  return {
    contact: new THREE.Vector3(0, MAIN_STN, MAIN_GROUND_Z),
    // the commander's eye over the windscreen, 0.3 m above the skin there (the model's top at
    // station 32.0 is z -2.71), the nose ahead and below
    eye: new THREE.Vector3(-0.6, NOSE_STN - 1.5, -3.0),
    restPitchDeg: ORBITER_REST_PITCH_DEG,
    size: 1,
    // the two OMS nozzles; Buran's two ODU bells in the tail (winged.ts, ESTIMATE: their exits)
    nozzles: buran
      ? [
          [-1.35, 0.5, -0.9, 0.3],
          [1.35, 0.5, -0.9, 0.3],
        ]
      : [
          [-1.75, 1.2, -2.35, 0.4],
          [1.75, 1.2, -2.35, 0.4],
        ],
  };
}

export function beatsFor(): readonly { id: WingedBeat; t: number }[] {
  return BEATS;
}

export function beatAt(t: number): WingedBeat {
  let id: WingedBeat = 'deorbit';
  for (const b of BEATS) if (t >= b.t) id = b.id;
  return id;
}

/** The roll reversal under way at `t` (0-based), or -1. */
export function reversalAt(t: number, p: Pick<WingedProfile, 'entry'>): number {
  let k = -1;
  for (let i = 0; i < Math.min(REV_T.length, p.entry.reversalsMach.length); i++)
    if (t >= REV_T[i]) k = i;
  return t < WT.taem ? k : -1;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ramp = (t: number, t0: number, t1: number) => smooth((t - t0) / (t1 - t0));

/** Real rollout length (s) after the touchdown, for the clock, where the profile has none:
 *  ESTIMATE. */
const ROLLOUT_S = 60;

/** The real MET (s) on the HUD, piecewise linear through the profile's times. */
export function metAt(t: number, p: WingedProfile): number {
  const k: [number, number][] = [
    [WT.deorbit + 1, p.deorbitS],
    [WT.deorbit + 7, p.deorbitS + p.deorbit.burnS],
    [WT.entry, p.entryS],
    [WT.taem, p.taemS],
    [WT.touchdown, p.touchdownS],
    [WT.stop, p.touchdownS + (p.rollout.stopAfterMainS ?? ROLLOUT_S)],
  ];
  if (t <= k[0][0]) return k[0][1] - (k[0][0] - t);
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const [t0, g0] = k[i - 1];
      const [t1, g1] = k[i];
      return lerp(g0, g1, (t - t0) / (t1 - t0));
    }
  }
  return k[k.length - 1][1] + (t - k[k.length - 1][0]);
}

/** The clock is flown only at the touchdown; elsewhere it is the plan's offsets ("~"). */
export const metIsEstimate = (t: number): boolean => Math.abs(t - WT.touchdown) > 0.25;

// ── the runway leg: a ground track and a height profile ──

/** Heading alignment turn: left, through 210 deg (NASA: "Completing a sweeping 210-degree turn,
 *  Young aligned Columbia with Runway 23"); the radius is an ESTIMATE. */
const HAC_R_M = 6000;
const HAC_SWEEP = 210 * DEG;
/** The turn onto final at 18,500 ft on the 20 deg glide path (the press kit's trajectory table,
 *  plan); the outer glideslope's aim point lies this far before the touchdown point: ESTIMATE. */
const FINAL_START_FT = 18_500;
const OGS_AIM_M = 2200;
/** Body pitch on the outer glideslope and at touchdown (deg): ESTIMATES. */
const PITCH_FINAL = -12;
const PITCH_TOUCHDOWN = 8;

export interface RunwayLeg {
  /** Touchdown point (m past the threshold) and the stop. */
  zTd: number;
  zNose: number;
  zStop: number;
  /** Along-track length of the final approach to the touchdown (m). */
  dFinal: number;
  /** The TAEM leg (straight) and the turn's arc (m). */
  lTaem: number;
  lArc: number;
  hacCentre: THREE.Vector2;
  phi0: number;
  taemStart: THREE.Vector3;
  taemDir: THREE.Vector2;
}

/** Height (m) on the final approach `d` metres before the touchdown: the 20 deg outer glideslope
 *  eased into the 1.5 deg inner one (a smooth maximum of the two lines). */
export function finalHeight(d: number, p: Pick<WingedProfile, 'approach'>): number {
  const inner = Math.max(0, d) * Math.tan(p.approach.innerGlideDeg * DEG);
  const outer = (d - OGS_AIM_M) * Math.tan(p.approach.outerGlideDeg * DEG);
  const k = 60;
  const smoothMax = (a: number, b: number) => (a + b + Math.sqrt((a - b) ** 2 + k * k)) / 2;
  if (d <= 0) return 0;
  // less the smooth maximum's offset at d = 0, so the wheels meet the ground at the touchdown point
  const at0 = smoothMax(0, -OGS_AIM_M * Math.tan(p.approach.outerGlideDeg * DEG));
  return smoothMax(inner, outer) - at0;
}

export function runwayLeg(p: WingedProfile): RunwayLeg {
  const zTd = p.touchdown.mainFt * FT;
  const zNose = (p.touchdown.mainFt + p.touchdown.noseAfterMainFt) * FT;
  const zStop = p.rollout.stopFt * FT;
  const tanO = Math.tan(p.approach.outerGlideDeg * DEG);
  const dFinal = OGS_AIM_M + (FINAL_START_FT * FT) / tanO;
  const zF = zTd - dFinal;
  // Left-hand turn ending on the runway heading (+z) at (0, zF): the centre to the left (+x).
  const hacCentre = new THREE.Vector2(HAC_R_M, zF);
  const phi0 = Math.PI + HAC_SWEEP;
  const lArc = HAC_R_M * HAC_SWEEP;
  const lTaem = Math.max(5000, p.taem.rangeNmi * NMI - lArc - dFinal);
  const entry = new THREE.Vector2(
    hacCentre.x + HAC_R_M * Math.cos(phi0),
    hacCentre.y + HAC_R_M * Math.sin(phi0),
  );
  // travelling with decreasing phi: direction (sin phi, -cos phi)
  const taemDir = new THREE.Vector2(Math.sin(phi0), -Math.cos(phi0)).normalize();
  const taemStart = new THREE.Vector3(
    entry.x - taemDir.x * lTaem,
    p.taem.altFt * FT,
    entry.y - taemDir.y * lTaem,
  );
  return { zTd, zNose, zStop, dFinal, lTaem, lArc, hacCentre, phi0, taemStart, taemDir };
}

export interface WingedPose {
  t: number;
  met: number;
  beat: WingedBeat;
  /** 'entry' frame (Earth below the craft) or 'runway' frame (metres from the threshold). */
  frame: 'entry' | 'runway';
  /** Entry frame: altitude (m). Runway frame: the main-gear contact point. */
  altM: number;
  pos: THREE.Vector3;
  /** Heading (rad, 0 = +z), pitch (deg, nose up +), bank (deg, right wing down +). */
  yaw: number;
  pitchDeg: number;
  bankDeg: number;
  gear: number;
  /** Entry heating glow 0..1. */
  plasma: number;
  oms: boolean;
  onGround: boolean;
}

function entryPose(t: number, p: WingedProfile): Omit<WingedPose, 't' | 'met' | 'beat'> {
  const orbitAltM = 300_000;
  const eiAltM = p.entry.altFt * FT;
  const taemAltM = p.taem.altFt * FT;
  const u = (t - WT.entry) / (WT.taem - WT.entry);
  const altM =
    t < WT.entry
      ? lerp(orbitAltM, eiAltM, ramp(t, WT.coast - 2, WT.entry))
      : lerp(eiAltM, taemAltM, 0.65 * clamp01(u) + 0.35 * smooth(u));
  // Tail first for the burn, then turned round and pitched up to 40 deg (ESTIMATE). The pitchover
  // starts near Mach 14 (14,500 ft/s in the OFP), here between the first two reversals, and
  // reaches the 14 deg of the workbook's Mach 2.5 row at TAEM.
  const turn = ramp(t, WT.coast, WT.coast + 4);
  const yaw = Math.PI * (1 - turn);
  const pitchoverT = (WT.rev1 + WT.rev2) / 2;
  const alpha = lerp(40, 14, ramp(t, pitchoverT, WT.taem));
  const pitchDeg = lerp(0, alpha, turn);
  // Bank: 37 deg above Mach 10, 20 deg below (the workbook's generic crossrange figures, not
  // STS-1's flown bank; the sign flips at each
  // reversal), entered after the entry interface.
  let sign = 1;
  for (let i = 0; i < REV_T.length && i < p.entry.reversalsMach.length; i++) {
    sign = lerp(sign, -sign, ramp(t, REV_T[i], REV_T[i] + 1.6));
  }
  const mag = t < WT.rev2 ? 37 : 20;
  const bankDeg = sign * mag * ramp(t, WT.entry + 2, WT.entry + 5);
  const plasma = ramp(t, WT.entry, WT.entry + 4) * (1 - ramp(t, WT.rev2 - 1, WT.rev3 + 2));
  return {
    frame: 'entry',
    altM,
    pos: new THREE.Vector3(),
    yaw,
    pitchDeg,
    bankDeg,
    gear: 0,
    plasma,
    oms: t >= WT.deorbit + 1 && t < WT.deorbit + 7,
    onGround: false,
  };
}

function runwayPose(t: number, p: WingedProfile): Omit<WingedPose, 't' | 'met' | 'beat'> {
  const L = runwayLeg(p);
  let pos: THREE.Vector3;
  let yaw = 0;
  let bankDeg = 0;
  let pitchDeg: number;
  const hacEnd = L.lTaem + L.lArc;
  const finalStartAlt = FINAL_START_FT * FT;
  if (t < WT.final) {
    // TAEM leg then the turn, at an even pace; height linear from the TAEM point to 10,000 ft.
    const s = lerp(0, hacEnd, (t - WT.taem) / (WT.final - WT.taem));
    const h = lerp(L.taemStart.y, finalStartAlt, s / hacEnd);
    if (s < L.lTaem) {
      pos = new THREE.Vector3(L.taemStart.x + L.taemDir.x * s, h, L.taemStart.z + L.taemDir.y * s);
      yaw = Math.atan2(L.taemDir.x, L.taemDir.y);
    } else {
      const phi = L.phi0 - (s - L.lTaem) / HAC_R_M;
      pos = new THREE.Vector3(
        L.hacCentre.x + HAC_R_M * Math.cos(phi),
        h,
        L.hacCentre.y + HAC_R_M * Math.sin(phi),
      );
      yaw = Math.atan2(Math.sin(phi), -Math.cos(phi));
      bankDeg = -40 * ramp(s, L.lTaem, L.lTaem + 1500) * (1 - ramp(s, hacEnd - 1500, hacEnd));
    }
    pitchDeg = lerp(4, PITCH_FINAL, ramp(t, WT.hac, WT.final));
    if (p.approach.hacTurn === 'right') {
      pos.x = -pos.x;
      yaw = -yaw;
      bankDeg = -bankDeg;
    }
  } else if (t < WT.touchdown) {
    // Final: along the runway centreline, decelerating into the flare.
    const u = (t - WT.final) / (WT.touchdown - WT.final);
    const d = L.dFinal * (1 - u) * (1 - 0.45 * u);
    pos = new THREE.Vector3(0, finalHeight(d, p), L.zTd - d);
    pitchDeg = lerp(PITCH_FINAL, PITCH_TOUCHDOWN, ramp(t, WT.preflare, WT.touchdown - 0.5));
  } else {
    // Rollout: decelerating to the stop; the nose comes down by the nose-gear distance, onto the
    // orbiter's nose-down stance on all three gears.
    const u = clamp01((t - WT.touchdown) / (WT.stop - WT.touchdown));
    const z = L.zTd + (L.zStop - L.zTd) * (1 - (1 - u) ** 2);
    pos = new THREE.Vector3(0, 0, z);
    pitchDeg = lerp(
      PITCH_TOUCHDOWN,
      craftRig(p.vehicle).restPitchDeg,
      smooth((z - L.zTd) / (L.zNose - L.zTd)),
    );
  }
  return {
    frame: 'runway',
    altM: pos.y,
    pos,
    yaw,
    pitchDeg,
    bankDeg,
    gear: ramp(t, WT.gear, WT.gear + 2.5),
    plasma: 0,
    oms: false,
    onGround: t >= WT.touchdown,
  };
}

export function wingedPose(t: number, p: WingedProfile): WingedPose {
  const base = t < WT.taem ? entryPose(t, p) : runwayPose(t, p);
  // With no sourced roll reversals the entry beat stays up: a reversal label had no Mach to show.
  const b = beatAt(t);
  const beat = b === 'reversal' && p.entry.reversalsMach.length === 0 ? 'entry' : b;
  return { ...base, t, met: metAt(t, p), beat };
}

export interface WingedCamera {
  position: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

/** What the camera does at a scene time: the main view, and a corner view when there is one. */
export interface WingedShot extends WingedCamera {
  /** chase: beside or behind the craft; cockpit: from the flight deck (the X-37B's nose);
   *  ground: a fixed camera at the runway, as the broadcast and the photographers filmed it. */
  view: 'chase' | 'cockpit' | 'ground';
  inset: (WingedCamera & { view: 'chase' | 'cockpit' }) | null;
}

/** The craft's forward and left vectors for a pose (yaw only). */
function axes(pose: WingedPose) {
  const fwd = new THREE.Vector3(Math.sin(pose.yaw), 0, Math.cos(pose.yaw));
  const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
  return { fwd, left };
}

/** The craft's attitude as a quaternion (the scene's craft rotation, order YXZ). */
function attitude(pose: WingedPose): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-pose.pitchDeg * DEG, pose.yaw, pose.bankDeg * DEG, 'YXZ'),
  );
}

/** The vertical field of view (deg) that makes `extent` metres at `dist` fill `frac` of the
 *  frame's width: the long lenses of the runway cameras. */
function fitFov(dist: number, extent: number, aspect: number, frac: number): number {
  const h = 2 * Math.atan(extent / (2 * frac * dist));
  const v = 2 * Math.atan(Math.tan(h / 2) / aspect);
  return Math.min(55, Math.max(0.8, v / DEG));
}

/** The pilot's eye: `eye` (craft frame: +z forward, +y up, metres from the main-gear contact)
 *  carried with the craft. The gaze is most of the way from the body axis to the touchdown point,
 *  as a pilot's eyes hold the runway over the nose (ESTIMATE). */
function cockpitView(pose: WingedPose, eye: THREE.Vector3, aim: THREE.Vector3): WingedCamera {
  const q = attitude(pose);
  const position = eye.clone().applyQuaternion(q).add(pose.pos);
  const body = new THREE.Vector3(0, -Math.sin(6 * DEG), Math.cos(6 * DEG)).applyQuaternion(q);
  const toAim = aim.clone().sub(position).normalize();
  const dir = body.lerp(toAim, toAim.z > 0.2 ? 0.7 : 0).normalize();
  return { position, look: position.clone().addScaledVector(dir, 100), fov: 46 };
}

export function wingedCamera(
  t: number,
  aspect: number,
  pose: WingedPose,
  p: WingedProfile,
  rig: Pick<CraftRig, 'size'> & { eye: THREE.Vector3; side?: 1 | -1 } = {
    size: 1,
    eye: new THREE.Vector3(0, 6, 20),
  },
): WingedShot {
  // Distances are set for the 37 m orbiter; `size` scales them to a smaller craft (the X-37B).
  // V() offsets carry `size`; the bare distances below take it through `fit` and `side`.
  const size = rig.size;
  const fit0 = portraitFit(aspect);
  const fit = fit0 * size;
  const c = pose.pos.clone().add(new THREE.Vector3(0, pose.frame === 'runway' ? 3 * size : 0, 0));
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).multiplyScalar(size);
  const off = (o: THREE.Vector3) => c.clone().addScaledVector(o, fit0);
  const { fwd, left } = axes(pose);
  const chase = (pos: THREE.Vector3, look: THREE.Vector3, fov = 40): WingedCamera => ({
    position: pos,
    look,
    fov,
  });
  const main = (
    cam: WingedCamera,
    view: WingedShot['view'] = 'chase',
    inset: WingedShot['inset'] = null,
  ): WingedShot => ({
    ...cam,
    view,
    inset,
  });
  // A fixed camera on the ground by the runway, its lens zoomed to hold the craft. `drop` aims
  // that fraction of the craft's height below it, so the ground stays in the frame.
  const ground = (at: THREE.Vector3, extent: number, frac: number, drop = 0): WingedCamera => {
    const fov = fitFov(at.distanceTo(c), extent * size, aspect, frac);
    const flat = Math.hypot(c.x - at.x, c.z - at.z);
    const elev = Math.atan2(c.y - at.y, flat);
    const aimElev = elev - Math.min(elev * drop, 0.6 * (fov / 2) * DEG);
    const look = new THREE.Vector3(c.x, at.y + Math.tan(aimElev) * flat, c.z);
    return { position: at, look, fov };
  };
  const L = runwayLeg(p);
  const W = p.runway.widthM;
  // The runway cameras stand on the side the Sun lights (+x the left of the landing direction).
  const sd = rig.side ?? -1;
  const aim = new THREE.Vector3(0, 0, L.zTd);
  const pilot = () => ({ ...cockpitView(pose, rig.eye, aim), view: 'cockpit' as const });
  // Where the craft crosses the approach lights, low: the first runway camera stands abeam it.
  const zLow = wingedPose(WT.gear + 2, p).pos.z;
  // Where the craft is a few seconds after its chute opens.
  const zChute = wingedPose(lerp(WT.rollout, WT.stop, 0.55), p).pos.z;
  const sideChase = () => ({
    ...chase(
      c
        .clone()
        .addScaledVector(left, 170 * fit)
        .add(V(0, 25, 60)),
      c,
      34,
    ),
    view: 'chase' as const,
  });
  // [start, shot, cut]: a cut is a cut (a new camera), the rest blend over 1.6 s.
  const shots: [number, () => WingedShot, boolean][] = [
    [WT.deorbit, () => main(chase(off(V(30, 14, 58)), c)), true],
    [WT.coast, () => main(chase(off(V(52, 16, 10)), c)), false],
    [WT.entry, () => main(chase(off(V(-58, 10, -24)), c)), false],
    [WT.rev1, () => main(chase(off(V(14, 24, -72)), c)), false],
    [
      WT.taem,
      () =>
        main(
          chase(
            c
              .clone()
              .addScaledVector(fwd, -140 * fit)
              .add(V(0, 45 * fit0, 0)),
            c.clone().addScaledVector(fwd, 300),
          ),
        ),
      true,
    ],
    // Final: the runway through the windscreen, the craft from beside it in the corner. Above a
    // cloud deck the windscreen holds only cloud: the craft from beside it until it breaks out.
    [
      WT.final,
      () =>
        p.weather && pose.altM > p.weather.cloudBaseM
          ? main(sideChase(), 'chase', pilot())
          : main(pilot(), 'cockpit', sideChase()),
      true,
    ],
    // Low over the approach: the cameras at the runway take over, the pilot's view in the corner.
    // First abeam where it comes over the approach lights, then nose-on from far down the
    // runway on a long lens, then beside the touchdown point.
    [
      WT.gear,
      () =>
        main(
          ground(new THREE.Vector3(sd * (W / 2 + 260), 1.7, zLow), 37, 0.3, 0.45),
          'ground',
          pilot(),
        ),
      true,
    ],
    [
      WT.gear + 2.5,
      () => main(ground(new THREE.Vector3(sd * 8, 1.6, L.zTd + 1500), 24, 0.5), 'ground', pilot()),
      true,
    ],
    [
      WT.touchdown - 0.8,
      () =>
        main(
          ground(new THREE.Vector3(sd * (W / 2 + 45), 1.5, L.zTd + 40), 37, 0.6),
          'ground',
          pilot(),
        ),
      true,
    ],
    // The rollout from behind, down the runway's lights, then beside it at the stop. Behind a
    // drag chute the canopies would fill that frame: from beside the runway, abeam where it opens.
    [
      WT.rollout,
      () =>
        p.rollout.chuteAfterMainS !== undefined
          ? main(
              ground(
                new THREE.Vector3(sd * (W / 2 + 140), 1.8, zChute),
                aspect < 1 ? 55 : 90,
                aspect < 1 ? 0.95 : 0.75,
              ),
              'ground',
            )
          : main(ground(new THREE.Vector3(sd * 6, 2.2, L.zTd - 250), 24, 0.32), 'ground'),
      true,
    ],
    [WT.stop - 3, () => main(chase(c.clone().add(V(sd * 60 * fit0, 7, -45 * fit0)), c, 36)), true],
  ];
  let i = shots.length - 1;
  while (i > 0 && t < shots[i][0]) i--;
  const cur = shots[i][1]();
  if (shots[i][2]) return cur;
  const k = smooth((t - shots[i][0]) / 1.6);
  if (k >= 1) return cur;
  const prev = shots[i - 1][1]();
  return {
    ...cur,
    position: prev.position.clone().lerp(cur.position, k),
    look: prev.look.clone().lerp(cur.look, k),
    fov: lerp(prev.fov, cur.fov, k),
  };
}

export interface FlyWingedModels {
  /** The craft the profile flies: buildOrbiter({ ..., gear: 'animated' }) for the orbiter (stance
   *  in showcase/orbiter-stance.ts), the X-37B's showcase model for 'x37b'. Nose +y, belly +z. */
  orbiter: THREE.Group;
  /** buildRunway(profile.runway). */
  runway: THREE.Group;
}

export interface FlyWingedOptions {
  earthTextureUrl?: string;
}

export interface FlyWinged {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** The corner view's camera; `shot.inset` says when it is drawn. */
  insetCamera: THREE.PerspectiveCamera;
  profile: WingedProfile;
  end: number;
  /** The Sun at the runway at the flown touchdown (deg above the horizon). */
  sunElevDeg: number;
  parts: { craft: THREE.Object3D };
  /** The last update's shot. */
  shot: WingedShot | null;
  update: (t: number, aspect: number, insetAspect?: number) => WingedPose;
  dispose: () => void;
}

/** The runway's light from the Sun's elevation (deg): night past civil twilight, the warm band
 *  either side of sunrise and sunset, full day above ~12 deg. ESTIMATE: the colours. */
export function runwayLight(elevDeg: number) {
  const sm = (a: number, b: number, x: number) => {
    const u = clamp01((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  const day = sm(-4, 12, elevDeg);
  const night = 1 - sm(-12, -3, elevDeg);
  const warm = Math.exp(-(((elevDeg - 1) / 6) ** 2));
  return { day, night, warm, sun: sm(-1, 10, elevDeg) };
}

export function createFlyWinged(
  profile: WingedProfile,
  models: FlyWingedModels,
  opts: FlyWingedOptions = {},
): FlyWinged {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff6ea, 3.2);
  sun.position.set(-50, 80, 30);
  const hemi = new THREE.HemisphereLight(0xa9c4e8, 0x4a4032, 0.9);
  scene.add(sun, sun.target, hemi);

  // The Sun at the runway at the flown touchdown: its height sets day or night, its bearing where
  // the light comes from in the runway frame (+z the landing heading, +x the left).
  const rw = profile.runway;
  const sunPos = sunAt(Date.parse(profile.touchdown.utc), rw.latDeg, rw.lonDeg);
  const rel = (sunPos.azDeg - rw.trueHeadingDeg) * DEG;
  const el = Math.max(sunPos.elevDeg, -8) * DEG;
  const sunDir = new THREE.Vector3(
    -Math.sin(rel) * Math.cos(el),
    Math.sin(el),
    Math.cos(rel) * Math.cos(el),
  ).normalize();
  const lit = runwayLight(sunPos.elevDeg);
  // Overcast (Buran): the cloud hides the Sun; its height above the horizon still sets how bright
  // the day is under the deck.
  const overcast = profile.weather?.cloudBaseM;
  // The runway cameras stand with the Sun behind them; at night or under cloud, on the left.
  const camSide: 1 | -1 = !overcast && lit.sun > 0.05 && sunDir.x < 0 ? -1 : 1;

  // Entry frame: the Earth at 1/1000. Stars in both frames (the runway's only at night).
  const entryGroup = new THREE.Group();
  scene.add(entryGroup);
  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const a = Math.imul(i + 1, 2654435761) >>> 0;
    const b = Math.imul(i + 7, 40503) >>> 0;
    const lon = (a / 4294967296) * Math.PI * 2;
    const y = (b / 4294967296) * 2 - 1;
    const rr = Math.sqrt(1 - y * y);
    sp.set([Math.cos(lon) * rr * 3e4, y * 3e4, Math.sin(lon) * rr * 3e4], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.6,
    sizeAttenuation: false,
    fog: false,
    transparent: true,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  scene.add(stars);
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x2f5d8a, roughness: 0.9, fog: false });
  let earthTex: THREE.Texture | null = null;
  if (opts.earthTextureUrl) {
    earthTex = new THREE.TextureLoader().load(opts.earthTextureUrl, () => {
      earthMat.color.set(0xffffff);
      earthMat.needsUpdate = true;
    });
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthMat.map = earthTex;
  }
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R_M * EARTH_SCALE, 96, 64), earthMat);
  entryGroup.add(earth);

  // Runway frame: the runway and its surroundings, a wide ground to the horizon, a sky dome.
  const runwayGroup = new THREE.Group();
  runwayGroup.add(models.runway);
  const far = new THREE.Mesh(
    new THREE.PlaneGeometry(600_000, 600_000),
    new THREE.MeshStandardMaterial({ roughness: 1 }),
  );
  (far.material as THREE.MeshStandardMaterial).color.set(
    (models.runway.userData.farColor as number | undefined) ?? 0xcdbb98,
  );
  far.rotation.x = -Math.PI / 2;
  far.position.y = -8;
  // Flat ground: painted before the runway's own ground (showcase/runway.ts), without depth.
  far.renderOrder = -0.9;
  far.material.depthWrite = false;
  far.material.depthTest = false;
  runwayGroup.add(far);
  // The sky: zenith to horizon, brighter and warmer towards the Sun (ESTIMATE: the colours).
  const zenith = new THREE.Color(0x04081a)
    .lerp(new THREE.Color(0x1d2a52), clamp01(lit.warm + (1 - lit.night) * 0.5))
    .lerp(new THREE.Color(0x2c68bf), lit.day);
  const horizon = new THREE.Color(0x0b1430)
    .lerp(new THREE.Color(0x9fb7d6), lit.day)
    .lerp(new THREE.Color(0xe8a27a), lit.warm * 0.55);
  if (overcast) {
    // a flat grey cloud base, lighter toward the horizon (ESTIMATE: the greys, from the landing
    // photographs on buran.ru)
    zenith.set(0xa3a8ac).multiplyScalar(0.35 + 0.65 * lit.day);
    horizon.set(0xaeb2b4).multiplyScalar(0.35 + 0.65 * lit.day);
  }
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: zenith },
      horizon: { value: horizon },
      glow: {
        value: new THREE.Color(0xffd2a0).multiplyScalar(
          overcast ? 0 : (0.25 + 0.75 * lit.warm) * (1 - lit.night),
        ),
      },
      sunDir: { value: sunDir },
      sunUp: { value: lit.sun },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir; uniform float sunUp;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(horizon, zenith, pow(h, 0.45));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += glow * (pow(s, 6.0) * 0.5 + pow(s, 300.0) * 2.0 * sunUp) * (0.4 + 0.6 * (1.0 - h));
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3e5, 48, 24), skyMat);
  sky.renderOrder = -2;
  sky.frustumCulled = false;
  runwayGroup.add(sky);
  if (overcast) {
    // The deck: an even grey from below, brighter from above, so the craft drops out of it on
    // final. Unlit: a cloud base takes no shadow, and the scene's lights would darken its underside.
    const deckMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xb3b7ba).multiplyScalar(0.35 + 0.65 * lit.day),
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(400_000, 400_000), deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, overcast, 0);
    deck.name = 'cloud-deck';
    runwayGroup.add(deck);
  }
  scene.add(runwayGroup);
  // A soft shadow under the craft near the ground, the cue of how high the wheels are, fading
  // with the light (ESTIMATE: an overhead sun).
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  const rig = craftRig(profile.vehicle);
  shadow.scale.set(11 * rig.size, 17 * rig.size, 1);
  runwayGroup.add(shadow);
  // Under cloud the far ground greys out sooner (ESTIMATE: the visibility).
  const fog = overcast
    ? new THREE.Fog(horizon, 4_000, 45_000)
    : new THREE.Fog(horizon, 20_000, 140_000);

  // The light: the Sun from its bearing, a sky fill, and at night a dim fill so the craft's shape
  // reads against the dark. The Shuttle's night landings were lit by xenon floodlights beside
  // the runway (ESTIMATE: their place and strength); the X-37B's by the runway's own lights.
  sun.color.set(0xffa868).lerp(new THREE.Color(0xfff6ea), clamp01(sunPos.elevDeg / 25));
  hemi.color.set(0x34446e).lerp(new THREE.Color(0xa9c4e8), lit.day);
  hemi.groundColor.set(0x141a22).lerp(new THREE.Color(0x4a4032), lit.day);
  if (overcast) {
    // light from the whole grey sky, no blue
    hemi.color.set(0xdfe1e2);
    hemi.groundColor.set(0x5c584c);
  }
  // At night and in twilight a dim fill from the camera side and above, so the ground and the craft read
  // as shapes, not black (ESTIMATE: no moon phase is modelled).
  const nightFill = new THREE.DirectionalLight(
    0xaabbe8,
    1.1 * Math.max(lit.night, 0.8 * (1 - lit.day)),
  );
  nightFill.position.set(camSide * 600, 900, -300);
  runwayGroup.add(nightFill);
  const floods: THREE.SpotLight[] = [];
  if (lit.night > 0.3 && rw.surface === 'concrete' && profile.vehicle !== 'x37b') {
    const L0 = runwayLeg(profile);
    for (const s of [-1, 1]) {
      const f = new THREE.SpotLight(0xeef2ff, 6 * lit.night, 4500, 0.22, 0.6, 0);
      f.position.set(s * (rw.widthM / 2 + 120), 18, L0.zTd - 600);
      f.target.position.set(0, 0, L0.zTd + 600);
      runwayGroup.add(f, f.target);
      floods.push(f);
    }
  }

  // The craft: hung from the main-gear contact point, nose +z, belly down.
  const craft = new THREE.Group();
  const orbiter = models.orbiter;
  orbiter.rotation.x = Math.PI / 2;
  const g0 = orbiter.children[0];
  const toCraft = (v: THREE.Vector3) =>
    v
      .clone()
      .sub(rig.contact)
      .multiplyScalar(g0.scale.x)
      .applyEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  orbiter.position
    .copy(rig.contact)
    .multiplyScalar(g0.scale.x)
    .applyEuler(new THREE.Euler(Math.PI / 2, 0, 0))
    .negate();
  const eye = toCraft(rig.eye);
  craft.add(orbiter);
  craft.rotation.order = 'YXZ';
  scene.add(craft);
  const setGear = orbiter.userData.setGear as ((t: number) => void) | undefined;
  // A model without the gear rig (the X-37B) shows its fixed gear from the gear-down beat on.
  const fixedGear = setGear ? undefined : orbiter.getObjectByName('landing-gear');

  // Engine flames at the nozzles (model frame, firing aft along -y), and the entry glow under the belly.
  const oms: THREE.Group[] = [];
  for (const [x, y, z, rad] of rig.nozzles) {
    const f = new THREE.Group();
    const k = rad / 0.4;
    for (const [r, l, c, o] of [
      [0.4, 4, 0x8fa8ff, 0.45],
      [0.18, 2.2, 0xe8eeff, 0.85],
    ] as const) {
      const cone = plumeCone(r * k, l * k, c, o);
      cone.rotation.x = Math.PI;
      cone.position.y = (-l * k) / 2;
      f.add(cone);
    }
    f.position.set(x, y, z);
    f.visible = false;
    g0.add(f);
    oms.push(f);
  }
  // The entry heating: an orange light under the belly, which faces the flow at this angle of attack.
  const glow = new THREE.PointLight(0xff6a2a, 0, 60 * rig.size, 1.2);
  glow.position.set(0, -9 * rig.size, 6 * rig.size);
  craft.add(glow);

  // The drag chute (profile.rollout.chuteAfterMainS): its canopies trail from the base of the
  // fin on long risers and open in about a second. Buran's three (buran.ru); size, risers and
  // colour are ESTIMATES.
  const chute = new THREE.Group();
  chute.name = 'drag-chute';
  // the risers run from the root to the canopies' mouths; the canopies ride high enough that
  // the lowest clears the runway, so the far ends are rewritten each frame
  const riserGeo = new THREE.BufferGeometry();
  const riserEnds: THREE.Vector3[] = [];
  let chuteDrop = 0;
  const chuteT =
    profile.rollout.chuteAfterMainS !== undefined
      ? WT.touchdown +
        (WT.stop - WT.touchdown) *
          (profile.rollout.chuteAfterMainS / (profile.rollout.stopAfterMainS ?? ROLLOUT_S))
      : null;
  if (chuteT !== null) {
    const n = profile.rollout.chuteCanopies ?? 1;
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xf2efe6,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x9a978f });
    const dome = new THREE.LatheGeometry(
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * (Math.PI / 2);
        return new THREE.Vector2(Math.sin(a), Math.cos(a) * 0.45);
      }),
      24,
    );
    // the canopy's mouth faces the craft (+z), the dome trails (-z)
    dome.rotateX(-Math.PI / 2);
    // the gore seams, meridians over the dome, so a canopy reads as cloth and not a ball
    const seamPts: THREE.Vector3[] = [];
    for (let g = 0; g < 16; g++) {
      const b = (g / 16) * Math.PI * 2;
      for (let j = 0; j < 8; j++) {
        for (const a of [(j / 8) * (Math.PI / 2), ((j + 1) / 8) * (Math.PI / 2)]) {
          const r = Math.sin(a) * 1.004;
          seamPts.push(
            new THREE.Vector3(Math.cos(b) * r, Math.sin(b) * r, -Math.cos(a) * 0.45 * 1.004),
          );
        }
      }
    }
    const seams = new THREE.BufferGeometry().setFromPoints(seamPts);
    const seamMat = new THREE.LineBasicMaterial({ color: 0x8c8880 });
    const R = n > 1 ? 4.5 : 6;
    const back = 60;
    const canopies = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      const off =
        n > 1
          ? new THREE.Vector3(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, 0)
          : new THREE.Vector3();
      const c = new THREE.Mesh(dome, canopyMat);
      c.scale.setScalar(R);
      c.position.set(off.x, off.y, -back);
      c.name = 'canopy';
      c.add(new THREE.LineSegments(seams, seamMat));
      canopies.add(c);
      for (let k = 0; k < 8; k++) {
        const b = (k / 8) * Math.PI * 2;
        riserEnds.push(new THREE.Vector3(off.x + Math.cos(b) * R, off.y + Math.sin(b) * R, -back));
      }
    }
    chute.add(canopies);
    riserGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(new Float32Array(riserEnds.length * 6), 3),
    );
    chute.add(new THREE.LineSegments(riserGeo, lineMat));
    // the lowest canopy's depth below the cluster's centre
    chuteDrop = (n > 1 ? 2.05 * R : R) + 1.5;
    chute.visible = false;
    scene.add(chute);
  }
  // Where the risers leave the orbiter: the base of the fin, in the authored frame (ESTIMATE).
  const chuteRoot = toCraft(new THREE.Vector3(0, 1.6, -5.2));

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 4e5);
  const insetCamera = new THREE.PerspectiveCamera(40, 16 / 10, 0.3, 4e5);
  const space = new THREE.Color(0x000000);
  const dusk = new THREE.Color(0x0e2140);
  const bg = new THREE.Color();
  const end = WT.end;
  const setNight = models.runway.userData.setNight as ((k: number) => void) | undefined;
  const setTime = models.runway.userData.setTime as ((t: number, n: number) => void) | undefined;
  setNight?.(lit.night);
  const out: FlyWinged = {
    scene,
    camera,
    insetCamera,
    profile,
    end,
    sunElevDeg: sunPos.elevDeg,
    parts: { craft },
    shot: null,
    update: () => null as unknown as WingedPose,
    dispose: () => {},
  };

  const place = (cam: THREE.PerspectiveCamera, v: WingedCamera, aspect: number) => {
    cam.position.copy(v.position);
    cam.fov = v.fov;
    cam.aspect = aspect;
    cam.lookAt(v.look);
    cam.updateProjectionMatrix();
  };

  out.update = (tIn: number, aspect: number, insetAspect = 16 / 10): WingedPose => {
    const t = Math.min(end, Math.max(0, tIn));
    const pose = wingedPose(t, profile);
    const inEntry = pose.frame === 'entry';
    entryGroup.visible = inEntry;
    runwayGroup.visible = !inEntry;
    scene.fog = inEntry ? null : fog;
    if (inEntry) {
      earth.position.set(0, -(EARTH_R_M + pose.altM) * EARTH_SCALE, 0);
      earth.rotation.set(0.3 + t * 0.004, 1.1, 0);
      const k = clamp01((80_000 - pose.altM) / 55_000);
      bg.copy(space).lerp(dusk, k);
      starMat.opacity = 1 - k;
      sun.position.set(-50, 80, 30);
      sun.intensity = 3.2;
      hemi.intensity = 0.9;
      scene.background = bg;
    } else {
      // High up the sky is the upper air's; it settles to the runway's own as the craft comes down.
      const k = clamp01(1 - pose.altM / 25_000);
      starMat.opacity = overcast ? 0 : Math.max(lit.night, (1 - k) * 0.6 * (1 - lit.day));
      sun.position.copy(pose.pos).addScaledVector(sunDir, 1000);
      sun.target.position.copy(pose.pos);
      // under cloud: almost no direct light, a stronger even fill from the sky
      sun.intensity = 3.2 * lit.sun * (overcast ? 0.12 : 1);
      hemi.intensity = lerp(0.75, 0.9, lit.day) * (overcast ? 1.7 : 1);
      scene.background = horizon;
    }
    craft.position.copy(pose.pos);
    shadow.position.set(pose.pos.x, 0.05, pose.pos.z - 6 * rig.size * Math.cos(pose.yaw));
    shadow.rotation.z = pose.yaw;
    shadowMat.opacity = inEntry
      ? 0
      : (overcast ? 0.2 : 0.35) * lit.day * clamp01(1 - pose.altM / 80);
    craft.rotation.set(-pose.pitchDeg * DEG, pose.yaw, pose.bankDeg * DEG);
    setGear?.(pose.gear);
    if (fixedGear) fixedGear.visible = pose.gear > 0.5;
    for (const f of oms) f.visible = pose.oms;
    if (chuteT !== null) {
      const k = smooth((t - chuteT) / 1.2);
      chute.visible = t >= chuteT;
      chute.position.copy(chuteRoot).applyEuler(craft.rotation).add(craft.position);
      // trails level behind the craft along its heading, swaying a little in the gusts
      chute.rotation.set(0, pose.yaw + Math.sin(t * 1.7) * 0.03, 0);
      chute.scale.set(0.15 + 0.85 * k, 0.15 + 0.85 * k, 0.2 + 0.8 * k);
      const lift = Math.max(0, chuteDrop - chute.position.y) / chute.scale.y;
      chute.children[0].position.y = lift;
      const pos = riserGeo.getAttribute('position') as THREE.BufferAttribute;
      riserEnds.forEach((e, i) => pos.setXYZ(2 * i + 1, e.x, e.y + lift, e.z));
      pos.needsUpdate = true;
    }
    glow.intensity = 2500 * pose.plasma;
    setTime?.(t, lit.night);

    const shot = wingedCamera(t, aspect, pose, profile, { size: rig.size, eye, side: camSide });
    out.shot = shot;
    place(camera, shot, aspect);
    if (shot.inset) place(insetCamera, shot.inset, insetAspect);
    stars.position.copy(camera.position);
    sky.position.copy(camera.position);
    return pose;
  };

  out.dispose = () => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    earthTex?.dispose();
    for (const f of floods) f.dispose();
  };

  return out;
}

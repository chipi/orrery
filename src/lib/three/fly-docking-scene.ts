/**
 * The /fly docking (W9): a crewed craft's last approach to a station, to the hard capture. The
 * steps come from the profile's holds: Demo-2's approach initiation burn, Waypoint 0 below the
 * ISS, Waypoint 1 and 2 out on the docking axis, the go/no-go hold, the final approach to IDA-2;
 * Shenzhou 12 passing ahead of Tianhe, turning round, parking 200 m out and closing on the forward
 * port. Then contact, the ring drawn in, the hooks or latches closed. Pose and camera are pure
 * functions of scene time (the fly-deploy-scene.ts pattern), so a scrub is exact.
 *
 * Time is COMPRESSED and the HUD says so. Sourced (the profile's `provenance`): what each profile
 * times (Demo-2: the burn, the soft and hard capture; Shenzhou 12: the docking), the hold ranges,
 * the holds themselves. ESTIMATES (`estimatedFields`, the HUD marks them "~"): every time a
 * profile gives as minutes before the capture, the path between the points, the closing speed,
 * the ring's travel, the turn, every camera move.
 *
 * Frame: world metres, the station's axes: +x its direction of flight (the port faces it), +y
 * zenith (the Earth below), z the orbit's normal, the origin on the station's centre. Each station
 * is its one model, drawn whole in metres as of the profile's `stationDate`: the ISS
 * (iss-station.ts, Destiny's centre on the origin), Tiangong (tiangong-station.ts) and Mir
 * (mir-station.ts), the ships of the day on the model's own ports.
 * On the R-bar (STS-71 to Kristall) the port faces the Earth: the same frame, with the Earth and
 * the light turned so the Earth lies along +x and the zenith along -x.
 */
import * as THREE from 'three';
import type { DockingHold, DockingProfile } from '$lib/fly/docking-profile';
import { parseGet } from '$lib/fly/return-profile';
import { addDeployBackdrop } from './fly-deploy-scene';
import { portraitFit } from './phone-framing';
import { ISS_HARMONY_FORWARD_X_M, ZVEZDA_AFT_X } from './iss-geometry';
import { TIANHE_LEN_M, type TianheModel } from './tiangong-station';
import { dockAt } from './station-kit';
import { MIR_CORE_LEN_M, MIR_KRISTALL_APAS_X_M, MIR_KVANT1_LEN_M } from './mir-station';
import { KOSMOS1686_AT, KOSMOS1686_LEN_M, SALYUT7_AFT_X, SALYUT7_LEN_M } from './salyut7-station';

/** The ISS's pressurised stack, Harmony's forward port to Zvezda's aft one (iss-station.ts). */
const ISS_STACK_M = ISS_HARMONY_FORWARD_X_M - ZVEZDA_AFT_X;
const NMI_PER_KM = 1 / 1.852;
/** Tianzhou's length, its docking face to its aft end (showcase/station-freighters.ts). */
const TIANZHOU_LEN_M = 10.6;
const MIN = 60;

/** The Sun's direction in the station's frame (+x the flight, +y up, -z right of the flight) from
 *  its elevation and its bearing clockwise from the flight. Pure. */
export function dockingSunDir(sun: { elevDeg: number; bearingDeg: number }): THREE.Vector3 {
  const el = (sun.elevDeg * Math.PI) / 180;
  const az = (sun.bearingDeg * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az));
}

/** The stations drawn whole, in metres: their length, the port's face to the far end. */
/** Soyuz 19 drawn on the 7K-OK outline (capsules-classic.ts), nose to engine. */
const SOYUZ_LEN_M = 7.95;
/** Skylab without a CSM, nose to the workshop's aft skirt (early-stations.ts SKY_H). */
const SKYLAB_LEN_M = 25.1;
/** The Agena Target Vehicle with its docking adapter (capsules-classic.ts). */
const AGENA_LEN_M = 7.92;
const WHOLE_LEN_M = {
  agena: AGENA_LEN_M,
  tiangong: TIANHE_LEN_M,
  mir: MIR_CORE_LEN_M,
  soyuz: SOYUZ_LEN_M,
  skylab: SKYLAB_LEN_M,
  'salyut-7': SALYUT7_LEN_M,
} as const;

/**
 * A showcase craft standing port up (Soyuz 19, Skylab) as a docking target, laid like the
 * stations: along +x, the port's face on the origin, the body behind it, `userData.dockingPort`
 * kept.
 */
export function uprightAsTarget(craft: THREE.Group): THREE.Group {
  const port = craft.userData.dockingPort as THREE.Object3D;
  craft.updateMatrixWorld(true);
  const faceY = port.getWorldPosition(new THREE.Vector3()).y;
  // nose up (+y) turned to +x
  craft.rotation.z = -Math.PI / 2;
  craft.position.x = -faceY;
  const g = new THREE.Group();
  g.add(craft);
  g.userData.dockingPort = port;
  return g;
}

/** Which way the port faces (+1 forward, the direction of flight; -1 aft), how far its face stands
 *  from the station's centre along that way, and the station's length along that axis (m). */
export function portFacing(p: DockingProfile): { dir: 1 | -1; back: number; len: number } {
  if (p.port === 'zvezda-aft') return { dir: -1, back: -ZVEZDA_AFT_X, len: ISS_STACK_M };
  // Kristall on Mir's forward port: its APAS out beyond the core's front, Kvant-1 behind the core
  if (p.port === 'kristall-apas') {
    const back = MIR_CORE_LEN_M / 2 + MIR_KRISTALL_APAS_X_M;
    return { dir: 1, back, len: back + MIR_CORE_LEN_M / 2 + MIR_KVANT1_LEN_M };
  }
  if (p.target === 'iss') return { dir: 1, back: ISS_HARMONY_FORWARD_X_M, len: ISS_STACK_M };
  // Soyuz T-15 from Mir to the aft port, Kosmos 1686 on the forward one from October 1985
  if (p.port === 'salyut-aft') {
    const k = p.stationDate >= KOSMOS1686_AT ? KOSMOS1686_LEN_M : 0;
    return { dir: -1, back: -SALYUT7_AFT_X - SALYUT7_LEN_M / 2, len: SALYUT7_LEN_M + k };
  }
  const len = WHOLE_LEN_M[p.target];
  return { dir: 1, back: len / 2, len };
}

/** 'establish', 'burn', 'uturn', a hold's id ('wp0', 'parking'), 'hold', 'final', 'capture',
 *  'hardDock': the HUD's label keys. */
export type DockingBeat = string;

type Phase =
  | 'establish'
  | 'burn'
  | 'uturn'
  | 'leg'
  | 'fly'
  | 'hold'
  | 'final'
  | 'capture'
  | 'retract'
  | 'docked';

export interface DockingStep {
  /** Unique: 'burn', 'uturn:parking', 'to:wp0', 'hold:wp2', 'final', 'capture', ... */
  id: string;
  phase: Phase;
  beat?: DockingBeat;
  t0: number;
  t1: number;
  /** The step's clock runs between two sourced times (not marked "~"). */
  sourced?: boolean;
  hold?: DockingHold;
}

/** The ring's travel from soft to hard capture (ESTIMATE). */
const RING_TRAVEL_M = 0.3;
/** Contact to the latches when no source times them apart (ESTIMATE). */
const LATCH_EST_S = 8 * MIN;
/** The turn ends this long before the craft reaches the point after it (ESTIMATE). */
const UTURN_LEAD_S = 8 * MIN;

const stepCache = new WeakMap<DockingProfile, DockingStep[]>();

export function dockingSteps(p: DockingProfile): DockingStep[] {
  const hit = stepCache.get(p);
  if (hit) return hit;
  const steps: DockingStep[] = [];
  let t = 0;
  const push = (s: Omit<DockingStep, 't0' | 't1'>, len: number, gap = 0) => {
    steps.push({ ...s, t0: t, t1: t + len });
    t += len + gap;
  };
  push({ id: 'establish', phase: 'establish' }, 5);
  if (p.lastBurn) push({ id: 'burn', phase: 'burn', beat: 'burn', sourced: true }, 4, 0.5);
  for (const h of p.holds) {
    if (h.uTurn) push({ id: `uturn:${h.id}`, phase: 'uturn', beat: 'uturn', hold: h }, 8);
    // A stop's own name (Shenzhou's parking point, Soyuz's hover) shows once the craft is there;
    // a waypoint's (Dragon's) from the leg toward it, its go/no-go stop after it.
    const named = h.hold && !h.goNoGo;
    // from one stop to the next (the Shuttle's 250 ft hold to its 30 ft one): closing in slowly
    const fromStop = steps[steps.length - 1]?.phase === 'hold';
    // a fly-around is the leg itself, round the station to the point on the port's axis
    push(
      h.flyAround
        ? { id: `to:${h.id}`, phase: 'fly', beat: 'flyaround', hold: h }
        : {
            id: `to:${h.id}`,
            phase: 'leg',
            beat: named ? (fromStop ? 'closeIn' : undefined) : h.id,
            hold: h,
          },
      7.5,
      h.hold ? 0 : 0.5,
    );
    if (h.hold)
      push({ id: `hold:${h.id}`, phase: 'hold', beat: h.goNoGo ? 'hold' : h.id, hold: h }, 4);
  }
  const firm = p.hardDockS != null;
  push({ id: 'final', phase: 'final', beat: 'final' }, 8);
  push({ id: 'capture', phase: 'capture', beat: 'capture', sourced: firm }, 2);
  // Skylab 2: soft-docked, then a night of latches that would not close; its own longer beat
  push(
    {
      id: 'retract',
      phase: 'retract',
      beat: p.latchFailure ? 'latchFail' : undefined,
      sourced: firm,
    },
    p.latchFailure ? 10 : 6,
  );
  // the IDSS closes hooks; China's mechanism and Apollo's docking ring latch
  push(
    {
      id: 'docked',
      phase: 'docked',
      beat: p.mechanism === 'cdm' || p.mechanism === 'probe-drogue' ? 'latches' : 'hardDock',
    },
    4,
  );
  stepCache.set(p, steps);
  return steps;
}

/** How long the craft takes to match a dead station's roll, from the start of the final approach
 *  (ESTIMATE). */
const ROLL_MATCH_S = 4;
const DEG = Math.PI / 180;

/**
 * A dead station's roll about its long axis (rad), and the craft's as it matches it (Soyuz T-13 at
 * Salyut 7). In scene seconds, not MET: the compressed clock would turn a slow roll into a spin.
 * The station's roll is zero when the final approach starts, the craft's then too; the craft's
 * rate rises to the station's over ROLL_MATCH_S, the two angles the same from then on. Pure.
 */
export function dockingRolls(t: number, p: DockingProfile): { target: number; chaser: number } {
  const w = (p.targetRollDegPerS ?? 0) * DEG;
  if (!w) return { target: 0, chaser: 0 };
  const dm = t - stepOf(p, 'final').t0;
  const k = dm <= 0 ? 0 : smooth(dm / ROLL_MATCH_S);
  return { target: w * dm, chaser: w * Math.max(0, dm) * k };
}

export const dockingEnd = (p: DockingProfile): number => {
  const s = dockingSteps(p);
  return s[s.length - 1].t1;
};

const stepOf = (p: DockingProfile, id: string) => dockingSteps(p).find((s) => s.id === id)!;

export function dockingBeatsFor(p: DockingProfile): { id: DockingBeat; t: number }[] {
  return [
    { id: 'establish', t: 0 },
    ...dockingSteps(p)
      .filter((s) => s.beat)
      .map((s) => ({ id: s.beat!, t: s.t0 })),
  ];
}

export function dockingBeatAt(t: number, p: DockingProfile): DockingBeat {
  let id: DockingBeat = 'establish';
  for (const b of dockingBeatsFor(p)) if (t >= b.t) id = b.id;
  return id;
}

/** True while the HUD clock is an estimate: outside the steps that run between sourced times. */
export function dockingMetIsEstimate(t: number, p: DockingProfile): boolean {
  const s = dockingSteps(p).find((x) => t >= x.t0 && t <= x.t1);
  return !s?.sourced;
}

/** When the craft reaches a hold: its sourced MET, else its estimate before the capture. */
const arrival = (h: DockingHold, p: DockingProfile): number =>
  h.met !== undefined ? parseGet(h.met)! : p.captureS - h.minBeforeCapture! * MIN;

/**
 * The real MET (s) on the HUD: piecewise linear through the burn, each hold's arrival and end,
 * the capture and the hard capture (each as the profile times it, sourced or estimated).
 */
export function dockingMetAt(t: number, p: DockingProfile): number {
  const c = p.captureS;
  const k: [number, number][] = [];
  for (const s of dockingSteps(p)) {
    if (s.phase === 'burn') {
      k.push([s.t0, p.lastBurnS!], [s.t1, p.lastBurnS! + p.lastBurn!.burnS]);
    } else if (s.phase === 'uturn') k.push([s.t1, arrival(s.hold!, p) - UTURN_LEAD_S]);
    else if (s.phase === 'leg' || s.phase === 'fly') k.push([s.t1, arrival(s.hold!, p)]);
    else if (s.phase === 'hold') k.push([s.t1, c - s.hold!.holdUntilMinBeforeCapture! * MIN]);
    else if (s.phase === 'capture') k.push([s.t0, c]);
    else if (s.phase === 'retract') k.push([s.t1, p.hardDockS ?? c + LATCH_EST_S]);
  }
  const end = dockingEnd(p);
  k.push([end, k[k.length - 1][1] + 4 * MIN]);
  // before the first time: ten minutes ahead of the burn, else half an hour of closing
  k.unshift([0, k[0][1] - (p.lastBurn ? 10 : 30) * MIN]);
  if (t <= 0) return k[0][1] + t;
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const [t0, g0] = k[i - 1];
      const [t1, g1] = k[i];
      return t1 === t0 ? g1 : g0 + ((g1 - g0) * (t - t0)) / (t1 - t0);
    }
  }
  const [tl, gl] = k[k.length - 1];
  return gl + (t - tl);
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface DockingPose {
  t: number;
  met: number;
  beat: DockingBeat;
  /** The chaser's docking ring, relative to the station's port face, in the port's frame: +x out
   *  of the port along its axis, +y zenith (m). */
  offset: THREE.Vector3;
  /** Range from ring to port (m). */
  rangeM: number;
  /** Seconds into the burn while it fires, else null. */
  burn: number | null;
  /** 0 contact .. 1 the ring fully retracted (hard capture). */
  retract: number;
  /** The craft's turn about the zenith: PI nose forward (before a U-turn), 0 nose to the port. */
  yaw: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A hold's point from the port face: below the station's centre, out on the docking axis, or on
 *  the same axis behind the station's far end. */
const holdPoint = (h: DockingHold, back: number, len: number) =>
  h.from === 'below'
    ? V(-back, -h.rangeM, 0)
    : h.from === 'behind'
      ? V(-len - h.rangeM, 0, 0)
      : V(h.rangeM, 0, 0);
/** How far out a fly-around swings, beside the station on the cameras' side (ESTIMATE). */
const FLY_AROUND_M = 260;
/** Where a U-turn happens: ahead of the point it leads to and below the axis (ESTIMATE). */
const turnPoint = (h: DockingHold) => V(h.rangeM * 1.6, -h.rangeM * 0.7, 0);

interface Leg {
  step: DockingStep;
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** An arc through this point (from below the station round onto the axis). */
  via?: THREE.Vector3;
}

const legCache = new WeakMap<DockingProfile, Leg[]>();

/** Each step's path, from far behind and below (the chaser comes up from a lower orbit). */
function legs(p: DockingProfile): Leg[] {
  const hit = legCache.get(p);
  if (hit) return hit;
  const { dir, back, len } = portFacing(p);
  const first = p.holds[0];
  const below = first.from === 'below' ? first.rangeM : 400;
  // the chaser comes up from behind the station (-x in the world, whichever way the port faces);
  // on the R-bar the flight direction is +y and the Earth +x, so behind is -y and below +x
  const W = p.rBar
    ? (x: number, y: number) => V(-back - y, x, 0)
    : (x: number, y: number) => V(dir * (-dir * back + x), y, 0);
  const START = W(-900, -below - 500);
  const AFTER_BURN = W(-820, -below - 420);
  const steps = dockingSteps(p);
  const firstTarget = first.uTurn ? turnPoint(first) : holdPoint(first, back, len);
  const out: Leg[] = [];
  let at = START;
  for (const s of steps) {
    let to = at;
    let via: THREE.Vector3 | undefined;
    if (s.phase === 'establish')
      to = p.lastBurn ? START.clone().lerp(AFTER_BURN, 0.15) : START.clone().lerp(firstTarget, 0.1);
    else if (s.phase === 'burn') to = AFTER_BURN;
    else if (s.phase === 'uturn') to = turnPoint(s.hold!);
    else if (s.phase === 'fly') {
      to = holdPoint(s.hold!, back, len);
      via = V(-back, 0, -FLY_AROUND_M);
    } else if (s.phase === 'leg') {
      to = holdPoint(s.hold!, back, len);
      if (at.y < -1 && s.hold!.from === 'axis' && !s.hold!.uTurn)
        via = V(to.x * 0.9, at.y * 0.75, 0);
    } else if (s.phase === 'final') to = V(0, 0, 0);
    else if (s.phase === 'retract') to = V(-RING_TRAVEL_M, 0, 0);
    out.push({ step: s, from: at, to, via });
    at = to;
  }
  legCache.set(p, out);
  return out;
}

/** Where the chaser's ring sits relative to the port, by step. */
export function dockingOffset(t: number, p: DockingProfile): THREE.Vector3 {
  const all = legs(p);
  for (const l of all) {
    const { t0, t1, phase } = l.step;
    if (t < t0) return l.from.clone();
    if (t > t1) continue;
    const span = (t - t0) / (t1 - t0);
    // the establishing drift is steady; the turn's move ends before it turns
    const u = phase === 'establish' ? clamp01(span) : smooth(phase === 'uturn' ? span / 0.6 : span);
    if (l.via) {
      const a = l.from.clone().lerp(l.via, u);
      return a.lerp(l.via.clone().lerp(l.to, u), u);
    }
    return l.from.clone().lerp(l.to, u);
  }
  return all[all.length - 1].to.clone();
}

/** The craft's yaw: nose forward until its U-turn, which it makes over the turn's last part; on a
 *  fly-around, nose to the station's centre all the way round. */
export function dockingYaw(t: number, p: DockingProfile): number {
  const steps = dockingSteps(p);
  const fly = steps.find((s) => s.phase === 'fly');
  if (fly) {
    if (t <= fly.t0) return Math.PI;
    if (t >= fly.t1) return 0;
    const d = V(-portFacing(p).back, 0, 0).sub(dockingOffset(t, p));
    const a = Math.atan2(d.z, -d.x);
    // from PI (facing forward from behind) down through the side to 0
    return a < 0 ? a + 2 * Math.PI : a;
  }
  const turn = steps.find((s) => s.phase === 'uturn');
  if (!turn) return 0;
  return Math.PI * (1 - smooth((t - lerp(turn.t0, turn.t1, 0.55)) / ((turn.t1 - turn.t0) * 0.45)));
}

export function dockingPose(t: number, p: DockingProfile): DockingPose {
  const offset = dockingOffset(t, p);
  const b = p.lastBurn ? stepOf(p, 'burn') : null;
  const r = stepOf(p, 'retract');
  return {
    t,
    met: dockingMetAt(t, p),
    beat: dockingBeatAt(t, p),
    offset,
    rangeM: Math.max(0, offset.length()),
    burn: b && t >= b.t0 && t <= b.t1 ? ((t - b.t0) / (b.t1 - b.t0)) * p.lastBurn!.burnS : null,
    retract: smooth((t - r.t0) / (r.t1 - r.t0)),
    yaw: dockingYaw(t, p),
  };
}

export interface FlyDockingModels {
  /** The station's model in metres as of the date (buildIss, buildTiangong, buildMir). */
  station: THREE.Group;
  /** The chaser's showcase model, standing nose up (+y): userData.dockingPort, and setNoseOpen
   *  (Dragon) or setRingRetract (Shenzhou). */
  chaser: THREE.Group;
  /** The ships docked on the date, by the profile's neighbour id: their showcase models. */
  visitor?: (id: string) => THREE.Group | null | undefined;
}

export interface FlyDocking {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  profile: DockingProfile;
  end: number;
  parts: { station: THREE.Object3D; chaser: THREE.Object3D; port: THREE.Object3D };
  update: (t: number, aspect: number) => DockingPose;
  dispose: () => void;
}

/** The station drawn whole: Tianhe and Mir's core with their centre on the origin (their own
 *  origin is the forward port's face), the ISS with Destiny's centre on it (its own origin); the
 *  ships of the day on the model's ports, Tianzhou-2 on Tianhe's aft port. */
function rigWhole(
  scene: THREE.Scene,
  profile: DockingProfile,
  models: FlyDockingModels,
): THREE.Object3D {
  const station = models.station as TianheModel;
  // its own origin is the front face of the core (Tianhe, Mir's core); the ISS's is Destiny's centre
  if (profile.target !== 'iss')
    station.position.x = WHOLE_LEN_M[profile.target as keyof typeof WHOLE_LEN_M] / 2;
  scene.add(station);
  const ports = (station.userData as { ports?: Record<string, THREE.Object3D> }).ports;
  for (const n of profile.neighbours) {
    // the ISS's and Mir's ships sit on the model's own ports, as on their pages
    const port = ports?.[n.port];
    if (profile.target !== 'tiangong' && port) {
      const ship = models.visitor?.(n.id);
      if (!ship) continue;
      dockAt(ship, port, station);
      ship.name = `neighbour-${n.port}`;
      station.add(ship);
      continue;
    }
    const ship = n.id === 'tianzhou' ? models.visitor?.('tianzhou') : null;
    if (!ship) continue;
    // standing on its docking face, nose up: turned so it points forward, into the aft port
    ship.rotation.z = -Math.PI / 2;
    ship.position.x = station.userData.aftPort.position.x - TIANZHOU_LEN_M;
    ship.name = `neighbour-${n.port}`;
    station.add(ship);
  }
  if (profile.target === 'iss' || profile.port === 'salyut-aft') return ports![profile.port];
  return station.userData.dockingPort;
}

export function createFlyDocking(
  profile: DockingProfile,
  models: FlyDockingModels,
  opts: { earthTextureUrl?: string } = {},
): FlyDocking {
  const scene = new THREE.Scene();
  const km = profile.altitudeKm * NMI_PER_KM;
  const { stars, earthTex } = addDeployBackdrop(scene, [km, km], opts.earthTextureUrl, 1 / 50);
  // On the R-bar the port faces the Earth: the Earth and the light turn a quarter round, so the
  // Earth lies beyond the port (+x) and the zenith is -x (the camera's up).
  if (profile.rBar) {
    const sky = new THREE.Group();
    sky.name = 'r-bar-sky';
    sky.rotation.z = Math.PI / 2;
    for (const o of [...scene.children]) if (o !== stars) sky.add(o);
    scene.add(sky);
  }
  const steps = dockingSteps(profile);
  const at = (id: string) => stepOf(profile, id);

  // The Sun where it stood at the docking (W8-S21, the profile's `sun`), in the station's own
  // frame before the R-bar turn: +x ahead, +y up, -z the cameras' side (right of the flight). A
  // Sun below the local horizontal but above the Earth's limb (down to its dip, about 20 deg at
  // 400 km) lights the station while the ground below is in night: Demo-2 came in minutes before
  // orbital sunset. Without one, the Sun on the cameras' side, a little above and ahead
  // (ESTIMATE), so the craft and the port face it; on the R-bar a little below the horizontal,
  // so the belly and the port's face are lit.
  const sunPos = profile.sun
    ? dockingSunDir(profile.sun).multiplyScalar(700)
    : new THREE.Vector3(260, profile.rBar ? -120 : 200, -620);
  scene.traverse((o) => {
    if ((o as THREE.DirectionalLight).isDirectionalLight) o.position.copy(sunPos);
  });
  const station = models.station;
  const { dir } = portFacing(profile);
  const portObj = rigWhole(scene, profile, models);
  scene.updateMatrixWorld(true);
  const portWorld = portObj.getWorldPosition(new THREE.Vector3());
  // the station's centre on its axis (the frame's origin)
  const stationCentre = new THREE.Vector3(0, 0, 0);

  // The chaser: its nose (+y in its model) turned to -x, toward the port; its ring at `offset`.
  const chaser = models.chaser;
  const cu = chaser.userData as {
    dockingPort: THREE.Object3D;
    setNoseOpen?: (k: number) => void;
    setRingRetract?: (k: number) => void;
  };
  if (cu.setNoseOpen) {
    // Dragon's nose cone opened before the approach (ESTIMATE: when). Rolled so the open cone
    // stands on the zenith side, clear of IDA-2's targets either side of the port (ESTIMATE).
    cu.setNoseOpen(1);
    chaser.rotation.y = -Math.PI / 2;
  }
  cu.setRingRetract?.(0);
  // The Shuttle comes up bay first, rolled so its nose points along the flight direction (ESTIMATE:
  // no source gives the nose's direction on the R-bar).
  if (profile.rBar) chaser.rotation.y = Math.PI / 2;
  const chaserBaseY = chaser.rotation.y;
  chaser.updateMatrixWorld(true);
  const portLocal = cu.dockingPort.getWorldPosition(new THREE.Vector3());
  // measured standing, in the model's own frame, before it is turned
  const chaserBox = new THREE.Box3().setFromObject(chaser);
  const holder = new THREE.Group();
  const yawG = new THREE.Group();
  const attitude = new THREE.Group();
  attitude.rotation.z = Math.PI / 2;
  attitude.add(chaser);
  yawG.add(attitude);
  holder.add(yawG);
  scene.add(holder);
  attitude.updateMatrixWorld(true);
  const portInYaw = portLocal.clone().applyQuaternion(attitude.quaternion);
  const centreInYaw = chaserBox.getCenter(new THREE.Vector3()).applyQuaternion(attitude.quaternion);
  const chaserLen = chaserBox.getSize(new THREE.Vector3()).y;
  // The shots are framed for a capsule (Dragon to Shenzhou, 10-20 m across); a larger craft (the
  // orbiter, 46 m) is shot from proportionally further.
  const k = Math.max(1, chaserBox.getSize(new THREE.Vector3()).length() / 20);
  // A shot's offset in the gravity frame (+x ahead, +y zenith) into the scene's: on the R-bar the
  // zenith is -x and ahead is +y.
  // The cameras stand on the station's sunlit side of the orbit plane: the shots below are written
  // for the right of the flight (-z), and a Sun on the left (Demo-2 and STS-71, W8-S21) mirrors
  // them, or they filmed the shadowed face.
  const zSide = profile.sun && dockingSunDir(profile.sun).z > 0 ? -1 : 1;
  const G = (v: THREE.Vector3) => {
    const w = profile.rBar ? V(-v.y, v.x, v.z) : v.clone();
    w.z *= zSide;
    return w;
  };
  const UP = new THREE.Vector3(0, 1, 0);
  // the same, turned round, for an aft port
  const portInAft = portInYaw.clone().applyAxisAngle(UP, Math.PI);
  const centreInAft = centreInYaw.clone().applyAxisAngle(UP, Math.PI);

  // Four Draco plumes on the capsule's flank while the burn fires (ESTIMATE: which thrusters
  // fired, and their direction).
  const plumes: THREE.Mesh[] = [];
  if (profile.lastBurn) {
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xd6e6ff,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    const plumeY = chaserBox.max.y - chaserLen * 0.36;
    for (const a of [Math.PI / 4, -Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.2, 10, 1, true), plumeMat);
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      c.position.copy(out.clone().multiplyScalar(1.95)).setY(plumeY);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), out);
      c.position.addScaledVector(out, 1.1);
      c.visible = false;
      chaser.add(c);
      plumes.push(c);
    }
  }

  // The 1/50 Earth's horizon lies ~46 km off: the stars sit beyond it, the far plane past them.
  stars.scale.setScalar(5);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 2e5);
  if (profile.rBar) camera.up.set(-1, 0, 0);
  const total = dockingEnd(profile);
  const lastHold = profile.holds[profile.holds.length - 1];
  // A long final approach (Shenzhou's from 200 m) is followed over the shoulder until 40 m out.
  const finalStep = at('final');
  let tClose = finalStep.t0;
  if (lastHold.rangeM > 60) {
    while (tClose < finalStep.t1 && dockingOffset(tClose, profile).length() > 40) tClose += 0.05;
  }

  const update = (tIn: number, aspect: number): DockingPose => {
    const t = Math.min(total, Math.max(0, tIn));
    const pose = dockingPose(t, profile);
    // The craft turns about its centre: placed by where the centre stands once turned to the port.
    // nose to the port: toward -x at a forward port, turned round at an aft one
    const yaw = pose.yaw + (dir < 0 ? Math.PI : 0);
    yawG.rotation.y = yaw;
    const centreNow = centreInYaw.clone().applyAxisAngle(UP, yaw);
    const docked = (dir < 0 ? portInAft : portInYaw).clone();
    const centreAt = dir < 0 ? centreInAft : centreInYaw;
    const off = V(dir * pose.offset.x, pose.offset.y, pose.offset.z);
    const centre = portWorld.clone().add(off).sub(docked).add(centreAt);
    holder.position.copy(centre).sub(centreNow);
    holder.updateMatrixWorld(true);
    cu.setRingRetract?.(pose.retract);
    // A dead station rolls about its long axis (its origin is on it); the craft rolls about its
    // own, its nose (+y) turned to -x at a forward port, to +x at an aft one.
    if (profile.targetRollDegPerS) {
      const roll = dockingRolls(t, profile);
      station.rotation.x = roll.target;
      chaser.rotation.y = chaserBaseY - dir * roll.chaser;
    }
    for (const pl of plumes) pl.visible = pose.burn != null;

    const fit = portraitFit(aspect);
    const portrait = aspect < 1;
    const cc = centre;
    // The shots. Far out, beside the craft on its sunlit side with the Earth's limb below (the
    // station is a speck that far); on the way in, over the craft's shoulder toward the port; at
    // the port, side views that frame the craft and the port end together.
    const beside = (off: THREE.Vector3, fov: number, lead = V(4, -1.5, 0)) => ({
      position: cc
        .clone()
        .addScaledVector(G(portrait ? V(off.x * 0.6, off.y, off.z) : off), fit * k),
      look: cc.clone().addScaledVector(G(lead), k),
      fov,
    });
    // Over the craft's shoulder toward the port (on the sunlit -z side): the craft near and large,
    // the station beyond it. From a long way out (Shenzhou's 200 m), a long lens from further
    // back, so the station is more than a speck.
    const shoulder = (back: number, fov: number, toward = portWorld) => {
      const u = toward.clone().sub(cc).normalize();
      const eye = cc
        .clone()
        .addScaledVector(u, -back * fit * k)
        .addScaledVector(G(V(0, 4, portrait ? -4 : -11)), k);
      return { position: eye, look: cc.clone().lerp(toward, 0.5), fov };
    };
    const pair = (lookK: number, off: THREE.Vector3, fov: number, min: number) => {
      const look = cc.clone().lerp(portWorld, lookK);
      const sep = Math.max(min * k, cc.distanceTo(portWorld));
      // on a phone the eye swings toward the docking axis, foreshortening the craft-to-port line
      const o = (portrait ? V(off.x + 0.9, off.y, off.z) : off.clone()).normalize();
      o.x *= dir;
      o.z *= zSide;
      // Far enough back that the craft (arrays out) and the port both fit the frame's width: from
      // a hold a few tens of metres out the phone's narrow width cut the craft at the edge.
      const w = portWorld.clone().sub(cc);
      const across =
        w.addScaledVector(o, -w.dot(o)).length() / 2 + chaserLen * (portrait ? 1 : 0.6) * k;
      const tanHalf = Math.tan((fov / 2) * DEG) * aspect * 0.85;
      const d = Math.max(sep * 1.5 * fit, across / tanHalf);
      return { position: look.clone().addScaledVector(o, d), look, fov };
    };
    const legSteps = steps.filter((s) => s.phase === 'leg');
    const shots: [number, ReturnType<typeof beside>][] = [[0, beside(V(-16, 5, -24), 44)]];
    for (const s of steps) {
      if (s.phase === 'burn') shots.push([s.t0, beside(V(-11, 4, -17), 44)]);
      // the craft turns about its centre: the shot holds on it
      else if (s.phase === 'uturn') shots.push([s.t0, beside(V(-12, 6, -26), 46, V(0, -1, 0))]);
      // round the station: over the shoulder toward its centre, so it stays in the shot
      else if (s.phase === 'fly') shots.push([s.t0, shoulder(30, 46, stationCentre)]);
      else if (s.phase === 'leg')
        shots.push([s.t0, shoulder(s === legSteps[legSteps.length - 1] ? 26 : 30, 42)]);
      else if (s.phase === 'hold')
        shots.push([
          s.t0,
          s.hold!.rangeM > 60 ? shoulder(70, 15) : pair(0.45, V(0.5, 0.35, -1), 38, 26),
        ]);
      else if (s.phase === 'final') {
        if (tClose > s.t0) shots.push([s.t0, shoulder(70, 15)]);
        shots.push([tClose, pair(0.5, V(0.35, 0.3, -1), 38, 16)]);
      } else if (s.phase === 'capture') shots.push([s.t0, pair(0.5, V(0.6, 0.45, -1), 36, 11)]);
      else if (s.phase === 'docked')
        shots.push([
          s.t0,
          {
            position: portWorld
              .clone()
              .add(V(dir * 48, 16, -38 * zSide).multiplyScalar(fit * Math.sqrt(k))),
            look: portWorld.clone().add(V(-dir * 4, -1, 0)),
            fov: 40,
          },
        ]);
    }
    if (profile.viewFrom === 'target') {
      // From the craft docked with (Soyuz 19 had its own television camera): behind and beside its
      // port, looking out along the approach at the chaser, the lens long while it is far off.
      // ESTIMATE: the eye's place; until the docked shot, every shot is this one.
      const eye = portWorld
        .clone()
        .add(V(-dir * 7, 2.4, -3.2 * zSide).multiplyScalar(Math.sqrt(k)));
      const dist = eye.distanceTo(cc);
      const half = (chaserLen * 0.9 * k) / Math.max(dist, 1);
      const fov = Math.min(50, Math.max(8, (2 * Math.atan(half) * 180) / Math.PI));
      const fromTarget = { position: eye, look: cc.clone(), fov };
      const dockedAt = steps.find((s) => s.phase === 'docked')?.t0 ?? Infinity;
      for (const sh of shots) if (sh[0] < dockedAt) sh[1] = fromTarget;
    }
    let i = shots.length - 1;
    while (i > 0 && t < shots[i][0]) i--;
    let cam = shots[i][1];
    if (i > 0) {
      const prev = shots[i - 1][1];
      // the previous shot evaluated now (it follows the craft), blended into this one
      const kk = smooth((t - shots[i][0]) / 1.8);
      cam = {
        position: prev.position.clone().lerp(cam.position, kk),
        look: prev.look.clone().lerp(cam.look, kk),
        fov: lerp(prev.fov, cam.fov, kk),
      };
    }
    camera.position.copy(cam.position);
    camera.fov = cam.fov;
    camera.aspect = aspect;
    camera.lookAt(cam.look);
    camera.updateProjectionMatrix();
    stars.position.copy(camera.position);
    return pose;
  };

  const dispose = () => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    earthTex?.dispose();
  };

  return {
    scene,
    camera,
    profile,
    end: total,
    parts: { station, chaser: holder, port: portObj },
    update,
    dispose,
  };
}

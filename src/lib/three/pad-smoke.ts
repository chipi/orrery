/**
 * Pad smoke as the exhaust really leaves a pad (W8 shot 13), in metres at the vehicle's scale,
 * every puff a pure function of the mission time.
 *
 * Two phases, set by how high the nozzles are when a puff is born:
 *   trench   the plume still fits the deck's exhaust opening: the deflector sends all of it
 *            lengthwise down the flame trench, and it leaves the two trench mouths (LC-39: the
 *            F-1s fired into a 45 ft square hole in the mobile launcher, the wedge deflector
 *            "diverted the blast lengthwise in the flame trench", NASA SP-350 ch. 6).
 *   ring     the widening plume lands on the deck around the opening and spreads out flat in
 *            every direction: a radial wall jet. Its momentum is spread over a growing circle,
 *            so its speed falls as 1/r and its front grows as the square root of its age; the
 *            hot gas then rises and swells into the ring cloud.
 * Feeding stops once the plume reaches the ground too slowly to push smoke out.
 *
 * Tuned to launch footage, not sourced: the plume's spreading angle, the jet's decay height,
 * the wall-jet and buoyant-rise speeds.
 */

export interface PadSmokeSite {
  /** Half-length of the flame trench (m): its mouths are where the deflected exhaust comes out. */
  trenchHalfM: number;
  /** Half-width of the deck's exhaust opening (m): while the plume fits it, all of it goes down. */
  holeHalfM: number;
  /** Radius of the engine cluster at the nozzle exits (m). */
  clusterM: number;
  /** The trench has its one mouth at +z (Baikonur's pits). */
  oneSided?: boolean;
}

export interface PadSmokePuff {
  /** Metres: x, z on the ground, y up; the vehicle stands at the origin. */
  x: number;
  y: number;
  z: number;
  size: number;
  opacity: number;
  /** 0..1: how fresh (and plume-lit) the gas is. */
  heat: number;
  /** Which way the exhaust left the pad. */
  phase: 'trench' | 'ring';
}

/** First smoke: the engines light a few seconds before T+0 and fire straight into the trench. */
export const SMOKE_START_S = -3;
/** Where the first engine lights before T-0, sourced; the others keep SMOKE_START_S. The Saturn V's
 *  F-1s lit from T-6.46 s (engine 105) after the T-8.9 s "ignition sequence start" (NASA, Apollo 11
 *  Flight Journal, 01launch); the Shuttle's main engines start at T-6.6 s (NASA countdown 101). */
export const FIRST_IGNITION_S: Readonly<Record<string, number>> = {
  'saturn-v': -6.46,
  // SA-513: the same S-IC start sequence assumed (ESTIMATE: not read for Skylab 1)
  'saturn-v-skylab': -6.46,
  'space-shuttle-stack': -6.6,
};
/** A puff lives this long. */
export const SMOKE_LIFE_S = 34;
/** Half-angle of the plume's spread below the nozzles. */
const PLUME_TAN = Math.tan((12 * Math.PI) / 180);
/** The height over which the jet's speed at the ground halves (supersonic core plus mixing). */
const DECAY_M = 50;
/** Below this share of its full strength the jet no longer feeds the cloud. */
const FEED_MIN = 0.15;
/** Wall-jet speed just outside the plume's footprint, and the time scale it slows over. */
const JET_MS = 40;
const JET_TAU_S = 0.5;
/** Buoyant rise speed of the hot cloud once it has slowed, and how quickly it gets there. */
const RISE_MS = 3;
const RISE_TAU_S = 3;

/** The plume's radius where it meets the deck, nozzles `hM` above it. */
export function plumeFootprintM(site: PadSmokeSite, hM: number): number {
  return site.clusterM + Math.max(0, hM) * PLUME_TAN;
}

/** Share of the exhaust that still goes down the opening into the trench. */
export function trenchShare(site: PadSmokeSite, hM: number): number {
  const r = plumeFootprintM(site, hM);
  return Math.min(1, (site.holeHalfM / r) ** 2);
}

/** The jet's strength where it meets the ground, 1 on the pad, falling as it climbs. */
export function jetStrength(hM: number): number {
  return 1 / (1 + Math.max(0, hM) / DECAY_M);
}

/** How hard the flame blows out of each trench mouth, 0..1: the share still going down the
 *  opening times the jet's strength at the deck. Full on the pad; gone once the plume overflows
 *  the opening and the stack has climbed off it. */
export function trenchFlame(site: PadSmokeSite, hM: number): number {
  return trenchShare(site, hM) * jetStrength(hM);
}

/** The mission time the jet stops feeding the cloud, given the nozzle height over time. */
export function smokeFeedEndS(altM: (t: number) => number, maxS = 120): number {
  for (let t = 0; t < maxS; t += 0.25) if (jetStrength(altM(t)) < FEED_MIN) return t;
  return maxS;
}

/** Distance a wall jet launched at `u` covers in `age` s: speed u/sqrt(1 + age/tau), so 1/r. */
function wallJetM(u: number, age: number): number {
  return 2 * u * JET_TAU_S * (Math.sqrt(1 + age / JET_TAU_S) - 1);
}

function hash(i: number, k: number, seed: number): number {
  const x = Math.sin(i * 127.1 + k * 311.7 + seed * 0.13) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Puff `i` of `n` at mission time `t`, or null when it is not yet born or gone. `altM` gives the
 * nozzles' height over the deck at a mission time; `feedEndS` is `smokeFeedEndS(altM)`.
 */
export function padSmokeAt(
  i: number,
  n: number,
  t: number,
  o: {
    site: PadSmokeSite;
    altM: (t: number) => number;
    feedEndS: number;
    seed: number;
    /** When the jet starts feeding the cloud (a launch: at ignition; a landing: as it comes in reach). */
    startS?: number;
  },
): PadSmokePuff | null {
  const { site, seed } = o;
  const start = o.startS ?? SMOKE_START_S;
  const span = Math.max(1, o.feedEndS - start);
  const born = start + ((i + hash(i, 7, seed)) / n) * span;
  const age = t - born;
  if (age < 0 || age > SMOKE_LIFE_S) return null;
  const h = Math.max(0, o.altM(born));
  const trench = hash(i, 5, seed) < trenchShare(site, h);
  const strength = trench ? 1 : jetStrength(h);
  const speed = JET_MS * strength * (0.6 + 0.8 * hash(i, 2, seed));
  let x: number;
  let z: number;
  if (trench) {
    // out of one mouth or the other, fanning a little as it leaves
    const side = site.oneSided || hash(i, 6, seed) < 0.5 ? 1 : -1;
    const fan = (hash(i, 1, seed) - 0.5) * 0.7;
    const d = site.trenchHalfM + wallJetM(speed, age);
    x = Math.sin(fan) * d;
    z = side * Math.cos(fan) * d;
  } else {
    const ang = hash(i, 1, seed) * Math.PI * 2;
    const d = plumeFootprintM(site, h) + wallJetM(speed, age);
    x = Math.cos(ang) * d;
    z = Math.sin(ang) * d;
  }
  const travel = Math.hypot(x, z);
  const rise =
    RISE_MS *
    (0.6 + 0.8 * hash(i, 3, seed)) *
    (age - RISE_TAU_S * (1 - Math.exp(-age / RISE_TAU_S)));
  // entrainment: a puff swells with the ground it has covered and the height it has risen
  const size = site.clusterM * (1.2 + 0.8 * hash(i, 4, seed)) + 0.38 * travel + 1.1 * rise;
  const fadeIn = Math.min(1, age / 0.7);
  const fadeOut = 1 - smooth((age - 12) / 20);
  return {
    x,
    y: size * 0.3 + rise,
    z,
    size,
    opacity: fadeIn * fadeOut * (0.45 + 0.55 * strength),
    heat: Math.exp(-age / 3) * strength,
    phase: trench ? 'trench' : 'ring',
  };
}

function smooth(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}

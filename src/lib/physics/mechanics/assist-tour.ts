/**
 * A patched-conic gravity-assist tour of the outer planets (Earth → Jupiter → Saturn → Uranus →
 * Neptune), in the plane, on circular planet orbits. It replaces the "N flybys × 2 v∞" ceiling,
 * which summed a fixed v∞ over four flybys and reached 80 km/s, about twice the Sun's escape
 * speed at 1 AU.
 *
 * At each planet the arrival v∞ is not an input: it is the spacecraft's heliocentric velocity
 * there (from the energy and angular momentum of the orbit the last flyby left it on) minus the
 * planet's circular velocity. The flyby turns v∞ by at most δ, sin(δ/2) = 1 / (1 + r_p v∞² / µ),
 * with r_p the closest approach, toward the planet's direction of motion, which is the turn that
 * raises the heliocentric speed most. The planet is assumed to be where the spacecraft crosses its
 * orbit: the alignment a real tour waits for. A planet the orbit no longer reaches ends the tour.
 *
 * Pure. Speeds km/s, distances km unless named Au.
 */
import { AU_TO_KM, MU_SUN_KM3_S2 } from '../util/constants';
import { HELIO_ORBIT_AU } from '../util/heliocentric';
import { locationModel } from '../util/location';
import { EQUATORIAL_RADIUS_KM } from '../reference-cases';
import { circularSpeed } from './orbits';

export const TOUR_PLANETS = ['jupiter', 'saturn', 'uranus', 'neptune'] as const;
export type TourPlanet = (typeof TOUR_PLANETS)[number];

export interface TourFlyby {
  planet: TourPlanet;
  rAu: number;
  /** Heliocentric speed arriving at the planet's orbit, and leaving after the flyby. */
  vInKms: number;
  vOutKms: number;
  /** Hyperbolic excess speed relative to the planet (unchanged in size by the flyby). */
  vInfKms: number;
  turnDeg: number;
  /** vOut − vIn: the heliocentric speed this flyby adds. */
  gainKms: number;
  /** The Sun's escape speed at this distance, √(2µ/r). */
  escapeKms: number;
}

export interface TourResult {
  /** Heliocentric speed just after leaving Earth's sphere of influence. */
  departKms: number;
  flybys: TourFlyby[];
  /** The planet the orbit fell short of, when the tour ended early. */
  stoppedAt?: TourPlanet;
  /** The orbit after the last flyby is unbound from the Sun. */
  escapes: boolean;
  /** Specific orbital energy and angular momentum after the last flyby (km²/s², km²/s). */
  energy: number;
  h: number;
}

const solarEscapeKms = (rKm: number): number => Math.sqrt((2 * MU_SUN_KM3_S2) / rKm);

/** Heliocentric speed at distance r on the orbit (energy, h); NaN where the orbit does not reach. */
export function speedOnOrbitKms(energy: number, rKm: number): number {
  const v2 = 2 * (energy + MU_SUN_KM3_S2 / rKm);
  return v2 >= 0 ? Math.sqrt(v2) : NaN;
}

/**
 * @param departVInfKms  v∞ leaving Earth, added along Earth's motion (a tangential departure)
 * @param flybys         how many of Jupiter, Saturn, Uranus, Neptune to visit, in that order (1–4)
 * @param periapsisRadii closest approach at every planet, in that planet's radii (> 1)
 */
export function assistTour(
  departVInfKms: number,
  flybys: number,
  periapsisRadii: number,
): TourResult {
  const r0 = HELIO_ORBIT_AU.earth * AU_TO_KM;
  const departKms = circularSpeed(r0, MU_SUN_KM3_S2) + departVInfKms;
  let energy = (departKms * departKms) / 2 - MU_SUN_KM3_S2 / r0;
  let h = r0 * departKms;
  const out: TourFlyby[] = [];
  let stoppedAt: TourPlanet | undefined;

  for (const planet of TOUR_PLANETS.slice(0, Math.max(0, Math.min(4, Math.round(flybys))))) {
    const rAu = HELIO_ORBIT_AU[planet];
    const r = rAu * AU_TO_KM;
    const loc = locationModel(planet)!;
    // An encounter needs the orbit to reach the planet's sphere of influence (Laplace radius,
    // 0.32 AU at Jupiter), not its orbit line: a Hohmann leg only just touches the orbit, so its
    // aphelion lands a rounding error either side of it. Inside the sphere, meet at aphelion.
    const soiKm = r * (loc.muKm3s2 / MU_SUN_KM3_S2) ** 0.4;
    const ecc = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / MU_SUN_KM3_S2 ** 2));
    const apoKm = energy < 0 ? (-MU_SUN_KM3_S2 / (2 * energy)) * (1 + ecc) : Infinity;
    if (apoKm < r - soiKm) {
      stoppedAt = planet;
      break;
    }
    const rEnc = Math.min(r, apoKm);
    const v = speedOnOrbitKms(energy, rEnc);
    const vt = h / rEnc;
    // Outbound crossing: radial component ≥ 0. (radial, tangential) frame at the planet.
    const vr = Math.sqrt(Math.max(0, v * v - vt * vt));
    const vp = circularSpeed(r, MU_SUN_KM3_S2);
    const infR = vr;
    const infT = vt - vp;
    const vInf = Math.hypot(infR, infT);
    // in equatorial radii (R16), the convention of NASA's flyby distances ("10.11 RJ")
    const rp = periapsisRadii * (EQUATORIAL_RADIUS_KM[planet] ?? loc.rKm);
    const maxTurn = 2 * Math.asin(1 / (1 + (rp * vInf * vInf) / loc.muKm3s2));
    // Rotate v∞ toward +tangential (the planet's motion) by up to maxTurn.
    const angIn = Math.atan2(infT, infR);
    const want = Math.PI / 2 - angIn;
    const turn = Math.sign(want) * Math.min(Math.abs(want), maxTurn);
    const angOut = angIn + turn;
    const outR = vInf * Math.cos(angOut);
    const outT = vp + vInf * Math.sin(angOut);
    const vOut = Math.hypot(outR, outT);
    out.push({
      planet,
      rAu,
      vInKms: v,
      vOutKms: vOut,
      vInfKms: vInf,
      turnDeg: (Math.abs(turn) * 180) / Math.PI,
      gainKms: vOut - v,
      escapeKms: solarEscapeKms(r),
    });
    energy = (vOut * vOut) / 2 - MU_SUN_KM3_S2 / rEnc;
    h = rEnc * outT;
  }
  return { departKms, flybys: out, stoppedAt, escapes: energy >= 0, energy, h };
}

/**
 * The tour as (distance AU, heliocentric speed km/s) points: each coast sampled on its own orbit
 * (speed falls with distance), each flyby a vertical step. After the last flyby the coast runs on
 * to `toAu`, or to aphelion when the orbit is bound.
 */
export function tourTrace(tour: TourResult, toAu = 40, samples = 24): [number, number][] {
  const pts: [number, number][] = [];
  let energy =
    (tour.departKms * tour.departKms) / 2 - MU_SUN_KM3_S2 / (HELIO_ORBIT_AU.earth * AU_TO_KM);
  let from = HELIO_ORBIT_AU.earth;
  const coast = (a: number, b: number): void => {
    for (let i = 0; i <= samples; i += 1) {
      const rAu = a * (b / a) ** (i / samples);
      const v = speedOnOrbitKms(energy, rAu * AU_TO_KM);
      if (!Number.isFinite(v)) return;
      pts.push([rAu, v]);
    }
  };
  for (const f of tour.flybys) {
    coast(from, f.rAu);
    pts.push([f.rAu, f.vOutKms]);
    energy = (f.vOutKms * f.vOutKms) / 2 - MU_SUN_KM3_S2 / (f.rAu * AU_TO_KM);
    from = f.rAu;
  }
  if (tour.stoppedAt) coast(from, HELIO_ORBIT_AU[tour.stoppedAt]);
  else coast(from, Math.max(toAu, from));
  return pts;
}

/** The Sun's escape speed at 1 AU (km/s); at d AU it is this / √d. */
export const SOLAR_ESCAPE_1AU_KMS = solarEscapeKms(AU_TO_KM);

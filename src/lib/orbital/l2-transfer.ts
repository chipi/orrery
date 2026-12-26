/**
 * Geometry and timing of the /fly transfer view out to the Sun–Earth L2 point (Roman, W14).
 *
 * Earth-centred, in the frame that turns with the Sun–Earth line: the Sun lies along −X, L2 on +X
 * about 1.5 million km out. Only the Moon's orbit and the L2 distance are to scale. The path and
 * the halo orbit are schematic, and the view says so: NASA publishes neither Roman's transfer
 * trajectory nor its halo's size, only that the halo is "much larger than the Moon's orbit".
 *
 * Points are in the scene's axes, km: X along the Sun–Earth line (L2 on +X), Y up out of the
 * ecliptic, Z across the Sun–Earth line in the ecliptic. The scene and the mission thumbnail both
 * draw Y as up; an orbit size's in-ecliptic semi-axis (`y`) therefore lies on Z.
 */

import { MOON_ORBIT_RADIUS_KM } from '$lib/physics/util/constants';

export type Vec3 = [number, number, number];

/** Mean Earth–Moon distance, km. */
export const MOON_ORBIT_KM = MOON_ORBIT_RADIUS_KM;

/** Halo semi-axes, km: schematic, chosen larger than the Moon's orbit as NASA describes. */
export const HALO_SCHEMATIC_KM = { y: 700_000, z: 400_000 } as const;

/** Semi-axes of the loop drawn round L2, km: across the Sun–Earth line (y) and out of the
 *  ecliptic (z). */
export interface OrbitSize {
  y: number;
  z: number;
}

/** How the loop round L2 is drawn: a halo closes on itself; a Lissajous orbit's two
 *  oscillations have different periods, so it weaves and never closes. */
export type L2OrbitKind = 'halo' | 'lissajous';

/** Where on the loop the path joins it (radians round the loop): a schematic choice. */
export const HALO_ARRIVAL_ANGLE = -2.3;

/**
 * Time constant of the schematic outbound distance profile, days: fast while the launch speed
 * lasts, past the Moon's distance in about two days, then a long, slow approach. The flights'
 * own distance over time is not published.
 */
export const DEPART_TAU_DAYS = 6.6;

/** A point on the halo round L2 at `angle` (radians), km. */
export function haloPoint(
  angle: number,
  distanceKm: number,
  size: OrbitSize = HALO_SCHEMATIC_KM,
): Vec3 {
  return [distanceKm, size.z * Math.sin(angle), size.y * Math.cos(angle)];
}

/** Lissajous frequency ratio and loops drawn: schematic, enough to show the weave. */
const LISSAJOUS_RATIO = 1.25;
export const LISSAJOUS_LOOPS = 3;

/** A point on a schematic Lissajous orbit round L2 at `angle` (radians, past 2π for later
 *  loops), km. At angle 0 it equals the halo point, so the path joins both the same way. */
export function lissajousPoint(angle: number, distanceKm: number, size: OrbitSize): Vec3 {
  return [
    distanceKm,
    size.z * Math.sin(LISSAJOUS_RATIO * (angle - HALO_ARRIVAL_ANGLE) + HALO_ARRIVAL_ANGLE),
    size.y * Math.cos(angle),
  ];
}

/** The loop round L2 as points, km: one closed halo, or LISSAJOUS_LOOPS turns of the weave. */
export function orbitLoop(
  kind: L2OrbitKind,
  distanceKm: number,
  size: OrbitSize = HALO_SCHEMATIC_KM,
  steps = 256,
): Vec3[] {
  const turns = kind === 'lissajous' ? LISSAJOUS_LOOPS : 1;
  const n = steps * turns;
  const pts: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = HALO_ARRIVAL_ANGLE + (i / steps) * Math.PI * 2;
    pts.push(
      kind === 'lissajous' ? lissajousPoint(a, distanceKm, size) : haloPoint(a, distanceKm, size),
    );
  }
  return pts;
}

/** Control points of the schematic path from the Earth to where it joins the halo, km. */
export function transferControlPoints(
  distanceKm: number,
  size: OrbitSize = HALO_SCHEMATIC_KM,
): Vec3[] {
  const [hx, hy, hz] = haloPoint(HALO_ARRIVAL_ANGLE, distanceKm, size);
  return [
    [8_000, 0, 0],
    [0.12 * hx, 0.1 * hy, 0.1 * hz],
    [0.4 * hx, 0.45 * hy, 0.4 * hz],
    [0.75 * hx, 0.85 * hy, 0.8 * hz],
    [hx, hy, hz],
  ];
}

/**
 * Share of the path (0..1) flown `days` into a cruise of `totalDays`: schematic, see DEPART_TAU_DAYS.
 * A craft that raised its own orbit first (LISA Pathfinder) leaves the Earth on day `departDays`
 * and stays at the path's start until then.
 */
export function l2PathShare(days: number, totalDays: number, departDays = 0): number {
  const span = totalDays - departDays;
  if (span <= 0) return 1;
  const d = Math.min(Math.max(days - departDays, 0), span);
  return (1 - Math.exp(-d / DEPART_TAU_DAYS)) / (1 - Math.exp(-span / DEPART_TAU_DAYS));
}

/** Index of the last burn at or before `days` (−1 if none yet). */
export function lastBurnIndex(burnsDays: readonly number[], days: number): number {
  let i = -1;
  for (let k = 0; k < burnsDays.length; k++) if (burnsDays[k]! <= days) i = k;
  return i;
}

/** Wall seconds an L2 cruise plays for on /fly (the low-orbit coast plays 22). */
export const L2_PLAY_S = 26;
/** Days constant of the cruise's playback pace: below it the clock slows, so the departure and the
 *  pass through the Moon's distance get seconds on screen instead of a blink. */
export const L2_PACE_DAYS = 0.5;

/**
 * How fast /fly's play clock advances an L2 cruise, days per wall second, `days` into it: even
 * in log(1 + days / L2_PACE_DAYS), so the whole cruise takes L2_PLAY_S and its first day about a
 * fifth of that. The HUD clock still reads the real mission time.
 */
export function l2PlayRateDaysPerS(days: number, totalDays: number): number {
  const u = Math.log(1 + totalDays / L2_PACE_DAYS);
  return ((L2_PACE_DAYS + Math.max(0, days)) * u) / L2_PLAY_S;
}

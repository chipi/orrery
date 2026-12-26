/**
 * A comet's ion tail as the solar wind carries it: gas the comet releases on day t0 runs straight
 * out from the Sun at the wind's speed, so on day T it sits at C(t0) + v (T - t0) * unit(C(t0)).
 * Near perihelion the comet moves fast and the tail curves. This is how Ulysses met comet
 * Hyakutake's tail on 1996-05-01, 3.7 AU from the Sun, about 70 degrees off the comet's
 * anti-Sun line: from Horizons positions, this model at 750 km/s passes within 0.16 AU of Ulysses
 * that day, with gas the comet released about April 23, and misses it by more than 1 AU four days
 * either side (comet-ion-tail.test.ts).
 *
 * Positions are heliocentric ecliptic J2000, AU, [X, Y, Z].
 */

import { AU_TO_KM } from '$lib/physics/util/constants';

export type V3 = readonly [number, number, number];

/** [JD, X, Y, Z] samples, ascending (static/data/fly-trajectories/hyakutake.json). */
export type CometTrack = readonly (readonly [number, number, number, number])[];

/** The fast solar wind over the Sun's high latitudes, inside ESA's "300-800 km/sec"
 *  (https://www.cosmos.esa.int/web/ulysses/the-ulysses-mission). */
export const FAST_WIND_KMS = 750;
const AU_KM = AU_TO_KM;
/** Days of released gas drawn: at 750 km/s, 10 days carry it 4.3 AU, past Ulysses. */
export const TAIL_AGE_DAYS = 10;

/** The comet's position at `jd`, linear between samples, or null outside the track. */
export function cometAt(track: CometTrack, jd: number): V3 | null {
  if (!track.length || jd < track[0]![0] || jd > track[track.length - 1]![0]) return null;
  for (let i = 1; i < track.length; i++) {
    const b = track[i]!;
    if (b[0] < jd) continue;
    const a = track[i - 1]!;
    const f = b[0] === a[0] ? 0 : (jd - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
  }
  return null;
}

/** The ion tail on day `jd`, from the head out to the oldest gas drawn. */
export function ionTail(
  track: CometTrack,
  jd: number,
  windKms = FAST_WIND_KMS,
  ageDays = TAIL_AGE_DAYS,
): V3[] {
  const head = cometAt(track, jd);
  if (!head) return [];
  const v = (windKms * 86_400) / AU_KM;
  const out: V3[] = [head];
  for (let i = track.length - 1; i >= 0; i--) {
    const [t0, x, y, z] = track[i]!;
    const age = jd - t0;
    if (age <= 0) continue;
    if (age > ageDays) break;
    const r = Math.hypot(x, y, z);
    const s = (v * age) / r;
    out.push([x + x * s, y + y * s, z + z * s]);
  }
  return out;
}

/** The tail's closest distance to `p` (AU). */
export function tailMiss(tail: readonly V3[], p: V3): number {
  let best = Infinity;
  for (const q of tail) best = Math.min(best, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
  return best;
}

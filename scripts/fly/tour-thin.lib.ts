/** A tour's state: Julian day, position (km), velocity (km/s). */
export interface TourState {
  jd: number;
  p: number[];
  v: number[];
}

/** The cubic Hermite curve between two states (the curve /fly draws), at fraction f. */
export function hermite(a: TourState, b: TourState, f: number): number[] {
  const dt = (b.jd - a.jd) * 86_400;
  const f2 = f * f;
  const f3 = f2 * f;
  const h00 = 2 * f3 - 3 * f2 + 1;
  const h10 = f3 - 2 * f2 + f;
  const h01 = -2 * f3 + 3 * f2;
  const h11 = f3 - f2;
  return [0, 1, 2].map((k) => h00 * a.p[k] + h10 * dt * a.v[k] + h01 * b.p[k] + h11 * dt * b.v[k]);
}

/** The worst miss, as a fraction of the distance from the planet, of the samples between i and j
 *  (exclusive) against the Hermite curve from i to j. */
export function hermiteMiss(s: TourState[], i: number, j: number): number {
  let worst = 0;
  for (let k = i + 1; k < j; k++) {
    const f = (s[k].jd - s[i].jd) / (s[j].jd - s[i].jd);
    const h = hermite(s[i], s[j], f);
    const miss = Math.hypot(h[0] - s[k].p[0], h[1] - s[k].p[1], h[2] - s[k].p[2]);
    worst = Math.max(worst, miss / Math.hypot(...s[k].p));
  }
  return worst;
}

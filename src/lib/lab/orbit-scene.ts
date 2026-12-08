/**
 * Geometry shared by the Lab's orbit figures (lab-visuals proposals v2 §3 piece A and D): radii to
 * scale, a magnifier inset with a stated factor, and the logarithmic steps an altitude handle
 * takes. Pure functions, so the maths is tested without a DOM.
 */

export interface Pt {
  x: number;
  y: number;
}

/** Pixels per km so that a circle of `maxKm` fits a radius of `radiusPx`. */
export function scaleToFit(maxKm: number, radiusPx: number): number {
  return maxKm > 0 && radiusPx > 0 ? radiusPx / maxKm : 0;
}

const NICE = [2, 5, 10, 20, 50, 100, 200, 500, 1000];

/**
 * The magnification a lens of `lensPx` needs to show `spanKm` across it at a main scale of
 * `pxPerKm`, rounded down to a factor a reader can say aloud (×10, ×20, ×50). Never below 2: a
 * lens that magnifies less is not worth its space. Null when the main view already shows it.
 */
export function lensFactor(spanKm: number, lensPx: number, pxPerKm: number): number | null {
  if (!(spanKm > 0) || !(lensPx > 0) || !(pxPerKm > 0)) return null;
  const raw = lensPx / (spanKm * pxPerKm);
  if (raw < 2) return null;
  let k = NICE[0];
  for (const n of NICE) if (n <= raw) k = n;
  return k;
}

/**
 * A magnifier: a world point (km, centred on the body, y up) to its pixel inside the lens.
 * `focusKm` is the world point at the lens centre, `pxPerKm` the main view's scale, `factor`
 * the lens's. `upDir` (radians) is the world direction drawn straight up in the lens: the radial
 * direction of the focus, so orbits read as level arcs over the planet's limb.
 */
export function lensMap(
  focusKm: Pt,
  lensCentre: Pt,
  pxPerKm: number,
  factor: number,
  upDir = Math.PI / 2,
): (pKm: Pt) => Pt {
  const sc = pxPerKm * factor;
  const rot = Math.PI / 2 - upDir;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (p) => {
    const dx = p.x - focusKm.x;
    const dy = p.y - focusKm.y;
    return {
      x: lensCentre.x + (dx * cos - dy * sin) * sc,
      y: lensCentre.y - (dx * sin + dy * cos) * sc,
    };
  };
}

/** The inverse of lensMap: a pixel in the lens back to its world point (km). */
export function lensUnmap(
  focusKm: Pt,
  lensCentre: Pt,
  pxPerKm: number,
  factor: number,
  upDir = Math.PI / 2,
): (px: Pt) => Pt {
  const sc = pxPerKm * factor;
  const rot = Math.PI / 2 - upDir;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (q) => {
    const u = (q.x - lensCentre.x) / sc;
    const v = -(q.y - lensCentre.y) / sc;
    return { x: focusKm.x + u * cos + v * sin, y: focusKm.y - u * sin + v * cos };
  };
}

/**
 * One step of an altitude handle: 5% per step (Shift: ten steps), clamped to the field. Equal
 * steps on a log scale suit an altitude that runs from 100 km to 50,000 km.
 */
export function logStep(
  value: number,
  dir: 1 | -1,
  big: boolean,
  min: number,
  max: number,
): number {
  const f = 1.05 ** (big ? 10 : 1);
  const next = dir > 0 ? value * f : value / f;
  return Math.min(max, Math.max(min, next));
}

/** Altitude (km) for a pointer at `distPx` from the body's centre in a view of `pxPerKm`. */
export function altitudeAt(distPx: number, pxPerKm: number, bodyKm: number): number {
  return pxPerKm > 0 ? distPx / pxPerKm - bodyKm : 0;
}

/**
 * Period readout: minutes below three hours, hours above (95.6 min, 12 h, 23.9 h), as
 * number and unit for the caller's locale formatting.
 */
export function periodParts(periodMin: number): { value: number; unit: 'min' | 'h' } {
  return periodMin < 180 ? { value: periodMin, unit: 'min' } : { value: periodMin / 60, unit: 'h' };
}

/** Eccentric anomaly E for mean anomaly M on an ellipse of eccentricity e < 1 (Newton). */
export function keplerE(M: number, e: number): number {
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 30; i += 1) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

/**
 * Where a Hohmann transfer is `tS` seconds after its departure burn: the true anomaly (from
 * periapsis), the distance from the primary and the speed (vis-viva). A transfer that leaves the
 * outer orbit starts at apoapsis, so its clock starts half a period on.
 */
export function transferAt(
  tS: number,
  r1Km: number,
  r2Km: number,
  muKm3s2: number,
): { nu: number; rKm: number; speedKms: number } {
  const rp = Math.min(r1Km, r2Km);
  const ra = Math.max(r1Km, r2Km);
  const a = (rp + ra) / 2;
  const e = (ra - rp) / (ra + rp);
  const n = Math.sqrt(muKm3s2 / a ** 3);
  const M = n * tS + (r1Km > r2Km ? Math.PI : 0);
  const E = keplerE(M, e);
  const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  const rKm = a * (1 - e * Math.cos(E));
  return { nu, rKm, speedKms: Math.sqrt(muKm3s2 * (2 / rKm - 1 / a)) };
}

/**
 * Tick spacing along a flight of `tofS` seconds: 4 to 10 ticks at a step a reader can count in
 * (hours under two days, else 1, 2, 5, 10, 20, 30, 50 or 100 days).
 */
export function timeTicks(tofS: number): { stepS: number; unit: 'h' | 'd'; per: number } {
  const day = 86400;
  if (tofS < 2 * day) {
    const hours = [1, 2, 3, 6, 12];
    const h = hours.find((x) => tofS / (x * 3600) <= 10) ?? 12;
    return { stepS: h * 3600, unit: 'h', per: 3600 };
  }
  const days = [1, 2, 5, 10, 20, 30, 50, 100, 200, 500, 1000];
  const d = days.find((x) => tofS / (x * day) <= 10) ?? 1000;
  return { stepS: d * day, unit: 'd', per: day };
}

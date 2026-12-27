/**
 * Where a planet's major moon is along its orbit on a date: its orbital longitude about the
 * planet (ascending node on the ecliptic of J2000 plus argument of latitude; the ecliptic
 * longitude for an orbit near the ecliptic). The moons come from JPL Horizons, fitted
 * 1950–2100 by `scripts/ephemeris/bake-moon-phases.ts` (within 2° of Horizons); the Earth's Moon
 * is the kernel's Horizons Moon. /fly's and /explore's decorative moons use it (ADR-112).
 */
import { MOON_PHASES } from './moon-phases.generated';
import { moonState } from './moon-horizons';

type Table = {
  startJd: number;
  moons: Record<string, { retro: boolean; segDays: number; segs: readonly (readonly number[])[] }>;
};
const TABLE = MOON_PHASES as unknown as Table;

/** The moons this module places: the table's and the Earth's Moon. */
export function hasMoonPhase(id: string): boolean {
  return id === 'moon' || id in TABLE.moons;
}

/** +1 for a prograde orbit (longitude grows), −1 for a retrograde one (Triton, and the moons of
 *  Uranus and Pluto against the ecliptic). */
export function moonOrbitSense(id: string): 1 | -1 {
  return TABLE.moons[id]?.retro ? -1 : 1;
}

/** Orbital longitude in radians, 0–2π, at Julian Day `jd` (UT); null outside 1950–2100, for a moon
 *  not in the table, or for the Earth's Moon before its decade is loaded. */
export function moonOrbitalLongitude(id: string, jd: number): number | null {
  let deg: number;
  if (id === 'moon') {
    const s = moonState(jd);
    if (!s) return null;
    deg = (Math.atan2(s.pos.y, s.pos.x) * 180) / Math.PI;
  } else {
    const m = TABLE.moons[id];
    if (!m) return null;
    const i = Math.floor((jd - TABLE.startJd) / m.segDays);
    if (i < 0 || i >= m.segs.length) return null;
    const [c0, c1, c2, s, c, k] = m.segs[i];
    const tau = jd - (TABLE.startJd + (i + 0.5) * m.segDays);
    deg = c0 + c1 * tau + c2 * tau * tau + s * Math.sin(k * tau) + c * Math.cos(k * tau);
  }
  const rad = (deg * Math.PI) / 180;
  return ((rad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
}

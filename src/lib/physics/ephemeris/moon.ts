/**
 * The geocentric Moon in the sky's frame: the ecliptic OF DATE, AU (the sky view, the Lab's Moon
 * formulas, libration and phase). One Moon (RFC-046): JPL Horizons' (`moon-horizons.ts`), turned
 * from the J2000 ecliptic to the ecliptic of date by the general precession in longitude. Distance
 * is returned for the ~0.95° horizontal parallax of the alt/az step.
 */
import { AU_TO_KM } from '../util/constants';
import { precessEclipticJ2000ToDate } from './horizontal';
import { moonState } from './moon-horizons';
import type { Vec3 } from './planets';

export interface MoonPos {
  /** Geocentric ecliptic (of date) rectangular position, AU. */
  pos: Vec3;
  /** Earth-centre → Moon distance, AU (for parallax). */
  distanceAu: number;
}

/** Thrown for a date whose Moon decade is not loaded (or outside 1900–2100): the caller loads it
 *  (`ensureMoon(jd)`) and computes again. */
export class MoonNotLoaded extends Error {
  constructor(readonly jd: number) {
    super(`Moon not loaded for JD ${jd}: await ensureMoon(jd) first (1900–2100)`);
    this.name = 'MoonNotLoaded';
  }
}

/** Geocentric ecliptic-of-date position of the Moon at Julian Day `jd` (UT). Throws
 *  `MoonNotLoaded` when its decade is not loaded: there is no other Moon. */
export function geocentricMoon(jd: number): MoonPos {
  const s = moonState(jd);
  if (!s) throw new MoonNotLoaded(jd);
  const p = precessEclipticJ2000ToDate(
    { x: s.pos.x / AU_TO_KM, y: s.pos.y / AU_TO_KM, z: s.pos.z / AU_TO_KM },
    jd,
  );
  return { pos: p, distanceAu: Math.hypot(p.x, p.y, p.z) };
}

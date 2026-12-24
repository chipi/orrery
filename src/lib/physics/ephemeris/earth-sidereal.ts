/**
 * Greenwich Mean Sidereal Time on a Date, for orienting a static Earth backdrop "as it looks right
 * now" (/iss and /tiangong, issue #317: a reload at 09:00 UTC sees Europe facing the camera, at
 * 21:00 UTC the Americas) and the ISS ground-track card. It is the kernel's GMST (`time.ts`
 * gmstRad, IAU 1982) on a Date: one sidereal time (audit K5).
 */
import { gmstRad, julianDay } from './time';

export function gmstRadians(now: Date): number {
  return gmstRad(julianDay(now));
}

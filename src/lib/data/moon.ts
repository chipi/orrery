import { get } from './core';
import {
  moonDecadeFor,
  moonDecadeLoaded,
  registerMoonDecade,
  type MoonDecadeFile,
} from '$lib/physics/ephemeris/moon-horizons';

const pending = new Map<number, Promise<void>>();

function ensureDecade(decade: number): Promise<void> {
  if (moonDecadeLoaded(decade)) return Promise.resolve();
  let p = pending.get(decade);
  if (!p) {
    p = get<MoonDecadeFile>(`ephemeris/moon-${decade}.json`)
      .then(registerMoonDecade)
      .catch((err: unknown) => {
        pending.delete(decade);
        throw err;
      });
    pending.set(decade, p);
  }
  return p;
}

/**
 * Load the Moon (RFC-046) for every date from `jd0` to `jd1` (UT): the decade files they need,
 * once each. Dates outside 1900–2100 need none; `moonState` has no Moon there.
 */
export async function ensureMoon(jd0: number, jd1: number = jd0): Promise<void> {
  const need = new Set<number>();
  for (let jd = jd0; jd < jd1 + 3650; jd += 3650) {
    const d = moonDecadeFor(Math.min(jd, jd1));
    if (d !== null) need.add(d);
  }
  const last = moonDecadeFor(jd1);
  if (last !== null) need.add(last);
  await Promise.all([...need].map(ensureDecade));
}

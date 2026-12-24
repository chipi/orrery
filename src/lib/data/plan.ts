import { get } from './core';
import type { PorkchopGrid } from '$types/porkchop-grid';
import type { PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import { NO_LOOPS, familyKey, type LoopFamily } from '$lib/physics/transfer/loops';
import { DEFAULT_MOON_SITE, type MoonSiteId } from '$lib/physics/transfer/moon-launch-sites';

/**
 * Pre-computed porkchop grid for a destination (v0.1.6 / ADR-026).
 * Files live in static/data/porkchop/ and are generated at build time
 * by scripts/precompute-porkchops.ts. /plan loads them via this
 * function for instant first paint and full offline capability.
 */
export async function getPorkchopGrid(
  destinationId: PlanDestinationId,
  family: LoopFamily = NO_LOOPS,
  site: MoonSiteId = DEFAULT_MOON_SITE,
): Promise<PorkchopGrid | null> {
  // A loop family's grid (RFC-045) and a Moon launch site's (RFC-046): their own files, fetched
  // only when picked; Kennedy's Moon grid is the default file.
  const key =
    destinationId === 'moon' ? (site === DEFAULT_MOON_SITE ? '' : site) : familyKey(family);
  try {
    return await get<PorkchopGrid>(`porkchop/earth-to-${destinationId}${key ? `-${key}` : ''}.json`);
  } catch {
    return null;
  }
}

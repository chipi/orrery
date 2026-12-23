import { get } from './core';
import type { PorkchopGrid } from '$types/porkchop-grid';
import type { PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import { NO_LOOPS, familyKey, type LoopFamily } from '$lib/physics/transfer/loops';

/**
 * Pre-computed porkchop grid for a destination (v0.1.6 / ADR-026).
 * Files live in static/data/porkchop/ and are generated at build time
 * by scripts/precompute-porkchops.ts. /plan loads them via this
 * function for instant first paint and full offline capability.
 */
export async function getPorkchopGrid(
  destinationId: PlanDestinationId,
  family: LoopFamily = NO_LOOPS,
): Promise<PorkchopGrid | null> {
  // A loop family's grid (RFC-045): its own file, fetched only when picked.
  const key = familyKey(family);
  try {
    return await get<PorkchopGrid>(`porkchop/earth-to-${destinationId}${key ? `-${key}` : ''}.json`);
  } catch {
    return null;
  }
}

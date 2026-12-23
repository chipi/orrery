/**
 * What /plan computes on top of a baked grid (RFC-043 §6.1): the launch-energy (C3) field for the
 * C3 view and the 180° Type I / Type II line. A transfer at exact dates (a reference row, a URL or a
 * Lab link, off the grid) is the kernel's `missionDv`, the formula the grids were baked with, so an
 * exact-date readout on a cell's own dates equals the cell.
 */
import { MOONS } from '$lib/physics/transfer/moon-transfer.constants';
import { computePorkchopFields, typeBoundary } from '$lib/physics/transfer/lambert-grid';
import {
  DESTINATIONS,
  isMoonMissionDest,
  type DestinationConstants,
  type DestinationId,
  type PlanDestinationId,
} from '$lib/physics/transfer/lambert-grid.constants';
import { isAnalyticPlanet } from '$lib/physics/ephemeris/planets';
import { NO_LOOPS, type LoopFamily } from '$lib/physics/transfer/loops';
import type { PorkchopGrid } from '$types/porkchop-grid';

/** The heliocentric body whose transfer the chart's axes describe: the destination, or a moon's host
 *  planet (the moon missions ride the host's departure and time-of-flight axes, ADR-086). Null for
 *  the geocentric Earth→Moon chart, which has no heliocentric leg. */
export function chartBody(dest: PlanDestinationId): DestinationConstants | null {
  if (dest in DESTINATIONS) return DESTINATIONS[dest as DestinationId];
  if (isMoonMissionDest(dest)) {
    const moon = MOONS.find((mn) => mn.id === dest);
    return moon ? DESTINATIONS[moon.host as DestinationId] : null;
  }
  return null;
}

/** Whether the chart needs the JPL Horizons orbits (Pluto and the small bodies) before computing. */
export function needsHorizons(dest: PlanDestinationId): boolean {
  const body = chartBody(dest);
  return body !== null && !isAnalyticPlanet(body.id);
}

/** The loop family a grid was baked for (RFC-045): none for today's grids. */
export function gridFamily(grid: PorkchopGrid): LoopFamily {
  return grid.loops ? { loops: grid.loops, branch: grid.branch ?? 'lower' } : NO_LOOPS;
}

/** Launch energy C3 (km²/s²) over the grid's own cells and layout; NaN where no transfer exists.
 *  About 70 ms for a 112 × 100 grid. Null for the Earth→Moon chart. */
export function c3Field(dest: PlanDestinationId, grid: PorkchopGrid): number[][] | null {
  const body = chartBody(dest);
  if (!body) return null;
  return computePorkchopFields(
    {
      depRange: grid.dep_range_days,
      arrRange: grid.tof_range_days,
      steps: grid.steps,
      family: gridFamily(grid),
    },
    body.id,
  ).c3;
}

/** The C3 view's colour window: the field's cheapest cell to 42 km²/s² above it (NASA's handbook
 *  plots Mars from about 8 to 50). */
export function c3ColourRange(field: number[][]): [number, number] {
  let min = Infinity;
  for (const row of field) for (const c of row) if (c < min) min = c;
  const lo = Number.isFinite(min) ? Math.floor(min) : 0;
  return [lo, lo + 42];
}

/** The 180° line over the grid's ranges, [departure day, time of flight] polylines. Empty for the
 *  Earth→Moon chart. */
export function chartTypeBoundary(
  dest: PlanDestinationId,
  grid: PorkchopGrid,
): [number, number][][] {
  const body = chartBody(dest);
  if (!body) return [];
  return typeBoundary(body, grid.dep_range_days, grid.tof_range_days);
}

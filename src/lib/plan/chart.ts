/**
 * What /plan computes on top of a baked grid (RFC-043 §6.1): the transfer at exact dates (a
 * reference row, a URL or a Lab link, off the grid), the launch-energy (C3) field for the C3 view,
 * and the 180° Type I / Type II line. All of it comes from the kernel the grids were baked with, so
 * an exact-date readout on a cell's own dates equals the cell.
 */
import { interplanetaryMoonDv } from '$lib/physics/transfer/moon-transfer';
import { MOONS } from '$lib/physics/transfer/moon-transfer.constants';
import { geoTransferDv } from '$lib/physics/transfer/lambert-geocentric';
import {
  computePorkchopFields,
  transferDv,
  typeBoundary,
  vInfPair,
} from '$lib/physics/transfer/lambert-grid';
import {
  DESTINATIONS,
  isMoonMissionDest,
  type DestinationConstants,
  type DestinationId,
  type PlanDestinationId,
} from '$lib/physics/transfer/lambert-grid.constants';
import type { PorkchopGrid } from '$types/porkchop-grid';

const PLANETS = new Set(['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);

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
  return body !== null && !PLANETS.has(body.id);
}

export interface ExactTransfer {
  /** The chart's ∆v at these dates (km/s, before orbit insertion), as a grid cell would hold it. */
  dv: number | null;
  /** Launch energy, km²/s², and arrival speed relative to the destination, km/s (heliocentric leg). */
  c3: number | null;
  vInfArr: number | null;
}

/** The transfer on exact dates: departure `depDay` (days from 2026-01-01), `tofDays` in flight. */
export function exactTransfer(
  dest: PlanDestinationId,
  depDay: number,
  tofDays: number,
): ExactTransfer {
  if (dest === 'moon') {
    const t = geoTransferDv(depDay, tofDays);
    return { dv: t.feasible ? t.total : null, c3: null, vInfArr: null };
  }
  const body = chartBody(dest);
  if (!body) return { dv: null, c3: null, vInfArr: null };
  const v = vInfPair(depDay, depDay + tofDays, body);
  const leg = { c3: v ? v.dep * v.dep : null, vInfArr: v ? v.arr : null };
  if (isMoonMissionDest(dest)) {
    const moon = MOONS.find((mn) => mn.id === dest)!;
    const t = interplanetaryMoonDv(depDay, depDay + tofDays, tofDays / 365.25, body, moon);
    return { dv: t.feasible ? t.total : null, ...leg };
  }
  return { dv: transferDv(depDay, depDay + tofDays, body), ...leg };
}

/** Launch energy C3 (km²/s²) over the grid's own cells and layout; NaN where no transfer exists.
 *  About 70 ms for a 112 × 100 grid. Null for the Earth→Moon chart. */
export function c3Field(dest: PlanDestinationId, grid: PorkchopGrid): number[][] | null {
  const body = chartBody(dest);
  if (!body) return null;
  return computePorkchopFields(
    { depRange: grid.dep_range_days, arrRange: grid.tof_range_days, steps: grid.steps },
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

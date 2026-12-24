import type { MoonSiteId } from '$lib/physics/transfer/moon-launch-sites';
import type { PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import type { MissionKind } from '$lib/physics/transfer/mission-dv';

/**
 * Pre-computed porkchop grid (v0.1.6 / ADR-026). Schema:
 * `static/data/schemas/porkchop.schema.json`. Generated at build by
 * `scripts/precompute-porkchops.ts`; consumed by `/plan` via
 * `$lib/data#getPorkchopGrid`.
 */
/** Orbit, Landing or Flyby (RFC-044): what the mission does at the destination. */
export type MissionType = MissionKind;

export interface PorkchopGrid {
  destination: PlanDestinationId;
  /** Departure-day range [start, end] in days from epoch. */
  dep_range_days: [number, number];
  /** Transfer-time range [start, end] in days. Per-destination
   *  calibration; Mars stays [80, 520] for no-regression. */
  tof_range_days: [number, number];
  /** Grid dimensions [width, height]. Locked to [112, 100] across
   *  destinations so the mobile magnifier (ADR-023) stays valid. */
  steps: [number, number];
  /** The mission types baked for this destination: every type it allows (a gas giant has no
   *  Landing). */
  mission_types: MissionType[];
  /** Y-axis tick label unit. ADR-026 §Y-axis units: auto-switch to
   *  years when tof_range_days[1] > 730. */
  tof_axis_unit: 'days' | 'years';
  /** Colour-scale window [min, max] km/s per type: the cheapest cell to 6 km/s above it (RFC-044),
   *  except Earth→Moon, whose narrow range keeps its porkchop from being a flat blob (ADR-085). */
  dv_color_range: Partial<Record<MissionType, [number, number]>>;
  /** Geometry the grid was solved in (RFC-043). */
  model?: '3d';
  /** The kernel's Lambert solver that computed it (RFC-043). */
  solver?: 'izzo';
  /** A loop family's grid (RFC-045): full loops round the Sun first, and which of the two orbits. */
  loops?: 1 | 2;
  branch?: 'lower' | 'higher';
  /** An Earth→Moon grid's launch site (RFC-046): one grid a site. */
  site?: MoonSiteId;
  /** Per type, what the mission burns after a 200 km Earth parking orbit (km/s, unclamped;
   *  `missionDv`, RFC-044), [row][col]: row = TOF axis, col = departure axis. Null where no transfer
   *  exists. */
  grids: Partial<Record<MissionType, (number | null)[][]>>;
  /** Provenance + how the grid was computed. */
  credit: string;
}

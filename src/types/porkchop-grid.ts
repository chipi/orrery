import type { PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';

/**
 * Pre-computed porkchop grid (v0.1.6 / ADR-026). Schema:
 * `static/data/schemas/porkchop.schema.json`. Generated at build by
 * `scripts/precompute-porkchops.ts`; consumed by `/plan` via
 * `$lib/data#getPorkchopGrid`.
 */
export type MissionType = 'LANDING' | 'FLYBY';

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
  /** Mission types offered for this destination. Inner planets get
   *  both; gas giants FLYBY only (ADR-026 §Mission-type semantics). */
  mission_types: MissionType[];
  /** Per-mission-type ∆v added to each cell when displayed.
   *  FLYBY is always 0; LANDING is destination-specific. */
  dv_orbit_insertion: Partial<Record<MissionType, number>>;
  /** Y-axis tick label unit. ADR-026 §Y-axis units: auto-switch to
   *  years when tof_range_days[1] > 730. */
  tof_axis_unit: 'days' | 'years';
  /** Colour-scale window [min, max] km/s for the heatmap; the build bakes it into every grid: the
   *  cheapest cell to 13 km/s above it, except Earth→Moon, whose narrow range (~3.9–4.3) keeps its
   *  porkchop from being a flat blob (ADR-085, ADR-108). Omitted → the old fixed [3.2, 16.2]. */
  dv_color_range?: [number, number];
  /** Geometry the grid was solved in (RFC-043). */
  model?: '3d' | 'ecliptic-plane';
  /** The kernel's Lambert solver that computed it (RFC-043). */
  solver?: 'izzo';
  /** 2D grid of ∆v values, [row][col]. Row = TOF axis, col = dep axis.
   *  Values in km/s, unclamped; null where no transfer exists (RFC-043). */
  grid: (number | null)[][];
  /** Provenance + how the grid was computed. */
  credit: string;
}

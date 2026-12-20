/**
 * /plan's References tab (RFC-043 §6.1): the published transfers for a destination, each beside
 * Orrery's own 3D solution at the source's dates, grouped by source. The comparison is the kernel's
 * (`compareReferences` in `porkchop-references.ts`), the one the Lab and MCP read. Small bodies and
 * Pluto need the Horizons orbits loaded first (`ensureHorizonsOrbits`).
 */
import { formatNumber } from '$lib/format';
import type { LocaleCode } from '$lib/locale';
import {
  compareReferences,
  type ReferenceComparison,
  type PorkchopReference,
} from '$lib/physics/porkchop-references';
import type { RefSourceId } from '$lib/physics/reference-cases';

export type { Compared, ComparedQuantity } from '$lib/physics/porkchop-references';
export type PlanReference = ReferenceComparison;

export type ReferenceGroupId = 'handbook' | 'tool' | 'flown';

export interface PlanReferenceGroup {
  id: ReferenceGroupId;
  /** The ledger id of the group's source (flown rows: the first row's). */
  source: RefSourceId;
  rows: PlanReference[];
  /** The source's rows for this destination outside the chart's ranges, not listed. */
  offChart: number;
}

const GROUP: Record<PorkchopReference['kind'], ReferenceGroupId> = {
  'published-optimum': 'handbook',
  'tool-optimum': 'tool',
  flown: 'flown',
};

/** The References tab's groups for a destination: published optima, then a mission-design tool's,
 *  then flown missions. Optima are listed when they fall on the chart; flown missions always (they
 *  launched before the chart's years). Rows sort by launch window, Type II before Type I. */
export function planReferences(
  destination: string,
  depRange: [number, number],
  tofRange: [number, number],
): PlanReferenceGroup[] {
  const all = compareReferences(destination, depRange, tofRange);
  const groups: PlanReferenceGroup[] = [];
  for (const id of ['handbook', 'tool', 'flown'] as const) {
    const mine = all.filter((r) => GROUP[r.ref.kind] === id);
    const rows = id === 'flown' ? mine : mine.filter((r) => r.onChart);
    if (rows.length === 0) continue;
    // Off-chart rows are counted per source row, as the ledger lists them.
    const offChart = mine
      .filter((r) => !r.onChart)
      .reduce((n, r) => n + Math.max(1, r.optimizes.length), 0);
    groups.push({ id, source: rows[0].ref.source, rows, offChart: id === 'flown' ? 0 : offChart });
  }
  return groups;
}

/** Every listed row, in tab order. */
export function referenceRows(groups: PlanReferenceGroup[]): PlanReference[] {
  return groups.flatMap((g) => g.rows);
}

/** A reference or Orrery value: three decimals below 10, two above (the sources print 9.144 and
 *  24.12), in the reader's number format. */
export function formatRefValue(v: number, locale: LocaleCode): string {
  return formatNumber(v, locale, v < 10 ? 3 : 2);
}

/** Ours against theirs, always signed, two decimals. */
export function formatDelta(pct: number, locale: LocaleCode): string {
  return `${pct < -0.005 ? '−' : '+'}${formatNumber(Math.abs(pct), locale, 2)}\u00a0%`;
}

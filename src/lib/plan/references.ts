/**
 * /plan's References tab (RFC-043 §6.1): the published transfers for a destination, each beside
 * Orrery's own 3D solution at the source's dates. The rows come from the kernel's reference ledger
 * (`porkchop-references.ts`), the same list the acceptance test, the Lab and MCP read. Small bodies
 * and Pluto need the Horizons orbits loaded first (`ensureHorizonsOrbits`).
 */
import { formatNumber } from '$lib/format';
import type { LocaleCode } from '$lib/locale';
import { porkchopReferences, type PorkchopReference } from '$lib/physics/porkchop-references';
import type { RefSourceId } from '$lib/physics/reference-cases';
import { vInfPair } from '$lib/physics/transfer/lambert-grid';
import { DESTINATIONS, type DestinationId } from '$lib/physics/transfer/lambert-grid.constants';

/** What a row compares: launch energy C3 (km²/s²) or the speed at either end (v∞, km/s). */
export type ComparedQuantity = 'c3' | 'vinf-dep' | 'vinf-arr';

export interface Compared {
  quantity: ComparedQuantity;
  theirs: number;
  ours: number;
  /** ours ÷ theirs − 1, in percent. */
  deltaPct: number;
}

export interface PlanReference {
  /** Stable across renders and in the URL: source, launch and arrival dates. */
  key: string;
  ref: PorkchopReference;
  /** What the source minimised; a handbook transfer that is both a window's lowest C3 and its lowest
   *  arrival v∞ is one row with both. Empty for a flown mission. */
  optimizes: ('c3' | 'vinf-arr')[];
  /** Days from the grid epoch (2026-01-01) and the time of flight, days. */
  depDay: number;
  tofDays: number;
  /** Inside the chart's departure and time-of-flight ranges, so it has a marker. */
  onChart: boolean;
  /** Empty when the row is excluded (`ref.excluded`) or Orrery finds no transfer. */
  compared: Compared[];
}

export type ReferenceGroupId = 'handbook' | 'tool' | 'flown';

export interface PlanReferenceGroup {
  id: ReferenceGroupId;
  /** The ledger id of the group's source (flown rows: the first row's). */
  source: RefSourceId;
  rows: PlanReference[];
  /** The source's rows for this destination outside the chart's ranges, not listed. */
  offChart: number;
}

const DAY_MS = 86_400_000;
const EPOCH = Date.UTC(2026, 0, 1);
const gridDay = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - EPOCH) / DAY_MS;

const QUANTITIES: Record<PorkchopReference['kind'], ComparedQuantity[]> = {
  'published-optimum': ['c3', 'vinf-arr'],
  'tool-optimum': ['vinf-dep', 'vinf-arr'],
  flown: ['c3'],
};

const GROUP: Record<PorkchopReference['kind'], ReferenceGroupId> = {
  'published-optimum': 'handbook',
  'tool-optimum': 'tool',
  flown: 'flown',
};

function theirs(r: PorkchopReference, q: ComparedQuantity): number | undefined {
  return q === 'c3' ? r.c3 : q === 'vinf-dep' ? r.vInfDepKms : r.vInfArrKms;
}

/** The References tab's groups for a destination: published optima, then a mission-design tool's,
 *  then flown missions. Optima are listed when they fall on the chart; flown missions always (they
 *  launched before the chart's years). Rows sort by launch window, Type II before Type I. */
export function planReferences(
  destination: string,
  depRange: [number, number],
  tofRange: [number, number],
): PlanReferenceGroup[] {
  const body = DESTINATIONS[destination as DestinationId];
  if (!body) return [];
  const merged = new Map<string, PlanReference>();
  const offChart: Partial<Record<ReferenceGroupId, number>> = {};
  for (const ref of porkchopReferences(destination)) {
    const depDay = gridDay(ref.dep);
    const tofDays = gridDay(ref.arr) - depDay;
    const onChart =
      depDay >= depRange[0] &&
      depDay <= depRange[1] &&
      tofDays >= tofRange[0] &&
      tofDays <= tofRange[1];
    const group = GROUP[ref.kind];
    if (!onChart && group !== 'flown') {
      offChart[group] = (offChart[group] ?? 0) + 1;
      continue;
    }
    const key = `${ref.source}|${ref.dep}|${ref.arr}`;
    const seen = merged.get(key);
    if (seen) {
      if (ref.optimizes && !seen.optimizes.includes(ref.optimizes))
        seen.optimizes.push(ref.optimizes);
      continue;
    }
    const v = ref.excluded ? null : vInfPair(depDay, depDay + tofDays, body);
    const ours = v && { c3: v.dep * v.dep, 'vinf-dep': v.dep, 'vinf-arr': v.arr };
    const compared: Compared[] = [];
    if (ours)
      for (const quantity of QUANTITIES[ref.kind]) {
        const t = theirs(ref, quantity);
        if (t === undefined) continue;
        compared.push({
          quantity,
          theirs: t,
          ours: ours[quantity],
          deltaPct: (ours[quantity] / t - 1) * 100,
        });
      }
    merged.set(key, {
      key,
      ref,
      optimizes: ref.optimizes ? [ref.optimizes] : [],
      depDay,
      tofDays,
      onChart,
      compared,
    });
  }
  const typeRank = (r: PlanReference) => (r.ref.transferType === 'I' ? 1 : 0);
  const rows = [...merged.values()].sort(
    (a, b) =>
      a.ref.window.localeCompare(b.ref.window) || typeRank(a) - typeRank(b) || a.depDay - b.depDay,
  );
  const groups: PlanReferenceGroup[] = [];
  for (const id of ['handbook', 'tool', 'flown'] as const) {
    const inGroup = rows.filter((r) => GROUP[r.ref.kind] === id);
    if (inGroup.length === 0) continue;
    groups.push({ id, source: inGroup[0].ref.source, rows: inGroup, offChart: offChart[id] ?? 0 });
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

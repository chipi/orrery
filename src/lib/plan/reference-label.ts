import * as m from '$lib/paraglide/messages';
import type { PlanReference } from './references';

/** A reference row's name: "2026 · Type II · lowest C3", or the mission for a flown row. */
export function referenceRowLabel(r: PlanReference): string {
  if (r.ref.kind === 'flown')
    return r.ref.loops && r.ref.transferType
      ? m.plan_refs_mission_type({ mission: r.ref.mission ?? '', type: r.ref.transferType })
      : (r.ref.mission ?? '');
  const base = r.ref.transferType
    ? m.plan_refs_row_label({ window: r.ref.window, type: r.ref.transferType })
    : r.ref.window;
  const what =
    r.optimizes.length === 2
      ? m.plan_refs_lowest_both()
      : r.optimizes[0] === 'c3'
        ? m.plan_refs_lowest_c3()
        : m.plan_refs_lowest_vinf();
  return `${base} · ${what}`;
}

/** The same, led by whose number it is (names are never translated): the chart callout, the
 *  exact-dates banner. */
export function referenceTitle(r: PlanReference): string {
  const src =
    r.ref.kind === 'published-optimum'
      ? 'NASA'
      : r.ref.kind === 'tool-optimum' || r.ref.loops
        ? 'JPL'
        : 'ULA';
  return `${src} · ${referenceRowLabel(r)}`;
}

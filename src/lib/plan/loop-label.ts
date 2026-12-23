/**
 * A loop family in words (RFC-045): "1 loop · lower orbit". The chart title, the landscape select,
 * the References tab and /fly's TRAJECTORY row say it the same way.
 */
import * as m from '$lib/paraglide/messages';
import type { LoopFamily } from '$lib/physics/transfer/loops';

export function familyLabel(f: LoopFamily): string {
  if (f.loops === 0) return m.plan_loops_none();
  if (f.loops === 1)
    return f.branch === 'higher' ? m.plan_loops_one_higher() : m.plan_loops_one_lower();
  return f.branch === 'higher' ? m.plan_loops_two_higher() : m.plan_loops_two_lower();
}

/** The 180° line's two labels on a chart of `loops` loops: Type I/II, III/IV, V/VI. */
export function typeLabels(loops: number): [under: string, over: string] {
  if (loops === 1) return [m.plan_type_iii(), m.plan_type_iv()];
  if (loops === 2) return [m.plan_type_v(), m.plan_type_vi()];
  return [m.plan_type_i(), m.plan_type_ii()];
}

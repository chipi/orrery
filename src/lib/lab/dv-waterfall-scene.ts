/**
 * Geometry of the delta-v waterfall, as data (no DOM): one floating bar per segment, each starting
 * where the running total of its own kind ended, so the "needed" bars climb to the total
 * requirement and the "available" bars to the total capacity. The gap between the two tops is the
 * margin (or the shortfall). A reference ledger (a flown mission's burns) floats the same way in
 * its own columns, on the same scale.
 */

export interface WaterfallSegment {
  labelKey: string;
  dv: number;
  kind: 'gain' | 'cost';
}

export interface WaterfallBar {
  labelKey: string;
  kind: 'gain' | 'cost' | 'ref';
  /** Bottom and top of the bar in the figure's units (km/s or m/s). */
  from: number;
  to: number;
}

export interface WaterfallScene {
  bars: WaterfallBar[];
  /** Top of the gain stack and of the cost stack. */
  available: number;
  needed: number;
  /** available − needed: below zero is a shortfall. */
  margin: number;
  /** Some segment is a gain: a budget against costs. Without one the figure is a sum of burns
   *  (a mission's or an ascent's), with no margin to draw. */
  budget: boolean;
  /** Bars of the reference ledger, after the learner's bars. */
  refBars: WaterfallBar[];
  refTotal: number;
  /** A round axis top that holds every bar and both totals. */
  axisMax: number;
}

export function waterfallScene(
  segments: WaterfallSegment[],
  ledger: { labelKey: string; dv: number }[] = [],
): WaterfallScene {
  let gain = 0;
  let cost = 0;
  const bars: WaterfallBar[] = segments.map((s) => {
    const dv = Math.max(0, s.dv);
    if (s.kind === 'gain') {
      gain += dv;
      return { labelKey: s.labelKey, kind: 'gain', from: gain - dv, to: gain };
    }
    cost += dv;
    return { labelKey: s.labelKey, kind: 'cost', from: cost - dv, to: cost };
  });
  let ref = 0;
  const refBars: WaterfallBar[] = ledger.map((l) => {
    ref += Math.max(0, l.dv);
    return { labelKey: l.labelKey, kind: 'ref', from: ref - Math.max(0, l.dv), to: ref };
  });
  const top = Math.max(gain, cost, ref, 1e-9);
  return {
    bars,
    available: gain,
    needed: cost,
    margin: gain - cost,
    budget: segments.some((s) => s.kind === 'gain'),
    refBars,
    refTotal: ref,
    axisMax: niceCeil(top * 1.08),
  };
}

/** The next round number (1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × 10ⁿ) at or above v: an axis top
 * that wastes at most a fifth of the height. */
export function niceCeil(v: number): number {
  if (!(v > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10])
    if (m * mag >= v - 1e-12) return m * mag;
  return 10 * mag;
}

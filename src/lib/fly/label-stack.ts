/**
 * Labels drawn under points on the screen that land on each other step down a line instead of
 * overprinting. Used by /fly's milestone labels and its flight-phase labels (Pioneer 10's
 * separation and cruise sit at the same spot near Earth at the film's end, 0.9.17).
 */
export interface StackPoint {
  x: number;
  y: number;
  onScreen: boolean;
}

/**
 * The vertical offset of each label from its point, in order: `gap` below the point, and one
 * `line` lower for each earlier label it would overlap (within `reach` px across, less than a
 * line apart). An off-screen point gets 0 and does not take a place.
 */
export function stackLabelOffsets(
  points: readonly StackPoint[],
  opts: { gap: number; line: number; reach: number },
): number[] {
  const placed: { x: number; y: number }[] = [];
  return points.map((p) => {
    if (!p.onScreen) return 0;
    let y = p.y + opts.gap;
    while (placed.some((q) => Math.abs(q.x - p.x) < opts.reach && Math.abs(q.y - y) < opts.line))
      y += opts.line;
    placed.push({ x: p.x, y });
    return y - p.y;
  });
}

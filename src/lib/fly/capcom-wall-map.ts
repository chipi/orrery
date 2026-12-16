import { drawPlanView, type Plan2dInput, type Plan2dState } from '$lib/fly/fly-2d-draw';
import { drawLocalMap, type LocalMapKind } from '$lib/fly/capcom-map';
import type { WallRow } from '$lib/fly/capcom';
import type { TrajectoryType } from '$lib/fly/trajectory-type';

/** What the page hands the wall's map: the plan view's inputs, the flight's kind and its clocks. */
export interface WallMapInput extends Omit<Plan2dInput, 'nowMs' | 'marks' | 'compact'> {
  kind: TrajectoryType;
  /** The wall's MET (days). */
  metDays: number;
  /** The last MET the film reaches. */
  filmDays: number;
  /** MET days to sim days: the arc's span over the mission's (1 for a Moon flight). */
  simDaysPerMetDay: number;
}

const LOCAL: ReadonlySet<TrajectoryType> = new Set([
  'earth-orbit',
  'suborbital',
  'l1-transfer',
  'l2-transfer',
]);

/** Plan2d-style flights get the plan view with numbered marks; the rest their local drawing.
 *  Returns the marks drawn, "1,2,5–6" (`data-marks` on the canvas). */
export function drawWallMap(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: WallMapInput,
  rows: readonly WallRow[],
  state: Plan2dState,
): string {
  if (LOCAL.has(input.kind)) {
    return drawLocalMap(ctx, W, H, {
      kind: input.kind as LocalMapKind,
      metDays: input.metDays,
      filmDays: input.filmDays,
      marks: rows.map((r) => ({ n: r.n, state: r.state, metDays: r.event.met })),
    }).marks2d;
  }
  const { kind: _k, metDays: _m, filmDays: _f, simDaysPerMetDay, ...plan } = input;
  const drawn = drawPlanView(
    ctx,
    W,
    H,
    {
      ...plan,
      nowMs: performance.now(),
      compact: true,
      marks: rows.map((r) => ({
        n: r.n,
        state: r.state,
        simDay: plan.arcTimeline.dep_day + r.event.met * simDaysPerMetDay,
      })),
    },
    state,
  );
  return drawn.dataset.marks2d ?? '';
}

/** The Lab map that teaches this kind of flight, or null. */
export function labGoalFor(kind: TrajectoryType, dest: string | undefined): string | null {
  switch (kind) {
    case 'suborbital':
    case 'earth-orbit':
      return 'reach-orbit';
    case 'cislunar-free-return':
      return 'apollo-round-trip';
    case 'cislunar':
      return 'reach-the-moon';
    case 'helio-flyby':
      return 'leave-the-solar-system';
    case 'helio-hohmann':
    case 'helio-free-return':
      return dest?.toLowerCase() === 'mars' ? 'get-to-mars' : 'plan-a-mission';
    default:
      return null;
  }
}

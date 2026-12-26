export {
  PLAN_DESTINATION_GROUPS,
  PLAN_DESTINATION_IDS,
  type PlanDestinationGroup,
} from '$lib/physics/transfer/lambert-grid.constants';
import { PLAN_DESTINATION_IDS } from '$lib/physics/transfer/lambert-grid.constants';

/** Whether /plan can plot a mission to this body (`?dest=<id>`). */
export function isPlanDestination(id: string): boolean {
  return (PLAN_DESTINATION_IDS as string[]).includes(id);
}

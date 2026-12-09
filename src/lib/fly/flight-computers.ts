/**
 * The flight computers /fly can name: which one is flying a sample, where its theory is in
 * /science, which Lab goal flies it on its own, and which kernel module it is. One table, read by
 * the "who's flying" tag (`FlightComputerTag.svelte`), so the tag, the links and the kernel cannot
 * drift apart. The kernel says which law flew each sample (`guidanceMode`, systems/); this maps
 * those laws onto the computers a reader meets.
 */
import type { AscentGuidanceMode } from '$lib/physics/systems/ascent-guidance';
import type { DescentGuidanceMode } from '$lib/physics/descent/descent-physics';
import type { ScienceTabId } from '$types/science';

export type FlightComputerId =
  | 'pitch-table'
  | 'closed-loop'
  | 'peg'
  | 'entry-lift-up'
  | 'entry-range'
  // the Apollo CMC's programs past the initial roll (ADR-104)
  | 'cmc-constant-drag'
  | 'cmc-upcontrol'
  | 'cmc-kepler'
  | 'cmc-final'
  | 'landing-throttle'
  // the contrast: a sample capsule falling home with nothing on board to steer it
  | 'ballistic';

export interface FlightComputer {
  id: FlightComputerId;
  science: { tab: ScienceTabId; section: string };
  /** The Lab goal that flies this computer on its own (`/lab?goal=`). */
  labGoal: string;
  /** The kernel module that is this computer. */
  module: string;
}

export const FLIGHT_COMPUTERS: Record<FlightComputerId, FlightComputer> = {
  'pitch-table': {
    id: 'pitch-table',
    science: { tab: 'mission-phases', section: 'gravity-turn' },
    labGoal: 'flying-computer',
    module: 'systems/ascent-guidance',
  },
  'closed-loop': {
    id: 'closed-loop',
    science: { tab: 'mission-phases', section: 'ascent-guidance' },
    labGoal: 'flying-computer',
    module: 'systems/ascent-guidance',
  },
  peg: {
    id: 'peg',
    science: { tab: 'mission-phases', section: 'ascent-guidance' },
    labGoal: 'flying-computer',
    module: 'systems/peg',
  },
  'entry-lift-up': {
    id: 'entry-lift-up',
    science: { tab: 'mission-phases', section: 'lifting-entry' },
    labGoal: 'entry-computer',
    // the lunar returns' initial roll: since ADR-104 the CMC's INITROLL flies it
    module: 'systems/apollo-entry-guidance',
  },
  'entry-range': {
    id: 'entry-range',
    science: { tab: 'mission-phases', section: 'entry-footprint' },
    labGoal: 'entry-computer',
    module: 'systems/entry-guidance',
  },
  'cmc-constant-drag': {
    id: 'cmc-constant-drag',
    science: { tab: 'mission-phases', section: 'lifting-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'cmc-upcontrol': {
    id: 'cmc-upcontrol',
    science: { tab: 'mission-phases', section: 'lifting-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'cmc-kepler': {
    id: 'cmc-kepler',
    science: { tab: 'mission-phases', section: 'lifting-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'cmc-final': {
    id: 'cmc-final',
    science: { tab: 'mission-phases', section: 'lifting-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'landing-throttle': {
    id: 'landing-throttle',
    science: { tab: 'mission-phases', section: 'propulsive-landing' },
    labGoal: 'landing-computer',
    module: 'systems/powered-descent',
  },
  ballistic: {
    id: 'ballistic',
    science: { tab: 'mission-phases', section: 'ballistic-coefficient' },
    // the entry corridor: ballistic is the knife-edge that lift widens
    labGoal: 'entry-computer',
    module: 'descent/descent-physics',
  },
};

const ASCENT: Record<AscentGuidanceMode, FlightComputerId> = {
  table: 'pitch-table',
  'closed-loop': 'closed-loop',
  // steering the lower stage's burnout geometry, the apogee raise and the circularising burn are
  // the same closed-loop insertion computer
  'lofted-boost': 'closed-loop',
  'apogee-raise': 'closed-loop',
  'insertion-burn': 'closed-loop',
  'meco-target': 'peg',
  peg: 'peg',
  'peg-coast': 'peg',
};

const DESCENT: Record<DescentGuidanceMode, FlightComputerId> = {
  'lift-up': 'entry-lift-up',
  range: 'entry-range',
  'constant-drag': 'cmc-constant-drag',
  upcontrol: 'cmc-upcontrol',
  kepler: 'cmc-kepler',
  final: 'cmc-final',
  throttle: 'landing-throttle',
};

/**
 * The computer flying an ascent sample: none on the pad or once the vehicle's stages are spent
 * (`stageIndex` −1, past SECO).
 */
export function ascentComputer(s: {
  guidanceMode?: AscentGuidanceMode;
  stageIndex: number;
}): FlightComputer | null {
  if (s.guidanceMode === undefined || s.stageIndex < 0) return null;
  return FLIGHT_COMPUTERS[ASCENT[s.guidanceMode]];
}

/** The computer flying a descent sample: none on an unguided entry, under a parachute or coasting. */
export function descentComputer(s: { guidanceMode?: DescentGuidanceMode }): FlightComputer | null {
  return s.guidanceMode === undefined ? null : FLIGHT_COMPUTERS[DESCENT[s.guidanceMode]];
}

/**
 * The uncrewed sample returns' Earth entries (their `<missionId>-return` profiles) name the
 * computer that is not there: a passive capsule with no lift flies none.
 */
export function ballisticReturn(profile: { siteId: string; liftToDragRatio?: number }): boolean {
  return profile.siteId.endsWith('-return') && !profile.liftToDragRatio;
}

/** The computer to name for a descent sample: the one flying it, or "none" on a ballistic return. */
export function descentComputerFor(
  s: { guidanceMode?: DescentGuidanceMode },
  profile: { siteId: string; liftToDragRatio?: number },
): FlightComputer | null {
  return descentComputer(s) ?? (ballisticReturn(profile) ? FLIGHT_COMPUTERS.ballistic : null);
}

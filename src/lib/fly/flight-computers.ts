/**
 * The flight computers /fly can name: which one is flying a sample, where its theory is in
 * /science, which Lab goal flies it on its own, and which kernel module it is. One table, read by
 * the "who's flying" tag (`FlightComputerTag.svelte`), so the tag, the links and the kernel cannot
 * drift apart. The kernel says which law flew each sample (`guidanceMode`, systems/); this maps
 * those laws onto the computers a reader meets.
 */
import type { AscentGuidanceMode } from '$lib/physics/systems/ascent-guidance';
import type { DescentGuidanceMode, EDLPhaseKind } from '$lib/physics/descent/descent-physics';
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
  // the same programs on a modern skip entry, under the names Orion's PredGuid and Chang'e give
  // their phases (ADR-105): the guidance flown is the CMC port's
  | 'orion-initial-roll'
  | 'orion-energy-management'
  | 'orion-up-control'
  | 'orion-ballistic'
  | 'orion-final'
  | 'change-first-entry'
  | 'change-coast'
  | 'change-second-entry'
  | 'landing-throttle'
  // a predictor-corrector flying its baked bank schedule (RFC-047)
  | 'predictor'
  // the contrast: a sample capsule falling home with nothing on board to steer it
  | 'ballistic'
  // under a canopy nothing steers: named so the HUD does not go quiet (D, 2026-12-10)
  | 'parachutes';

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
  'orion-initial-roll': {
    id: 'orion-initial-roll',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'orion-energy-management': {
    id: 'orion-energy-management',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'orion-up-control': {
    id: 'orion-up-control',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    // PredGuid's numeric predictor flies up control and the coast (AAS 24-174, ADR-113)
    module: 'systems/entry-predictor',
  },
  'orion-ballistic': {
    id: 'orion-ballistic',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    // PredGuid's numeric predictor flies up control and the coast (AAS 24-174, ADR-113)
    module: 'systems/entry-predictor',
  },
  'orion-final': {
    id: 'orion-final',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'change-first-entry': {
    id: 'change-first-entry',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'change-coast': {
    id: 'change-coast',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  'change-second-entry': {
    id: 'change-second-entry',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/apollo-entry-guidance',
  },
  predictor: {
    id: 'predictor',
    science: { tab: 'mission-phases', section: 'skip-entry' },
    labGoal: 'entry-computer',
    module: 'systems/entry-predictor',
  },
  'landing-throttle': {
    id: 'landing-throttle',
    science: { tab: 'mission-phases', section: 'propulsive-landing' },
    labGoal: 'landing-computer',
    module: 'systems/powered-descent',
  },
  parachutes: {
    id: 'parachutes',
    science: { tab: 'mission-phases', section: 'terminal-velocity' },
    labGoal: 'entry-computer',
    module: 'descent/descent-physics',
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
  predict: 'predictor',
  'predict-coast': 'predictor',
  'predict-final': 'predictor',
};

/**
 * The computer flying an ascent sample: none on the pad or once the vehicle's stages are spent
 * (`stageIndex` −1, past SECO).
 */
export function ascentComputer(s: {
  guidanceMode?: AscentGuidanceMode;
  stageIndex: number;
  thrustN?: number;
}): FlightComputer | null {
  if (s.guidanceMode === undefined || s.stageIndex < 0) return null;
  // a coast between burns: nothing steers, whatever mode the kernel last held — except PEG's own
  // coast, where it holds attitude and times the relight (ascent-guidance.ts)
  if (s.thrustN !== undefined && s.thrustN <= 0 && s.guidanceMode !== 'peg-coast') return null;
  return FLIGHT_COMPUTERS[ASCENT[s.guidanceMode]];
}

// Orion's PredGuid phases (AAS 24-174) and Chang'e's skip phases. Orion flies PredGuid: the CMC's
// programs with a numeric predictor in up control and the coast (ADR-113); the modes are the
// CMC's names, baked with each command. A mode with no entry here keeps its Apollo name.
const SKIP_NAMES: Record<
  'orion' | 'change',
  Partial<Record<DescentGuidanceMode, FlightComputerId>>
> = {
  orion: {
    'lift-up': 'orion-initial-roll',
    'constant-drag': 'orion-energy-management',
    upcontrol: 'orion-up-control',
    kepler: 'orion-ballistic',
    final: 'orion-final',
  },
  change: {
    'lift-up': 'change-first-entry',
    'constant-drag': 'change-first-entry',
    upcontrol: 'change-first-entry',
    kepler: 'change-coast',
    final: 'change-second-entry',
    // the predictor-corrector (RFC-047) under the same phase names
    predict: 'change-first-entry',
    'predict-coast': 'change-coast',
    'predict-final': 'change-second-entry',
  },
};

/** The computer flying a descent sample: none on an unguided entry, under a parachute or coasting. */
export function descentComputer(
  s: { guidanceMode?: DescentGuidanceMode; thrustN?: number },
  names?: 'orion' | 'change',
): FlightComputer | null {
  if (s.guidanceMode === undefined) return null;
  // the engine off (Hakuto-R out of propellant, falling): no throttle is being set
  if (s.guidanceMode === 'throttle' && s.thrustN !== undefined && s.thrustN <= 0) return null;
  return FLIGHT_COMPUTERS[(names && SKIP_NAMES[names][s.guidanceMode]) ?? DESCENT[s.guidanceMode]];
}

/**
 * The uncrewed sample returns' Earth entries (their `<missionId>-return` profiles) name the
 * computer that is not there: a passive capsule with no lift flies none. A lifting return (Artemis
 * I, Chang'e 5 and 6) is guided and names its computer.
 */
export function ballisticReturn(profile: { siteId: string; liftToDragRatio?: number }): boolean {
  return profile.siteId.endsWith('-return') && !profile.liftToDragRatio;
}

/** The computer to name for a descent sample: the one flying it, or "none" on a ballistic return. */
export function descentComputerFor(
  s: { guidanceMode?: DescentGuidanceMode; phaseKind?: EDLPhaseKind; thrustN?: number },
  profile: { siteId: string; liftToDragRatio?: number; entryComputerNames?: 'orion' | 'change' },
): FlightComputer | null {
  return (
    descentComputer(s, profile.entryComputerNames) ??
    (s.phaseKind === 'parachute' ? FLIGHT_COMPUTERS.parachutes : null) ??
    (ballisticReturn(profile) ? FLIGHT_COMPUTERS.ballistic : null)
  );
}

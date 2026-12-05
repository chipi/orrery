/**
 * Parts a launch loses that the ascent physics does not model: the beat for the flight plan and
 * the time the launcher model drops the part. Kept free of three.js so the HUD can read it.
 */
export interface ShedEvent {
  /** The flight-plan code (hud-labels.ts). */
  label: string;
  /** Seconds after liftoff. */
  t: number;
}

export const SHED_EVENTS: Readonly<Record<string, readonly ShedEvent[]>> = {
  // Skylab 1: "At approximately 63 seconds into the flight ... an anomaly occurred which resulted
  // in the complete loss of the meteoroid shield around the orbital workshop" (NASA Investigation
  // Board, NTRS 19930015503).
  'saturn-v-skylab': [{ label: 'SHIELD LOST', t: 63 }],
};

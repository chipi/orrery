/** The orbit / trajectory regime the /fly identity HUD names. */
export type TrajectoryType =
  | 'suborbital'
  | 'earth-orbit'
  | 'l2-transfer'
  | 'l1-transfer'
  | 'cislunar-free-return'
  | 'cislunar'
  | 'helio-flyby'
  | 'helio-free-return'
  | 'helio-hohmann'
  | 'helio-transfer'
  | 'helio-orbit';

/** Where a flight is a pass by default (Pioneer, Voyager, New Horizons): the outer planets and
 *  Pluto. Not the gas giants' "no surface" list (mission-dv.ts): Pluto has a surface. */
const HELIO_FLYBY_DESTINATIONS = new Set(['jupiter', 'saturn', 'uranus', 'neptune', 'pluto']);

/**
 * Earth-orbit flights (Vostok, Shenzhou, the Shuttle) fly in the Earth-centred scene too, but
 * never leave Earth orbit: they are not a cislunar transfer (plan A10). An Earth flight with no
 * coast entry (Sputnik 1, STS-107) is still one. Derived, not stored in the mission JSON, so
 * legacy mission files need no backfill.
 */
export function trajectoryType(o: {
  earthCoast: { suborbital?: boolean } | null;
  dest: string | undefined;
  isMoonMission: boolean;
  isFreeReturn: boolean;
  activeDestination: string;
  /** The flight's arrival act stops there: a capture, a moon's orbit, an entry (Juno, Cassini,
   *  Galileo, a /plan ORBIT or LANDING; RFC-044). Not a flyby act. */
  arrives?: boolean;
  /** A /plan flight that loops the Sun first (RFC-045): a transfer, not a Hohmann. */
  loops?: number;
}): TrajectoryType {
  if (o.earthCoast?.suborbital) return 'suborbital';
  // Checked before Earth orbit: the L2 flight rides the Earth-orbit coast act to its own view.
  if (o.dest?.toUpperCase() === 'L2') return 'l2-transfer';
  if (o.dest?.toUpperCase() === 'L1') return 'l1-transfer';
  if (o.earthCoast || o.dest?.toUpperCase() === 'EARTH') return 'earth-orbit';
  if (o.isMoonMission) return o.isFreeReturn ? 'cislunar-free-return' : 'cislunar';
  if (HELIO_FLYBY_DESTINATIONS.has(o.activeDestination) && !o.arrives) return 'helio-flyby';
  // A Sun mission flies its own orbit round the Sun (Parker, Solar Orbiter, the Roadster), not a
  // transfer to a planet.
  if (o.dest?.toUpperCase() === 'SUN') return 'helio-orbit';
  if (o.loops) return 'helio-transfer';
  return o.isFreeReturn ? 'helio-free-return' : 'helio-hohmann';
}

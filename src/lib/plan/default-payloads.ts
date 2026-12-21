/**
 * The payload /plan's rocket check starts from: a real mission's launch mass for each destination
 * and type (RFC-044 round 2, decisions 2 and 7). The mass is the mission file's own
 * `flight.launch.mass_at_tli_kg`, with its source, so there is one copy of each number.
 *
 * Orbit takes an orbiter, Landing a lander, Flyby a craft that flew by. Where none of that kind went,
 * the destination's mission stands in and says what it was (`as`): an orbiter's mass for a flyby, a
 * craft that only flew by (New Horizons at Pluto). No mission at all (Uranus, Neptune, the moons
 * without one of their own): no default, the reader types a mass. `secondary`: the figure comes from
 * the repo's text, its primary document not read.
 */
import type { MissionType } from '$types/porkchop-grid';
import type { PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';

export interface DefaultPayload {
  /** The mission whose launch mass is the default: static/data/missions/<dest>/<id>.json. */
  missionDest: string;
  missionId: string;
  /** What the mission was, when it is not the type chosen. */
  as?: 'orbiter' | 'flyby' | 'lander' | 'stack';
  secondary?: true;
}

type Row = Partial<Record<MissionType, DefaultPayload>>;
const m = (missionDest: string, missionId: string, extra: Partial<DefaultPayload> = {}) => ({
  missionDest,
  missionId,
  ...extra,
});

const TABLE: Partial<Record<PlanDestinationId, Row>> = {
  mercury: {
    ORBIT: m('mercury', 'messenger'),
    FLYBY: m('mercury', 'messenger', { as: 'orbiter' }),
  },
  venus: {
    ORBIT: m('venus', 'akatsuki'),
    FLYBY: m('venus', 'mariner2'),
  },
  mars: {
    ORBIT: m('mars', 'mro'),
    LANDING: m('mars', 'curiosity'),
    FLYBY: m('mars', 'mariner4'),
  },
  jupiter: {
    ORBIT: m('jupiter', 'juno'),
    FLYBY: m('jupiter', 'juno', { as: 'orbiter' }),
  },
  saturn: {
    ORBIT: m('saturn', 'cassini', { secondary: true }),
    FLYBY: m('saturn', 'cassini', { as: 'orbiter', secondary: true }),
  },
  pluto: {
    ORBIT: m('pluto', 'new-horizons', { as: 'flyby' }),
    LANDING: m('pluto', 'new-horizons', { as: 'flyby' }),
    FLYBY: m('pluto', 'new-horizons'),
  },
  ceres: {
    ORBIT: m('ceres', 'dawn'),
    LANDING: m('ceres', 'dawn', { as: 'orbiter' }),
    FLYBY: m('ceres', 'dawn', { as: 'orbiter' }),
  },
  vesta: {
    ORBIT: m('ceres', 'dawn'),
    LANDING: m('ceres', 'dawn', { as: 'orbiter' }),
    FLYBY: m('ceres', 'dawn', { as: 'orbiter' }),
  },
  psyche: {
    ORBIT: m('psyche', 'psyche-mission'),
    LANDING: m('psyche', 'psyche-mission', { as: 'orbiter' }),
    FLYBY: m('psyche', 'psyche-mission', { as: 'orbiter' }),
  },
  bennu: {
    ORBIT: m('bennu', 'osiris-rex'),
    LANDING: m('bennu', 'osiris-rex', { as: 'orbiter' }),
    FLYBY: m('bennu', 'osiris-rex', { as: 'orbiter' }),
  },
  moon: {
    ORBIT: m('moon', 'lro'),
    LANDING: m('moon', 'chandrayaan3'),
    FLYBY: m('moon', 'lro', { as: 'orbiter' }),
  },
  phobos: {
    ORBIT: m('mars', 'mmx'),
    LANDING: m('mars', 'mmx'),
    FLYBY: m('mars', 'mmx', { as: 'orbiter' }),
  },
  // MMX orbits near Phobos and lands on it; it only flies by Deimos.
  deimos: {
    ORBIT: m('mars', 'mmx', { as: 'flyby' }),
    LANDING: m('mars', 'mmx', { as: 'flyby' }),
    FLYBY: m('mars', 'mmx'),
  },
  // Europa Clipper orbits Jupiter and flies by Europa.
  europa: {
    ORBIT: m('jupiter', 'europa-clipper', { as: 'flyby' }),
    LANDING: m('jupiter', 'europa-clipper', { as: 'flyby' }),
    FLYBY: m('jupiter', 'europa-clipper'),
  },
  ganymede: {
    ORBIT: m('jupiter', 'juice', { secondary: true }),
    LANDING: m('jupiter', 'juice', { as: 'orbiter', secondary: true }),
    FLYBY: m('jupiter', 'juice', { secondary: true }),
  },
  // Cassini flew by Titan; Huygens, launched with it, landed.
  titan: {
    ORBIT: m('saturn', 'cassini', { as: 'flyby', secondary: true }),
    // The whole Cassini-Huygens stack at launch, said so: not a lander's mass (Huygens ~320 kg).
    LANDING: m('saturn', 'cassini', { as: 'stack', secondary: true }),
    FLYBY: m('saturn', 'cassini', { secondary: true }),
  },
};

/** The default payload for a destination and type, or null: the reader types a mass. */
export function defaultPayload(dest: PlanDestinationId, type: MissionType): DefaultPayload | null {
  return TABLE[dest]?.[type] ?? null;
}

/** Every (destination, type) with a default, for the data test. */
export function allDefaultPayloads(): [PlanDestinationId, MissionType, DefaultPayload][] {
  return Object.entries(TABLE).flatMap(([dest, row]) =>
    Object.entries(row ?? {}).map(
      ([type, p]) => [dest as PlanDestinationId, type as MissionType, p as DefaultPayload] as const,
    ),
  ) as [PlanDestinationId, MissionType, DefaultPayload][];
}

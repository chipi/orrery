/**
 * RFC-044 step 5: the mission formula and the rocket check as Lab cards (and so MCP tools).
 *
 * - `mission-dv`: what a mission burns after a 200 km Earth parking orbit, for any /plan
 *   destination and type on given dates: the kernel's `missionDv`, the same numbers /plan's cells
 *   and readout show.
 * - `rocket-lift`: what a rocket sends to a launch energy C3, from its published escape
 *   performance (`ascent/escape-curves`, the curves /plan's rocket check and /fleet read), against
 *   a payload.
 */
import type { FormulaDef, FormulaResult } from '../spec';
import { hasHorizonsOrbit, horizonsOrbitsLoaded } from '../ephemeris/horizons-orbits';
import {
  DESTINATIONS,
  PLAN_DESTINATION_IDS,
  isMoonMissionDest,
  type DestinationId,
  type PlanDestinationId,
} from '../transfer/lambert-grid.constants';
import { MISSION_KINDS, missionDv, type MissionKind } from '../transfer/mission-dv';
import { ESCAPE_CURVES, canLift, liftAt } from '../ascent/escape-curves';

/** Every destination /plan bakes a chart for, in its order (the kernel's one list). */
export const MISSION_DEST_IDS: readonly PlanDestinationId[] = PLAN_DESTINATION_IDS;

/** Grid days count from 2026-01-01 (the porkchops' epoch). */
const GRID_EPOCH_MS = Date.UTC(2026, 0, 1);
const dayOf = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - GRID_EPOCH_MS) / 86_400_000;

/** Pluto and the small bodies need the JPL Horizons orbits loaded first. */
function needsOrbits(dest: string): boolean {
  if (dest === 'moon' || isMoonMissionDest(dest as PlanDestinationId)) return false;
  const planets = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  return dest in DESTINATIONS && !planets.includes(dest);
}

export const missionDvFormula: FormulaDef<{
  destination: string;
  type: string;
  departIso: string;
  tofDays: number;
}> = {
  id: 'mission-dv',
  titleKey: 'lab.f.missiondv.title',
  inWordsKey: 'lab.f.missiondv.in-words',
  toolNoteKey: 'lab.f.missiondv.tool-note',
  citationKey: 'propulsion/dv-budget',
  alsoScience: ['transfers/patched-conics', 'porkchop/what-is-a-porkchop'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Delta-v_budget', source: 'wikipedia' },
  domain: 'transfer',
  tier: 9,
  prereqs: ['porkchop'],
  latex:
    '\\Delta v = \\underbrace{\\sqrt{v_{\\infty}^2 + \\tfrac{2\\mu_\\oplus}{r_p}} - \\sqrt{\\tfrac{\\mu_\\oplus}{r_p}}}_{\\text{leave Earth}} + \\Delta v_{\\text{arrive}}',
  inputs: [
    {
      key: 'destination',
      labelKey: 'lab.f.missiondv.destination',
      units: '',
      kind: 'enum',
      default: 'mars',
      enumValues: MISSION_DEST_IDS.map((d) => ({ value: d, labelKey: `lab.body.${d}` })),
    },
    {
      key: 'type',
      labelKey: 'lab.f.missiondv.type',
      units: '',
      kind: 'enum',
      default: 'ORBIT',
      enumValues: MISSION_KINDS.map((k) => ({
        value: k,
        labelKey: `lab.f.missiondv.type-${k.toLowerCase()}`,
      })),
    },
    {
      key: 'departIso',
      labelKey: 'lab.f.missiondv.depart',
      units: '',
      kind: 'date',
      default: '2026-10-31',
    },
    {
      key: 'tofDays',
      labelKey: 'lab.f.missiondv.tof',
      units: 'day',
      kind: 'number',
      default: 292,
      min: 1,
      max: 22000,
    },
  ],
  outputs: [
    { key: 'departKms', labelKey: 'lab.f.missiondv.depart-burn', units: 'km/s' },
    { key: 'arriveKms', labelKey: 'lab.f.missiondv.arrive-burns', units: 'km/s' },
    { key: 'totalKms', labelKey: 'lab.f.missiondv.total', units: 'km/s' },
    { key: 'c3', labelKey: 'lab.f.missiondv.c3', units: 'km2/s2' },
  ],
  compute: ({ destination, type, departIso, tofDays }) => {
    const assumptions = ['lab.assume.patched-conic', 'lab.assume.impulsive-burn'];
    if (needsOrbits(destination) && !(horizonsOrbitsLoaded() && hasHorizonsOrbit(destination))) {
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.porkchop.err-orbits' },
        assumptions,
      } satisfies FormulaResult;
    }
    const kind = (MISSION_KINDS as readonly string[]).includes(type)
      ? (type as MissionKind)
      : 'ORBIT';
    const m = missionDv(destination as DestinationId, kind, dayOf(departIso), tofDays);
    if (!m.feasible) {
      const reasonKey =
        m.limit === 'entry-speed'
          ? 'lab.f.missiondv.err-entry'
          : m.burns.length === 0 &&
              kind === 'LANDING' &&
              ['jupiter', 'saturn', 'uranus', 'neptune'].includes(destination)
            ? 'lab.f.missiondv.err-no-surface'
            : 'lab.f.missiondv.err-none';
      return { values: {}, status: { ok: false, reasonKey }, assumptions } satisfies FormulaResult;
    }
    const depart = m.burns.find((b) => b.kind === 'departure')?.dv ?? 0;
    const values: FormulaResult['values'] = {
      departKms: { value: depart, units: 'km/s' },
      arriveKms: { value: m.total - depart, units: 'km/s' },
      totalKms: { value: m.total, units: 'km/s' },
    };
    // Every mission here has a C3 (Earth→Moon's is negative: still bound to Earth).
    values.c3 = { value: m.c3 ?? 0, units: 'km2/s2' };
    return {
      values,
      status: { ok: true },
      assumptions,
      figure: {
        kind: 'dv-waterfall',
        provenance: { fidelity: 'computed', module: 'transfer/mission-dv' },
        assumptions,
        segments: m.burns.map((b) => ({
          labelKey: `lab.f.missiondv.burn-${b.kind}`,
          dv: b.dv,
          kind: 'cost' as const,
        })),
      },
    } satisfies FormulaResult;
  },
};

export const rocketLift: FormulaDef<{ rocket: string; c3: number; massKg: number }> = {
  id: 'rocket-lift',
  titleKey: 'lab.f.rocketlift.title',
  titleFromInput: 'rocket',
  inWordsKey: 'lab.f.rocketlift.in-words',
  toolNoteKey: 'lab.f.rocketlift.tool-note',
  citationKey: 'propulsion/dv-budget',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Characteristic_energy', source: 'wikipedia' },
  domain: 'transfer',
  tier: 9,
  prereqs: ['mission-dv'],
  latex: 'm_{\\max}(C_3) \\geq m_{\\text{payload}}',
  inputs: [
    {
      key: 'rocket',
      labelKey: 'lab.f.rocketlift.rocket',
      units: '',
      kind: 'enum',
      default: 'falcon-heavy',
      enumValues: ESCAPE_CURVES.map((c) => ({
        value: c.key,
        labelKey: `lab.f.rocketlift.r-${c.key}`,
      })),
    },
    {
      key: 'c3',
      labelKey: 'lab.f.rocketlift.c3',
      units: 'km2/s2',
      kind: 'number',
      default: 9.15,
      min: -20,
      max: 120,
    },
    {
      key: 'massKg',
      labelKey: 'lab.f.rocketlift.mass',
      units: 'kg',
      kind: 'number',
      default: 2180,
      min: 1,
      max: 100000,
    },
  ],
  outputs: [
    { key: 'liftKg', labelKey: 'lab.f.rocketlift.lift', units: 'kg' },
    { key: 'marginKg', labelKey: 'lab.f.rocketlift.margin', units: 'kg' },
  ],
  compute: ({ rocket, c3, massKg }) => {
    const curve = ESCAPE_CURVES.find((c) => c.key === rocket) ?? ESCAPE_CURVES[0];
    const assumptions = ['lab.assume.published-curve'];
    const lift = liftAt(curve, c3);
    if (!lift) {
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.rocketlift.err-beyond' },
        assumptions,
      } satisfies FormulaResult;
    }
    const verdict = canLift(curve, c3, massKg);
    const values: FormulaResult['values'] = { liftKg: { value: lift.kg, units: 'kg' } };
    if (verdict === 'cannot') {
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.rocketlift.err-short' },
        assumptions,
      } satisfies FormulaResult;
    }
    if (verdict === 'unknown') {
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.rocketlift.err-unknown' },
        assumptions,
      } satisfies FormulaResult;
    }
    values.marginKg = { value: lift.kg - massKg, units: 'kg' };
    return { values, status: { ok: true }, assumptions } satisfies FormulaResult;
  },
};

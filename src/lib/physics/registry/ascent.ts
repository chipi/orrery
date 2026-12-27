/** Ascent formulas: ascent to orbit, ascent guidance, Δv to orbit. */
import type { FormulaDef, FormulaResult, Quantity } from '../spec';
import { circularVelocityKms } from '../mechanics/orbits';
import { locationModel } from '../util/location';
import { integrateAscent, circularSpeed } from '../ascent/ascent-physics';
import { buildGenericProfile } from '../ascent/launch-profile-registry';
import { GUIDANCE } from '../systems/ascent-guidance';
import { ORBIT_BODY_IDS } from './shared';
import { MU_EARTH_KM3_S2, R_EARTH_KM } from '../util/constants';
import { APOLLO11_ASCENT, REFERENCE_CASES, ascentPointSi } from '../reference-cases';

// Both ascents fly from Earth: the Kármán line on their altitude lanes, from the ledger (R33).
const KARMAN = {
  labelKey: REFERENCE_CASES.karmanLine.labelKey,
  altitudeKm: REFERENCE_CASES.karmanLine.values.altitude.value,
  source: REFERENCE_CASES.karmanLine.values.altitude.source,
};

// Atlas V 541's events on Mars 2020 (R8), beside the generic rocket's on the same T+ axis.
const ATLAS = REFERENCE_CASES.atlasV541.values;
const ATLAS_EVENTS = {
  labelKey: REFERENCE_CASES.atlasV541.labelKey,
  events: [
    { labelKey: 'lab.ev.liftoff', tS: ATLAS.liftoff.value },
    { labelKey: 'lab.ev.srb-jettison', tS: ATLAS.srbJettison.value },
    { labelKey: 'lab.ev.fairing-jettison', tS: ATLAS.fairingJettison.value },
    { labelKey: 'lab.ev.beco', tS: ATLAS.beco.value },
    { labelKey: 'lab.ev.staging', tS: ATLAS.centaurSeparation.value },
    { labelKey: 'lab.ev.mes1', tS: ATLAS.mes1.value },
    { labelKey: 'lab.ev.meco1', tS: ATLAS.meco1.value },
  ],
  source: ATLAS.liftoff.source,
};

const DEG_PER_RAD = 180 / Math.PI;

/**
 * Ascent to orbit (reach-orbit) — the missing step between "launch a rocket" and going
 * anywhere: actually PUT SOMETHING IN ORBIT. Runs the kernel's real gravity-turn ASCENT
 * INTEGRATOR (`integrateAscent`, the same one /fly and /plan fly), which accounts for the
 * three Δv losses a closed-form Tsiolkovsky can't: GRAVITY (thrust wasted fighting weight
 * on the climb), DRAG (the atmosphere), and STEERING (the cosine loss of pitching over).
 * Those losses are the whole reason orbit costs ~9.4 km/s when orbital speed is only 7.8 —
 * the "Δv tax" the Lab could never show before. The engine (a generic 2-stage medium-lift
 * stack) is fixed; the user manipulates the PAYLOAD and the TARGET ALTITUDE, and a heavy
 * enough payload FAILS to reach orbit — fail-honest, with the partial trajectory still drawn.
 */
export const ascentToOrbit: FormulaDef<{
  payloadKg: number;
  targetOrbitAltKm: number;
  guidance: string;
}> = {
  id: 'ascent-to-orbit',
  titleKey: 'lab.f.ascent.title',
  inWordsKey: 'lab.f.ascent.in-words',
  citationKey: 'mission-phases/gravity-turn',
  alsoScience: ['mission-phases/launch'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Gravity_turn', source: 'wikipedia' },
  domain: 'ascent',
  tier: 2,
  prereqs: ['tsiolkovsky', 'dv-to-orbit'],
  latex:
    '\\Delta v_{\\text{needed}} = v_{\\text{orbit}} + \\ell_{\\text{grav}} + \\ell_{\\text{drag}} + \\ell_{\\text{steer}}',
  inputs: [
    {
      key: 'payloadKg',
      labelKey: 'lab.f.ascent.payload',
      units: 'kg',
      kind: 'number',
      // The canonical threaded case (FB3): the SAME 100 kg craft runs through
      // every goal — smallsat-class, real (Electron flies lighter).
      default: 100,
      min: 100,
      max: 20000,
      step: 100,
    },
    {
      key: 'targetOrbitAltKm',
      labelKey: 'lab.f.ascent.altitude',
      units: 'km',
      kind: 'number',
      default: 200,
      min: 150,
      max: 500,
      step: 10,
    },
    {
      // Off: the pitch table flies the whole climb, a pre-planned program with no feedback.
      key: 'guidance',
      labelKey: 'lab.f.ascent.guidance',
      units: '',
      kind: 'enum',
      default: 'closed',
      enumValues: [
        { value: 'closed', labelKey: 'lab.f.ascent.guidance-on' },
        { value: 'open', labelKey: 'lab.f.ascent.guidance-off' },
      ],
    },
  ],
  outputs: [
    { key: 'gravityLossKms', labelKey: 'lab.f.ascent.gravity', units: 'km/s' },
    { key: 'dragLossKms', labelKey: 'lab.f.ascent.drag', units: 'km/s' },
    { key: 'steeringLossKms', labelKey: 'lab.f.ascent.steering', units: 'km/s' },
    { key: 'finalSpeedKms', labelKey: 'lab.f.ascent.finalspeed', units: 'km/s' },
  ],
  compute: ({ payloadKg, targetOrbitAltKm, guidance }) => {
    if (
      !Number.isFinite(payloadKg) ||
      !Number.isFinite(targetOrbitAltKm) ||
      payloadKg <= 0 ||
      targetOrbitAltKm <= 0
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.planar-ascent'],
      } satisfies FormulaResult;
    }
    const targetOrbitAltM = targetOrbitAltKm * 1000;
    const profile = { ...buildGenericProfile('ascent-demo'), payloadKg, targetOrbitAltM };
    const openLoop = guidance === 'open';
    const s = integrateAscent(profile, { openLoop });
    // the orbit the last state is on (two-body), so an unguided climb can be set against the target
    const end = s.states[s.states.length - 1];
    const rEnd = R_EARTH_KM + end.altKm;
    const vhEnd = Math.sqrt(Math.max(0, end.speedKms ** 2 - end.velUpKms ** 2));
    const energy = end.speedKms ** 2 / 2 - MU_EARTH_KM3_S2 / rEnd;
    const ecc = Math.sqrt(
      Math.max(0, 1 + (2 * energy * (rEnd * vhEnd) ** 2) / MU_EARTH_KM3_S2 ** 2),
    );
    const sma = -MU_EARTH_KM3_S2 / (2 * energy);
    const endOrbit =
      energy < 0
        ? { perigeeKm: sma * (1 - ecc) - R_EARTH_KM, apogeeKm: sma * (1 + ecc) - R_EARTH_KM }
        : undefined;
    const targetSpeedKms = circularSpeed(targetOrbitAltM) / 1000; // circularSpeed is m/s

    // Down-sample the trajectory (~535 states → ~110 points) for the figure.
    const step = Math.max(1, Math.round(s.states.length / 110));
    const points = s.states
      .filter((_, i) => i % step === 0 || i === s.states.length - 1)
      .map((st) => ({ x: st.downrangeKm, y: st.altKm, stage: st.stageIndex }));
    // Map each event to the trajectory position at its time.
    const evAt = (tt: number): { x: number; y: number } => {
      let best = s.states[0];
      for (const st of s.states) if (Math.abs(st.t - tt) < Math.abs(best.t - tt)) best = st;
      return { x: best.downrangeKm, y: best.altKm };
    };
    const events = s.events.map((e) => ({ type: e.type, ...evAt(e.t) }));
    // the same flight against time, for the strip chart (~180 samples)
    const stepT = Math.max(1, Math.round(s.states.length / 180));
    const states = s.states
      .filter((_, i) => i % stepT === 0 || i === s.states.length - 1)
      .map((st) => ({
        t: st.t,
        altKm: st.altKm,
        speedKms: st.speedKms,
        downrangeKm: st.downrangeKm,
        pitchDeg: st.pitchRad * DEG_PER_RAD,
        qKpa: st.qPa / 1000,
      }));

    const values: Record<string, Quantity> = {
      gravityLossKms: { value: s.losses.gravityKms, units: 'km/s' },
      dragLossKms: { value: s.losses.dragKms, units: 'km/s' },
      steeringLossKms: { value: s.losses.steeringKms, units: 'km/s' },
      finalSpeedKms: { value: s.finalSpeedKms, units: 'km/s' },
    };
    const figure = {
      kind: 'ascent-trajectory' as const,
      provenance: { fidelity: 'computed' as const, module: 'ascent/ascent-physics' },
      karman: KARMAN,
      flownEvents: ATLAS_EVENTS,
      assumptions: ['lab.assume.planar-ascent', 'lab.assume.us-std-atmosphere'],
      points,
      events,
      losses: {
        gravityKms: s.losses.gravityKms,
        dragKms: s.losses.dragKms,
        steeringKms: s.losses.steeringKms,
      },
      idealDvKms: s.idealDvKms,
      orbitAltKm: targetOrbitAltKm,
      reachedOrbit: s.reachedOrbit,
      finalSpeedKms: s.finalSpeedKms,
      targetSpeedKms,
      openLoop,
      endOrbit,
      states,
      eventTimes: s.events.map((e) => ({ type: e.type, t: e.t })),
      reference: {
        labelKey: REFERENCE_CASES.apollo11.labelKey,
        points: APOLLO11_ASCENT.map((p) => ({ labelKey: p.labelKey, ...ascentPointSi(p) })),
        sources: ['R4' as const],
      },
    };
    // Fail-honest when the stack can't make orbit — but still draw how far it got.
    if (!s.reachedOrbit) {
      return {
        values,
        status: {
          ok: false,
          reasonKey: openLoop ? 'lab.f.ascent.err-open-loop' : 'lab.f.ascent.err-no-orbit',
        },
        assumptions: ['lab.assume.planar-ascent', 'lab.assume.us-std-atmosphere'],
        figure,
      } satisfies FormulaResult;
    }
    return {
      values,
      status: { ok: true },
      assumptions: ['lab.assume.planar-ascent', 'lab.assume.us-std-atmosphere'],
      figure,
    } satisfies FormulaResult;
  },
};

/**
 * Ascent guidance (SYSTEMS — how a machine flies the physics) — the flight computer's job, made
 * visible. A rocket cannot be flown to orbit by hand: the timing is per-second and the insertion
 * boundary conditions (r=rT, vr=0, vh=circular) are exact. So it flies in two regimes, and this
 * lesson runs the REAL integrator (with a low-TWR upper stage that triggers PEG) and plots the
 * COMMANDED pitch γ over the whole burn:
 *   · OPEN-loop below ~55 km — a pre-planned aero-safe pitch table drives the gravity turn.
 *   · CLOSED-loop above — the guidance computer takes over. For a low-TWR upper stage that is
 *     Powered Explicit Guidance (`systems/peg`): each major cycle it re-solves a two-point
 *     boundary problem for a linear-tangent steering law `sin γ = A + B·t`, and the solution
 *     LOFTS the arc — commanding pitch BELOW the horizon (γ < 0) to trade altitude for speed, a
 *     command a human would never fly blind. Lower the upper-stage thrust and watch it loft harder.
 */
export const ascentGuidance: FormulaDef<{ upperThrustKN: number; targetOrbitAltKm: number }> = {
  id: 'ascent-guidance',
  titleKey: 'lab.f.guidance.title',
  inWordsKey: 'lab.f.guidance.in-words',
  citationKey: 'mission-phases/ascent-guidance',
  alsoScience: ['mission-phases/gravity-turn'],
  learnMore: {
    url: 'https://en.wikipedia.org/wiki/Guidance,_navigation,_and_control',
    source: 'wikipedia',
  },
  domain: 'ascent',
  tier: 3,
  prereqs: ['ascent-to-orbit'],
  latex: '\\sin\\gamma(t) = A + B\\,t \\quad\\text{(PEG linear-tangent steering)}',
  inputs: [
    {
      key: 'upperThrustKN',
      labelKey: 'lab.f.guidance.thrust', // in kN (carried in the label; no 'kN' Unit)
      units: '',
      kind: 'number',
      default: 210,
      min: 150,
      max: 320,
      step: 5,
    },
    {
      key: 'targetOrbitAltKm',
      labelKey: 'lab.f.guidance.altitude',
      units: 'km',
      kind: 'number',
      default: 200,
      min: 150,
      max: 400,
      step: 10,
    },
  ],
  outputs: [
    { key: 'loftPeakKm', labelKey: 'lab.f.guidance.loftpeak', units: 'km' },
    { key: 'handoffTimeS', labelKey: 'lab.f.guidance.handoff', units: 's' },
    { key: 'burnTimeS', labelKey: 'lab.f.guidance.burntime', units: 's' },
  ],
  compute: ({ upperThrustKN, targetOrbitAltKm }) => {
    if (
      !Number.isFinite(upperThrustKN) ||
      !Number.isFinite(targetOrbitAltKm) ||
      upperThrustKN <= 0 ||
      targetOrbitAltKm <= 0
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.planar-ascent'],
      } satisfies FormulaResult;
    }
    const base = buildGenericProfile('peg-demo');
    const profile = {
      ...base,
      loftBoost: true, // triggers the PEG controller for the final low-TWR stage
      targetOrbitAltM: targetOrbitAltKm * 1000,
      stages: [base.stages[0], { ...base.stages[1], thrustVacKN: upperThrustKN }],
    };
    const s = integrateAscent(profile);
    const HANDOFF_ALT_KM = GUIDANCE.handoverAltM / 1000; // the open→closed regime boundary
    const deg = (rad: number): number => (rad * 180) / Math.PI;
    const stepN = Math.max(1, Math.round(s.states.length / 140));
    const samples = s.states
      .filter((_, i) => i % stepN === 0 || i === s.states.length - 1)
      .map((st) => ({
        t: st.t,
        pitchDeg: deg(st.pitchRad),
        closedLoop: st.altKm > HANDOFF_ALT_KM,
        altKm: st.altKm,
        speedKms: st.speedKms,
      }));
    // Powered flight only: after cutoff the coast holds the last attitude, which is not a command
    // (the card's old "deepest pitch" read that held attitude at the default, 0.9.16).
    const poweredClosed = s.states.filter((st) => st.altKm > HANDOFF_ALT_KM && st.thrustN > 0);
    const minPitchDeg = poweredClosed.length
      ? Math.min(...poweredClosed.map((st) => deg(st.pitchRad)))
      : 90;
    // The loft: the highest point of the powered climb. Lower thrust lofts higher.
    const powered = s.states.filter((st) => st.thrustN > 0);
    const loftPeakKm = powered.length ? Math.max(...powered.map((st) => st.altKm)) : 0;
    const handoff = s.states.find((st) => st.altKm > HANDOFF_ALT_KM);
    const handoffTimeS = handoff ? handoff.t : s.totalDurationS;
    const nearest = (tt: number): (typeof s.states)[number] => {
      let best = s.states[0];
      for (const st of s.states) if (Math.abs(st.t - tt) < Math.abs(best.t - tt)) best = st;
      return best;
    };
    const events = s.events.map((e) => ({
      type: e.type,
      t: e.t,
      pitchDeg: deg(nearest(e.t).pitchRad),
    }));
    return {
      values: {
        loftPeakKm: { value: loftPeakKm, units: 'km' },
        handoffTimeS: { value: handoffTimeS, units: 's' },
        burnTimeS: { value: s.totalDurationS, units: 's' },
      },
      status: { ok: true },
      assumptions: [
        'lab.assume.planar-ascent',
        'lab.assume.us-std-atmosphere',
        'lab.assume.peg-linear-tangent',
      ],
      figure: {
        kind: 'guidance-timeline',
        provenance: { fidelity: 'computed', module: 'systems/peg' },
        assumptions: ['lab.assume.peg-linear-tangent'],
        samples,
        events,
        handoffTimeS,
        minPitchDeg,
        loftPeakKm,
        burnTimeS: s.totalDurationS,
        reachedOrbit: s.reachedOrbit,
        karman: KARMAN,
        flownEvents: ATLAS_EVENTS,
      },
    } satisfies FormulaResult;
  },
};

/**
 * Δv to orbit (M1, body-parametric) — the required Δv is DERIVED, not the magic 9.4:
 * the orbital speed you must reach (from the body's gravity + radius) plus the ascent
 * losses (gravity + drag). On Earth ≈ 7.8 + 1.6 = 9.4; the Moon needs far less, and an
 * airless world has almost no drag loss. This is what the launch verdict compares
 * against — so switching worlds updates the target honestly (retrospective #2).
 */
export const dvToOrbit: FormulaDef<{ body: string; altitudeKm: number; lossesKms: number }> = {
  id: 'dv-to-orbit',
  titleKey: 'lab.f.dvorbit.title',
  inWordsKey: 'lab.f.dvorbit.in-words',
  citationKey: 'propulsion/dv-budget',
  alsoScience: ['mission-phases/launch'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Delta-v_budget', source: 'wikipedia' },
  domain: 'ascent',
  tier: 5,
  prereqs: ['orbital-velocity'],
  latex: 'v_{\\text{req}} = v_{\\text{orbit}} + v_{\\text{loss}}',
  inputs: [
    {
      key: 'body',
      labelKey: 'lab.f.dvorbit.body',
      units: '',
      kind: 'body',
      default: 'earth',
      bodyIds: [...ORBIT_BODY_IDS],
    },
    {
      key: 'altitudeKm',
      labelKey: 'lab.f.dvorbit.altitude',
      units: 'km',
      kind: 'number',
      default: 200,
      min: 100,
      max: 2000,
    },
    {
      key: 'lossesKms',
      labelKey: 'lab.f.dvorbit.losses',
      units: 'km/s',
      kind: 'number',
      default: 1.6,
      min: 0,
      max: 3,
    },
  ],
  outputs: [{ key: 'required', labelKey: 'lab.f.dvorbit.required', units: 'km/s' }],
  compute: ({ body, altitudeKm, lossesKms }) => {
    const loc = locationModel(body);
    if (!loc) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.orbits.err-unknown-body' },
        assumptions: ['lab.assume.point-mass'],
      } satisfies FormulaResult;
    }
    if (!Number.isFinite(altitudeKm) || !Number.isFinite(lossesKms) || lossesKms < 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.point-mass'],
      } satisfies FormulaResult;
    }
    const vOrbit = circularVelocityKms(loc.rKm + altitudeKm, loc.muKm3s2);
    const required = vOrbit + lossesKms;
    return {
      values: { required: { value: required, units: 'km/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.point-mass', 'lab.assume.ascent-losses-input'],
      figure: {
        kind: 'dv-waterfall',
        provenance: { fidelity: 'computed', module: 'mechanics/orbits' },
        assumptions: ['lab.assume.ascent-losses-input'],
        segments: [
          { labelKey: 'lab.f.orbvel.vcirc', dv: vOrbit, kind: 'cost' },
          { labelKey: 'lab.f.dvorbit.losses', dv: lossesKms, kind: 'cost' },
        ],
      },
    } satisfies FormulaResult;
  },
};

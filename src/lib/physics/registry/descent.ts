/** Descent and landing formulas: descent burn, powered descent, entry steering, terminal velocity, soft-landing / airbag checks, touchdown. */
import type { FormulaDef, FormulaResult, Vec2, Quantity } from '../spec';
import { logSpace } from '../util/log-space';
import { poweredDescentDvKms } from '../mechanics/descent';
import { moonLandingFromCircular } from '../transfer/mission-dv';
import { MU_BODY_M3_S2, R_BODY_M } from '../descent/descent-physics-constants';
import { terminalVelocityMs, SURFACE_DENSITY_KGM3 } from '../mechanics/atmosphere';
import { bodyGravityMs2 } from '../mechanics/bodies';
import { locationModel } from '../util/location';
import { bodyGravity, integrateDescent, type DescentBody } from '../descent/descent-physics';
import {
  flyEntry,
  entryCorridor,
  solveEntryBankForRange,
  compareEntryComputers,
  ENTRY_ALT_M,
  APOLLO_CM_BALLISTIC_COEFF,
} from '../descent/capsule-entry';
import { entryLookahead, lookaheadSpan, type EntryFlightId } from '../descent/entry-lookahead';
import { ENGINE_REGISTRY, getEngineMeta } from '../propulsion/engine-registry';
import { REFERENCE_CASES } from '../reference-cases';

const A11 = REFERENCE_CASES.apollo11.values;
import { MU_EARTH_M3_S2, R_EARTH_M } from '../ascent/ascent-physics-constants';
import { MU_MOON_KM3_S2, R_MOON_KM, G0 } from '../util/constants';
import { circularSpeed } from '../mechanics/orbits';

/**
 * Powered-descent Δv — M3 "land on the Moon" rung. A constant-thrust braking burn from
 * orbital speed to rest: Δv = v_orbit·TWR/(TWR−1). The gravity loss is v_orbit/(TWR−1)
 * — a high-thrust lander is nearly loss-free, and TWR→1 diverges (you can't out-thrust
 * gravity → you crash). `vOrbitKms` wires from orbital-velocity, `twr` from the TWR rung.
 */
export const descentBurn: FormulaDef<{ vOrbitKms: number; twr: number }> = {
  id: 'descent-burn',
  titleKey: 'lab.f.descent-burn.title',
  inWordsKey: 'lab.f.descent-burn.in-words',
  citationKey: 'mission-phases/propulsive-landing',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Powered_descent', source: 'wikipedia' },
  domain: 'descent',
  tier: 8,
  prereqs: ['orbital-velocity', 'twr'],
  latex: '\\Delta v = v_{\\text{orb}}\\,\\dfrac{\\text{TWR}}{\\text{TWR} - 1}',
  inputs: [
    {
      key: 'vOrbitKms',
      labelKey: 'lab.f.descent.vorbit',
      units: 'km/s',
      kind: 'number',
      default: 1.63,
      min: 0,
      max: 12,
    },
    {
      key: 'twr',
      labelKey: 'lab.f.descent.twr',
      units: '',
      kind: 'number',
      default: 3,
      min: 0,
      max: 20,
    },
  ],
  outputs: [
    { key: 'descentDv', labelKey: 'lab.f.descent.dv', units: 'km/s' },
    // beside the estimate, the kernel's own number for a Moon landing (operator F2, 2026-12-25)
    { key: 'moonFlownDv', labelKey: 'lab.f.descent.moon-flown', units: 'km/s' },
  ],
  compute: ({ vOrbitKms, twr }) => {
    // Untrusted (MCP) inputs must reject fail-honest — never a NaN readout (review M-1).
    if (!Number.isFinite(vOrbitKms) || !Number.isFinite(twr) || vOrbitKms < 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.uniform-g'],
      } satisfies FormulaResult;
    }
    // TWR ≤ 1: the engine can't out-thrust gravity — you never stop falling.
    if (twr <= 1) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-twr' },
        assumptions: ['lab.assume.uniform-g'],
      } satisfies FormulaResult;
    }
    const dv = poweredDescentDvKms(vOrbitKms, twr);
    const gLossKms = dv - vOrbitKms; // v_orbit/(TWR−1)
    return {
      values: {
        descentDv: { value: dv, units: 'km/s' },
        // from /plan's 100 km lunar orbit: the descent-orbit burn and the flown powered descent
        moonFlownDv: {
          value: moonLandingFromCircular(MU_MOON_KM3_S2, R_MOON_KM + 100, R_MOON_KM),
          units: 'km/s',
        },
      },
      status: { ok: true },
      assumptions: ['lab.assume.uniform-g', 'lab.assume.no-drag', 'lab.assume.constant-thrust'],
      figure: {
        kind: 'dv-waterfall',
        provenance: { fidelity: 'computed', module: 'mechanics/descent' },
        assumptions: ['lab.assume.uniform-g', 'lab.assume.constant-thrust'],
        segments: [
          { labelKey: 'lab.f.descent.cancel-orbit', dv: vOrbitKms, kind: 'cost' },
          { labelKey: 'lab.f.descent.gravity-loss', dv: gLossKms, kind: 'cost' },
        ],
      },
    } satisfies FormulaResult;
  },
};

const DESCENT_BODY_IDS = ['moon', 'mars'] as const;

/**
 * Powered-descent guidance (SYSTEMS) — the landing computer, made playable. On an airless or
 * near-airless world you cannot parachute down; the only brake is the engine, and a human
 * cannot eyeball a burn that must null the velocity at exactly zero altitude with seconds of
 * fuel to spare. So the vehicle runs the kernel SYSTEMS powered-descent controller
 * (`systems/poweredDescentThrottle`, the SAME one the /fly descent sim flies): a descent-rate
 * schedule `v_target = gain · altitude` that eases the speed to a survivable touchdown, throttle
 * rate-limited so the g-load stays bounded. This lesson drives that controller step by step from
 * a starting altitude and shows it land — or, if you arrive too fast or cap the braking too low,
 * watch it stay above the schedule and hit hard. Apollo's LM, the Mars sky-crane, and SpaceX's
 * landing burn all fly this loop.
 */
export const poweredDescent: FormulaDef<{
  body: string;
  startSpeedMs: number;
  maxBrakeG: number;
}> = {
  id: 'powered-descent',
  titleKey: 'lab.f.pdescent.title',
  inWordsKey: 'lab.f.pdescent.in-words',
  citationKey: 'mission-phases/propulsive-landing',
  alsoScience: ['propulsion/throttling-and-gimbaling'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Powered_descent', source: 'wikipedia' },
  domain: 'descent',
  tier: 3,
  prereqs: ['descent-burn'],
  latex:
    'v_{\\text{target}} = \\min(v,\\; g_{\\text{sched}}\\cdot h),\\quad a_{\\text{cmd}} \\le a_{\\max}',
  inputs: [
    {
      key: 'body',
      labelKey: 'lab.f.pdescent.body',
      units: '',
      kind: 'body',
      default: 'moon',
      bodyIds: [...DESCENT_BODY_IDS],
    },
    {
      key: 'startSpeedMs',
      labelKey: 'lab.f.pdescent.speed',
      units: 'm/s',
      kind: 'number',
      default: 200,
      min: 50,
      max: 700,
      step: 10,
    },
    {
      key: 'maxBrakeG',
      labelKey: 'lab.f.pdescent.brake',
      units: '',
      kind: 'number',
      default: 4,
      min: 1,
      max: 8,
      step: 0.5,
    },
  ],
  outputs: [
    { key: 'touchdownMs', labelKey: 'lab.f.pdescent.touchdown', units: 'm/s' },
    { key: 'peakDecelG', labelKey: 'lab.f.pdescent.decel', units: '' },
    { key: 'dvUsedMs', labelKey: 'lab.f.pdescent.dv', units: 'm/s' },
  ],
  compute: ({ body, startSpeedMs, maxBrakeG }) => {
    const gMs2 = bodyGravityMs2(body);
    if (
      !Number.isFinite(gMs2) ||
      !Number.isFinite(startSpeedMs) ||
      !Number.isFinite(maxBrakeG) ||
      startSpeedMs <= 0 ||
      maxBrakeG <= 0
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.vertical-descent'],
      } satisfies FormulaResult;
    }
    // The kernel's descent integrator (audit C2): a vertical powered descent from 2.5 km under the
    // shared throttle law, the same integrator /fly's landers fly; no drag (an engine-only lesson),
    // the mass held (no Isp given), as the card's model always assumed.
    const START_ALT_M = 2500;
    const GAIN = 0.09; // schedule slope: v_target = 0.09 · altitude
    const TERM_MS = 1; // survivable touchdown speed
    const SOFT_MS = 3; // the verdict's line: a touchdown under this is soft
    // the brake cap above the integrator's own surface gravity (μ/R², descent tables)
    const maxThrust = bodyGravity(0, body as DescentBody) + maxBrakeG * G0;
    const run = integrateDescent(
      {
        siteId: 'lab-powered-descent',
        missionId: 'lab-powered-descent',
        body: body as DescentBody,
        landingSite: { lat: 0, lon: 0 },
        entryState: { altitudeM: START_ALT_M, velocityMs: startSpeedMs, flightPathAngleDeg: 90 },
        entryMassKg: 1000,
        entryCdA: 0,
        retroPropellantKg: 1e9,
        phases: [
          {
            kind: 'powered_retro',
            endTrigger: { type: 'ground', value: 0 },
            maxBrakeG,
            descentRateGain: GAIN,
            terminalVelocityMs: TERM_MS,
            events: [],
          },
        ],
        source_tier: 'flagship',
      },
      { dtS: 0.1, sampleDtS: 0.5 },
    );
    // Every 0.5 s over the whole descent (thinned to 400 at the end), with the time and the
    // throttle as a share of the model's maximum thrust (gravity plus the brake cap).
    let samples = run.states.map((st) => ({
      altKm: Math.max(0, st.altM) / 1000,
      speedMs: st.velocityMs,
      tS: st.t,
      throttle: st.thrustN / Math.max(1, st.massKg) / maxThrust,
    }));
    if (samples.length > 400) {
      const n = samples.length;
      samples = Array.from({ length: 400 }, (_, i) => samples[Math.round((i * (n - 1)) / 399)]);
    }
    const v = run.touchdownVelocityMs;
    const peakG = run.peakDecel.g;
    const dvUsed = run.retroDvMs;
    const touchdownMs = v;
    const landedSoft = touchdownMs < SOFT_MS;
    const values: Record<string, Quantity> = {
      touchdownMs: { value: touchdownMs, units: 'm/s' },
      peakDecelG: { value: peakG, units: '' },
      dvUsedMs: { value: dvUsed, units: 'm/s' },
    };
    const figure = {
      kind: 'descent-guidance' as const,
      provenance: { fidelity: 'computed' as const, module: 'descent/descent-physics' },
      assumptions: ['lab.assume.vertical-descent'],
      samples,
      scheduleGain: GAIN,
      terminalMs: TERM_MS,
      touchdownMs,
      peakDecelG: peakG,
      dvUsedMs: dvUsed,
      landedSoft,
      bodyLabelKey: `lab.body.${body}`,
      startAltKm: START_ALT_M / 1000,
      maxBrakeMs2: maxBrakeG * G0,
      gravityMs2: gMs2,
      softMs: SOFT_MS,
      // Apollo 11's own descent, for scale: it began at ~15 km and mostly flew sideways (R30, R5)
      ...(body === 'moon'
        ? {
            reference: {
              labelKey: REFERENCE_CASES.apollo11.labelKey,
              startAltKm: A11.descentOrbitPericynthion.value,
              durationS: A11.poweredDescentToLanding.value,
              touchdownMs: A11.touchdownVertical.value,
              sources: ['R30', 'R5'],
            },
          }
        : {}),
    };
    // Fail-honest on a crash — but still draw the descent so you see what went wrong.
    return {
      values,
      status: landedSoft ? { ok: true } : { ok: false, reasonKey: 'lab.f.pdescent.err-crash' },
      assumptions: ['lab.assume.vertical-descent'],
      figure,
    } satisfies FormulaResult;
  },
};

/**
 * Re-entry lift-vector steering (SYSTEMS) — the payoff of the ballistic entry-corridor lesson,
 * and the last of the three flight computers. A capsule coming back from the Moon at ~11 km/s
 * has ONE control: BANK. By rolling, it points its lift vector up (pull out of the dive, avoid
 * over-g) or down (dig in, avoid skipping back to space). This lesson flies the descent kernel
 * (`descent/capsule-entry`, the integrator /fly's capsules fly, ADR-088 Phase 0d) at a held bank
 * and — the honest teaching claim — measures the SURVIVABLE ENTRY-ANGLE CORRIDOR: shallow edge
 * flown lift-down, steep edge flown lift-up. A ballistic capsule's is a knife-edge (0.79° at
 * 11 km/s, 12 g, the Apollo CM's 310 kg/m²), and Apollo's L/D≈0.3 widens it about 3.4× (2.72°). Raise the lift-to-drag and the
 * corridor widens; that widening is why every crewed lunar return has flown a lifting entry.
 */
export const entrySteering: FormulaDef<{
  liftToDrag: number;
  entryAngleDeg: number;
  gLimitG: number;
  bankDeg: number;
}> = {
  id: 'entry-steering',
  titleKey: 'lab.f.esteer.title',
  inWordsKey: 'lab.f.esteer.in-words',
  citationKey: 'mission-phases/lifting-entry',
  alsoScience: ['mission-phases/skip-entry'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Atmospheric_entry', source: 'wikipedia' },
  domain: 'descent',
  tier: 4,
  prereqs: ['entry-corridor'],
  latex:
    '\\dot\\gamma = \\dfrac{(L/D)\\,a_D\\cos\\phi}{v} + \\ldots,\\quad \\cos\\phi = \\text{bank command}',
  inputs: [
    {
      key: 'liftToDrag',
      labelKey: 'lab.f.esteer.ld',
      units: '',
      kind: 'number',
      default: 0.3,
      min: 0,
      max: 0.6,
      step: 0.05,
    },
    {
      key: 'entryAngleDeg',
      labelKey: 'lab.f.esteer.angle',
      units: 'deg',
      kind: 'number',
      // Apollo 11's flown entry angle, 6.48° (R3)
      default: -REFERENCE_CASES.apollo11.values.entryAngle.value,
      min: 3,
      max: 9,
      step: 0.02, // fine enough to sit on the flown 6.48°
    },
    {
      key: 'gLimitG',
      labelKey: 'lab.f.esteer.glimit',
      units: '',
      kind: 'number',
      default: 12,
      min: 6,
      max: 20,
    },
    {
      // the bank held through the whole entry: 0° full lift up, 180° full lift down
      key: 'bankDeg',
      labelKey: 'lab.f.esteer.bank',
      units: 'deg',
      kind: 'number',
      default: 60, // a model setting: inside the corridor at the flown angle
      min: 0,
      max: 180,
      step: 5,
    },
  ],
  outputs: [
    { key: 'liftWidthDeg', labelKey: 'lab.f.esteer.liftwidth', units: 'deg' },
    { key: 'ballWidthDeg', labelKey: 'lab.f.esteer.ballwidth', units: 'deg' },
    { key: 'peakGeeAtEntry', labelKey: 'lab.f.esteer.peakg', units: '' },
  ],
  compute: ({ liftToDrag, entryAngleDeg, gLimitG, bankDeg }) => {
    const bank = bankDeg ?? 60; // a card saved before the bank input: the default
    if (
      !Number.isFinite(liftToDrag) ||
      !Number.isFinite(entryAngleDeg) ||
      !Number.isFinite(gLimitG) ||
      !Number.isFinite(bank) ||
      liftToDrag < 0 ||
      entryAngleDeg <= 0 ||
      gLimitG <= 0
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions: ['lab.assume.entry-held-bank', 'lab.assume.us-std-atmosphere'],
      } satisfies FormulaResult;
    }
    // lunar return: Apollo 11's flown entry speed, 36,194 ft/s (R3)
    const V0 = REFERENCE_CASES.apollo11.values.entrySpeed.value * 1000;
    const BC = APOLLO_CM_BALLISTIC_COEFF; // the command module's, as /fly flies it
    const lift = entryCorridor({ entryVelocityMs: V0, liftToDrag, ballisticCoeff: BC, gLimitG });
    const ball = entryCorridor({ entryVelocityMs: V0, liftToDrag: 0, ballisticCoeff: BC, gLimitG });
    const traj = flyEntry(
      { entryVelocityMs: V0, entryAngleDeg, liftToDrag, ballisticCoeff: BC },
      Math.cos((bank * Math.PI) / 180),
    );
    const captured = traj.outcome === 'captured' && traj.peakG <= gLimitG;
    const values: Record<string, Quantity> = {
      liftWidthDeg: { value: lift.widthDeg, units: 'deg' },
      ballWidthDeg: { value: ball.widthDeg, units: 'deg' },
      peakGeeAtEntry: { value: traj.peakG, units: '' },
    };
    const figure = {
      kind: 'entry-steering' as const,
      provenance: { fidelity: 'computed' as const, module: 'descent/descent-physics' },
      assumptions: ['lab.assume.entry-held-bank', 'lab.assume.us-std-atmosphere'],
      trajectory: traj.trajectory,
      liftShallowDeg: lift.shallowDeg ?? 0,
      liftSteepDeg: lift.steepDeg ?? 0,
      liftWidthDeg: lift.widthDeg,
      ballShallowDeg: ball.shallowDeg ?? 0,
      ballSteepDeg: ball.steepDeg ?? 0,
      ballWidthDeg: ball.widthDeg,
      entryAngleDeg,
      peakGeeAtEntry: traj.peakG,
      gLimitG,
      liftToDrag,
      captured,
      entrySpeedKms: V0 / 1000,
      bankDeg: bank,
      // flown lunar returns for comparison (both lifting): their entry angles, and the two load
      // peaks Apollo 11's entry monitor sensed
      reference: [REFERENCE_CASES.apollo11, REFERENCE_CASES.artemis1].map((c) => ({
        labelKey: c.labelKey,
        angleDeg: -c.values.entryAngle.value,
        source: c.values.entryAngle.source,
      })),
      referencePeaksG: [
        REFERENCE_CASES.apollo11.values.entryPeakLoadFirst.value,
        REFERENCE_CASES.apollo11.values.entryPeakLoadFinal.value,
      ],
    };
    // Fail-honest when this particular entry doesn't survive (skip or over-g) — figure still drawn.
    return {
      values,
      status: captured ? { ok: true } : { ok: false, reasonKey: 'lab.f.esteer.err-lost' },
      assumptions: ['lab.assume.entry-held-bank', 'lab.assume.us-std-atmosphere'],
      figure,
    } satisfies FormulaResult;
  },
};

/**
 * Range-control entry guidance (#29 · ADR-088) — the OTHER job of the entry computer: not just to
 * survive the corridor, but to STEER to a chosen landing point. Downrange is monotone in the
 * vertical lift fraction cos(bank): full lift-up flies the farthest (a long shallow skim), lift-down
 * digs in short. So the computer bisects the bank that lands at your target (the descent kernel's
 * guided entry, `integrateGuidedDescent`, via `descent/capsule-entry`). The curve is the FOOTPRINT — every reachable
 * landing range and the g it costs: a near target forces a lift-down dig-in that spikes the g, a far
 * target rides lift-up gently. The lesson: range and g TRADE against each other, and the computer
 * picks the single bank that hits the target. An out-of-footprint target fails honest (clamped).
 */
export const entryRangeControl: FormulaDef<{
  liftToDrag: number;
  targetRangeKm: number;
  entryAngleDeg: number;
}> = {
  id: 'entry-range-control',
  titleKey: 'lab.f.rangectl.title',
  inWordsKey: 'lab.f.rangectl.in-words',
  citationKey: 'mission-phases/entry-footprint',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Atmospheric_entry', source: 'wikipedia' },
  domain: 'descent',
  tier: 5,
  prereqs: ['entry-steering'],
  latex:
    'R(\\cos\\phi)\\ \\text{monotone} \\Rightarrow \\text{bisect}\\ \\cos\\phi\\ \\text{s.t.}\\ R = R_\\text{target}',
  inputs: [
    {
      key: 'liftToDrag',
      labelKey: 'lab.f.rangectl.ld',
      units: '',
      kind: 'number',
      default: 0.3,
      min: 0.1,
      max: 0.5,
      step: 0.02,
    },
    {
      key: 'targetRangeKm',
      labelKey: 'lab.f.rangectl.target',
      units: 'km',
      kind: 'number',
      default: 3000,
      min: 2000,
      max: 4500,
      step: 100,
    },
    {
      key: 'entryAngleDeg',
      labelKey: 'lab.f.rangectl.angle',
      units: 'deg',
      kind: 'number',
      default: 1.5,
      min: 1,
      max: 3,
      step: 0.25,
    },
  ],
  outputs: [
    { key: 'bankDeg', labelKey: 'lab.f.rangectl.bank', units: 'deg' },
    { key: 'landedRangeKm', labelKey: 'lab.f.rangectl.landed', units: 'km' },
    { key: 'peakGeeAtSolve', labelKey: 'lab.f.rangectl.peakg', units: '' },
  ],
  compute: ({ liftToDrag, targetRangeKm, entryAngleDeg }) => {
    if (
      !Number.isFinite(liftToDrag) ||
      !Number.isFinite(targetRangeKm) ||
      !Number.isFinite(entryAngleDeg) ||
      liftToDrag <= 0 ||
      targetRangeKm <= 0 ||
      entryAngleDeg <= 0
    ) {
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions: ['lab.assume.entry-held-bank', 'lab.assume.us-std-atmosphere'],
      } satisfies FormulaResult;
    }
    // return from low orbit: the circular speed at the entry interface, from Earth's GM
    const V0 = circularSpeed(R_EARTH_M + ENTRY_ALT_M, MU_EARTH_M3_S2);
    const BC = APOLLO_CM_BALLISTIC_COEFF; // the command module's, as /fly flies it
    const dyn = { entryVelocityMs: V0, entryAngleDeg, liftToDrag, ballisticCoeff: BC };
    const solve = solveEntryBankForRange(dyn, targetRangeKm * 1000);
    const bankDeg = (Math.acos(Math.max(-1, Math.min(1, solve.bankCos))) * 180) / Math.PI;
    // Footprint: sweep a CONSTANT bank from lift-down (short + high-g) to lift-up (far + low-g); each
    // point is (landing range, peak-g) — the trade the computer navigates.
    const footprint: { rangeKm: number; peakG: number }[] = [];
    for (let u = -1; u <= 1.0001; u += 0.08) {
      const r = flyEntry(dyn, u, 1e6);
      footprint.push({ rangeKm: r.downrangeM / 1000, peakG: r.peakG });
    }
    const footLoKm = Math.min(...footprint.map((p) => p.rangeKm));
    const footHiKm = Math.max(...footprint.map((p) => p.rangeKm));
    const values: Record<string, Quantity> = {
      bankDeg: { value: bankDeg, units: 'deg' },
      landedRangeKm: { value: solve.landedRangeM / 1000, units: 'km' },
      peakGeeAtSolve: { value: solve.peakG, units: '' },
    };
    return {
      values,
      status: solve.reachable
        ? { ok: true }
        : { ok: false, reasonKey: 'lab.f.rangectl.err-unreachable' },
      assumptions: ['lab.assume.entry-held-bank', 'lab.assume.us-std-atmosphere'],
      figure: {
        kind: 'entry-range',
        provenance: { fidelity: 'computed', module: 'descent/descent-physics' },
        assumptions: ['lab.assume.entry-held-bank', 'lab.assume.us-std-atmosphere'],
        footprint,
        footLoKm,
        footHiKm,
        targetKm: targetRangeKm,
        solvedRangeKm: solve.landedRangeM / 1000,
        solvedPeakG: solve.peakG,
        bankDeg,
        reachable: solve.reachable,
        liftToDrag,
        entrySpeedKms: V0 / 1000,
        // Apollo 11's planned and flown entry ranges (R3): a return from the Moon, not this model
        reference: [
          {
            labelKey: REFERENCE_CASES.apollo11.labelKey,
            plannedKm: REFERENCE_CASES.apollo11.values.entryRangePlanned.value,
            flownKm: REFERENCE_CASES.apollo11.values.entryRangeFlown.value,
            source: REFERENCE_CASES.apollo11.values.entryRangeFlown.source,
          },
        ],
        drag: { inputKey: 'targetRangeKm', min: 2000, max: 4500, step: 100 },
      },
    } satisfies FormulaResult;
  },
};

/**
 * The bank the kernel's range control solves for Apollo 11's planned entry (88.46° since the drag
 * area became 15.0 m², 0.9.16; 85.37° before), held here so
 * a call flies two entries, not 30: with the solve inside, CI's runner took 2.1 s of CPU a call
 * against the 2 s compute budget. capsule-entry.test.ts pins it to the live solve.
 */
export const APOLLO11_PLANNED_BANK_COS = 0.026841871440410916;

/**
 * Fixed bank against closed loop (ADR-104). Apollo 11's flown entry (R3, R35), planned once for
 * the nominal angle and L/D, then flown into an entry that came in off by the learner's error:
 * once holding the planned bank, once by the Apollo CMC steering from what it senses every 2 s.
 * The lesson: a pre-planned bank misses by hundreds or thousands of km (a shallow error skips
 * out), the closed loop lands within a few km; neither lowers a steep entry's first pulse.
 */
export const entryClosedLoop: FormulaDef<{ entryAngleErrDeg: number; liftToDragErrPct: number }> = {
  id: 'entry-closed-loop',
  titleKey: 'lab.f.entryloop.title',
  inWordsKey: 'lab.f.entryloop.in-words',
  citationKey: 'mission-phases/lifting-entry',
  alsoScience: ['mission-phases/flight-computers'],
  learnMore: { url: 'https://en.wikipedia.org/wiki/Apollo_PGNCS', source: 'wikipedia' },
  domain: 'descent',
  tier: 5,
  prereqs: ['entry-range-control'],
  latex:
    '\\tfrac{L}{D}_{\\text{cmd}} = -\\tfrac{L}{D}_{\\text{eq}} + K_D\\,(D - D_0) - K_{\\dot r}\\,(\\dot r + 2H\\,D_0/V)',
  inputs: [
    {
      key: 'entryAngleErrDeg',
      labelKey: 'lab.f.entryloop.angle-err',
      units: 'deg',
      kind: 'number',
      default: -0.25,
      min: -0.5,
      max: 0.5,
      step: 0.05,
    },
    {
      key: 'liftToDragErrPct',
      labelKey: 'lab.f.entryloop.ld-err',
      units: '',
      kind: 'number',
      default: 0,
      min: -15,
      max: 15,
      step: 5,
    },
  ],
  outputs: [
    { key: 'fixedMissKm', labelKey: 'lab.f.entryloop.fixed-miss', units: 'km' },
    { key: 'closedLoopMissKm', labelKey: 'lab.f.entryloop.cmc-miss', units: 'km' },
    { key: 'fixedPeakG', labelKey: 'lab.f.entryloop.fixed-peakg', units: '' },
    { key: 'closedLoopPeakG', labelKey: 'lab.f.entryloop.cmc-peakg', units: '' },
  ],
  compute: ({ entryAngleErrDeg, liftToDragErrPct }): FormulaResult => {
    const assumptions = ['lab.assume.entry-loop', 'lab.assume.us-std-atmosphere'];
    if (
      !Number.isFinite(entryAngleErrDeg) ||
      !Number.isFinite(liftToDragErrPct) ||
      Math.abs(entryAngleErrDeg) > 0.5 ||
      Math.abs(liftToDragErrPct) > 15
    ) {
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions,
      } satisfies FormulaResult;
    }
    const a11 = REFERENCE_CASES.apollo11.values;
    const nominal = {
      entryVelocityMs: a11.entrySpeed.value * 1000,
      entryAngleDeg: -a11.entryAngle.value,
      liftToDrag: a11.entryLiftToDrag.value,
      ballisticCoeff: APOLLO_CM_BALLISTIC_COEFF,
    };
    const targetKm = a11.entryRangeToTarget.value;
    const r = compareEntryComputers(
      nominal,
      targetKm * 1000,
      { angleDeg: entryAngleErrDeg, liftToDragPct: liftToDragErrPct },
      APOLLO11_PLANNED_BANK_COS,
    );
    const run = (x: typeof r.fixed) => ({
      outcome: x.outcome,
      missKm: x.missKm,
      peakG: x.peakG,
      trajectory: x.trajectory,
    });
    return {
      values: {
        fixedMissKm: { value: r.fixed.missKm, units: 'km' },
        closedLoopMissKm: { value: r.closedLoop.missKm, units: 'km' },
        fixedPeakG: { value: r.fixed.peakG, units: '' },
        closedLoopPeakG: { value: r.closedLoop.peakG, units: '' },
      },
      status: { ok: true },
      assumptions,
      figure: {
        kind: 'entry-loop',
        provenance: { fidelity: 'computed', module: 'systems/apollo-entry-guidance' },
        assumptions,
        targetKm,
        bankDeg: r.bankDeg,
        angleErrDeg: entryAngleErrDeg,
        liftToDragErrPct,
        fixed: run(r.fixed),
        closedLoop: run(r.closedLoop),
        reference: {
          labelKey: REFERENCE_CASES.apollo11.labelKey,
          missKm: a11.landingMiss.value * 1.852,
          source: a11.landingMiss.source,
        },
        drag: { inputKey: 'entryAngleErrDeg', min: -0.5, max: 0.5, step: 0.05 },
      },
    } satisfies FormulaResult;
  },
};

/**
 * The predictor-corrector's look-ahead (RFC-047, ADR-113). Chang'e 5's skip entry as the
 * build-time predictor flew it (lift up for the initial roll, then the one bank that lands on
 * 6,520 km), or Artemis I as PredGuid flew it (the CMC's phases with a numeric predictor in up
 * control and the coast; the look-ahead is offered only there), and from a chosen instant the three
 * whole flights ahead at constant banks: the chosen one, one more lift up, one more lift down. No
 * predictor solve runs here (it is ~2 s of work at the flight's own step); the three flights are
 * the live part, ~50-250 ms.
 */
export const entryPredictor: FormulaDef<{ instantS: number; flight: string }> = {
  id: 'entry-predictor',
  titleKey: 'lab.f.entrypred.title',
  inWordsKey: 'lab.f.entrypred.in-words',
  citationKey: 'mission-phases/skip-entry',
  alsoScience: ['mission-phases/flight-computers'],
  learnMore: {
    url: 'https://en.wikipedia.org/wiki/Predictor%E2%80%93corrector_method',
    source: 'wikipedia',
  },
  domain: 'descent',
  tier: 5,
  prereqs: ['entry-closed-loop'],
  latex:
    '\\text{find } \\cos\\phi \\text{ such that } x_{\\text{land}}(\\cos\\phi) = x_{\\text{target}}',
  inputs: [
    {
      key: 'flight',
      labelKey: 'lab.f.entrypred.flight',
      units: '',
      kind: 'enum',
      default: 'change5',
      enumValues: [
        { value: 'change5', labelKey: 'lab.f.entrypred.flight-change5' },
        { value: 'artemis1', labelKey: 'lab.f.entrypred.flight-artemis1' },
      ],
    },
    {
      key: 'instantS',
      labelKey: 'lab.f.entrypred.instant',
      units: 's',
      kind: 'number',
      default: 60,
      min: 50,
      max: 600,
      step: 10,
    },
  ],
  outputs: [
    { key: 'bankDeg', labelKey: 'lab.f.rangectl.bank', units: 'deg' },
    { key: 'chosenKm', labelKey: 'lab.f.entrypred.chosen-km', units: 'km' },
    { key: 'upKm', labelKey: 'lab.f.entrypred.up-km', units: 'km' },
    { key: 'downKm', labelKey: 'lab.f.entrypred.down-km', units: 'km' },
    { key: 'targetKm', labelKey: 'lab.f.rangectl.target', units: 'km' },
  ],
  compute: ({ instantS, flight = 'change5' }): FormulaResult => {
    const assumptions = ['lab.assume.entry-predictor', 'lab.assume.us-std-atmosphere'];
    if (
      (flight !== 'change5' && flight !== 'artemis1') ||
      !Number.isFinite(instantS) ||
      instantS < 50 ||
      instantS > 600
    ) {
      return {
        values: {},
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions,
      } satisfies FormulaResult;
    }
    // Orion's predictor flies only up control and the coast: an instant outside is held at its end
    const r = entryLookahead(flight as EntryFlightId, instantS);
    const span = lookaheadSpan(flight as EntryFlightId);
    return {
      values: {
        bankDeg: { value: r.bankDeg, units: 'deg' },
        chosenKm: { value: r.fan.chosen.landedKm, units: 'km' },
        upKm: { value: r.fan.up.landedKm, units: 'km' },
        downKm: { value: r.fan.down.landedKm, units: 'km' },
        targetKm: { value: r.targetKm, units: 'km' },
      },
      status: { ok: true },
      assumptions,
      figure: {
        kind: 'entry-predictor',
        provenance: { fidelity: 'computed', module: 'systems/entry-predictor' },
        assumptions,
        targetKm: r.targetKm,
        instantS: r.instantS,
        bankDeg: r.bankDeg,
        baked: r.baked,
        fan: [
          { role: 'up', flight: r.fan.up },
          { role: 'chosen', flight: r.fan.chosen },
          { role: 'down', flight: r.fan.down },
        ],
        drag: {
          inputKey: 'instantS',
          min: span.minS,
          max: span.maxS,
          step: flight === 'artemis1' ? 2 : 10,
        },
      },
    } satisfies FormulaResult;
  },
};

// Titan joined for the Huygens lesson (P3 · #527) — the only moon with a real
// atmosphere; Jupiter for the Galileo probe dive (P4 · #528, 1-bar datum — no
// surface, no landing); the Moon/Mercury stay for the airless fail-honest branch.
const ATMO_BODY_IDS = ['earth', 'mars', 'venus', 'titan', 'jupiter', 'moon', 'mercury'] as const;

/**
 * Terminal velocity in an atmosphere (M5 "land on Mars") — v_t = √(2mg/(ρ·A·C_d)),
 * the speed where drag balances weight. The Mars lesson: its air is ~1/60 of Earth's,
 * so a capsule still falls at hundreds of m/s — a parachute isn't enough. Airless
 * worlds (Moon/Mercury, ρ=0) have NO terminal velocity → fail-honest (M3's burn is
 * the only way down). Curve shows how a bigger drag area (a chute) lowers v_t.
 */
export const terminalVelocity: FormulaDef<{
  massKg: number;
  areaM2: number;
  cd: number;
  body: string;
}> = {
  id: 'terminal-velocity',
  titleKey: 'lab.f.terminal.title',
  inWordsKey: 'lab.f.terminal.in-words',
  citationKey: 'mission-phases/terminal-velocity',
  alsoScience: ['mission-phases/ballistic-coefficient'],
  learnMore: { url: 'https://www.grc.nasa.gov/www/k-12/airplane/termv.html', source: 'nasa-glenn' },
  domain: 'descent',
  tier: 6,
  prereqs: ['weight'],
  latex: 'v_t = \\sqrt{\\dfrac{2mg}{\\rho\\,A\\,C_d}}',
  inputs: [
    {
      key: 'massKg',
      labelKey: 'lab.f.terminal.mass',
      units: 'kg',
      kind: 'number',
      default: 2000,
      min: 1,
      max: 1e6,
    },
    {
      key: 'areaM2',
      labelKey: 'lab.f.terminal.area',
      units: '',
      kind: 'number',
      default: 10,
      min: 0.1,
      max: 2000,
    },
    {
      key: 'cd',
      labelKey: 'lab.f.terminal.cd',
      units: '',
      kind: 'number',
      default: 1.5,
      min: 0.1,
      max: 3,
    },
    {
      key: 'body',
      labelKey: 'lab.f.terminal.body',
      units: '',
      kind: 'body',
      default: 'mars',
      bodyIds: [...ATMO_BODY_IDS],
    },
  ],
  outputs: [{ key: 'vTerminal', labelKey: 'lab.f.terminal.vt', units: 'm/s' }],
  compute: ({ massKg, areaM2, cd, body }) => {
    const loc = locationModel(body);
    if (!loc) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.orbits.err-unknown-body' },
        assumptions: ['lab.assume.uniform-g'],
      } satisfies FormulaResult;
    }
    const rho = SURFACE_DENSITY_KGM3[body] ?? 0;
    if (rho <= 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.terminal.err-airless' },
        assumptions: ['lab.assume.uniform-g'],
      } satisfies FormulaResult;
    }
    if (!Number.isFinite(massKg) || !Number.isFinite(areaM2) || !Number.isFinite(cd)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.uniform-g'],
      } satisfies FormulaResult;
    }
    const vt = terminalVelocityMs(massKg, loc.gMs2, rho, areaM2, cd);
    const points: Vec2[] = [];
    for (const A of logSpace(1, 400, 80)) {
      points.push({ x: A, y: terminalVelocityMs(massKg, loc.gMs2, rho, A, cd) });
    }
    return {
      values: { vTerminal: { value: vt, units: 'm/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.uniform-g', 'lab.assume.constant-density'],
      figure: {
        kind: 'curve',
        drag: { inputKey: 'areaM2' },
        provenance: { fidelity: 'computed', module: 'mechanics/atmosphere' },
        assumptions: ['lab.assume.constant-density'],
        x: { labelKey: 'lab.axis.area', units: '', scale: 'log' },
        y: { labelKey: 'lab.axis.speed', units: 'm/s' },
        series: [{ points }],
        marks: [{ at: { x: areaM2, y: vt }, labelKey: 'lab.mark.you-are-here', kind: 'point' }],
      },
    } satisfies FormulaResult;
  },
};

/**
 * Soft-landing check (M5 verdict) — is your terminal velocity slow enough to touch
 * down intact? margin = safe − terminal. On Mars, even under a big chute the terminal
 * speed dwarfs a survivable ~5 m/s → fail-honest: you MUST fire engines (the sky-crane).
 * That failure IS the lesson — why Mars EDL is the "seven minutes of terror".
 */
export const softLandingCheck: FormulaDef<{ terminalMs: number; safeMs: number }> = {
  id: 'soft-landing-check',
  titleKey: 'lab.f.soft-land.title',
  inWordsKey: 'lab.f.soft-land.in-words',
  citationKey: 'mission-phases/propulsive-landing',
  learnMore: {
    url: 'https://en.wikipedia.org/wiki/Soft_landing_(aeronautics)',
    source: 'wikipedia',
  },
  domain: 'descent',
  tier: 7,
  prereqs: ['terminal-velocity'],
  latex: '\\text{margin} = v_{\\text{safe}} - v_t',
  inputs: [
    {
      key: 'terminalMs',
      labelKey: 'lab.f.soft-land.terminal',
      units: 'm/s',
      kind: 'number',
      default: 50,
      min: 0,
      max: 2000,
    },
    {
      key: 'safeMs',
      labelKey: 'lab.f.soft-land.safe',
      units: 'm/s',
      kind: 'number',
      default: 5,
      min: 0,
      max: 50,
    },
  ],
  outputs: [{ key: 'margin', labelKey: 'lab.f.soft-land.margin', units: 'm/s' }],
  compute: ({ terminalMs, safeMs }) => {
    if (!Number.isFinite(terminalMs) || !Number.isFinite(safeMs)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.ideal-no-losses'],
      } satisfies FormulaResult;
    }
    const margin = safeMs - terminalMs;
    const base = {
      assumptions: ['lab.assume.ideal-no-losses'],
      figure: {
        kind: 'dv-waterfall' as const,
        units: 'm/s' as const,
        provenance: { fidelity: 'computed' as const, module: 'mechanics/atmosphere' },
        assumptions: ['lab.assume.ideal-no-losses'],
        segments: [
          { labelKey: 'lab.f.soft-land.safe', dv: safeMs, kind: 'gain' as const },
          { labelKey: 'lab.f.soft-land.terminal', dv: terminalMs, kind: 'cost' as const },
        ],
      },
    };
    if (margin < 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.soft-land.err-too-fast' },
        ...base,
      } satisfies FormulaResult;
    }
    return {
      values: { margin: { value: margin, units: 'm/s' } },
      status: { ok: true },
      ...base,
    } satisfies FormulaResult;
  },
};

/**
 * Airbags (M5, a landing METHOD) — the cheap way the early rovers landed: bounce down
 * cushioned by inflated bags. They survive an impact only up to a limit (~25 m/s for
 * Pathfinder/MER). On Mars the parachute leaves you at ~50 m/s → too hard → you still
 * need SOME retro first (which is exactly what Pathfinder did). Fails-honest above the
 * limit — the honest reason airbags don't scale to heavy landers (hence the sky-crane).
 */
export const airbagsCheck: FormulaDef<{ impactMs: number; airbagLimitMs: number }> = {
  id: 'airbags-check',
  titleKey: 'lab.f.airbags.title',
  inWordsKey: 'lab.f.airbags.in-words',
  citationKey: 'mission-phases/edl',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Mars_Pathfinder', source: 'wikipedia' },
  domain: 'descent',
  tier: 8,
  prereqs: ['terminal-velocity'],
  latex: 'v_{\\text{impact}} \\le v_{\\text{airbag}}',
  inputs: [
    {
      key: 'impactMs',
      labelKey: 'lab.f.airbags.impact',
      units: 'm/s',
      kind: 'number',
      default: 50,
      min: 0,
      max: 2000,
    },
    {
      key: 'airbagLimitMs',
      labelKey: 'lab.f.airbags.limit',
      units: 'm/s',
      kind: 'number',
      default: 25,
      min: 0,
      max: 100,
    },
  ],
  outputs: [{ key: 'margin', labelKey: 'lab.f.airbags.margin', units: 'm/s' }],
  compute: ({ impactMs, airbagLimitMs }) => {
    if (!Number.isFinite(impactMs) || !Number.isFinite(airbagLimitMs)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.ideal-no-losses'],
      } satisfies FormulaResult;
    }
    const margin = airbagLimitMs - impactMs;
    const base = {
      assumptions: ['lab.assume.ideal-no-losses'],
      figure: {
        kind: 'dv-waterfall' as const,
        units: 'm/s' as const,
        provenance: { fidelity: 'computed' as const, module: 'mechanics/atmosphere' },
        assumptions: ['lab.assume.ideal-no-losses'],
        segments: [
          { labelKey: 'lab.f.airbags.limit', dv: airbagLimitMs, kind: 'gain' as const },
          { labelKey: 'lab.f.airbags.impact', dv: impactMs, kind: 'cost' as const },
        ],
      },
    };
    if (margin < 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.airbags.err-too-hard' },
        ...base,
      } satisfies FormulaResult;
    }
    return {
      values: { margin: { value: margin, units: 'm/s' } },
      status: { ok: true },
      ...base,
    } satisfies FormulaResult;
  },
};

/**
 * Engine performance (P7 · #531 — the propulsion domain's first formula). Looks a
 * real engine up in the kernel's curated registry (~22, every major agency) and
 * derives the number that actually matters: effective exhaust velocity
 * v_e = Isp·g0 — the ONLY engine parameter in the rocket equation. Thrust decides
 * whether you lift off; v_e decides how far you go. Rows publishing only a
 * sea-level Isp fall back to it (disclosed via the assumption keys); a row
 * with no Isp at all fails HONEST, never with an invented number.
 */
export const enginePerformance: FormulaDef<{ engine: string }> = {
  id: 'engine-performance',
  titleKey: 'lab.f.engine-perf.title',
  titleFromInput: 'engine', // "Engine Performance — F-1" (×3 identical headings otherwise)
  inWordsKey: 'lab.f.engine-perf.in-words',
  citationKey: 'propulsion/specific-impulse',
  alsoScience: ['propulsion/tsiolkovsky', 'propulsion/engine-types'],
  learnMore: { url: 'https://www.grc.nasa.gov/www/k-12/rocket/specimp.html', source: 'nasa-glenn' },
  domain: 'propulsion',
  tier: 4,
  prereqs: ['tsiolkovsky'],
  latex: 'v_e = I_{sp}\\,g_0',
  inputs: [
    {
      key: 'engine',
      labelKey: 'lab.f.engine-perf.engine',
      units: '',
      kind: 'enum',
      default: 'merlin-1d',
      enumValues: ENGINE_REGISTRY.map((e) => ({ value: e.id, labelKey: `lab.engine.${e.id}` })),
    },
  ],
  outputs: [
    { key: 'thrustN', labelKey: 'lab.f.engine-perf.thrust', units: 'N' },
    { key: 'ispS', labelKey: 'lab.f.engine-perf.isp', units: 's' },
    { key: 'veKms', labelKey: 'lab.f.engine-perf.ve', units: 'km/s' },
  ],
  compute: ({ engine }) => {
    const meta = getEngineMeta(engine);
    if (!meta) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.engine-perf.err-unknown' },
        assumptions: ['lab.assume.registry-datasheet'],
      } satisfies FormulaResult;
    }
    const isp = meta.isp_vac_s ?? meta.isp_sl_s;
    if (!isp) {
      // A registry row without a published Isp — surface the gap, don't guess.
      const values: Record<string, Quantity> = {
        thrustN: { value: meta.thrust_kn * 1000, units: 'N' },
      };
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.engine-perf.err-no-isp' },
        assumptions: ['lab.assume.registry-datasheet'],
      } satisfies FormulaResult;
    }
    return {
      values: {
        thrustN: { value: meta.thrust_kn * 1000, units: 'N' },
        ispS: { value: isp, units: 's' },
        veKms: { value: (isp * G0) / 1000, units: 'km/s' },
      },
      status: { ok: true },
      assumptions: ['lab.assume.registry-datasheet', 'lab.assume.vacuum-isp-preferred'],
    } satisfies FormulaResult;
  },
};

// The five micro-g worlds the descent kernel models (P5 · #529) — every one has
// been touched by a real spacecraft: Philae/67P, Hayabusa/Itokawa, Hayabusa2/
// Ryugu, OSIRIS-REx/Bennu, NEAR Shoemaker/Eros.
const MICROG_BODY_IDS = ['comet_67p', 'itokawa', 'ryugu', 'bennu', 'eros'] as const;

function isMicrogBody(id: string): id is (typeof MICROG_BODY_IDS)[number] {
  return (MICROG_BODY_IDS as readonly string[]).includes(id);
}

/**
 * Micro-g surface (A8 "touch a small world" · #529) — the two numbers that make
 * small-body operations a DIFFERENT sport: surface gravity g = μ/R² and escape
 * velocity v_esc = √(2μ/R), straight from the descent kernel's IAU/JPL body
 * table. On Bennu v_esc is ~0.2 m/s — slower than a walking pace — so "landing"
 * in the planetary sense barely exists; every mission here either bounced,
 * hopped, or touched-and-went.
 */
export const microGSurface: FormulaDef<{ body: string }> = {
  id: 'micro-g-surface',
  titleKey: 'lab.f.microg.title',
  inWordsKey: 'lab.f.microg.in-words',
  citationKey: 'orbits/hill-sphere',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Surface_gravity', source: 'wikipedia' },
  domain: 'descent',
  tier: 7,
  prereqs: ['weight'],
  latex: 'g = \\dfrac{\\mu}{R^2}, \\quad v_{esc} = \\sqrt{\\dfrac{2\\mu}{R}}',
  inputs: [
    {
      key: 'body',
      labelKey: 'lab.f.microg.body',
      units: '',
      kind: 'body',
      default: 'comet_67p',
      bodyIds: [...MICROG_BODY_IDS],
    },
  ],
  outputs: [
    { key: 'gMs2', labelKey: 'lab.f.microg.g', units: 'm/s2' },
    { key: 'vEscMs', labelKey: 'lab.f.microg.vesc', units: 'm/s' },
  ],
  compute: ({ body }) => {
    if (!isMicrogBody(body)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.orbits.err-unknown-body' },
        assumptions: ['lab.assume.point-mass', 'lab.assume.mean-radius'],
      } satisfies FormulaResult;
    }
    const mu = MU_BODY_M3_S2[body];
    const r = R_BODY_M[body];
    return {
      values: {
        gMs2: { value: mu / (r * r), units: 'm/s2' },
        vEscMs: { value: Math.sqrt((2 * mu) / r), units: 'm/s' },
      },
      status: { ok: true },
      assumptions: ['lab.assume.point-mass', 'lab.assume.mean-radius'],
    } satisfies FormulaResult;
  },
};

/**
 * Touchdown bounce (A8 · #529) — what actually happens when you hit a micro-g
 * world: you BOUNCE, at e·v_td, and the point-mass energy equation says how
 * high — h = (1/R − v_b²/2μ)⁻¹ − R. The uniform-g h = v²/2g would lie badly
 * here: bounce apexes rival the body's own radius. If the bounce clears v_esc
 * the world cannot hold you at all → fail-honest: you have LEFT (why
 * OSIRIS-REx touched-and-went BY DESIGN, and why Philae's failed harpoons
 * nearly lost it). Hayabusa2's MINERVA rovers inverted the bug into the
 * feature: in micro-g, hopping IS driving.
 */
export const touchdownBounce: FormulaDef<{
  body: string;
  touchdownMs: number;
  restitution: number;
}> = {
  id: 'touchdown-bounce',
  titleKey: 'lab.f.bounce.title',
  inWordsKey: 'lab.f.bounce.in-words',
  learnMore: {
    url: 'https://en.wikipedia.org/wiki/Coefficient_of_restitution',
    source: 'wikipedia',
  },
  domain: 'descent',
  tier: 7,
  prereqs: ['micro-g-surface'],
  latex:
    'v_b = e\\,v_{td},\\quad h = \\left(\\tfrac{1}{R} - \\tfrac{v_b^2}{2\\mu}\\right)^{-1} - R',
  inputs: [
    {
      key: 'body',
      labelKey: 'lab.f.bounce.body',
      units: '',
      kind: 'body',
      default: 'comet_67p',
      bodyIds: [...MICROG_BODY_IDS],
    },
    {
      key: 'touchdownMs',
      labelKey: 'lab.f.bounce.touchdown',
      units: 'm/s',
      kind: 'number',
      default: 1,
      min: 0.01,
      max: 20,
    },
    {
      key: 'restitution',
      labelKey: 'lab.f.bounce.restitution',
      units: '',
      kind: 'number',
      default: 0.4,
      min: 0,
      max: 0.95,
    },
  ],
  outputs: [
    { key: 'bounceMs', labelKey: 'lab.f.bounce.speed', units: 'm/s' },
    { key: 'apexM', labelKey: 'lab.f.bounce.apex', units: 'm' },
  ],
  compute: ({ body, touchdownMs, restitution }) => {
    const assumptions = [
      'lab.assume.point-mass',
      'lab.assume.mean-radius',
      'lab.assume.vertical-bounce',
    ];
    if (!isMicrogBody(body)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.orbits.err-unknown-body' },
        assumptions,
      } satisfies FormulaResult;
    }
    if (!Number.isFinite(touchdownMs) || !Number.isFinite(restitution)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions,
      } satisfies FormulaResult;
    }
    const mu = MU_BODY_M3_S2[body];
    const r = R_BODY_M[body];
    const vEsc = Math.sqrt((2 * mu) / r);
    const vb = restitution * touchdownMs;
    const apexAt = (v: number): number => 1 / (1 / r - (v * v) / (2 * mu)) - r;
    // Apex-vs-restitution curve — it diverges where e·v_td reaches v_esc, so
    // the mark shows how close the chosen bounce sits to the escape cliff.
    const points: Vec2[] = [];
    for (let e = 0; e <= 0.9501; e += 0.02) {
      const v = e * touchdownMs;
      if (v >= vEsc) break;
      points.push({ x: e, y: apexAt(v) });
    }
    const base = {
      assumptions,
      figure: {
        kind: 'curve' as const,
        drag: { inputKey: 'restitution' },
        provenance: { fidelity: 'computed' as const, module: 'descent/descent-physics' },
        assumptions: ['lab.assume.point-mass'],
        x: { labelKey: 'lab.axis.restitution', units: '' as const },
        y: { labelKey: 'lab.axis.height', units: 'm' as const, scale: 'log' as const },
        series: [{ points }],
        // past e = v_esc / v_td the rebound leaves for good: hatched, so the cliff is drawn,
        // and a point set in it is seen to be there
        regions:
          vEsc / touchdownMs < 1
            ? [
                {
                  axis: 'x' as const,
                  from: vEsc / touchdownMs,
                  to: Math.max(0.95, restitution),
                  labelKey: 'lab.region.bounce-escapes',
                },
              ]
            : [],
        marks:
          vb < vEsc
            ? [
                {
                  at: { x: restitution, y: apexAt(vb) },
                  labelKey: 'lab.mark.you-are-here',
                  kind: 'point' as const,
                },
              ]
            : [],
      },
    };
    if (vb >= vEsc) {
      // The world cannot hold you — there is no apex to report.
      const values: Record<string, Quantity> = { bounceMs: { value: vb, units: 'm/s' } };
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.bounce.err-escaped' },
        ...base,
      } satisfies FormulaResult;
    }
    return {
      values: {
        bounceMs: { value: vb, units: 'm/s' },
        apexM: { value: apexAt(vb), units: 'm' },
      },
      status: { ok: true },
      ...base,
    } satisfies FormulaResult;
  },
};

/**
 * Retro-descent (M5, the second landing METHOD) — the powered burn that finishes what
 * the parachute can't: it must null the terminal speed you arrive at down to a safe
 * touchdown, so it provides Δv = v_t − v_safe. Compare it to the parachute (which alone
 * fails on Mars): the parachute is free but limited by the air; the booster costs
 * propellant but works anywhere, even the airless Moon. Every Mars lander uses both.
 */
export const retroDescent: FormulaDef<{ terminalMs: number; safeMs: number }> = {
  id: 'retro-descent',
  titleKey: 'lab.f.retro.title',
  inWordsKey: 'lab.f.retro.in-words',
  citationKey: 'mission-phases/propulsive-landing',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Retrorocket', source: 'wikipedia' },
  domain: 'descent',
  tier: 8,
  prereqs: ['terminal-velocity'],
  latex: '\\Delta v_{\\text{retro}} = v_t - v_{\\text{safe}}',
  inputs: [
    {
      key: 'terminalMs',
      labelKey: 'lab.f.retro.terminal',
      units: 'm/s',
      kind: 'number',
      default: 50,
      min: 0,
      max: 2000,
    },
    {
      key: 'safeMs',
      labelKey: 'lab.f.retro.safe',
      units: 'm/s',
      kind: 'number',
      default: 5,
      min: 0,
      max: 50,
    },
  ],
  outputs: [{ key: 'retroDv', labelKey: 'lab.f.retro.dv', units: 'm/s' }],
  compute: ({ terminalMs, safeMs }) => {
    if (!Number.isFinite(terminalMs) || !Number.isFinite(safeMs)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.descent.err-input' },
        assumptions: ['lab.assume.ideal-no-losses'],
      } satisfies FormulaResult;
    }
    const retro = Math.max(0, terminalMs - safeMs);
    return {
      values: { retroDv: { value: retro, units: 'm/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.ideal-no-losses', 'lab.assume.uniform-g'],
      figure: {
        kind: 'dv-waterfall',
        units: 'm/s',
        provenance: { fidelity: 'computed', module: 'mechanics/atmosphere' },
        assumptions: ['lab.assume.ideal-no-losses'],
        segments: [
          { labelKey: 'lab.f.retro.terminal', dv: terminalMs, kind: 'cost' },
          { labelKey: 'lab.f.retro.dv', dv: retro, kind: 'gain' },
        ],
      },
    } satisfies FormulaResult;
  },
};

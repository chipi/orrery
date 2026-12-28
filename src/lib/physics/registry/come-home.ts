/** "Come home" formulas: deorbit burn, entry heating, entry corridor. */
import type { FormulaDef, FormulaResult, Vec2, Quantity } from '../spec';
import { circularVelocityKms, visVivaKms } from '../mechanics/orbits';
import { locationModel } from '../util/location';
import { G0 } from '../util/constants';
import { ORBIT_BODY_IDS } from './shared';
import { REFERENCE_CASES, type RefSourceId } from '../reference-cases';
import {
  APOLLO_CM_BALLISTIC_COEFF,
  CORRIDOR_BODIES,
  entryCorridor,
  flyEntry,
  type CorridorBody,
} from '../descent/capsule-entry';
import { ATM_SCALE_HEIGHT_M, MU_BODY_M3_S2, R_BODY_M } from '../descent/descent-physics-constants';

// ─── "Come home" (M-return) — deorbit + re-entry heating, before the parachute ──

/**
 * Deorbit burn (M-return rung 1) — coming home starts by slowing down. A single retrograde
 * burn at your parking altitude lowers the FAR side of the orbit into the top of the
 * atmosphere; from there, drag does the rest. It's a Hohmann lowering: Δv = v_circ −
 * v_apoapsis of the transfer ellipse whose periapsis grazes the entry altitude. Surprisingly
 * cheap — ~80 m/s from low orbit. Reuses circular + vis-viva (any body with an atmosphere).
 */
export const deorbitBurn: FormulaDef<{
  body: string;
  parkingAltitudeKm: number;
  entryAltitudeKm: number;
}> = {
  id: 'deorbit-burn',
  titleKey: 'lab.f.deorbit.title',
  inWordsKey: 'lab.f.deorbit.in-words',
  citationKey: 'mission-phases/deorbit-corridor',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Atmospheric_entry', source: 'wikipedia' },
  domain: 'descent',
  tier: 6,
  prereqs: ['orbital-velocity'],
  latex: '\\Delta v = v_{\\text{circ}} - v_{\\text{apo}}',
  inputs: [
    {
      key: 'body',
      labelKey: 'lab.f.deorbit.body',
      units: '',
      kind: 'body',
      default: 'earth',
      bodyIds: [...ORBIT_BODY_IDS],
    },
    {
      key: 'parkingAltitudeKm',
      labelKey: 'lab.f.deorbit.parking',
      units: 'km',
      kind: 'number',
      default: 400,
      min: 150,
      max: 2000,
    },
    {
      key: 'entryAltitudeKm',
      labelKey: 'lab.f.deorbit.entry',
      units: 'km',
      kind: 'number',
      default: 120,
      min: 80,
      max: 200,
    },
  ],
  outputs: [{ key: 'deorbitDvKms', labelKey: 'lab.f.deorbit.dv', units: 'km/s' }],
  compute: ({ body, parkingAltitudeKm, entryAltitudeKm }) => {
    const loc = locationModel(body);
    if (!loc) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.orbits.err-unknown-body' },
        assumptions: ['lab.assume.impulsive-burn'],
      } satisfies FormulaResult;
    }
    if (
      !Number.isFinite(parkingAltitudeKm) ||
      !Number.isFinite(entryAltitudeKm) ||
      parkingAltitudeKm <= entryAltitudeKm
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.deorbit.err-altitude' },
        assumptions: ['lab.assume.impulsive-burn'],
      } satisfies FormulaResult;
    }
    const r1 = loc.rKm + parkingAltitudeKm;
    const rEntry = loc.rKm + entryAltitudeKm;
    const a = (r1 + rEntry) / 2;
    const vCirc = circularVelocityKms(r1, loc.muKm3s2);
    const vApo = visVivaKms(r1, a, loc.muKm3s2); // speed at r1 (apoapsis of the lowering ellipse)
    const dv = vCirc - vApo;
    return {
      values: { deorbitDvKms: { value: dv, units: 'km/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.impulsive-burn', 'lab.assume.point-mass'],
      figure: {
        kind: 'dv-waterfall',
        provenance: { fidelity: 'computed', module: 'mechanics/orbits' },
        assumptions: ['lab.assume.impulsive-burn'],
        segments: [
          { labelKey: 'lab.f.deorbit.vcirc', dv: vCirc, kind: 'cost' },
          { labelKey: 'lab.f.deorbit.vapo', dv: vApo, kind: 'gain' },
        ],
      },
    } satisfies FormulaResult;
  },
};

/**
 * Entry heating (M-return rung 2) — the "seven minutes". You hit the atmosphere at nearly
 * orbital speed carrying ½v² of kinetic energy per kg — ~30 MJ/kg at 7.8 km/s, about seven
 * times the energy of the same mass of TNT — and ALL of it must become heat, dumped into the
 * air by the shield, not the capsule. The Allen-Eggers ballistic result gives the peak
 * deceleration, a_peak = v²·sinγ/(2·e·H), independent of the vehicle's mass: come in too
 * steep and both g-load and heating spike; too shallow and you skip back out. That band is
 * the re-entry corridor.
 */
export const entryHeating: FormulaDef<{
  entryVelocityKms: number;
  flightPathAngleDeg: number;
  scaleHeightKm: number;
}> = {
  id: 'entry-heating',
  titleKey: 'lab.f.entry.title',
  inWordsKey: 'lab.f.entry.in-words',
  citationKey: 'mission-phases/entry-heating',
  learnMore: {
    url: 'https://en.wikipedia.org/wiki/Atmospheric_entry#Entry_heating',
    source: 'wikipedia',
  },
  domain: 'descent',
  tier: 7,
  prereqs: ['deorbit-burn'],
  latex: 'a_{\\text{peak}} = \\dfrac{v^2\\sin\\gamma}{2eH},\\quad E = \\tfrac12 v^2',
  inputs: [
    {
      key: 'entryVelocityKms',
      labelKey: 'lab.f.entry.velocity',
      units: 'km/s',
      kind: 'number',
      default: 7.8,
      min: 1,
      max: 15,
    },
    {
      key: 'flightPathAngleDeg',
      labelKey: 'lab.f.entry.angle',
      units: 'deg',
      kind: 'number',
      default: 3,
      min: 0.5,
      // probes dive steeply (Huygens at Titan about 65°); a crewed Earth entry stays under 10°
      max: 90,
      step: 0.5,
    },
    {
      key: 'scaleHeightKm',
      labelKey: 'lab.f.entry.scale-height',
      units: 'km',
      kind: 'number',
      default: 7,
      min: 3,
      max: 20,
    },
  ],
  outputs: [
    { key: 'energyPerKgMjkg', labelKey: 'lab.f.entry.energy', units: '' },
    { key: 'peakDecelG', labelKey: 'lab.f.entry.decel', units: '' },
  ],
  compute: ({ entryVelocityKms, flightPathAngleDeg, scaleHeightKm }) => {
    if (
      !Number.isFinite(entryVelocityKms) ||
      !Number.isFinite(flightPathAngleDeg) ||
      !Number.isFinite(scaleHeightKm) ||
      entryVelocityKms <= 0 ||
      flightPathAngleDeg <= 0 ||
      scaleHeightKm <= 0
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions: ['lab.assume.ballistic-entry'],
      } satisfies FormulaResult;
    }
    const v = entryVelocityKms * 1000; // m/s
    const gamma = (flightPathAngleDeg * Math.PI) / 180;
    const H = scaleHeightKm * 1000; // m
    const energyMjkg = (0.5 * v * v) / 1e6;
    const peakG = (v * v * Math.sin(gamma)) / (2 * Math.E * H) / G0;
    const points: Vec2[] = [];
    // to 10° (crewed entries), or past a steep probe's angle when the goal sets one
    const maxDeg = Math.min(90, Math.max(10, flightPathAngleDeg * 1.25));
    for (let deg = 0.5; deg <= maxDeg + 1e-9; deg += maxDeg / 40) {
      points.push({
        x: deg,
        y: (v * v * Math.sin((deg * Math.PI) / 180)) / (2 * Math.E * H) / G0,
      });
    }
    return {
      values: {
        energyPerKgMjkg: { value: energyMjkg, units: '' },
        peakDecelG: { value: peakG, units: '' },
      },
      status: { ok: true },
      assumptions: ['lab.assume.ballistic-entry', 'lab.assume.exponential-atmosphere'],
      figure: {
        kind: 'curve',
        drag: { inputKey: 'flightPathAngleDeg' },
        refs: [REFERENCE_CASES.apollo11, REFERENCE_CASES.artemis1].map((c) => ({
          x: Math.abs(c.values.entryAngle.value),
          labelKey: c.labelKey,
          source: c.values.entryAngle.source,
        })),
        provenance: { fidelity: 'computed', module: 'mechanics/atmosphere' },
        assumptions: ['lab.assume.ballistic-entry'],
        x: { labelKey: 'lab.axis.entry-angle', units: 'deg' },
        y: { labelKey: 'lab.axis.decel-g', units: '' },
        series: [{ points }],
        marks: [
          {
            at: { x: flightPathAngleDeg, y: peakG },
            labelKey: 'lab.mark.you-are-here',
            kind: 'point',
          },
        ],
      },
    } satisfies FormulaResult;
  },
};

/**
 * Entry corridor (M-return skip-out) — the re-entry knife-edge, and why you can't come back
 * from the Moon in a brick. Two rigorously-computed boundaries bracket the survivable band of
 * entry flight-path angle:
 *   · SKIP (overshoot): treat the trajectory above the atmosphere as Keplerian. Its perigee is
 *     rp = a(1−e) with a = −µ/(2ε), ε = v²/2 − µ/r, e from the angular momentum h = r·v·cosγ.
 *     Shallower entry → more h → higher perigee; once the perigee clears the capture floor the
 *     vehicle grazes and skips back out. The skip boundary is the γ where perigee = capture floor.
 *   · G-LIMIT (undershoot): the Allen-Eggers ballistic peak deceleration a_peak = v²sinγ/(2eH);
 *     steeper than the γ that hits the survivable g-limit is fatal.
 * The corridor is the gap between them. From LEO (~7.8 km/s) the perigee is below the surface at
 * any real angle, so you NEVER skip — the corridor is just the g-limit, and it's wide. From the
 * Moon (~11 km/s) the skip boundary is STEEPER than the g-limit boundary — the gap closes, a
 * ballistic capsule cannot both avoid skipping AND survive the g's, and only a LIFTING entry
 * (Apollo's offset c.g.) threads the ~2° corridor. Ballistic + lift-ignored is the honest bound;
 * the "you need lift" verdict falls straight out of it.
 */
export const reentryCorridor: FormulaDef<{
  body: string;
  entryVelocityKms: number;
  flightPathAngleDeg: number;
  gLimit: number;
  ballisticCoeff: number;
}> = {
  id: 'entry-corridor',
  titleKey: 'lab.f.corridor.title',
  inWordsKey: 'lab.f.corridor.in-words',
  citationKey: 'mission-phases/deorbit-corridor',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Atmospheric_entry', source: 'wikipedia' },
  domain: 'descent',
  tier: 8,
  prereqs: ['entry-heating'],
  latex: 'r_p = a(1-e),\\quad a_{\\text{peak}} = \\dfrac{v^2\\sin\\gamma}{2eH}',
  inputs: [
    {
      key: 'body',
      labelKey: 'lab.f.pdescent.body',
      units: '',
      kind: 'body',
      default: 'earth',
      bodyIds: ['earth', 'venus', 'mars', 'jupiter', 'titan'],
    },
    {
      key: 'entryVelocityKms',
      labelKey: 'lab.f.corridor.velocity',
      units: 'km/s',
      kind: 'number',
      default: 11, // a lunar return — where the corridor bites
      min: 4, // Mars entries run from about 5.5 km/s (Curiosity 5.85, R56)
      max: 60,
      step: 0.1,
    },
    {
      key: 'flightPathAngleDeg',
      labelKey: 'lab.f.corridor.angle',
      units: 'deg',
      kind: 'number',
      default: 6,
      min: 0.5,
      max: 89, // Venera dives at 65°; the flown corridor is searched over 1°–89°
      step: 0.1,
    },
    {
      key: 'gLimit',
      labelKey: 'lab.f.corridor.glimit',
      units: '',
      kind: 'number',
      default: 12, // a survivable crewed deceleration
      min: 3,
      max: 300, // robotic probes: Venera ~160 g, Galileo ~230 g
      step: 1,
    },
    {
      key: 'ballisticCoeff',
      labelKey: 'lab.f.corridor.ballistic',
      units: '',
      kind: 'number',
      default: APOLLO_CM_BALLISTIC_COEFF,
      min: 20,
      max: 2000,
      step: 10,
    },
  ],
  outputs: [
    { key: 'perigeeAltKm', labelKey: 'lab.f.corridor.perigee', units: 'km' },
    { key: 'peakDecelG', labelKey: 'lab.f.corridor.decel', units: '' },
    { key: 'corridorWidthDeg', labelKey: 'lab.f.corridor.width', units: 'deg' },
    { key: 'allenEggersG', labelKey: 'lab.f.corridor.allen-eggers', units: '' },
  ],
  compute: ({ body, entryVelocityKms, flightPathAngleDeg, gLimit, ballisticCoeff }) => {
    if (
      !(body in CORRIDOR_BODIES) ||
      !Number.isFinite(entryVelocityKms) ||
      !Number.isFinite(flightPathAngleDeg) ||
      !Number.isFinite(gLimit) ||
      !Number.isFinite(ballisticCoeff) ||
      entryVelocityKms <= 0 ||
      flightPathAngleDeg <= 0 ||
      gLimit <= 0 ||
      ballisticCoeff <= 0
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions: ['lab.assume.ballistic-entry'],
      } satisfies FormulaResult;
    }
    const b = body as CorridorBody;
    const vMs = entryVelocityKms * 1000;
    // The corridor flown through the body's atmosphere by the kernel's descent integrator (audit
    // C8, operator: the kernel's flown model): the shallowest angle that does not skip out and the
    // steepest whose peak g stays within the limit, for a lift-free capsule; the peak g at the
    // chosen angle flown the same way.
    const flown = entryCorridor({
      entryVelocityMs: vMs,
      liftToDrag: 0,
      ballisticCoeff,
      gLimitG: gLimit,
      body: b,
    });
    const run = flyEntry(
      {
        entryVelocityMs: vMs,
        entryAngleDeg: flightPathAngleDeg,
        liftToDrag: 0,
        ballisticCoeff,
        body: b,
      },
      1,
    );
    const skipBoundaryDeg = flown.shallowDeg ?? 90;
    const gLimitBoundaryDeg = flown.steepDeg ?? 0;
    const corridorWidthDeg = flown.widthDeg;
    const peakG = run.peakG;
    // Allen–Eggers' closed-form peak a = v²·sinγ/(2eH), the lesson's classic estimate, beside it.
    const H = ATM_SCALE_HEIGHT_M[b];
    const gamma = (flightPathAngleDeg * Math.PI) / 180;
    const allenEggersG = (vMs * vMs * Math.sin(gamma)) / (2 * Math.E * H) / G0;

    // The vacuum perigee at the chosen angle (the geometry the lesson starts from), and the
    // figure's paths: the flown trajectories (downrange km, altitude km) at the chosen angle and at
    // the corridor's two edges, as the kernel flew them.
    const R = R_BODY_M[b] / 1000;
    const mu = MU_BODY_M3_S2[b] / 1e9;
    const ENTRY_ALT_KM = CORRIDOR_BODIES[b].interfaceAltM / 1000;
    const CAPTURE_ALT_KM = CORRIDOR_BODIES[b].capturedBelowKm;
    const rEI = R + ENTRY_ALT_KM;
    const v = entryVelocityKms;
    const eps = (v * v) / 2 - mu / rEI;
    const hAng = rEI * v * Math.cos(gamma);
    const eAng = Math.sqrt(Math.max(0, 1 + (2 * eps * hAng * hAng) / (mu * mu)));
    const perigeeAltKm = (hAng * hAng) / mu / (1 + eAng) - R;
    const flownPath = (deg: number): [number, number][] =>
      flyEntry(
        { entryVelocityMs: vMs, entryAngleDeg: deg, liftToDrag: 0, ballisticCoeff, body: b },
        1,
      ).trajectory.map((p) => [p.downrangeKm, p.altKm] as [number, number]);
    const pathOf = (r: typeof run): [number, number][] =>
      r.trajectory.map((p) => [p.downrangeKm, p.altKm] as [number, number]);
    const entrySource = (
      {
        earth: 'R3',
        venus: 'R31',
        jupiter: 'R32',
        mars: 'R56',
        titan: 'R57',
      } as const satisfies Record<CorridorBody, RefSourceId>
    )[b];

    return {
      values: {
        perigeeAltKm: { value: perigeeAltKm, units: 'km' },
        peakDecelG: { value: peakG, units: '' },
        corridorWidthDeg: { value: corridorWidthDeg, units: 'deg' },
        allenEggersG: { value: allenEggersG, units: '' },
      },
      status: { ok: true },
      assumptions: ['lab.assume.ballistic-entry', 'lab.assume.lift-ignored'],
      figure: {
        kind: 'entry-corridor',
        provenance: { fidelity: 'computed', module: 'descent/capsule-entry' },
        assumptions: ['lab.assume.lift-ignored'],
        skipBoundaryDeg,
        gLimitBoundaryDeg,
        entryDeg: flightPathAngleDeg,
        peakGeeAtEntry: peakG,
        perigeeAltKm,
        entryAltKm: ENTRY_ALT_KM,
        entryAltSource: entrySource,
        captureAltKm: CAPTURE_ALT_KM,
        paths: {
          chosen: pathOf(run),
          skip: flownPath(Math.min(89, skipBoundaryDeg)),
          gLimit: flownPath(Math.max(1, gLimitBoundaryDeg)),
        },
        // Earth: two flown lunar returns, both lifting (so not points of this ballistic model);
        // Venus: Venera 13, a ballistic sphere, so a point of it
        reference:
          b === 'earth'
            ? [
                {
                  labelKey: REFERENCE_CASES.apollo11.labelKey,
                  angleDeg: -REFERENCE_CASES.apollo11.values.entryAngle.value,
                  speedKms: REFERENCE_CASES.apollo11.values.entrySpeed.value,
                  source: REFERENCE_CASES.apollo11.values.entryAngle.source,
                  lifting: true,
                },
                {
                  labelKey: REFERENCE_CASES.artemis1.labelKey,
                  angleDeg: -REFERENCE_CASES.artemis1.values.entryAngle.value,
                  speedKms: REFERENCE_CASES.artemis1.values.entrySpeed.value,
                  source: REFERENCE_CASES.artemis1.values.entryAngle.source,
                  lifting: true,
                },
              ]
            : b === 'venus'
              ? [
                  {
                    labelKey: REFERENCE_CASES.venera13.labelKey,
                    angleDeg: -REFERENCE_CASES.venera13.values.entryAngle.value,
                    speedKms: REFERENCE_CASES.venera13.values.entrySpeed.value,
                    source: REFERENCE_CASES.venera13.values.entryAngle.source,
                    lifting: false,
                  },
                ]
              : // Mars: Curiosity, a lifting entry (like Earth's, not a point of this model);
                // Titan: Huygens, a ballistic probe, so a point of it
                b === 'mars' || b === 'titan'
                ? [
                    {
                      labelKey: REFERENCE_CASES[b === 'mars' ? 'curiosity' : 'huygens'].labelKey,
                      angleDeg:
                        -REFERENCE_CASES[b === 'mars' ? 'curiosity' : 'huygens'].values.entryAngle
                          .value,
                      speedKms:
                        REFERENCE_CASES[b === 'mars' ? 'curiosity' : 'huygens'].values.entrySpeed
                          .value,
                      source:
                        REFERENCE_CASES[b === 'mars' ? 'curiosity' : 'huygens'].values.entryAngle
                          .source,
                      lifting: b === 'mars',
                    },
                  ]
                : undefined,
        drag: { inputKey: 'flightPathAngleDeg' },
      },
    } satisfies FormulaResult;
  },
};

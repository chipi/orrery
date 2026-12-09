/** "Leave the solar system" formulas: solar escape velocity, heliocentric escape Δv, Oberth departure, gravity assists. */
import type { FormulaDef, FormulaResult, Vec2, Quantity } from '../spec';
import { logSpace } from '../util/log-space';
import { circularVelocityKms, escapeVelocityKms } from '../mechanics/orbits';
import { locationModel } from '../util/location';
import { EQUATORIAL_RADIUS_KM } from '../reference-cases';
import { MU_SUN_KM3_S2, AU_TO_KM } from '../util/constants';
import { ORBIT_BODY_IDS } from './shared';
import { assistTour, tourTrace, SOLAR_ESCAPE_1AU_KMS } from '../mechanics/assist-tour';
import { HELIO_ORBIT_AU } from '../util/heliocentric';
import { VOYAGER2_FLYBYS } from '../voyager2-flybys.data';

const voyager2 = VOYAGER2_FLYBYS.map((f) => ({
  planetLabelKey: `lab.body.${f.planet}`,
  rAu: f.rAu,
  vInKms: f.vInKms,
  vOutKms: f.vOutKms,
}));

// ─── M6 "leave the solar system" — escape velocity + gravity assist ──────────

/**
 * Solar escape velocity at a heliocentric distance: v_esc = √(2µ_sun/r) (M6). At 1 AU
 * it's ~42.1 km/s — the speed a craft must reach, relative to the Sun, to never fall
 * back. The curve shows it dropping with distance (√ falloff): it's easier to escape
 * from further out, which is exactly what a gravity assist buys you.
 */
export const solarEscapeVelocity: FormulaDef<{ distanceAu: number }> = {
  id: 'solar-escape-velocity',
  titleKey: 'lab.f.solesc.title',
  inWordsKey: 'lab.f.solesc.in-words',
  citationKey: 'orbits/escape-velocity',
  learnMore: {
    url: 'http://hyperphysics.phy-astr.gsu.edu/hbase/vesc.html',
    source: 'hyperphysics',
  },
  domain: 'transfer',
  tier: 6,
  prereqs: ['orbital-velocity'],
  latex: 'v_{\\text{esc}} = \\sqrt{\\dfrac{2\\mu_\\odot}{r}}',
  inputs: [
    {
      key: 'distanceAu',
      labelKey: 'lab.f.solesc.distance',
      units: 'AU',
      kind: 'number',
      default: 1,
      min: 0.1,
      max: 50,
    },
  ],
  outputs: [{ key: 'vEsc', labelKey: 'lab.f.solesc.vesc', units: 'km/s' }],
  compute: ({ distanceAu }) => {
    if (!Number.isFinite(distanceAu) || distanceAu <= 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.solesc.err-distance' },
        assumptions: ['lab.assume.point-mass'],
      } satisfies FormulaResult;
    }
    const vEsc = escapeVelocityKms(distanceAu * AU_TO_KM, MU_SUN_KM3_S2);
    const points: Vec2[] = [];
    for (const au of logSpace(0.2, 30, 80)) {
      points.push({ x: au, y: escapeVelocityKms(au * AU_TO_KM, MU_SUN_KM3_S2) });
    }
    return {
      values: { vEsc: { value: vEsc, units: 'km/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.point-mass', 'lab.assume.sun-only'],
      figure: {
        kind: 'curve',
        drag: { inputKey: 'distanceAu' },
        provenance: { fidelity: 'computed', module: 'mechanics/orbits' },
        assumptions: ['lab.assume.sun-only'],
        x: { labelKey: 'lab.axis.distance-au', units: 'AU', scale: 'log' },
        y: { labelKey: 'lab.axis.speed', units: 'km/s' },
        series: [{ points }],
        marks: [
          { at: { x: distanceAu, y: vEsc }, labelKey: 'lab.mark.you-are-here', kind: 'point' },
        ],
      },
    } satisfies FormulaResult;
  },
};

/**
 * Heliocentric escape Δv (M6) — you're NOT starting from rest: a craft at Earth already
 * shares Earth's ~29.8 km/s orbit of the Sun. So the extra speed to leave is only
 * v_esc − v_orbital ≈ 42.1 − 29.8 ≈ 12.3 km/s (a prograde departure spends the orbital
 * motion you already have). Honest assumption: this is the heliocentric Δv, ON TOP of
 * climbing out of the departure planet's own gravity well.
 */
export const heliocentricEscapeDv: FormulaDef<{ escapeKms: number; orbitalKms: number }> = {
  id: 'heliocentric-escape-dv',
  titleKey: 'lab.f.helesc.title',
  inWordsKey: 'lab.f.helesc.in-words',
  citationKey: 'propulsion/c3',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Characteristic_energy', source: 'wikipedia' },
  domain: 'transfer',
  tier: 7,
  prereqs: ['solar-escape-velocity'],
  latex: '\\Delta v = v_{\\text{esc}} - v_{\\text{orb}}',
  inputs: [
    {
      key: 'escapeKms',
      labelKey: 'lab.f.helesc.escape',
      units: 'km/s',
      kind: 'number',
      default: 42.1,
      min: 0,
      max: 100,
    },
    {
      key: 'orbitalKms',
      labelKey: 'lab.f.helesc.orbital',
      units: 'km/s',
      kind: 'number',
      default: 29.78, // Earth's mean heliocentric speed
      min: 0,
      max: 100,
    },
  ],
  outputs: [{ key: 'dvKms', labelKey: 'lab.f.helesc.dv', units: 'km/s' }],
  compute: ({ escapeKms, orbitalKms }) => {
    if (!Number.isFinite(escapeKms) || !Number.isFinite(orbitalKms)) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions: ['lab.assume.prograde-launch'],
      } satisfies FormulaResult;
    }
    const dv = Math.max(0, escapeKms - orbitalKms);
    return {
      values: { dvKms: { value: dv, units: 'km/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.prograde-launch', 'lab.assume.ignore-planet-well'],
      figure: {
        kind: 'dv-waterfall',
        provenance: { fidelity: 'computed', module: 'mechanics/orbits' },
        assumptions: ['lab.assume.prograde-launch'],
        segments: [
          { labelKey: 'lab.f.helesc.orbital', dv: orbitalKms, kind: 'gain' },
          { labelKey: 'lab.f.helesc.escape', dv: escapeKms, kind: 'cost' },
        ],
      },
    } satisfies FormulaResult;
  },
};

/**
 * Oberth departure Δv (M6) — the honest cost of leaving, and the twist that makes it
 * possible. You need a hyperbolic-excess speed v∞ (the ~12.3 km/s heliocentric figure)
 * once clear of the planet — but you don't buy it in open space. You burn from a LOW
 * parking orbit, deep in the planet's gravity well, where kinetic energy is cheap: the
 * Oberth effect. From LEO the Δv to reach v∞ = 12.3 is only ~8.7 km/s, not 12.3 —
 * v_periapsis = √(v∞² + v_esc²), Δv = v_periapsis − v_circular. That ~8.7 IS within a
 * strong chemical upper stage: New Horizons launched straight onto a Sun-escaping orbit.
 */
export const oberthDepartureDv: FormulaDef<{ vInfKms: number; body: string; altitudeKm: number }> =
  {
    id: 'oberth-departure-dv',
    titleKey: 'lab.f.oberth.title',
    inWordsKey: 'lab.f.oberth.in-words',
    citationKey: 'propulsion/oberth-effect',
    alsoScience: ['propulsion/v-infinity', 'mission-phases/trans-x-injection'],
    learnMore: { url: 'https://en.wikipedia.org/wiki/Oberth_effect', source: 'wikipedia' },
    domain: 'transfer',
    tier: 7,
    prereqs: ['heliocentric-escape-dv'],
    latex: '\\Delta v = \\sqrt{v_\\infty^2 + v_{\\text{esc}}^2} - v_{\\text{circ}}',
    inputs: [
      {
        key: 'vInfKms',
        labelKey: 'lab.f.oberth.vinf',
        units: 'km/s',
        kind: 'number',
        default: 12.3,
        min: 0,
        max: 100,
      },
      {
        key: 'body',
        labelKey: 'lab.f.oberth.body',
        units: '',
        kind: 'body',
        default: 'earth',
        bodyIds: [...ORBIT_BODY_IDS],
      },
      {
        key: 'altitudeKm',
        labelKey: 'lab.f.oberth.altitude',
        units: 'km',
        kind: 'number',
        default: 200,
        min: 100,
        max: 2000,
      },
    ],
    outputs: [{ key: 'dvFromLeo', labelKey: 'lab.f.oberth.dv', units: 'km/s' }],
    compute: ({ vInfKms, body, altitudeKm }) => {
      const loc = locationModel(body);
      if (!loc) {
        const values: Record<string, Quantity> = {};
        return {
          values,
          status: { ok: false, reasonKey: 'lab.f.orbits.err-unknown-body' },
          assumptions: ['lab.assume.point-mass'],
        } satisfies FormulaResult;
      }
      if (!Number.isFinite(vInfKms) || !Number.isFinite(altitudeKm) || vInfKms < 0) {
        const values: Record<string, Quantity> = {};
        return {
          values,
          status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
          assumptions: ['lab.assume.point-mass'],
        } satisfies FormulaResult;
      }
      const rKm = loc.rKm + altitudeKm;
      const vCirc = circularVelocityKms(rKm, loc.muKm3s2);
      const vEscLeo = escapeVelocityKms(rKm, loc.muKm3s2);
      const vPeri = Math.sqrt(vInfKms * vInfKms + vEscLeo * vEscLeo);
      const dv = vPeri - vCirc;
      return {
        values: { dvFromLeo: { value: dv, units: 'km/s' } },
        status: { ok: true },
        assumptions: ['lab.assume.point-mass', 'lab.assume.impulsive-burn'],
        figure: {
          kind: 'dv-waterfall',
          provenance: { fidelity: 'computed', module: 'mechanics/orbits' },
          assumptions: ['lab.assume.impulsive-burn'],
          segments: [
            { labelKey: 'lab.f.oberth.periapsis', dv: vPeri, kind: 'cost' },
            { labelKey: 'lab.f.oberth.circular', dv: vCirc, kind: 'gain' },
          ],
        },
      } satisfies FormulaResult;
    },
  };

/**
 * Gravity assist (M6) — the slingshot. In the planet's frame a flyby is elastic (speed in
 * = speed out), but that frame is MOVING at the planet's orbital velocity, so in the Sun's
 * frame your speed can change by up to Δv = 2·v∞ — a full 180° reversal of your velocity
 * relative to the planet. The SIGN is geometry: pass behind the planet and it flings you
 * forward (a boost, what M6 uses to escape); pass in front and it slows you down — the same
 * slingshot run backwards (MESSENGER braked into Mercury, Parker keeps dropping at the Sun).
 * The magnitude here is the honest UPPER bound; real flybys turn less than 180°. A massive,
 * fast planet like Jupiter bends hardest, which is why the outer-system probes flew past it.
 */
export const gravityAssist: FormulaDef<{ vInfKms: number; periapsisRadii: number }> = {
  id: 'gravity-assist',
  titleKey: 'lab.f.grav.title',
  inWordsKey: 'lab.f.grav.in-words',
  citationKey: 'transfers/gravity-assist',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Gravity_assist', source: 'wikipedia' },
  domain: 'transfer',
  tier: 7,
  prereqs: [],
  latex: '\\Delta v_{\\max} = 2\\,v_\\infty',
  inputs: [
    {
      key: 'vInfKms',
      labelKey: 'lab.f.grav.vinf',
      units: 'km/s',
      kind: 'number',
      default: 6, // a representative outer-planet approach speed
      min: 0,
      max: 30,
    },
    {
      // the closest approach, in Jupiter radii: it bounds the turn (the same input as the chain)
      key: 'periapsisRadii',
      labelKey: 'lab.f.assistchain.periapsis',
      units: '',
      kind: 'number',
      default: 2,
      min: 1.05,
      max: 100,
      step: 0.05,
    },
  ],
  outputs: [{ key: 'boost', labelKey: 'lab.f.grav.boost', units: 'km/s' }],
  compute: ({ vInfKms, periapsisRadii = 2 }) => {
    if (!Number.isFinite(vInfKms) || vInfKms < 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions: ['lab.assume.patched-conic'],
      } satisfies FormulaResult;
    }
    const boost = 2 * vInfKms; // ideal 180° turn — the ceiling, rarely reached
    // The figure's flyby, at Jupiter (both goals fly there): the turn the closest approach
    // allows, sin(δ/2) = 1/e with e = 1 + r_p v∞²/µ (µ: JPL's GM), and in the Sun's frame the
    // arrival of a Hohmann leg, at its aphelion, slower than Jupiter, v∞ pointing straight back
    // against its motion. A turn either way then raises the speed by the same amount.
    const jup = locationModel('jupiter')!;
    const rpRadii = Number.isFinite(periapsisRadii) ? Math.max(1, periapsisRadii) : 2;
    // closest approach in Jupiter's equatorial radii (R16), as NASA gives flyby distances
    const rJupKm = EQUATORIAL_RADIUS_KM.jupiter;
    const rpKm = rpRadii * rJupKm;
    const v2j = VOYAGER2_FLYBYS.find((f) => f.planet === 'jupiter')!;
    const ecc = vInfKms > 0 ? 1 + (rpKm * vInfKms * vInfKms) / jup.muKm3s2 : Infinity;
    const turnRad = vInfKms > 0 ? 2 * Math.asin(1 / ecc) : Math.PI;
    const planetKms = Math.sqrt(MU_SUN_KM3_S2 / (HELIO_ORBIT_AU.jupiter * AU_TO_KM));
    const inVec: [number, number] = [planetKms - vInfKms, 0];
    const outVec: [number, number] = [
      planetKms - vInfKms * Math.cos(turnRad),
      vInfKms * Math.sin(turnRad),
    ];
    const gainKms = Math.hypot(outVec[0], outVec[1]) - Math.abs(inVec[0]);
    return {
      values: { boost: { value: boost, units: 'km/s' } },
      status: { ok: true },
      assumptions: ['lab.assume.patched-conic', 'lab.assume.ideal-deflection'],
      figure: {
        kind: 'assist-turn',
        provenance: { fidelity: 'computed', module: 'mechanics/orbits' },
        assumptions: ['lab.assume.ideal-deflection'],
        vInfKms,
        turnDeg: (turnRad * 180) / Math.PI,
        boostKms: boost,
        planetLabelKey: 'lab.body.jupiter',
        planetRadiusKm: rJupKm,
        muKm3s2: jup.muKm3s2,
        periapsisRadii: rpRadii,
        eccentricity: ecc,
        planetKms,
        helioIn: inVec,
        helioOut: outVec,
        gainKms,
        drag: { inputKey: 'periapsisRadii', min: 1.05, max: 100 },
        // Voyager 2's own Jupiter flyby, for scale: its v∞ in and out from JPL Horizons
        voyager2: {
          vInfInKms: v2j.vInfInKms,
          vInfOutKms: v2j.vInfOutKms,
        },
      },
    } satisfies FormulaResult;
  },
};

/**
 * Escape verdict (M6 payoff), in one frame: the Sun's (lab-visuals item 10, operator 2026-12-08).
 * The rocket's Δv is burned at perigee of a 200 km parking orbit; the Oberth relation turns it
 * into the v∞ it leaves Earth with, v∞ = √((v_circ + Δv)² − v_esc²), added along Earth's motion.
 * The craft then coasts out and flies past up to four outer planets (`assistTour`, the tour card's
 * model). The verdict compares its speed around the Sun after the last flyby with the Sun's escape
 * speed at that distance, √(2µ/r): the margin. It replaced "capacity + assist − required", which
 * added a speed gain in the Sun's frame to a Δv budget from low orbit.
 *
 * A strong chemical stage (8.5 km/s) leaves Earth at 41.8 km/s around the Sun, a hair under the
 * 42.1 needed at 1 AU; a New Horizons-class 9 km/s clears it alone. Fail-honest when the craft
 * cannot leave Earth, falls short of the next planet, or stays bound after the last flyby.
 */
const PARKING_ALT_KM = 200;
export const escapeVerdict: FormulaDef<{
  capacityKms: number;
  flybys: number;
  periapsisRadii: number;
}> = {
  id: 'escape-verdict',
  titleKey: 'lab.f.escverd.title',
  inWordsKey: 'lab.f.escverd.in-words',
  citationKey: 'orbits/escape-velocity',
  learnMore: {
    url: 'http://hyperphysics.phy-astr.gsu.edu/hbase/vesc.html',
    source: 'hyperphysics',
  },
  domain: 'transfer',
  tier: 8,
  prereqs: ['heliocentric-escape-dv', 'gravity-assist'],
  latex: '\\text{margin} = v_{\\odot,\\text{after}} - \\sqrt{2\\mu_\\odot / r}',
  inputs: [
    {
      key: 'capacityKms',
      labelKey: 'lab.f.escverd.capacity',
      units: 'km/s',
      kind: 'number',
      default: 8.5, // a strong chemical upper stage's Δv from LEO
      min: 0,
      max: 20,
    },
    {
      key: 'flybys',
      labelKey: 'lab.f.assistchain.flybys',
      units: '',
      kind: 'number',
      default: 1,
      min: 0,
      max: 4,
      step: 1,
    },
    {
      key: 'periapsisRadii',
      labelKey: 'lab.f.assistchain.periapsis',
      units: '',
      kind: 'number',
      default: 2,
      min: 1.05,
      max: 50,
      step: 0.05,
    },
  ],
  outputs: [
    { key: 'margin', labelKey: 'lab.f.escverd.margin', units: 'km/s' },
    { key: 'departVInfKms', labelKey: 'lab.f.assistchain.vinf', units: 'km/s' },
    { key: 'finalKms', labelKey: 'lab.f.assistchain.final', units: 'km/s' },
  ],
  compute: ({ capacityKms, flybys, periapsisRadii }) => {
    const assumptions = [
      'lab.assume.burn-from-leo',
      'lab.assume.impulsive-burn',
      'lab.assume.patched-conic',
      'lab.assume.circular-orbits',
      'lab.assume.coplanar',
      'lab.assume.planets-aligned',
      'lab.assume.best-turn',
    ];
    const fail = (reasonKey: string): FormulaResult => ({
      values: {},
      status: { ok: false, reasonKey },
      assumptions,
    });
    if (
      ![capacityKms, flybys, periapsisRadii].every(Number.isFinite) ||
      capacityKms < 0 ||
      flybys < 0 ||
      periapsisRadii <= 1
    )
      return fail('lab.f.escape.err-input');
    const earth = locationModel('earth')!;
    const r = earth.rKm + PARKING_ALT_KM;
    const vPeri = circularVelocityKms(r, earth.muKm3s2) + capacityKms;
    const vEsc = escapeVelocityKms(r, earth.muKm3s2);
    if (vPeri < vEsc) return fail('lab.f.escverd.err-earth');
    const departVInfKms = Math.sqrt(vPeri * vPeri - vEsc * vEsc);
    const tour = assistTour(departVInfKms, Math.round(flybys), periapsisRadii);
    const last = tour.flybys.at(-1);
    const rAu = last?.rAu ?? HELIO_ORBIT_AU.earth;
    const finalKms = last?.vOutKms ?? tour.departKms;
    const margin = finalKms - Math.sqrt((2 * MU_SUN_KM3_S2) / (rAu * AU_TO_KM));
    const figure = {
      kind: 'assist-staircase' as const,
      provenance: { fidelity: 'computed' as const, module: 'mechanics/assist-tour' },
      assumptions: ['lab.assume.planets-aligned', 'lab.assume.best-turn'],
      departKms: tour.departKms,
      trace: tourTrace(tour),
      escapeAt1AuKms: SOLAR_ESCAPE_1AU_KMS,
      flybys: tour.flybys.map((f) => ({
        planetLabelKey: `lab.body.${f.planet}`,
        rAu: f.rAu,
        vInKms: f.vInKms,
        vOutKms: f.vOutKms,
        gainKms: f.gainKms,
        turnDeg: f.turnDeg,
      })),
      stoppedAtLabelKey: tour.stoppedAt ? `lab.body.${tour.stoppedAt}` : undefined,
      escapes: tour.escapes,
      voyager2,
    };
    const values: Record<string, Quantity> = {
      margin: { value: margin, units: 'km/s' },
      departVInfKms: { value: departVInfKms, units: 'km/s' },
      finalKms: { value: finalKms, units: 'km/s' },
    };
    if (tour.stoppedAt)
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escverd.err-short' },
        assumptions,
        figure,
      } satisfies FormulaResult;
    return {
      values,
      status: tour.escapes
        ? { ok: true }
        : { ok: false, reasonKey: 'lab.f.escverd.err-insufficient' },
      assumptions,
      figure,
    } satisfies FormulaResult;
  },
};

/**
 * Gravity-assist TOUR (Family C synthesis): leave Earth, then fly past Jupiter, Saturn, Uranus and
 * Neptune in turn (`assistTour`, patched conics on circular coplanar orbits). Each planet's
 * approach speed comes from the orbit the previous flyby left, and each turn is limited by the
 * closest approach, so the gains are unequal and shrink along the tour. It replaced the
 * "N × 2 v∞" ceiling (2026-12-07), which reached 80 km/s for four flybys, about twice the Sun's
 * escape speed at 1 AU. The figure plots speed around the Sun against distance, with the solar
 * escape speed √(2µ☉/r) as the line to beat.
 */
export const assistChain: FormulaDef<{
  flybys: number;
  departVInfKms: number;
  periapsisRadii: number;
}> = {
  id: 'assist-chain',
  titleKey: 'lab.f.assistchain.title',
  inWordsKey: 'lab.f.assistchain.in-words',
  citationKey: 'transfers/gravity-assist',
  learnMore: { url: 'https://en.wikipedia.org/wiki/Gravity_assist', source: 'wikipedia' },
  domain: 'transfer',
  tier: 8,
  prereqs: ['gravity-assist'],
  latex: '\\sin\\tfrac{\\delta}{2} = \\dfrac{1}{1 + r_p v_\\infty^2/\\mu}',
  inputs: [
    {
      key: 'flybys',
      labelKey: 'lab.f.assistchain.flybys',
      units: '',
      kind: 'number',
      default: 4, // Voyager 2's tour: Jupiter, Saturn, Uranus, Neptune
      min: 1,
      max: 4,
      step: 1,
    },
    {
      key: 'departVInfKms',
      labelKey: 'lab.f.assistchain.vinf',
      units: 'km/s',
      kind: 'number',
      default: 8.8, // the Earth → Jupiter Hohmann departure v∞ (interplanetary-transfer card)
      min: 0,
      max: 20,
    },
    {
      key: 'periapsisRadii',
      labelKey: 'lab.f.assistchain.periapsis',
      units: '',
      kind: 'number',
      default: 2,
      min: 1.05,
      max: 50,
      step: 0.05,
    },
  ],
  outputs: [
    { key: 'gainKms', labelKey: 'lab.f.assistchain.total', units: 'km/s' },
    { key: 'finalKms', labelKey: 'lab.f.assistchain.final', units: 'km/s' },
  ],
  compute: ({ flybys, departVInfKms, periapsisRadii }) => {
    const assumptions = [
      'lab.assume.patched-conic',
      'lab.assume.circular-orbits',
      'lab.assume.coplanar',
      'lab.assume.planets-aligned',
      'lab.assume.best-turn',
    ];
    if (
      ![flybys, departVInfKms, periapsisRadii].every(Number.isFinite) ||
      Math.round(flybys) < 1 ||
      departVInfKms < 0 ||
      periapsisRadii <= 1
    ) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.escape.err-input' },
        assumptions,
      } satisfies FormulaResult;
    }
    const tour = assistTour(departVInfKms, flybys, periapsisRadii);
    if (tour.flybys.length === 0) {
      const values: Record<string, Quantity> = {};
      return {
        values,
        status: { ok: false, reasonKey: 'lab.f.assistchain.err-short' },
        assumptions,
      } satisfies FormulaResult;
    }
    const last = tour.flybys[tour.flybys.length - 1];
    const gainKms = tour.flybys.reduce((a, f) => a + f.gainKms, 0);
    return {
      values: {
        gainKms: { value: gainKms, units: 'km/s' },
        finalKms: { value: last.vOutKms, units: 'km/s' },
      },
      status: { ok: true },
      assumptions,
      figure: {
        kind: 'assist-staircase',
        provenance: { fidelity: 'computed', module: 'mechanics/assist-tour' },
        assumptions: ['lab.assume.planets-aligned', 'lab.assume.best-turn'],
        departKms: tour.departKms,
        trace: tourTrace(tour),
        escapeAt1AuKms: SOLAR_ESCAPE_1AU_KMS,
        flybys: tour.flybys.map((f) => ({
          planetLabelKey: `lab.body.${f.planet}`,
          rAu: f.rAu,
          vInKms: f.vInKms,
          vOutKms: f.vOutKms,
          gainKms: f.gainKms,
          turnDeg: f.turnDeg,
        })),
        stoppedAtLabelKey: tour.stoppedAt ? `lab.body.${tour.stoppedAt}` : undefined,
        escapes: tour.escapes,
        voyager2,
      },
    } satisfies FormulaResult;
  },
};

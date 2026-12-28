/**
 * The goal registry (S2c · RFC-037 Amendment 01, Contract 5). A `Goal` is an
 * ordered curriculum path over registered formulas — simultaneously the learner's
 * lesson, the S2.5 workbench validation scenario, and an engineering acceptance
 * anchor. The `Goal`/`GoalStep` shapes are frozen in `spec.ts`.
 *
 * Coverage is bidirectional (goals.test.ts): every registered formula must be
 * reachable from ≥1 goal (or explicitly on NOT_A_GOAL_FORMULA), AND every wire
 * must name a real upstream output with matching units (no implicit conversion).
 *
 * Each goal also carries a `connection` (v0.9 reality-punch): the "so what" panel
 * that links the lesson's conclusion out to the real missions, vehicles, programs
 * and launch sites in Orrery that live this physics — plus the citizen-science hook.
 * Every `href` is an INTERNAL route; its target id is checked against the real data
 * index by goals.test.ts (check-internal-links only sees the query-stripped path).
 *
 * Ladder order (the natural mission arc): launch → land on Earth → reach the Moon →
 * land on the Moon → get to Mars → land on Mars. The three landings share the SAME
 * physics (terminal velocity + a soft-landing check); the BODY's atmosphere changes
 * the answer — thick air (Earth) nearly lands you on a chute alone, no air (Moon)
 * forces an all-powered descent, thin air (Mars) leaves you needing a big supplement.
 */
import { REFERENCE_CASES } from '../reference-cases';
import type { Goal } from '../spec';

/**
 * M1 "launch a rocket" — the first-principles critical path: force → weight →
 * momentum → thrust-beats-weight → the rocket equation → the Δv verdict. The
 * verdict rung WIRES its capacity from Tsiolkovsky's Δv output (exercises the
 * `wiresFrom` model — Fable-5 r2/NEW-5).
 */
export const launchARocket: Goal = {
  id: 'launch-a-rocket',
  titleKey: 'lab.goal.launch-a-rocket.title',
  descriptionKey: 'lab.goal.launch-a-rocket.desc',
  family: 'spaceflight',
  tier: 1,
  prereqs: [],
  path: [
    { formulaId: 'newton-second-law', narrativeKey: 'lab.goal.lar.force' },
    { formulaId: 'weight', narrativeKey: 'lab.goal.lar.weight' },
    { formulaId: 'momentum', narrativeKey: 'lab.goal.lar.momentum' },
    { formulaId: 'thrust-from-flow', narrativeKey: 'lab.goal.lar.thrust' },
    { formulaId: 'twr', narrativeKey: 'lab.goal.lar.twr' },
    { formulaId: 'tsiolkovsky', narrativeKey: 'lab.goal.lar.tsiolkovsky' },
    { formulaId: 'launch-site', narrativeKey: 'lab.goal.lar.launch-site' },
    { formulaId: 'dv-to-orbit', narrativeKey: 'lab.goal.lar.required' },
    {
      formulaId: 'reach-orbit-verdict',
      narrativeKey: 'lab.goal.lar.verdict',
      challengeKey: 'lab.goal.lar.challenge',
      // The payoff wires the rocket's Δv (Tsiolkovsky), the launch-site head-start,
      // AND the DERIVED Δv-to-orbit (no magic 9.4) — a better site buys margin, and
      // switching worlds updates the target honestly.
      wiresFrom: [
        { fromStep: 5, output: 'deltaV', toInput: 'capacityKms' },
        { fromStep: 6, output: 'boost', toInput: 'boostKms' },
        { fromStep: 7, output: 'required', toInput: 'requiredKms' },
      ],
    },
  ],
  connection: {
    whyKey: 'lab.conn.lar.why',
    rockets: ['soyuz-fregat', 'pslv-xl', 'falcon-heavy'],
    hookKey: 'lab.conn.lar.hook',
    links: [
      { labelKey: 'lab.conn.lar.kourou', href: '/earth?site=kourou-ela-3', agency: 'ESA' },
      { labelKey: 'lab.conn.lar.cape', href: '/earth?site=lc-39a', agency: 'NASA' },
      {
        labelKey: 'lab.conn.lar.baikonur',
        href: '/earth?site=baikonur-1-5',
        agency: 'Roscosmos',
      },
      { labelKey: 'lab.conn.lar.wenchang', href: '/earth?site=wenchang-lc-101', agency: 'CNSA' },
      { labelKey: 'lab.conn.lar.sriharikota', href: '/earth?site=sriharikota-slp', agency: 'ISRO' },
      { labelKey: 'lab.conn.lar.vostok1', href: '/fly?mission=vostok-1', agency: 'Roscosmos' },
    ],
  },
};

/**
 * "Scale a rocket" — the design depth behind M1. M1 asks "does my Δv clear the bar?";
 * this asks "so what rocket does that TAKE?" The first-principles cascade: payload → gross
 * mass (the rocket equation solved for mass, with the single-stage wall) → liftoff thrust →
 * engine count → why you must stage → when to strap on boosters. Every rung ties to a real
 * engine or launcher: the same job builds a 9-Merlin Falcon 9, a 5-F-1 Saturn V, or a
 * single-RD-180 Atlas V with solids. Two rungs WIRE the gross mass; one wires the thrust.
 */
export const scaleARocket: Goal = {
  id: 'scale-a-rocket',
  titleKey: 'lab.goal.scale-rocket.title',
  descriptionKey: 'lab.goal.scale-rocket.desc',
  family: 'spaceflight',
  tier: 1,
  prereqs: ['launch-a-rocket'],
  path: [
    {
      formulaId: 'rocket-sizing',
      narrativeKey: 'lab.goal.sar.size',
      challengeKey: 'lab.goal.sar.challenge',
    },
    {
      formulaId: 'liftoff-thrust',
      narrativeKey: 'lab.goal.sar.thrust',
      wiresFrom: [{ fromStep: 0, output: 'grossMassKg', toInput: 'grossMassKg' }],
    },
    {
      formulaId: 'engine-count',
      narrativeKey: 'lab.goal.sar.engines',
      wiresFrom: [{ fromStep: 1, output: 'thrustN', toInput: 'thrustN' }],
    },
    { formulaId: 'staging', narrativeKey: 'lab.goal.sar.stage' },
    {
      formulaId: 'booster-count',
      narrativeKey: 'lab.goal.sar.boosters',
      wiresFrom: [{ fromStep: 0, output: 'grossMassKg', toInput: 'grossMassKg' }],
    },
    {
      // The finale: the whole chain on the biggest rocket ever built. Preset to Starship +
      // Super Heavy — 33 Raptors, ~76 MN, a ~5,000 t stainless-steel stack at TWR ~1.5.
      // 2.3 MN is the marketing-round Raptor figure; engine-registry.ts records the
      // measured 2258 kN variant — both are real, the round number reads better here.
      formulaId: 'cluster-thrust',
      narrativeKey: 'lab.goal.sar.starship',
      presetInputs: { engineCount: 33, engineThrustN: 2300000, grossMassKg: 5000000 },
    },
  ],
  connection: {
    whyKey: 'lab.conn.sar.why',
    rockets: ['pslv-xl', 'falcon-heavy', 'starship'],
    hookKey: 'lab.conn.sar.hook',
    links: [
      { labelKey: 'lab.conn.sar.starship', href: '/fleet?id=starship', agency: 'SpaceX' },
      { labelKey: 'lab.conn.sar.raptor', href: '/fleet?id=raptor', agency: 'SpaceX' },
      { labelKey: 'lab.conn.sar.falcon9', href: '/fleet?id=falcon-9', agency: 'SpaceX' },
      { labelKey: 'lab.conn.sar.merlin', href: '/fleet?id=merlin-1d', agency: 'SpaceX' },
      { labelKey: 'lab.conn.sar.saturnv', href: '/fleet?id=saturn-v', agency: 'NASA' },
      { labelKey: 'lab.conn.sar.f1', href: '/fleet?id=f-1', agency: 'NASA' },
      { labelKey: 'lab.conn.sar.atlasv', href: '/fleet?id=atlas-v', agency: 'ULA' },
      { labelKey: 'lab.conn.sar.ariane5', href: '/fleet?id=ariane-5', agency: 'ESA' },
      { labelKey: 'lab.conn.sar.n1', href: '/fleet?id=n1', agency: 'Roscosmos' },
    ],
  },
};

/**
 * "Reach orbit" — the step every mission needs before it can go anywhere, and the one the Lab
 * was skipping. Launching a rocket is not the same as reaching orbit: orbit is SPEED, not
 * height, and getting there costs far more than the ~7.8 km/s of orbital speed. This goal flies
 * the kernel's real gravity-turn integrator to reveal the "Δv tax" — gravity, drag and steering
 * losses that push the true cost to ~9.4 km/s. The learner manipulates payload + target
 * altitude and watches a heavy enough payload fall short of orbit.
 */
export const reachOrbit: Goal = {
  id: 'reach-orbit',
  titleKey: 'lab.goal.reach-orbit.title',
  descriptionKey: 'lab.goal.reach-orbit.desc',
  family: 'spaceflight',
  tier: 1,
  prereqs: ['launch-a-rocket'],
  path: [
    { formulaId: 'orbital-velocity', narrativeKey: 'lab.goal.ro.speed' },
    { formulaId: 'ascent-to-orbit', narrativeKey: 'lab.goal.ro.ascent' },
  ],
  connection: {
    whyKey: 'lab.conn.ro.why',
    rockets: ['soyuz-fregat', 'h3', 'falcon-heavy'],
    hookKey: 'lab.conn.ro.hook',
    links: [
      { labelKey: 'lab.conn.ro.sputnik', href: '/fly?mission=sputnik1', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.ro.vostok1', href: '/fly?mission=vostok-1', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.ro.falcon9', href: '/fleet?id=falcon-9', agency: 'SpaceX' },
      { labelKey: 'lab.conn.ro.iss', href: '/iss' },
    ],
    nextKey: 'lab.conn.ro.next',
  },
};

/**
 * M1.5 "land on Earth" — the return leg the very first spaceflights flew: ride a
 * rocket up, fall back under a parachute. It reuses the SAME terminal-velocity +
 * soft-landing-check as "land on Mars", but on Earth. The lesson: Earth's thick air
 * (ρ ≈ 1.2, ~60× Mars) does almost all the braking — a capsule that would smash in
 * at ~46 m/s bare is slowed to ~10 m/s under a chute, which a water splashdown or a
 * crushable couch survives. The identical craft hits Mars at ~50 m/s (M5 fails) and
 * gets NO braking on the airless Moon (M3, all-powered). Same rules; the body's air
 * changes the answer.
 */
export const landOnEarth: Goal = {
  id: 'land-on-earth',
  titleKey: 'lab.goal.land-earth.title',
  descriptionKey: 'lab.goal.land-earth.desc',
  family: 'spaceflight',
  tier: 2,
  prereqs: ['launch-a-rocket'],
  path: [
    // The full "come home" sequence — the seven minutes the arc was missing: deorbit →
    // re-entry heating → parachute → splashdown.
    { formulaId: 'deorbit-burn', narrativeKey: 'lab.goal.loe.deorbit' },
    { formulaId: 'entry-heating', narrativeKey: 'lab.goal.loe.entry' },
    // The knife-edge: you must hit the atmosphere within a narrow band of angles. From LEO it's
    // forgiving; the default here is a lunar return (11 km/s), where a ballistic corridor closes
    // and only a lifting entry gets you home — Apollo's problem.
    { formulaId: 'entry-corridor', narrativeKey: 'lab.goal.loe.corridor' },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.loe.capsule',
      presetInputs: { body: 'earth', areaM2: 10, massKg: 2000 },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.loe.parachute',
      presetInputs: { body: 'earth', areaM2: 200, massKg: 2000 },
    },
    {
      formulaId: 'soft-landing-check',
      narrativeKey: 'lab.goal.loe.verdict',
      // A water splashdown / crushable couch survives ~12 m/s; the chute brings the
      // capsule to ~10 m/s, so Earth PASSES — the success case the identical Mars craft
      // FAILS (M5). safeMs preset to the splashdown-survivable speed. Wires the parachute
      // rung (index 4, after deorbit + entry + corridor + capsule).
      presetInputs: { safeMs: 12 },
      wiresFrom: [{ fromStep: 4, output: 'vTerminal', toInput: 'terminalMs' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.loe.why',
    hookKey: 'lab.conn.loe.hook',
    links: [
      { labelKey: 'lab.conn.loe.vostok1', href: '/fly?mission=vostok-1', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.loe.freedom7', href: '/fly?mission=freedom-7', agency: 'NASA' },
      { labelKey: 'lab.conn.loe.friendship7', href: '/fly?mission=friendship-7', agency: 'NASA' },
      { labelKey: 'lab.conn.loe.dragon', href: '/fleet?id=crew-dragon', agency: 'SpaceX' },
      { labelKey: 'lab.conn.loe.soyuz', href: '/fleet?id=soyuz-ms', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.loe.orion', href: '/fleet?id=orion', agency: 'NASA' },
      { labelKey: 'lab.conn.loe.falcon9', href: '/fleet?id=falcon-9', agency: 'SpaceX' },
      // The corridor's real home: lunar & sample returns at ~11 km/s that HAD to fly a lifting
      // entry through a ~2° corridor.
      { labelKey: 'lab.conn.loe.apollo', href: '/fly?mission=apollo11', agency: 'NASA' },
      { labelKey: 'lab.conn.loe.osiris', href: '/fly?mission=osiris-rex', agency: 'NASA' },
    ],
    nextKey: 'lab.conn.loe.next',
  },
};

/**
 * "Move a thing" — the pre-rocket motion primitives a learner starts from:
 * drop a mass (free-fall), throw a mass (projectile). Covers the kinematics
 * formulas that aren't on the launch spine.
 */
export const motionFirstPrinciples: Goal = {
  id: 'motion-first-principles',
  titleKey: 'lab.goal.motion.title',
  descriptionKey: 'lab.goal.motion.desc',
  // The three laws the goal's two steps rest on.
  alsoScience: ['propulsion/newtons-laws'],
  family: 'cross-cutting',
  tier: 1,
  prereqs: [],
  path: [
    { formulaId: 'free-fall', narrativeKey: 'lab.goal.motion.drop' },
    { formulaId: 'projectile', narrativeKey: 'lab.goal.motion.throw' },
  ],
  connection: {
    whyKey: 'lab.conn.motion.why',
    hookKey: 'lab.conn.motion.hook',
    links: [
      { labelKey: 'lab.conn.motion.freedom7', href: '/fly?mission=freedom-7', agency: 'NASA' },
      { labelKey: 'lab.conn.motion.vostok1', href: '/fly?mission=vostok-1', agency: 'Roscosmos' },
    ],
  },
};

/**
 * M2 "reach the Moon" — from in-orbit to at-the-Moon. The first-principles path:
 * circular orbital velocity (you must ORBIT first) → vis-viva (the general speed
 * law) → the Hohmann transfer (the two-burn ellipse LEO→lunar distance) → the Δv
 * verdict, whose required Δv WIRES from the Hohmann total (exercises a wire into a
 * REUSED formula — delta-v-margin, same as M1 but a different output→input mapping).
 */
export const reachTheMoon: Goal = {
  id: 'reach-the-moon',
  titleKey: 'lab.goal.reach-moon.title',
  descriptionKey: 'lab.goal.reach-moon.desc',
  // Its connection panel tells Apollo 13's free-return story.
  alsoScience: ['transfers/free-return'],
  family: 'spaceflight',
  tier: 2,
  prereqs: ['launch-a-rocket'],
  path: [
    { formulaId: 'orbital-velocity', narrativeKey: 'lab.goal.rtm.orbit' },
    { formulaId: 'vis-viva', narrativeKey: 'lab.goal.rtm.visviva' },
    { formulaId: 'hohmann-transfer', narrativeKey: 'lab.goal.rtm.hohmann' },
    // The trans-lunar transfer in the Earth-centred frame — real TLI + LOI from the kernel's
    // geocentric Lambert, and the lead you need because the Moon moves ~62° during the coast
    // (kernel: moonTravelDeg ≈ 62.5° for the default ~4.7-day TOF — matches the lesson prose).
    { formulaId: 'cislunar-transfer', narrativeKey: 'lab.goal.rtm.cislunar' },
    {
      formulaId: 'delta-v-margin',
      narrativeKey: 'lab.goal.rtm.verdict',
      referenceCase: 'apollo11',
      wiresFrom: [{ fromStep: 2, output: 'total', toInput: 'requiredKms' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.rtm.why',
    rockets: ['sls-block-1', 'long-march-5', 'lvm3'],
    hookKey: 'lab.conn.rtm.hook',
    links: [
      { labelKey: 'lab.conn.rtm.apollo11', href: '/fly?mission=apollo11', agency: 'NASA' },
      { labelKey: 'lab.conn.rtm.apollo13', href: '/fly?mission=apollo13', agency: 'NASA' },
      { labelKey: 'lab.conn.rtm.luna16', href: '/fly?mission=luna16', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.rtm.change5', href: '/fly?mission=change5', agency: 'CNSA' },
      { labelKey: 'lab.conn.rtm.chandrayaan1', href: '/fly?mission=chandrayaan1', agency: 'ISRO' },
      { labelKey: 'lab.conn.rtm.saturn', href: '/fleet?id=saturn-v', agency: 'NASA' },
      { labelKey: 'lab.conn.rtm.csm', href: '/fleet?id=apollo-csm-block-ii', agency: 'NASA' },
      { labelKey: 'lab.conn.rtm.program', href: '/programs/apollo', agency: 'NASA' },
    ],
  },
};

/**
 * M3 "land on the Moon" — from lunar orbit to the surface. Reuses the now body-
 * parametric rungs (orbital-velocity + TWR, preset to the Moon) and adds the powered-
 * descent burn: circle the Moon → thrust must beat lunar gravity to control the fall →
 * the descent Δv (cancel orbital speed + gravity loss) → do you have the fuel to land
 * softly? `presetInputs` puts the shared formulas on the Moon; the descent Δv wires
 * into the verdict's required.
 */
export const landOnTheMoon: Goal = {
  id: 'land-on-the-moon',
  titleKey: 'lab.goal.land-moon.title',
  descriptionKey: 'lab.goal.land-moon.desc',
  family: 'spaceflight',
  tier: 3,
  prereqs: ['reach-the-moon'],
  path: [
    {
      formulaId: 'orbital-velocity',
      narrativeKey: 'lab.goal.ltm.orbit',
      presetInputs: { body: 'moon', altitudeKm: 100 },
    },
    { formulaId: 'twr', narrativeKey: 'lab.goal.ltm.twr', presetInputs: { body: 'moon' } },
    {
      formulaId: 'descent-burn',
      narrativeKey: 'lab.goal.ltm.descent',
      // Wires BOTH the orbital speed to cancel AND the lander's TWR — the descent Δv
      // now falls straight out of the two rungs above it (a better model than g·t).
      wiresFrom: [
        { fromStep: 0, output: 'vCirc', toInput: 'vOrbitKms' },
        { fromStep: 1, output: 'twr', toInput: 'twr' },
      ],
    },
    {
      formulaId: 'delta-v-margin',
      narrativeKey: 'lab.goal.ltm.verdict',
      // A lander's DESCENT stage carries ~2.5 km/s, not a full launch vehicle's 8.5 —
      // preset it so the margin is honestly tight (Apollo-class), not a fake landslide
      // (review M-2). The learner sees descent is margin-critical, which is the lesson.
      presetInputs: { capacityKms: 2.5 },
      wiresFrom: [{ fromStep: 2, output: 'descentDv', toInput: 'requiredKms' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.ltm.why',
    hookKey: 'lab.conn.ltm.hook',
    links: [
      { labelKey: 'lab.conn.ltm.apollo-lm', href: '/fleet?id=apollo-lm', agency: 'NASA' },
      { labelKey: 'lab.conn.ltm.apollo11', href: '/moon?site=apollo11', agency: 'NASA' },
      { labelKey: 'lab.conn.ltm.luna9', href: '/fly?mission=luna9', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.ltm.change4', href: '/moon?site=change4', agency: 'CNSA' },
      { labelKey: 'lab.conn.ltm.chandrayaan3', href: '/moon?site=chandrayaan3', agency: 'ISRO' },
      { labelKey: 'lab.conn.ltm.slim', href: '/moon?site=slim', agency: 'JAXA' },
      { labelKey: 'lab.conn.ltm.beresheet', href: '/fly?mission=beresheet', agency: 'SpaceIL' },
    ],
  },
};

/**
 * M4 "get to Mars" — the same Hohmann transfer as the Moon, one frame out: everything
 * orbits the Sun. Reuses interplanetary-transfer (Earth→Mars, heliocentric), teaches the
 * synodic launch window (~26 months), and the Δv verdict — honest that this Δv is FROM
 * Earth's solar orbit, on top of leaving Earth. The transfer total wires into the verdict.
 */
export const getToMars: Goal = {
  id: 'get-to-mars',
  titleKey: 'lab.goal.get-mars.title',
  descriptionKey: 'lab.goal.get-mars.desc',
  family: 'spaceflight',
  tier: 4,
  prereqs: ['reach-the-moon'],
  path: [
    { formulaId: 'interplanetary-transfer', narrativeKey: 'lab.goal.gtm.transfer' },
    { formulaId: 'launch-window', narrativeKey: 'lab.goal.gtm.window' },
    // The real launch-window optimizer: the porkchop plot, run on the kernel's Lambert solver.
    { formulaId: 'porkchop', narrativeKey: 'lab.goal.gtm.porkchop' },
    // Why the chart has a ridge: NASA's worked 2028 window, a Type II launch (RFC-043 §6.2).
    {
      formulaId: 'porkchop',
      narrativeKey: 'lab.goal.gtm.ridge',
      presetInputs: { window: '2028' },
    },
    {
      formulaId: 'delta-v-margin',
      narrativeKey: 'lab.goal.gtm.verdict',
      // A Mars-injection stage from Earth's solar orbit carries ~6 km/s — tight against
      // the ~5.6 heliocentric transfer Δv (honest margin, not a full launch vehicle's 8.5).
      presetInputs: { capacityKms: 6 },
      wiresFrom: [{ fromStep: 0, output: 'total', toInput: 'requiredKms' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.gtm.why',
    rockets: ['atlas-v-541', 'long-march-5', 'lvm3'],
    hookKey: 'lab.conn.gtm.hook',
    links: [
      { labelKey: 'lab.conn.gtm.perseverance', href: '/fly?mission=perseverance', agency: 'NASA' },
      { labelKey: 'lab.conn.gtm.tianwen1', href: '/fly?mission=tianwen1', agency: 'CNSA' },
      { labelKey: 'lab.conn.gtm.hope', href: '/fly?mission=hope-probe', agency: 'MBRSC' },
      { labelKey: 'lab.conn.gtm.mangalyaan', href: '/fly?mission=mangalyaan', agency: 'ISRO' },
      { labelKey: 'lab.conn.gtm.mars-express', href: '/fly?mission=mars-express', agency: 'ESA' },
      { labelKey: 'lab.conn.gtm.odyssey', href: '/fleet?id=mars-odyssey', agency: 'NASA' },
      { labelKey: 'lab.conn.gtm.atlas', href: '/fleet?id=atlas-v', agency: 'ULA' },
      { labelKey: 'lab.conn.gtm.program', href: '/programs/mars-rovers', agency: 'NASA' },
      { labelKey: 'lab.conn.gtm.planning', href: '/plan' },
    ],
  },
};

/**
 * "Reach Europa" (RFC-044 decision 2, both verdicts by the operator): the direct trip's cost on
 * its cheapest date, then two honest failures that explain why Europa Clipper and JUICE fly
 * gravity-assist tours. The rocket: Falcon Heavy cannot send Clipper's 5,800 kg to the direct
 * trip's C3 of 79 (SLS Block 1 can; Clipper was first planned on SLS, straight to Jupiter). The
 * spacecraft: Clipper's whole
 * tank (2,750 kg of propellant, NASA press kit; Isp 300 s assumed) buys ~1.9 km/s, the Europa
 * insertion alone needs ~5.4.
 */
export const reachEuropa: Goal = {
  id: 'reach-europa',
  titleKey: 'lab.goal.reach-europa.title',
  descriptionKey: 'lab.goal.reach-europa.desc',
  family: 'spaceflight',
  tier: 6,
  prereqs: ['get-to-mars'],
  path: [
    {
      formulaId: 'mission-dv',
      narrativeKey: 'lab.goal.re.direct',
      presetInputs: {
        destination: 'europa',
        type: 'ORBIT',
        departIso: '2028-12-28',
        tofDays: 1000,
      },
    },
    {
      formulaId: 'rocket-lift',
      narrativeKey: 'lab.goal.re.falcon',
      presetInputs: { rocket: 'falcon-heavy', massKg: 5800 },
      wiresFrom: [{ fromStep: 0, output: 'c3', toInput: 'c3' }],
    },
    {
      formulaId: 'rocket-lift',
      narrativeKey: 'lab.goal.re.sls',
      presetInputs: { rocket: 'sls-block-1', massKg: 5800 },
      wiresFrom: [{ fromStep: 0, output: 'c3', toInput: 'c3' }],
    },
    {
      formulaId: 'tsiolkovsky',
      narrativeKey: 'lab.goal.re.tank',
      presetInputs: { ispS: 300, m0Kg: 5800, mfKg: 3050 },
    },
    {
      formulaId: 'delta-v-margin',
      narrativeKey: 'lab.goal.re.verdict',
      wiresFrom: [
        { fromStep: 3, output: 'deltaV', toInput: 'capacityKms' },
        { fromStep: 0, output: 'arriveKms', toInput: 'requiredKms' },
      ],
    },
  ],
  connection: {
    whyKey: 'lab.conn.re.why',
    rockets: ['falcon-heavy', 'sls-block-1'],
    hookKey: 'lab.conn.re.hook',
    links: [
      { labelKey: 'lab.conn.re.clipper', href: '/fly?mission=europa-clipper', agency: 'NASA' },
      { labelKey: 'lab.conn.re.juice', href: '/fly?mission=juice', agency: 'ESA' },
      { labelKey: 'lab.conn.re.plan', href: '/plan?dest=europa' },
    ],
  },
};

/**
 * M5 "land on Mars" — the hardest landing, and the lesson is a FAILURE. Mars has air,
 * but ~1/60 of Earth's: terminal velocity is still hundreds of m/s, and even a huge
 * parachute only reaches tens of m/s. The soft-landing check comes up short → you must
 * fire engines (the sky-crane). Two terminal-velocity rungs (bare capsule, then a big
 * chute — presetInputs sets the area) feed the verdict, which fails HONEST: that's why
 * every Mars lander ends under power ("seven minutes of terror").
 */
export const landOnMars: Goal = {
  id: 'land-on-mars',
  titleKey: 'lab.goal.land-mars.title',
  descriptionKey: 'lab.goal.land-mars.desc',
  family: 'spaceflight',
  tier: 5,
  prereqs: ['get-to-mars'],
  path: [
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lom.terminal',
      presetInputs: { body: 'mars', areaM2: 10 },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lom.parachute',
      presetInputs: { body: 'mars', areaM2: 200 },
    },
    {
      formulaId: 'soft-landing-check',
      narrativeKey: 'lab.goal.lom.verdict',
      challengeKey: 'lab.goal.lom.challenge',
      wiresFrom: [{ fromStep: 1, output: 'vTerminal', toInput: 'terminalMs' }],
    },
    {
      formulaId: 'airbags-check',
      narrativeKey: 'lab.goal.lom.airbags',
      wiresFrom: [{ fromStep: 1, output: 'vTerminal', toInput: 'impactMs' }],
    },
    {
      formulaId: 'retro-descent',
      narrativeKey: 'lab.goal.lom.retro',
      wiresFrom: [{ fromStep: 1, output: 'vTerminal', toInput: 'terminalMs' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.lom.why',
    hookKey: 'lab.conn.lom.hook',
    links: [
      { labelKey: 'lab.conn.lom.pathfinder', href: '/mars?site=mars-pathfinder', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.opportunity', href: '/mars?site=opportunity', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.curiosity', href: '/mars?site=curiosity', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.perseverance', href: '/mars?site=perseverance', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.viking1', href: '/mars?site=viking1-lander', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.zhurong', href: '/mars?site=zhurong', agency: 'CNSA' },
      { labelKey: 'lab.conn.lom.mars3', href: '/mars?site=mars3', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.lom.schiaparelli', href: '/mars?site=schiaparelli', agency: 'ESA' },
      { labelKey: 'lab.conn.lom.vikingcraft', href: '/fleet?id=viking-1', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.persrover', href: '/fleet?id=perseverance', agency: 'NASA' },
      { labelKey: 'lab.conn.lom.currover', href: '/fleet?id=curiosity', agency: 'NASA' },
    ],
    nextKey: 'lab.conn.lom.next',
  },
};

/**
 * A8 "land on Venus" (#526 · P2) — the anti-Mars. Mars EDL is a knife-edge because the
 * atmosphere is too THIN to stop you; Venus flips every constraint: an atmosphere ~90×
 * Earth's surface pressure brakes an ~11.2 km/s direct entry (Venera-13) at over a
 * hundred g (R53: the early Venera dove steeply, Venera 4 at 78° and Venera 8 at 77°, at 450–500 g;
 * Venera 9–14 entered at about 20°, at 130–170 g), the entry corridor is wide, and drag alone lands
 * you — Venera-13 JETTISONED its parachute at ~47–50 km and fell the last ~hour on its
 * aeroshell disc, touching down near 7–8 m/s. The enemy is not the landing; it is the
 * ~460 °C surface that limits a lander's life to about an hour (Venera-13: 127 min vs a
 * 32-min design life). Science-reviewed 2026-09-02. Kernel check: entry-heating
 * 11.2 km/s @ 65°, H=15.9 km → ~134 g peak (Allen–Eggers; the steep early dive); the
 * corridor card flies Venera 13's entry (R53: 19.5°, β 387 kg/m²) → 151 g, corridor 8.1°–22.0°
 * at 170 g (2026-12-25); terminal-velocity venus/760 kg/3.2 m² → 6.6 m/s.
 */
export const landOnVenus: Goal = {
  id: 'land-on-venus',
  titleKey: 'lab.goal.land-venus.title',
  descriptionKey: 'lab.goal.land-venus.desc',
  family: 'spaceflight',
  tier: 6,
  prereqs: ['land-on-mars'],
  path: [
    {
      formulaId: 'entry-heating',
      narrativeKey: 'lab.goal.lov.entry',
      flownCases: false,
      presetInputs: { entryVelocityKms: 11.2, flightPathAngleDeg: 65, scaleHeightKm: 15.9 },
    },
    {
      formulaId: 'entry-corridor',
      narrativeKey: 'lab.goal.lov.corridor',
      presetInputs: {
        body: 'venus',
        // Venera 13 (R53): 11.2 km/s at -18 to -21 deg, beta 387 kg/m2, 138-167 g flown
        entryVelocityKms: REFERENCE_CASES.venera13.values.entrySpeed.value,
        flightPathAngleDeg: -REFERENCE_CASES.venera13.values.entryAngle.value,
        ballisticCoeff: REFERENCE_CASES.venera13.values.ballisticCoeff.value,
        gLimit: 170,
      },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lov.chute',
      presetInputs: { body: 'venus', massKg: 760, areaM2: 24 },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lov.aeroshell',
      presetInputs: { body: 'venus', massKg: 760, areaM2: 3.2 },
    },
    {
      formulaId: 'soft-landing-check',
      narrativeKey: 'lab.goal.lov.verdict',
      // Venera's shock-absorbing landing ring survived ~15 m/s; the aeroshell-only rung
      // (index 3) delivers ~6.6 m/s — Venus PASSES with no retro and no chute at
      // touchdown, the inverse of the M5 Mars failure.
      presetInputs: { safeMs: 15 },
      wiresFrom: [{ fromStep: 3, output: 'vTerminal', toInput: 'terminalMs' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.lov.why',
    hookKey: 'lab.conn.lov.hook',
    links: [
      { labelKey: 'lab.conn.lov.sevenmin', href: '/essays/seven-minutes' },
      { labelKey: 'lab.conn.lov.explore', href: '/explore' },
    ],
    nextKey: 'lab.conn.lov.next',
  },
};

/**
 * A8 "land on Titan" (#527 · P3) — the Huygens lesson: the GENTLEST landing target in the
 * solar system, and the sharpest version of the parachute paradox. Titan pairs a thick
 * atmosphere (1.45 bar of cold N₂, surface density ~5.3 kg/m³ — over 4× Earth's) with a
 * tenth of Earth's gravity, so a main parachute is TOO good: under Huygens' 8.3 m main
 * the probe would sink at walking pace and its batteries would die long before the
 * ground. So Huygens jettisoned the main after 15 minutes and rode a small drogue for
 * 2¼ hours, touching down at ~4.6 m/s. Science-reviewed pending; kernel check
 * (2026-09-03): entry 6.0 km/s @ 65°, H=40 km → ~15 g peak (Huygens recorded ~13 g);
 * tv titan/320 kg/54 m² → 1.4 m/s; tv titan/320 kg/5 m² → 4.7 m/s.
 */
export const landOnTitan: Goal = {
  id: 'land-on-titan',
  titleKey: 'lab.goal.land-titan.title',
  descriptionKey: 'lab.goal.land-titan.desc',
  family: 'spaceflight',
  tier: 6,
  prereqs: ['land-on-venus'],
  path: [
    {
      formulaId: 'entry-heating',
      narrativeKey: 'lab.goal.lot.entry',
      flownCases: false,
      presetInputs: { entryVelocityKms: 6.0, flightPathAngleDeg: 65, scaleHeightKm: 40 },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lot.main-chute',
      presetInputs: { body: 'titan', massKg: 320, areaM2: 54 },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lot.drogue',
      presetInputs: { body: 'titan', massKg: 320, areaM2: 5 },
    },
    {
      formulaId: 'soft-landing-check',
      narrativeKey: 'lab.goal.lot.verdict',
      // Huygens was built for a ~5–6 m/s impact; the drogue rung (index 2)
      // delivers ~4.7 m/s — Titan passes under a HAND-SIZED chute, no retro.
      presetInputs: { safeMs: 6 },
      wiresFrom: [{ fromStep: 2, output: 'vTerminal', toInput: 'terminalMs' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.lot.why',
    hookKey: 'lab.conn.lot.hook',
    links: [
      { labelKey: 'lab.conn.lot.huygens', href: '/fly?mission=huygens', agency: 'ESA' },
      { labelKey: 'lab.conn.lot.cassini', href: '/fly?mission=cassini', agency: 'NASA' },
      { labelKey: 'lab.conn.lot.explore', href: '/explore' },
    ],
    nextKey: 'lab.conn.lot.next',
  },
};

/**
 * A8 "dive into Jupiter" (#528 · P4) — the entry that is NOT a landing, deliberately.
 * Galileo's probe made the fastest atmospheric entry any craft has SURVIVED: 47.4 km/s
 * (the Galileo orbiter's 2003 disposal dive was faster, ~48.2 km/s, but transmitted
 * nothing), ~228 g peak deceleration, an entry energy (~1.1 GJ/kg) that ablated over
 * half its heat shield — and then there was nowhere to land. A gas giant has no
 * surface; the probe hung under its parachute and sank for 57.6 minutes — through a
 * strangely DRY hot spot with ~10× less water than predicted — until Jupiter's
 * pressure and heat crushed and finally vaporised it near ~23 bar. The ladder has NO
 * soft-landing verdict — fail-honest at the goal level: pretending a landing rung
 * exists would be the lie. Science-reviewed 2026-09-03. Kernel check: entry-heating
 * 47.4 km/s @ 8.6° (the documented nominal; corridor ±1.5°), H=27 km → 233 g,
 * 1123 MJ/kg; tv jupiter (1-bar datum, 121 kg module, 2.5 m chute) → ~70 m/s, sinking.
 */
export const probeJupiter: Goal = {
  id: 'probe-jupiter',
  titleKey: 'lab.goal.probe-jupiter.title',
  descriptionKey: 'lab.goal.probe-jupiter.desc',
  family: 'spaceflight',
  tier: 7,
  prereqs: ['land-on-titan'],
  path: [
    {
      formulaId: 'entry-corridor',
      narrativeKey: 'lab.goal.pj.corridor',
      presetInputs: {
        body: 'jupiter',
        entryVelocityKms: 47.4,
        flightPathAngleDeg: 8.6,
        gLimit: 250,
      },
    },
    {
      formulaId: 'entry-heating',
      narrativeKey: 'lab.goal.pj.entry',
      flownCases: false,
      // 8.6°: the probe's targeted entry angle, -8.6° ± 1.4° (REFERENCE_CASES.galileoProbe, R54)
      presetInputs: { entryVelocityKms: 47.4, flightPathAngleDeg: 8.6, scaleHeightKm: 27 },
    },
    {
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.pj.descent',
      presetInputs: { body: 'jupiter', massKg: 121, areaM2: 4.9 },
    },
  ],
  connection: {
    whyKey: 'lab.conn.pj.why',
    hookKey: 'lab.conn.pj.hook',
    links: [
      { labelKey: 'lab.conn.pj.galileo', href: '/fly?mission=galileo', agency: 'NASA' },
      { labelKey: 'lab.conn.pj.juno', href: '/fly?mission=juno', agency: 'NASA' },
      { labelKey: 'lab.conn.pj.explore', href: '/explore' },
    ],
    nextKey: 'lab.conn.pj.next',
  },
};

/**
 * "Engines of the world" (P7 · #531 — the goal that pulls the propulsion domain).
 * Three real engines from the kernel's registry teach the one trade every rocket
 * lives inside: thrust decides whether you leave the pad, exhaust velocity
 * (v_e = Isp·g0) decides how far you go. The F-1 is the brute — 6.77 MN, five per
 * Saturn V first stage, but each tonne of kerosene buys modest speed (Isp 304).
 * The RL10 is the surgeon — a fraction of a first-stage engine's thrust, never
 * meant for the pad (though DC-X flew VTOL hops on four of them), and its
 * hydrogen expander cycle reaches Isp ~450 in modern variants (427 in 1963);
 * it has flown upper stages since 1963. Raptor is the modern middle: full-flow
 * staged combustion holding methane Isp 350 vac at booster-class thrust. The
 * capstone wires the RL10's Isp into Tsiolkovsky at mass ratio 10 — ~10.2 km/s
 * where an F-1-class Isp yields ~6.9: same mass ratio, half again the speed
 * (the narrative carries the LH2 density caveat — hydrogen buys some of it
 * back in tankage). Kernel check (2026-09-06): ve f-1 2.98 km/s, rl10 4.41,
 * raptor 3.43; tsiolkovsky (450, 100000/10000) → 10.16 km/s.
 * Science-reviewed 2026-09-06 (Sonnet pass + Fable-5 deep pass): F-1 flow
 * corrected to 2.6 t/s total propellant; RL10 lift claims made DC-X-proof;
 * variant-qualified Isp; vacuum/pad regimes disclosed in every rung; registry
 * datasheet audit fixes applied (RL10C-1 coherent row, RD-107A/vikas/RD-253/
 * YF-100/H-1 vacuum Isps, Vulcain-2/Raptor/LR87 metadata).
 */
export const enginesOfTheWorld: Goal = {
  id: 'engines-of-the-world',
  titleKey: 'lab.goal.engines.title',
  descriptionKey: 'lab.goal.engines.desc',
  // The engines' propellants are the article's subject; no single card cites it.
  alsoScience: ['propulsion/fuels-and-oxidizers'],
  // FB6 (operator): engines is a propulsion CATALOG, not a guidance controller — it belongs
  // in the spaceflight ladder, and early (right after the basic rocket lessons) so the learner
  // meets engines before launch-a-rocket's thrust rung leans on them. Was systems/tier-4.
  family: 'spaceflight',
  tier: 2,
  prereqs: ['launch-a-rocket'],
  path: [
    {
      formulaId: 'engine-performance',
      narrativeKey: 'lab.goal.eng.f1',
      presetInputs: { engine: 'f-1' },
    },
    {
      formulaId: 'engine-performance',
      narrativeKey: 'lab.goal.eng.rl10',
      presetInputs: { engine: 'rl10' },
    },
    {
      formulaId: 'engine-performance',
      narrativeKey: 'lab.goal.eng.raptor',
      presetInputs: { engine: 'raptor' },
    },
    {
      // The punchline: the registry's Isp drives the rocket equation directly.
      formulaId: 'tsiolkovsky',
      narrativeKey: 'lab.goal.eng.tsiolkovsky',
      presetInputs: { m0Kg: 100000, mfKg: 10000 },
      wiresFrom: [{ fromStep: 1, output: 'ispS', toInput: 'ispS' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.eng.why',
    rockets: ['proton-m', 'ariane-6', 'h-iia'],
    hookKey: 'lab.conn.eng.hook',
    links: [
      { labelKey: 'lab.conn.eng.f1', href: '/fleet?id=f-1', agency: 'NASA' },
      { labelKey: 'lab.conn.eng.rl10', href: '/fleet?id=rl10', agency: 'NASA' },
      { labelKey: 'lab.conn.eng.raptor', href: '/fleet?id=raptor', agency: 'SpaceX' },
      { labelKey: 'lab.conn.eng.fleet', href: '/fleet' },
    ],
    nextKey: 'lab.conn.eng.next',
  },
};

/**
 * A8 "land on Mercury" (#530 · P6) — the landing NOBODY has flown, taught honestly as
 * a Δv problem. Mercury is the Moon's brutal big brother: airless (terminal-velocity
 * fails err-airless — a parachute is paper here) but with more than twice the Moon's
 * gravity, so low orbit is ~2.9 km/s (vs the Moon's 1.6) and the all-retro descent
 * bill lands near 4.4 km/s. The verdict rung deliberately reuses M3's Apollo-class
 * 2.5 km/s descent-stage capacity — the exact stage that lands on the Moon dies ~2
 * km/s short on Mercury. That cross-goal echo, plus the transfer cost that made even
 * ORBITING Mercury take MESSENGER six gravity assists, is why the surface is still
 * untouched. Kernel check (2026-09-03): orbital-velocity(mercury, 100 km) → 2.95
 * km/s; descent-burn(2.95, twr 3) → 4.42 km/s; margin vs 2.5 → −1.92 → fail-honest.
 * Science-reviewed 2026-09-03: BepiColombo cruise corrected to >8 years (arrives
 * late 2026, not "seven years"); MESSENGER 6.6 → "nearly seven years"; GM/radius,
 * gravity ratio, orbit speeds, 3.91 km/s impact, flyby counts (6 and 9), iron-core
 * and exosphere framing all verified against JPL/NASA/ESA/JAXA sources.
 */
export const landOnMercury: Goal = {
  id: 'land-on-mercury',
  titleKey: 'lab.goal.land-mercury.title',
  descriptionKey: 'lab.goal.land-mercury.desc',
  family: 'spaceflight',
  tier: 7,
  prereqs: ['land-on-the-moon'],
  path: [
    {
      // Fail-honest opener: no air → no terminal velocity → no chute, ever.
      formulaId: 'terminal-velocity',
      narrativeKey: 'lab.goal.lmc.chute',
      presetInputs: { body: 'mercury' },
    },
    {
      formulaId: 'orbital-velocity',
      narrativeKey: 'lab.goal.lmc.orbit',
      presetInputs: { body: 'mercury', altitudeKm: 100 },
    },
    {
      formulaId: 'descent-burn',
      narrativeKey: 'lab.goal.lmc.descent',
      presetInputs: { twr: 3 },
      wiresFrom: [{ fromStep: 1, output: 'vCirc', toInput: 'vOrbitKms' }],
    },
    {
      // The M3 echo: same 2.5 km/s Apollo-class capacity, now ~2 km/s short.
      formulaId: 'delta-v-margin',
      narrativeKey: 'lab.goal.lmc.verdict',
      presetInputs: { capacityKms: 2.5 },
      wiresFrom: [{ fromStep: 2, output: 'descentDv', toInput: 'requiredKms' }],
    },
  ],
  connection: {
    whyKey: 'lab.conn.lmc.why',
    hookKey: 'lab.conn.lmc.hook',
    links: [
      { labelKey: 'lab.conn.lmc.messenger', href: '/fly?mission=messenger', agency: 'NASA' },
      { labelKey: 'lab.conn.lmc.bepicolombo', href: '/fleet?id=bepicolombo', agency: 'ESA' },
      { labelKey: 'lab.conn.lmc.explore', href: '/explore' },
    ],
    nextKey: 'lab.conn.lmc.next',
  },
};

/**
 * A8 "touch a small world" (#529 · P5) — the last landing frontier, where "landing"
 * stops meaning what it meant everywhere else. Five worlds, five real missions, one
 * inverted physics: escape velocities of 0.2–10 m/s mean the danger is not hitting
 * too hard but LEAVING by accident. The ladder: 67P's numbers (Philae's world) → the
 * bounce that nearly lost Philae when its harpoons failed (rebound ≈0.38 of a 1 m/s
 * touchdown, an apex of hundreds of metres, but under 67P's ~0.9 m/s escape — it
 * stayed) → Bennu, where the same class of push ESCAPES (fail-honest rung: e·v >
 * v_esc, no apex exists — why OSIRIS-REx only ever touched-and-went) → Ryugu, where
 * Hayabusa2's MINERVA-II rovers made bouncing the LOCOMOTION (torque-driven hops, no
 * wheels — wheels would fling you off) → Itokawa, the smallest world ever sampled →
 * Eros, the counterexample big enough (v_esc ~10 m/s) that NEAR Shoemaker — an
 * orbiter with no landing gear — set down at ~1.6 m/s and kept transmitting from the
 * surface. Kernel check (2026-09-03): 67P g=2.25e-4 m/s², vEsc=0.88 m/s;
 * bounce(67p, 1.0, 0.38) → 0.38 m/s, apex ~394 m, ok; bounce(bennu, 0.5, 0.5) →
 * 0.25 > vEsc 0.20 → err-escaped; bounce(ryugu, 0.25, 0.4) → 0.10 m/s, apex ~36 m;
 * itokawa vEsc 0.17; eros vEsc 10.3 (point-mass mean; local range ~3–17 by shape).
 * Science-reviewed 2026-09-03: 2 MAJOR fixed (rebound is 38% not "a third";
 * "largest asteroid sample" qualifier), ryugu GM corrected to the directly
 * measured 29.8, MINERVA hop claim aligned to the JAXA 15 m / 15 min spec,
 * Philae = three touchdowns, Hayabusa return year 2010; μ/R constants + the
 * fail-honest Bennu escape logic verified against ESA/NASA/JAXA sources.
 */
export const touchSmallWorld: Goal = {
  id: 'touch-small-world',
  titleKey: 'lab.goal.touch-small-world.title',
  descriptionKey: 'lab.goal.touch-small-world.desc',
  family: 'spaceflight',
  tier: 7,
  prereqs: ['land-on-titan'],
  path: [
    {
      formulaId: 'micro-g-surface',
      narrativeKey: 'lab.goal.tsw.microg',
      challengeKey: 'lab.goal.tsw.challenge',
      presetInputs: { body: 'comet_67p' },
    },
    {
      formulaId: 'touchdown-bounce',
      narrativeKey: 'lab.goal.tsw.philae',
      presetInputs: { body: 'comet_67p', touchdownMs: 1.0, restitution: 0.38 },
    },
    {
      // Fail-honest BY DESIGN: on Bennu the same class of bounce clears escape —
      // the formula reports err-escaped and no apex. That refusal IS the lesson.
      formulaId: 'touchdown-bounce',
      narrativeKey: 'lab.goal.tsw.bennu',
      presetInputs: { body: 'bennu', touchdownMs: 0.5, restitution: 0.5 },
    },
    {
      formulaId: 'touchdown-bounce',
      narrativeKey: 'lab.goal.tsw.ryugu',
      presetInputs: { body: 'ryugu', touchdownMs: 0.25, restitution: 0.4 },
    },
    {
      formulaId: 'micro-g-surface',
      narrativeKey: 'lab.goal.tsw.itokawa',
      presetInputs: { body: 'itokawa' },
    },
    {
      formulaId: 'micro-g-surface',
      narrativeKey: 'lab.goal.tsw.eros',
      presetInputs: { body: 'eros' },
    },
  ],
  connection: {
    whyKey: 'lab.conn.tsw.why',
    hookKey: 'lab.conn.tsw.hook',
    links: [
      { labelKey: 'lab.conn.tsw.rosetta', href: '/fly?mission=rosetta', agency: 'ESA' },
      { labelKey: 'lab.conn.tsw.hayabusa2', href: '/fly?mission=hayabusa2', agency: 'JAXA' },
      { labelKey: 'lab.conn.tsw.osirisrex', href: '/fly?mission=osiris-rex', agency: 'NASA' },
      { labelKey: 'lab.conn.tsw.hayabusa1', href: '/fly?mission=hayabusa1', agency: 'JAXA' },
      { labelKey: 'lab.conn.tsw.near', href: '/fly?mission=near-shoemaker', agency: 'NASA' },
      { labelKey: 'lab.conn.tsw.explore', href: '/explore' },
    ],
    nextKey: 'lab.conn.tsw.next',
  },
};

/**
 * M6 "leave the solar system" — the last spaceflight rung, and a genuinely NEW physics:
 * hyperbolic escape, not another closed transfer. Solar escape velocity at 1 AU (~42 km/s)
 * → the heliocentric Δv beyond Earth's orbital motion to reach it (~12.3 km/s) → the
 * gravity assist that supplies what a chemical rocket can't → a verdict wiring the assist
 * boost and the escape Δv. The lesson: no rocket has ever escaped the Sun on its own thrust
 * — every craft that left (Voyager, Pioneer, New Horizons) was slung out by a planet.
 */
export const leaveTheSolarSystem: Goal = {
  id: 'leave-the-solar-system',
  titleKey: 'lab.goal.leave-system.title',
  descriptionKey: 'lab.goal.leave-system.desc',
  family: 'spaceflight',
  tier: 6,
  prereqs: ['get-to-mars'],
  path: [
    { formulaId: 'solar-escape-velocity', narrativeKey: 'lab.goal.lss.escape' },
    {
      formulaId: 'heliocentric-escape-dv',
      narrativeKey: 'lab.goal.lss.helio',
      // The escape SPEED (42) wires in; you already own Earth's 29.8, so the ladder shows
      // the heliocentric excess you need is just the ~12.3 difference.
      wiresFrom: [{ fromStep: 0, output: 'vEsc', toInput: 'escapeKms' }],
    },
    {
      formulaId: 'oberth-departure-dv',
      narrativeKey: 'lab.goal.lss.oberth',
      // The honest twist: that 12.3 heliocentric excess costs only ~8.7 km/s of Δv FROM
      // LEO, because you burn deep in Earth's well (Oberth). Wires v∞ from the rung above.
      wiresFrom: [{ fromStep: 1, output: 'dvKms', toInput: 'vInfKms' }],
    },
    { formulaId: 'gravity-assist', narrativeKey: 'lab.goal.lss.assist' },
    {
      formulaId: 'escape-verdict',
      narrativeKey: 'lab.goal.lss.verdict',
      challengeKey: 'lab.goal.lss.challenge',
      // One frame, the Sun's (item 10): a strong stage's 8.5 km/s from LEO leaves Earth at
      // 41.8 km/s around the Sun, a hair under the 42.1 escape speed at 1 AU; one Jupiter flyby
      // lifts it well above the escape speed there.
      presetInputs: { flybys: 1 },
    },
  ],
  connection: {
    whyKey: 'lab.conn.lss.why',
    rockets: ['falcon-heavy', 'sls-block-1', 'ariane-6'],
    hookKey: 'lab.conn.lss.hook',
    links: [
      { labelKey: 'lab.conn.lss.voyager1', href: '/fly?mission=voyager-1', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.voyager2', href: '/fly?mission=voyager-2', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.pioneer10', href: '/fly?mission=pioneer-10', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.newhorizons', href: '/fly?mission=new-horizons', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.galileo', href: '/fly?mission=galileo', agency: 'NASA' },
      // The slingshot run backwards — assists that BRAKE, to fall inward instead of out.
      { labelKey: 'lab.conn.lss.messenger', href: '/fly?mission=messenger', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.parker', href: '/fly?mission=parker-solar-probe', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.voyager1craft', href: '/fleet?id=voyager-1', agency: 'NASA' },
      { labelKey: 'lab.conn.lss.voyager2craft', href: '/fleet?id=voyager-2', agency: 'NASA' },
    ],
  },
};

// ─── Family B — observe & orbit ("understand the sky") ───────────────────────

/**
 * G8 "Moon phases" — the first Family-B goal, a shift from dynamics (Δv, trajectories) to
 * OBSERVATION (what the sky is doing). Hybrid precision: it teaches the geometry — the lit
 * fraction is ½(1 + cos α) of the Sun–Moon–Earth phase angle — but reads the ACTUAL phase for
 * a chosen date from Orrery's ephemeris, so the disc matches tonight's Moon. Introduces the
 * date input and the first observe-family figure (the phase disc). The connection sends you to
 * LOOK — the real Moon on /moon, the live sky on /explore — rather than to a catalogue item.
 */
export const moonPhases: Goal = {
  id: 'moon-phases',
  titleKey: 'lab.goal.moon-phases.title',
  descriptionKey: 'lab.goal.moon-phases.desc',
  // The article on why the Moon shows phases and the two months.
  alsoScience: ['scales-time/moon-phases'],
  family: 'observe',
  tier: 2,
  prereqs: [],
  path: [
    { formulaId: 'moon-phase', narrativeKey: 'lab.goal.g8.phase' },
    { formulaId: 'moon-distance', narrativeKey: 'lab.goal.g8.distance' },
    { formulaId: 'eclipse-seasons', narrativeKey: 'lab.goal.g8.eclipse' },
    { formulaId: 'moon-altitude', narrativeKey: 'lab.goal.g8.altitude' },
  ],
  connection: {
    whyKey: 'lab.conn.g8.why',
    hookKey: 'lab.conn.g8.hook',
    links: [
      { labelKey: 'lab.conn.g8.moon', href: '/moon' },
      { labelKey: 'lab.conn.g8.explore', href: '/explore' },
    ],
  },
};

/**
 * G10 "Choose an orbit" — the satellite-designer's first decision, and a shift from "get to
 * orbit" (Family A) to "which orbit, and why". Altitude sets speed AND period (rung 1); one
 * special altitude makes the period match the day so the satellite hovers — geostationary
 * (rung 2); and altitude costs time — the signal round-trip that pushed the megaconstellations
 * low (rung 3, wired from the geostationary altitude). Reuses the orbital helpers on any body.
 */
export const chooseAnOrbit: Goal = {
  id: 'choose-an-orbit',
  titleKey: 'lab.goal.choose-orbit.title',
  descriptionKey: 'lab.goal.choose-orbit.desc',
  family: 'observe',
  tier: 3,
  prereqs: [],
  path: [
    { formulaId: 'orbit-regime', narrativeKey: 'lab.goal.g10.regime' },
    { formulaId: 'geostationary-altitude', narrativeKey: 'lab.goal.g10.geo' },
    {
      formulaId: 'signal-latency',
      narrativeKey: 'lab.goal.g10.latency',
      // At geostationary altitude the round trip is ~0.24 s — the wire makes the "why not
      // just put everything at GEO?" answer fall out: the lag.
      wiresFrom: [{ fromStep: 1, output: 'altitudeKm', toInput: 'altitudeKm' }],
    },
    { formulaId: 'sun-synchronous', narrativeKey: 'lab.goal.g10.sso' },
    { formulaId: 'frozen-orbit', narrativeKey: 'lab.goal.g10.frozen' },
    { formulaId: 'constellation-coverage', narrativeKey: 'lab.goal.g10.coverage' },
    { formulaId: 'launch-azimuth', narrativeKey: 'lab.goal.g10.azimuth' },
  ],
  connection: {
    whyKey: 'lab.conn.g10.why',
    hookKey: 'lab.conn.g10.hook',
    links: [
      { labelKey: 'lab.conn.g10.starlink', href: '/fleet?id=starlink', agency: 'SpaceX' },
      { labelKey: 'lab.conn.g10.gps', href: '/fleet?id=gps-gnss', agency: 'USSF' },
      { labelKey: 'lab.conn.g10.goes', href: '/fleet?id=goes-noaa', agency: 'NOAA' },
      { labelKey: 'lab.conn.g10.molniya', href: '/fleet?id=molniya', agency: 'Roscosmos' },
      { labelKey: 'lab.conn.g10.sentinel', href: '/fleet?id=sentinel-copernicus', agency: 'ESA' },
    ],
  },
};

/**
 * G9 "Catch the ISS" — the most hands-on observe goal: go outside and see it. Reuses the
 * orbit-regime formula preset to the station (~420 km → ~92 min, 7.66 km/s), then the two
 * facts that let you actually spot it: the ground track slides ~23° west each orbit (Earth
 * turning underneath), and you can only see it in the ~20° twilight window when it is still
 * sunlit while your sky is dark. Sends you to the real station on /iss (and Tiangong).
 */
export const catchTheIss: Goal = {
  id: 'catch-the-iss',
  titleKey: 'lab.goal.catch-iss.title',
  descriptionKey: 'lab.goal.catch-iss.desc',
  family: 'observe',
  tier: 3,
  prereqs: [],
  path: [
    {
      formulaId: 'orbit-regime',
      narrativeKey: 'lab.goal.g9.orbit',
      presetInputs: { body: 'earth', altitudeKm: 420 },
    },
    {
      formulaId: 'ground-track-shift',
      narrativeKey: 'lab.goal.g9.track',
      presetInputs: { inclinationDeg: 51.6 },
      wiresFrom: [{ fromStep: 0, output: 'periodMin', toInput: 'periodMin' }],
    },
    { formulaId: 'visibility-window', narrativeKey: 'lab.goal.g9.visible' },
    { formulaId: 'iss-pass', narrativeKey: 'lab.goal.g9.pass' },
  ],
  connection: {
    whyKey: 'lab.conn.g9.why',
    hookKey: 'lab.conn.g9.hook',
    links: [
      { labelKey: 'lab.conn.g9.iss', href: '/iss' },
      { labelKey: 'lab.conn.g9.iss-fleet', href: '/fleet?id=iss', agency: 'NASA / Roscosmos' },
      { labelKey: 'lab.conn.g9.tiangong', href: '/tiangong', agency: 'CNSA' },
      { labelKey: 'lab.conn.g9.starlink', href: '/fleet?id=starlink', agency: 'SpaceX' },
    ],
  },
};

/**
 * G7 "Observe the sky" — the last observe goal, and the naked-eye question: where is a planet
 * relative to the Sun, so when can I see it? Rung 1 reads the real elongation for a date (east =
 * evening star, west = morning star, ~180° = an outer planet at opposition, up all night); rung 2
 * is the first-principles reason Mercury and Venus never leave the Sun's side — an inner planet's
 * elongation caps at arcsin(a/a⊕) (~46° for Venus, ~23° for Mercury), while outer planets swing
 * all the way to opposition. Sends you to the live sky on /explore and the planets themselves.
 */
export const observeTheSky: Goal = {
  id: 'observe-the-sky',
  titleKey: 'lab.goal.observe-sky.title',
  descriptionKey: 'lab.goal.observe-sky.desc',
  family: 'observe',
  tier: 2,
  prereqs: [],
  path: [
    { formulaId: 'planet-elongation', narrativeKey: 'lab.goal.g7.elong' },
    { formulaId: 'max-elongation', narrativeKey: 'lab.goal.g7.max' },
    { formulaId: 'retrograde-motion', narrativeKey: 'lab.goal.g7.retro' },
    { formulaId: 'planet-altitude', narrativeKey: 'lab.goal.g7.alt' },
    { formulaId: 'planet-at-dusk', narrativeKey: 'lab.goal.g7.dusk' },
  ],
  connection: {
    whyKey: 'lab.conn.g7.why',
    hookKey: 'lab.conn.g7.hook',
    links: [
      { labelKey: 'lab.conn.g7.explore', href: '/explore' },
      { labelKey: 'lab.conn.g7.venus', href: '/venus' },
      { labelKey: 'lab.conn.g7.mars', href: '/mars' },
      { labelKey: 'lab.conn.g7.worlds', href: '/worlds' },
    ],
  },
};

// ─── Family C — the capstone ("plan a real mission") ─────────────────────────

/**
 * Family C "Plan a deep-space mission" — the flagship capstone, and the only 'cross-cutting'
 * goal: it synthesizes Family A (launch, transfer, escape, gravity assist) with Family B
 * (where the planets are, when a window opens) into the one thing a real mission designer
 * does — sequence a trajectory. It is a GENERIC planner: the formulas take any bodies, any
 * approach speed, any flyby count, so the learner can re-drive every rung. The ladder walks
 * the method on ONE worked example — Voyager 2's Jupiter→Saturn→Uranus→Neptune Grand Tour —
 * and the narrative holds up Cassini's Venus-Venus-Earth-Jupiter run to Saturn as the
 * counter-example where assists BRAKE and route inward first.
 *
 * The rungs, each reusing a formula the earlier goals taught:
 *   0 launch-window — you cannot leave whenever; wait for the alignment (Voyager caught a 176-yr one).
 *   1 interplanetary-transfer — the first cruise leg to Jupiter: departure Δv, arrival speed, years.
 *   2 oberth-departure-dv — what that leg actually costs from LEO (wired from the leg's departure Δv).
 *   3 gravity-assist — the Jupiter flyby turns the arrival speed into free Δv (wired from arrival speed).
 *   4 assist-chain — stack four flybys: the honest UPPER BOUND on cumulative Δv the tour can steal.
 *   5 escape-verdict — could a rocket do this on fuel alone? (no) — with the chain, you not only
 *     escape but TOUR. Wired: chain Δv → assist, the from-LEO cost → required.
 *
 * Gated on BOTH families (prereqs: leave-the-solar-system ∧ observe-the-sky) — the capstone
 * you unlock once you can both fly and read the sky.
 */
export const planAMission: Goal = {
  id: 'plan-a-mission',
  titleKey: 'lab.goal.plan-mission.title',
  descriptionKey: 'lab.goal.plan-mission.desc',
  family: 'cross-cutting',
  tier: 7,
  prereqs: ['leave-the-solar-system', 'observe-the-sky'],
  path: [
    {
      formulaId: 'launch-window',
      narrativeKey: 'lab.goal.fc.window',
      presetInputs: { depart: 'earth', arrive: 'jupiter' },
    },
    {
      formulaId: 'interplanetary-transfer',
      narrativeKey: 'lab.goal.fc.leg',
      presetInputs: { depart: 'earth', arrive: 'jupiter' },
    },
    {
      formulaId: 'oberth-departure-dv',
      narrativeKey: 'lab.goal.fc.inject',
      // The leg's heliocentric departure Δv IS the hyperbolic excess relative to Earth — wire it
      // straight into the Oberth rung to see the honest from-LEO cost.
      presetInputs: { body: 'earth', altitudeKm: 200 },
      wiresFrom: [{ fromStep: 1, output: 'dv1', toInput: 'vInfKms' }],
    },
    {
      formulaId: 'gravity-assist',
      narrativeKey: 'lab.goal.fc.assist',
      // You arrive at Jupiter at the leg's arrival speed (≈ v∞ in the patched-conic frame); the
      // flyby turns it into free Δv.
      wiresFrom: [{ fromStep: 1, output: 'dv2', toInput: 'vInfKms' }],
    },
    {
      formulaId: 'assist-chain',
      narrativeKey: 'lab.goal.fc.chain',
      // Voyager 2's four planets; the tour leaves Earth on the Jupiter leg's departure v∞, so the
      // Jupiter approach speed matches the leg's arrival speed.
      presetInputs: { flybys: 4, periapsisRadii: 2 },
      wiresFrom: [{ fromStep: 1, output: 'dv1', toInput: 'departVInfKms' }],
    },
    {
      formulaId: 'escape-verdict',
      narrativeKey: 'lab.goal.fc.verdict',
      // One frame, the Sun's (item 10): reaching Jupiter (~6.3 km/s from LEO) is within chemical
      // reach; escaping on fuel alone needs a little more than a strong stage's 8.5. The same
      // stage with Voyager 2's four flybys leaves Neptune far above the escape speed there.
      presetInputs: { flybys: 4, periapsisRadii: 2 },
    },
  ],
  connection: {
    whyKey: 'lab.conn.fc.why',
    hookKey: 'lab.conn.fc.hook',
    links: [
      { labelKey: 'lab.conn.fc.voyager2', href: '/fly?mission=voyager-2', agency: 'NASA' },
      { labelKey: 'lab.conn.fc.voyager1', href: '/fly?mission=voyager-1', agency: 'NASA' },
      { labelKey: 'lab.conn.fc.cassini', href: '/fly?mission=cassini', agency: 'NASA / ESA / ASI' },
      { labelKey: 'lab.conn.fc.galileo', href: '/fly?mission=galileo', agency: 'NASA' },
      { labelKey: 'lab.conn.fc.newhorizons', href: '/fly?mission=new-horizons', agency: 'NASA' },
      { labelKey: 'lab.conn.fc.voyager-program', href: '/programs/voyager', agency: 'NASA' },
      {
        labelKey: 'lab.conn.fc.cassini-program',
        href: '/programs/cassini',
        agency: 'NASA / ESA / ASI',
      },
    ],
    nextKey: 'lab.conn.fc.next',
  },
};

// ─── Family S — systems ("how a machine flies the physics") ──────────────────

/**
 * "The rocket flies itself" — the first SYSTEMS goal (ADR-087), and a shift from physics to the
 * GUIDANCE COMPUTERS that fly it. Some problems can't be solved by hand: a low-TWR upper stage
 * reaching orbit is a per-second, exact boundary-value problem. The lesson runs the real ascent
 * with a lofting upper stage and shows the flight computer's commanded pitch — a pre-planned
 * open-loop table in the atmosphere, then closed-loop PEG (the extracted systems/peg controller)
 * lofting the arc below the horizon. It is why spaceflight needed digital computers.
 */
export const flyingComputer: Goal = {
  id: 'flying-computer',
  titleKey: 'lab.goal.flying-computer.title',
  // the hub over the three computers, with where each flies in /fly
  alsoScience: ['mission-phases/flight-computers'],
  descriptionKey: 'lab.goal.flying-computer.desc',
  family: 'systems',
  tier: 3,
  prereqs: ['reach-orbit'],
  path: [{ formulaId: 'ascent-guidance', narrativeKey: 'lab.goal.sysasc.guidance' }],
  connection: {
    whyKey: 'lab.conn.sysasc.why',
    hookKey: 'lab.conn.sysasc.hook',
    links: [
      { labelKey: 'lab.conn.sysasc.apollo', href: '/fly?mission=apollo11', agency: 'NASA' },
      { labelKey: 'lab.conn.sysasc.saturnv', href: '/fleet?id=saturn-v', agency: 'NASA' },
      { labelKey: 'lab.conn.sysasc.falcon9', href: '/fleet?id=falcon-9', agency: 'SpaceX' },
    ],
    nextKey: 'lab.conn.sysasc.next',
  },
};

/**
 * "The landing computer" — the second SYSTEMS goal. On an airless world the only brake is the
 * engine, and nulling the velocity at exactly zero altitude, with seconds of fuel to spare, is
 * a control loop no human flies by eye. The lesson drives the real powered-descent controller
 * (systems/powered-descent, the one the /fly descent sim flies): a descent-rate schedule that
 * eases speed to a soft touchdown — arrive too fast or cap the braking too low and it hits hard.
 */
export const landingComputer: Goal = {
  id: 'landing-computer',
  titleKey: 'lab.goal.landing-computer.title',
  // the hub over the three computers, with where each flies in /fly
  alsoScience: ['mission-phases/flight-computers'],
  descriptionKey: 'lab.goal.landing-computer.desc',
  family: 'systems',
  tier: 4,
  prereqs: ['flying-computer'],
  path: [{ formulaId: 'powered-descent', narrativeKey: 'lab.goal.sysland.descent' }],
  connection: {
    whyKey: 'lab.conn.sysland.why',
    hookKey: 'lab.conn.sysland.hook',
    links: [
      {
        labelKey: 'lab.conn.sysland.apollo',
        href: '/fly?mission=apollo11&descent=1',
        agency: 'NASA',
      },
      {
        labelKey: 'lab.conn.sysland.perseverance',
        href: '/fly?mission=perseverance&descent=1',
        agency: 'NASA',
      },
      { labelKey: 'lab.conn.sysland.falcon9', href: '/fleet?id=falcon-9', agency: 'SpaceX' },
    ],
    nextKey: 'lab.conn.sysland.next',
  },
};

/**
 * "The re-entry computer" — the third SYSTEMS goal, and the payoff of the entry-corridor lesson.
 * A capsule back from the Moon at 11 km/s has ONE control: bank, to point its lift up or down.
 * The lesson flies the descent kernel (`descent/capsule-entry`, the integrator /fly's capsules fly)
 * through a real 2-DOF lifting entry and measures the survivable corridor — ballistic is a
 * knife-edge, lift widens it several times. Raise the lift-to-drag and watch the corridor widen; that is why lunar returns fly
 * lifting entries.
 */
export const entryComputer: Goal = {
  id: 'entry-computer',
  titleKey: 'lab.goal.entry-computer.title',
  // the hub over the three computers, with where each flies in /fly
  alsoScience: ['mission-phases/flight-computers'],
  descriptionKey: 'lab.goal.entry-computer.desc',
  family: 'systems',
  tier: 5,
  prereqs: ['landing-computer'],
  path: [
    { formulaId: 'entry-steering', narrativeKey: 'lab.goal.sysentry.steer' },
    { formulaId: 'entry-range-control', narrativeKey: 'lab.goal.sysentry.range' },
    { formulaId: 'entry-closed-loop', narrativeKey: 'lab.goal.sysentry.loop' },
    { formulaId: 'entry-predictor', narrativeKey: 'lab.goal.sysentry.predictor' },
  ],
  connection: {
    whyKey: 'lab.conn.sysentry.why',
    hookKey: 'lab.conn.sysentry.hook',
    links: [
      {
        labelKey: 'lab.conn.sysentry.apollo',
        href: '/fly?mission=apollo11&descent=1&wayhome=1',
        agency: 'NASA',
      },
      { labelKey: 'lab.conn.sysentry.orion', href: '/fleet?id=orion', agency: 'NASA' },
      {
        labelKey: 'lab.conn.sysentry.soyuz',
        href: '/fly?mission=soyuz-t-13&descent=1',
        agency: 'Roscosmos',
      },
    ],
    nextKey: 'lab.conn.sysentry.next',
  },
};

/**
 * CAPSTONE — "Apollo: there and back" (#29 · Phase 3). The reference-based end-to-end mission:
 * walk the ENTIRE Apollo 8 round trip, stage by stage, each flown by the real kernel formula and,
 * where a machine flies it, one of the three FLIGHT COMPUTERS (systems layer). Gated on knowing how
 * to land on the Moon AND all three computers — this is the goal that puts them together:
 *   1 ascent-guidance (PEG) — the flying computer steers the Saturn V's upper stage to LEO.
 *   2 cislunar-transfer — the geocentric Lambert: the TLI burn out + the LOI burn into lunar orbit.
 *   3 powered-descent (landing computer) — the descent computer flies the LM to the surface.
 *   4 dv-to-orbit (Moon) — the LM ascent stage climbs back to lunar orbit; no air, so no drag loss.
 *   5 cislunar-transfer — the return leg: the TEI burn that throws the CM home (same Lambert, home).
 *   6 entry-corridor (10.8 km/s) — the climax: the knife-edge lunar-return corridor the entry
 *     computer threads, the 11 km/s lifting entry apollo8 actually flew (/fly?mission=apollo8).
 */
export const apolloRoundTrip: Goal = {
  id: 'apollo-round-trip',
  titleKey: 'lab.goal.apollo-roundtrip.title',
  descriptionKey: 'lab.goal.apollo-roundtrip.desc',
  // The whole goal retraces Apollo 11's journey end to end.
  alsoScience: ['history/apollo-11-1969'],
  family: 'spaceflight',
  tier: 8,
  prereqs: ['land-on-the-moon', 'flying-computer', 'landing-computer', 'entry-computer'],
  path: [
    { formulaId: 'ascent-guidance', narrativeKey: 'lab.goal.art.ascent' },
    { formulaId: 'cislunar-transfer', narrativeKey: 'lab.goal.art.tli' },
    {
      formulaId: 'powered-descent',
      narrativeKey: 'lab.goal.art.descent',
      presetInputs: { body: 'moon' },
    },
    {
      formulaId: 'dv-to-orbit',
      narrativeKey: 'lab.goal.art.liftoff',
      presetInputs: { body: 'moon', altitudeKm: 100, lossesKms: 0.2 },
    },
    { formulaId: 'cislunar-transfer', narrativeKey: 'lab.goal.art.tei' },
    {
      // entry-steering runs a real 2-DOF lifting entry at the 11 km/s lunar-return speed and MEASURES
      // the survivable-corridor WIDTH ballistic vs lifting — the honest climax (lift widens the
      // knife-edge corridor several times). NOT entry-corridor (ballistic-only: at 11 km/s its flown
      // corridor is under a degree, the sliver lift widens; the steering card tells the whole story).
      formulaId: 'entry-steering',
      narrativeKey: 'lab.goal.art.entry',
      // Apollo CM L/D 0.3 at Apollo 11's flown 6.48° (R3), a 60° held bank (a model setting), 12 g
      // crew limit → on the descent kernel the corridor is 0.77° ballistic vs 2.67° lifting, with
      // 6.48° inside it (8.1 g). Held full lift up, the same entry lofts back out.
      presetInputs: { liftToDrag: 0.3, entryAngleDeg: 6.48, gLimitG: 12, bankDeg: 60 },
    },
  ],
  connection: {
    whyKey: 'lab.conn.art.why',
    hookKey: 'lab.conn.art.hook',
    links: [
      { labelKey: 'lab.conn.art.apollo8', href: '/fly?mission=apollo8&descent=1', agency: 'NASA' },
      { labelKey: 'lab.conn.art.apollo11', href: '/fly?mission=apollo11', agency: 'NASA' },
      { labelKey: 'lab.conn.art.apollo13', href: '/fly?mission=apollo13', agency: 'NASA' },
      { labelKey: 'lab.conn.art.saturn', href: '/fleet?id=saturn-v', agency: 'NASA' },
      { labelKey: 'lab.conn.art.csm', href: '/fleet?id=apollo-csm-block-ii', agency: 'NASA' },
      { labelKey: 'lab.conn.art.apollo-lm', href: '/fleet?id=apollo-lm', agency: 'NASA' },
      { labelKey: 'lab.conn.art.program', href: '/programs/apollo', agency: 'NASA' },
    ],
  },
};

/** All goals, keyed by id — insertion order drives the Lab picker (the mission arc). */
export const GOALS: ReadonlyMap<string, Goal> = new Map<string, Goal>([
  [launchARocket.id, launchARocket],
  [scaleARocket.id, scaleARocket],
  [reachOrbit.id, reachOrbit],
  [landOnEarth.id, landOnEarth],
  [motionFirstPrinciples.id, motionFirstPrinciples],
  [reachTheMoon.id, reachTheMoon],
  [landOnTheMoon.id, landOnTheMoon],
  [getToMars.id, getToMars],
  [landOnMars.id, landOnMars],
  [landOnVenus.id, landOnVenus],
  [landOnTitan.id, landOnTitan],
  [probeJupiter.id, probeJupiter],
  [landOnMercury.id, landOnMercury],
  [touchSmallWorld.id, touchSmallWorld],
  [enginesOfTheWorld.id, enginesOfTheWorld],
  [leaveTheSolarSystem.id, leaveTheSolarSystem],
  [moonPhases.id, moonPhases],
  [chooseAnOrbit.id, chooseAnOrbit],
  [catchTheIss.id, catchTheIss],
  [observeTheSky.id, observeTheSky],
  [planAMission.id, planAMission],
  [flyingComputer.id, flyingComputer],
  [landingComputer.id, landingComputer],
  [entryComputer.id, entryComputer],
  [apolloRoundTrip.id, apolloRoundTrip],
  [reachEuropa.id, reachEuropa],
]);

/**
 * Registered formulas intentionally NOT surfaced by a goal, each with a reason.
 * Empty at S2c — every registered formula has a goal (full coverage). The CI gate
 * (goals.test.ts) fails if a formula is neither goal-reachable nor listed here.
 */
export const NOT_A_GOAL_FORMULA: ReadonlyMap<string, string> = new Map();

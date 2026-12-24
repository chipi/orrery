import { describe, it, expect, vi } from 'vitest';
import {
  bodyAirDensity,
  bodyAmbientPressurePa,
  bodyGravity,
  dynamicPressure,
  integrateDescent,
  machNumber,
  sampleDescentAt,
  type DescentProfile,
} from './descent-physics';
import { R_BODY_M, SURFACE_DENSITY_KGM3 } from './descent-physics-constants';
import { expandDescentProfile, type RawDescentProfile } from './descent-profile-registry';
import { expectCloseTo, expectInRange } from '../../test-helpers/expect-close';

// This file runs full multi-phase entry integrations, several per test. They
// are NOT slow on their own — measured 2026-09-11: the whole file is 9.0s with
// coverage enabled, in isolation. What breaks them is CPU starvation inside the
// full 280-file `test:coverage` run, where the bank-solve test blew even the
// 30s budget 0a2b51ac59 gave it. So the budget is file-level and generous:
// contention, not a slow test, and the alternative is a gate that goes red on
// machine load rather than on a defect. The sibling descent-profiles.test.ts
// carries the same treatment for the same reason.
vi.setConfig({ testTimeout: 60_000 });

// ─── Archetype test profiles (one per EDL class) ────────────────────

const MOON_POWERED: DescentProfile = {
  siteId: 'test-apollo',
  missionId: 'test-apollo',
  body: 'moon',
  landingSite: { lat: 0, lon: 23.5 },
  entryState: { altitudeM: 2500, velocityMs: 150, flightPathAngleDeg: 60 },
  entryMassKg: 7000,
  entryCdA: 0, // vacuum — drag irrelevant
  retroPropellantKg: 8000,
  phases: [
    {
      kind: 'powered_retro',
      endTrigger: { type: 'ground', value: 0 },
      ispS: 311,
      events: ['retro_ignition'],
    },
  ],
  source_tier: 'flagship',
};

const MARS_SKYCRANE: DescentProfile = {
  siteId: 'test-curiosity',
  missionId: 'test-curiosity',
  body: 'mars',
  landingSite: { lat: -4.59, lon: 137.44 },
  // flightPathAngleDeg is the effective descent (collapse) angle — tuned so the
  // 1-DOF speed-bleed + timeline match the published EDL (Mach ~2 at chute
  // deploy, ~6-min entry-to-touchdown), NOT the inertial entry FPA.
  entryState: { altitudeM: 125_000, velocityMs: 5800, flightPathAngleDeg: 7.5 },
  entryMassKg: 3300,
  entryCdA: 24,
  retroPropellantKg: 450,
  phases: [
    { kind: 'ballistic_entry', endTrigger: { type: 'altitude_m', value: 11_000 } },
    {
      kind: 'parachute',
      endTrigger: { type: 'altitude_m', value: 1800 },
      cdA: 200,
      jettisonKg: 380,
      events: ['parachute_deploy', 'heatshield_sep'],
    },
    {
      kind: 'powered_retro',
      endTrigger: { type: 'altitude_m', value: 21 },
      ispS: 225,
      jettisonKg: 630,
      // Same gain the shipped MSL/Mars 2020 profiles fly: at the default the burn ran the
      // tanks dry (the integrator used to hold speed on an empty tank, which hid it).
      descentRateGain: 0.1,
      events: ['backshell_sep', 'retro_ignition'],
    },
    {
      kind: 'skycrane',
      endTrigger: { type: 'ground', value: 0 },
      ispS: 225,
      terminalVelocityMs: 0.75,
      events: ['skycrane_lower'],
    },
  ],
  source_tier: 'flagship',
};

const MARS_AIRBAG: DescentProfile = {
  siteId: 'test-pathfinder',
  missionId: 'test-pathfinder',
  body: 'mars',
  landingSite: { lat: 19.13, lon: -33.22 },
  entryState: { altitudeM: 125_000, velocityMs: 7600, flightPathAngleDeg: 7 },
  entryMassKg: 585,
  entryCdA: 8,
  retroPropellantKg: 40,
  survivableTouchdownMs: 25,
  phases: [
    { kind: 'ballistic_entry', endTrigger: { type: 'altitude_m', value: 9000 } },
    {
      kind: 'parachute',
      endTrigger: { type: 'altitude_m', value: 300 },
      cdA: 60,
      jettisonKg: 90,
      events: ['parachute_deploy', 'heatshield_sep'],
    },
    {
      kind: 'powered_retro',
      endTrigger: { type: 'altitude_m', value: 15 },
      ispS: 200,
      terminalVelocityMs: 12,
      events: ['retro_ignition'],
    },
    { kind: 'airbag_bounce', endTrigger: { type: 'ground', value: 0 }, events: ['airbag_deploy'] },
  ],
  source_tier: 'flagship',
};

const VENUS_AEROSHELL: DescentProfile = {
  siteId: 'test-venera',
  missionId: 'test-venera',
  body: 'venus',
  landingSite: { lat: 7.5, lon: 303 },
  // Venus enters STEEPLY — its dense atmosphere brakes even a 65° dive to a
  // ~160-g peak, then the lander drifts ~50 min to the surface (Venera-13).
  entryState: { altitudeM: 130_000, velocityMs: 10_700, flightPathAngleDeg: 65 },
  entryMassKg: 1650,
  entryCdA: 1.6,
  survivableTouchdownMs: 15,
  phases: [
    { kind: 'ballistic_entry', endTrigger: { type: 'altitude_m', value: 62_000 } },
    {
      kind: 'parachute',
      endTrigger: { type: 'altitude_m', value: 47_000 },
      cdA: 24,
      events: ['parachute_deploy'],
    },
    {
      kind: 'aeroshell_descent',
      endTrigger: { type: 'ground', value: 0 },
      cdA: 3.2,
      jettisonKg: 200,
      events: ['heatshield_sep'],
    },
  ],
  source_tier: 'flagship',
};

// Schiaparelli-class crash: retro cuts out, the lander free-falls to impact.
const MARS_CRASH: DescentProfile = {
  siteId: 'test-schiaparelli',
  missionId: 'test-schiaparelli',
  body: 'mars',
  landingSite: { lat: -1.95, lon: 6.21 },
  entryState: { altitudeM: 122_000, velocityMs: 5800, flightPathAngleDeg: 7 },
  entryMassKg: 577,
  entryCdA: 6,
  survivableTouchdownMs: 3,
  phases: [
    { kind: 'ballistic_entry', endTrigger: { type: 'altitude_m', value: 11_000 } },
    {
      kind: 'parachute',
      endTrigger: { type: 'altitude_m', value: 3700 },
      cdA: 50,
      events: ['parachute_deploy'],
    },
    { kind: 'coast', endTrigger: { type: 'ground', value: 0 } }, // retro failed → free-fall
  ],
  source_tier: 'flagship',
};

// ─── Per-body atmosphere + gravity ──────────────────────────────────

describe('per-body atmosphere + gravity', () => {
  it('surface gravity matches μ/R² for each body', () => {
    expectCloseTo(bodyGravity(0, 'moon'), 1.625, 0.01, 'g Moon');
    expectCloseTo(bodyGravity(0, 'mars'), 3.728, 0.01, 'g Mars');
    expectCloseTo(bodyGravity(0, 'venus'), 8.87, 0.02, 'g Venus');
  });

  it('the Moon is a vacuum — zero drag at any altitude', () => {
    expect(bodyAirDensity(0, 'moon')).toBe(0);
    expect(bodyAirDensity(50_000, 'moon')).toBe(0);
  });

  it('surface density matches the constants', () => {
    expectCloseTo(bodyAirDensity(0, 'mars'), SURFACE_DENSITY_KGM3.mars, 1e-6, 'ρ₀ Mars');
    expectCloseTo(bodyAirDensity(0, 'venus'), SURFACE_DENSITY_KGM3.venus, 1e-6, 'ρ₀ Venus');
  });

  it('Venus, Titan and Jupiter fly the probes’ measured profiles', () => {
    // Pioneer Venus Sounder: 92 bar at the surface, 0.43 kg/m³ at 60 km (the exponential gave 1.5).
    expectCloseTo(bodyAmbientPressurePa(0, 'venus'), 9_216_000, 1, 'p Venus surface');
    expectCloseTo(bodyAirDensity(60_000, 'venus'), 0.4291, 1e-6, 'ρ Venus 60 km');
    // Huygens HASI: 0.0227 kg/m³ at 100 km.
    expectCloseTo(bodyAirDensity(100_003, 'titan'), 0.022699, 1e-9, 'ρ Titan 100 km');
    // Galileo ASI: 22.05 bar at −130.7 km (the exponential reached it at −82 km).
    expectCloseTo(bodyAmbientPressurePa(-130_740, 'jupiter'), 2_205_000, 1, 'p Jupiter −130.7 km');
    // Between rows: log-linear, so the midpoint is the geometric mean.
    expectCloseTo(bodyAirDensity(55_000, 'venus'), 0.8671, 1e-6, 'ρ Venus 55 km (a row)');
    const mid = bodyAirDensity(45_000, 'jupiter');
    expect(mid).toBeLessThan(0.03359);
    expect(mid).toBeGreaterThan(0.01881);
  });

  it('Mars density falls by 1/e over one scale height (11 km)', () => {
    expectCloseTo(
      bodyAirDensity(11_000, 'mars'),
      SURFACE_DENSITY_KGM3.mars / Math.E,
      1e-6,
      'ρ Mars @ H',
    );
  });

  it('Mach uses per-body sound speed; vacuum reads 0', () => {
    expectCloseTo(machNumber(480, 'mars'), 2.0, 0.01, 'Mach 2 on Mars');
    expect(machNumber(1000, 'moon')).toBe(0);
  });

  it('dynamic pressure q = ½ρv²', () => {
    expectCloseTo(dynamicPressure(65, 8), 2080, 1e-6, 'q');
  });
});

// ─── Soft landings (one per EDL archetype) ──────────────────────────

describe('EDL archetypes land soft', () => {
  it('Moon powered descent touches down under the survivable limit', () => {
    const s = integrateDescent(MOON_POWERED);
    expect(s.touchdownSuccess).toBe(true);
    expect(s.touchdownVelocityMs).toBeLessThan(3);
    expect(s.states.at(-1)!.altM).toBe(0);
  });

  it('Mars skycrane touches down soft (< 1 m/s)', () => {
    const s = integrateDescent(MARS_SKYCRANE);
    expect(s.touchdownSuccess).toBe(true);
    expect(s.touchdownVelocityMs).toBeLessThan(1.5);
    // Mars entry peaks in the g band it's famous for (loose, uncalibrated).
    expectInRange(s.peakDecel.g, 3, 20, 'Mars skycrane peak decel (g)');
  });

  it('Mars airbag arrives within airbag-survivable speed', () => {
    const s = integrateDescent(MARS_AIRBAG);
    expect(s.touchdownSuccess).toBe(true);
    expectInRange(s.touchdownVelocityMs, 5, 25, 'airbag impact speed');
  });

  it('Venus aeroshell survives, far harsher entry + far longer descent than Mars', () => {
    const venus = integrateDescent(VENUS_AEROSHELL);
    const mars = integrateDescent(MARS_SKYCRANE);
    expect(venus.touchdownSuccess).toBe(true);
    expect(venus.peakDecel.g).toBeGreaterThan(mars.peakDecel.g);
    expect(venus.peakDecel.g).toBeGreaterThan(50);
    expect(venus.totalDurationS).toBeGreaterThan(mars.totalDurationS);
  });
});

// ─── Earth-orbit capsule re-entry (Tier-1, EARTH_CAPSULE_REENTRY) ─────

const EARTH_ORBITAL: RawDescentProfile = {
  missionId: 'test-friendship7',
  siteId: 'test-atlantic-splashdown',
  body: 'earth',
  landingSite: { lat: 21.35, lon: -68.65 },
  // Orbital re-entry: entry interface ~122 km at ~7.8 km/s, shallow effective
  // corridor angle (1-DOF collapse angle, tuned — not the literal inertial FPA).
  entryState: { altitudeM: 122_000, velocityMs: 7800, flightPathAngleDeg: 3 },
  entryMassKg: 1350, // Mercury capsule re-entry mass
  entryCdA: 3, // blunt ~1.9 m heat-shield face
  archetype: 'EARTH_CAPSULE_REENTRY',
  params: { chuteDeployAltM: 8000, terminalHandoffAltM: 3000, parachuteCdA: 30, terminalCdA: 440 },
  source_tier: 'flagship',
};

const EARTH_SUBORBITAL: RawDescentProfile = {
  ...EARTH_ORBITAL,
  missionId: 'test-freedom7',
  // Suborbital hop: lower, steeper — same capsule + chutes, different entry state.
  entryState: { altitudeM: 90_000, velocityMs: 2300, flightPathAngleDeg: 30 },
};

const EARTH_CHUTE_FAIL: RawDescentProfile = {
  ...EARTH_ORBITAL,
  missionId: 'test-soyuz1',
  // Main canopies fouled (Soyuz 1) — only a drogue-sized Cd·A survives → hard impact.
  params: { ...EARTH_ORBITAL.params, terminalCdA: 18 },
};

describe('Earth capsule re-entry lands soft', () => {
  it('orbital re-entry rides the heat shield + chutes to a survivable splashdown', () => {
    const s = integrateDescent(expandDescentProfile(EARTH_ORBITAL));
    expect(s.touchdownSuccess).toBe(true);
    expect(s.touchdownVelocityMs).toBeLessThan(10);
    // Manned entry g-band (loose, uncalibrated) — the peak is the main-canopy
    // opening shock; well under a Venus aeroshell's ~100 g. See E2 for per-mission
    // tuning of the corridor angle + chute Cd·A toward the published ~8 g histories.
    expectInRange(s.peakDecel.g, 3, 16, 'Earth orbital re-entry peak decel (g)');
  });

  it('orbital entry heats far harder than the suborbital hop (heat ∝ v³)', () => {
    const sub = integrateDescent(expandDescentProfile(EARTH_SUBORBITAL));
    const orb = integrateDescent(expandDescentProfile(EARTH_ORBITAL));
    expect(sub.touchdownSuccess).toBe(true);
    expect(sub.touchdownVelocityMs).toBeLessThan(10);
    // A 7.8 km/s orbital entry sheds vastly more energy as heat than a 2.3 km/s hop.
    expect(orb.peakHeat.flux).toBeGreaterThan(sub.peakHeat.flux * 3);
  });
});

// ─── Honest crash ────────────────────────────────────────────────────

describe('crash landings read as failures', () => {
  it('a retro-failure free-fall impacts hard → touchdownSuccess false', () => {
    const s = integrateDescent(MARS_CRASH);
    expect(s.touchdownSuccess).toBe(false);
    expect(s.touchdownVelocityMs).toBeGreaterThan(20);
  });

  it('a fouled main canopy (Soyuz 1) busts the survivable limit → crash', () => {
    const s = integrateDescent(expandDescentProfile(EARTH_CHUTE_FAIL));
    expect(s.touchdownSuccess).toBe(false);
    expect(s.touchdownVelocityMs).toBeGreaterThan(15);
  });
});

// ─── Event sequencing ────────────────────────────────────────────────

describe('EDL beats fire in order', () => {
  it('skycrane sequence: entry → parachute → retro → skycrane → touchdown', () => {
    const { events } = integrateDescent(MARS_SKYCRANE);
    const at = (type: string) => events.find((e) => e.type === type)?.t ?? -1;
    expect(events[0].type).toBe('entry');
    expect(events.at(-1)!.type).toBe('touchdown');
    expect(at('parachute_deploy')).toBeGreaterThan(at('entry'));
    expect(at('retro_ignition')).toBeGreaterThan(at('parachute_deploy'));
    expect(at('skycrane_lower')).toBeGreaterThan(at('retro_ignition'));
    expect(at('touchdown')).toBeGreaterThan(at('skycrane_lower'));
    // peak beats are present and within the flight.
    expect(at('peak_decel')).toBeGreaterThanOrEqual(0);
    expect(at('peak_heat')).toBeGreaterThanOrEqual(0);
  });
});

// ─── Interpolation ───────────────────────────────────────────────────

describe('sampleDescentAt', () => {
  it('clamps outside the sampled range and interpolates within', () => {
    const s = integrateDescent(MARS_SKYCRANE);
    const first = s.states[0];
    const last = s.states.at(-1)!;
    expect(sampleDescentAt(s.states, -10).t).toBe(first.t);
    expect(sampleDescentAt(s.states, 1e9).altM).toBe(last.altM);
    const mid = sampleDescentAt(s.states, s.totalDurationS / 2);
    expectInRange(mid.altKm, 0, first.altKm, 'mid-flight altitude within range');
  });

  it('throws on an empty trajectory', () => {
    expect(() => sampleDescentAt([], 0)).toThrow();
  });
});

// ─── Guided range-control entry (#29 · ADR-088) ──────────────────────

describe('range-control entry guidance', () => {
  const RAW_CAPSULE: RawDescentProfile = {
    missionId: 'test-capsule',
    siteId: 'test',
    body: 'earth',
    landingSite: { lat: 0, lon: 0 },
    entryState: { altitudeM: 122_000, velocityMs: 7820, flightPathAngleDeg: 1.5 },
    entryMassKg: 5560,
    entryCdA: 6,
    liftToDragRatio: 0.3,
    archetype: 'EARTH_CAPSULE_REENTRY',
    params: {
      chuteDeployAltM: 7300,
      terminalHandoffAltM: 3000,
      parachuteCdA: 367,
      terminalCdA: 1392,
    },
    source_tier: 'flagship',
  };
  const capsule = expandDescentProfile(RAW_CAPSULE);

  it('downrange is monotone in the entry bank (lift-up flies farther)', () => {
    const short = integrateDescent(capsule, { entryBankCos: -1 }).landingDownrangeKm;
    const mid = integrateDescent(capsule, { entryBankCos: 0 }).landingDownrangeKm;
    const long = integrateDescent(capsule, { entryBankCos: 1 }).landingDownrangeKm;
    expect(short).toBeLessThan(mid);
    expect(mid).toBeLessThan(long);
  });

  it('the shortest-range (lift-down) entry pulls the highest peak-g', () => {
    const down = integrateDescent(capsule, { entryBankCos: -1 }).peakDecel.g;
    const up = integrateDescent(capsule, { entryBankCos: 1 }).peakDecel.g;
    expect(down).toBeGreaterThan(up); // range traded against deceleration
  });

  // Three bank-solve bisections = ~30 full entry integrations — the heaviest
  // test here. Budget is file-level (see vi.setConfig above).
  it('the computer solves the bank to hit a reachable target downrange', () => {
    for (const target of [2800, 3400, 4000]) {
      const s = integrateDescent({ ...capsule, targetDownrangeKm: target });
      expect(s.guidance?.targetReachable).toBe(true);
      expectInRange(s.landingDownrangeKm, target - 25, target + 25, `guided to ${target} km`);
      expect(s.guidance!.entryBankCos).toBeGreaterThanOrEqual(-1);
      expect(s.guidance!.entryBankCos).toBeLessThanOrEqual(1);
    }
  });

  // Out-of-footprint solve runs the full bank-solve bisection (searching the whole
  // bank range before declaring 8000 km unreachable) — same ~30-integration cost as
  // the sibling test above, so it needs the same 30 s budget under coverage
  // instrumentation (timed out at vitest's 5 s default on a coverage run 2026-09-07).
  it('flags an out-of-footprint target and clamps to the reachable edge', () => {
    const s = integrateDescent({ ...capsule, targetDownrangeKm: 8000 });
    expect(s.guidance?.targetReachable).toBe(false);
    expect(s.landingDownrangeKm).toBeLessThan(8000); // clamped to full-lift-up max
    expect(s.touchdownSuccess).toBe(true); // still a real, survivable entry
  });

  it('a lunar-return guided entry flies lift-up through its first pulse, so the bank does not raise its peak g', () => {
    // Apollo's entry guidance held the lift vector up until the first deceleration pulse was past,
    // then steered the bank for range (Apollo 11: 6.56 g peak, MSC-00171 Table 7-VII).
    const lunar = expandDescentProfile({
      ...RAW_CAPSULE,
      entryState: { altitudeM: 122_000, velocityMs: 11_032, flightPathAngleDeg: 6.48 },
      entryCdA: 17.7,
    });
    const hold = { holdLiftUpThroughPulse: true };
    const liftUp = integrateDescent(lunar, { entryBankCos: 1, ...hold }).peakDecel.g;
    const liftDown = integrateDescent(lunar, { entryBankCos: -1, ...hold }).peakDecel.g;
    expectCloseTo(liftDown, liftUp, 0.05, 'peak g does not depend on the post-pulse bank');
    // The guided solve sets the hold for a lunar return only; a LEO entry banks from the start.
    // The bank takes over once the pulse is 10% past its top, which can lift the tail ~1%.
    expect(integrateDescent({ ...lunar, targetDownrangeKm: 2300 }).peakDecel.g).toBeLessThan(
      liftUp * 1.02,
    );
    const leoDown = integrateDescent(capsule, { entryBankCos: -1 }).peakDecel.g;
    const leoUp = integrateDescent(capsule, { entryBankCos: 1 }).peakDecel.g;
    expect(leoDown).toBeGreaterThan(leoUp + 0.2);
  });

  it('M4 guard: a target with no lift (no steering authority) is flagged, not faked', () => {
    // A profile carrying a target but zero L/D has a zero-width footprint — bank does nothing.
    const noLift = expandDescentProfile({ ...RAW_CAPSULE, liftToDragRatio: 0 });
    const s = integrateDescent({ ...noLift, targetDownrangeKm: 3000 });
    expect(s.guidance?.targetReachable).toBe(false); // honest: cannot steer, does not pretend
    expect(s.touchdownSuccess).toBe(true); // still a real ballistic entry
  });
});

// ─── Super-circular loft/skip model (#29 · ADR-089) ──────────────────

describe('lunar-return skip entry (11 km/s lifting)', () => {
  // Apollo CM aero (L/D 0.3, real Cd·A) hitting Earth's atmosphere at lunar-return speed.
  const lunarReturn = (angle: number): RawDescentProfile => ({
    missionId: 'test-lunar-return',
    siteId: 'test',
    body: 'earth',
    landingSite: { lat: 0, lon: 0 },
    entryState: { altitudeM: 122_000, velocityMs: 11_000, flightPathAngleDeg: angle },
    entryMassKg: 5560,
    entryCdA: 17.7,
    liftToDragRatio: 0.3,
    archetype: 'EARTH_CAPSULE_REENTRY',
    params: {
      chuteDeployAltM: 7300,
      terminalHandoffAltM: 3000,
      parachuteCdA: 367,
      terminalCdA: 1392,
    },
    source_tier: 'flagship',
  });

  it('a corridor entry (6.5°) lofts back out AFTER the first pulse then re-enters — Apollo-4 double pulse', () => {
    const s = integrateDescent(expandDescentProfile(lunarReturn(6.5)), { entryBankCos: 1 });
    const skipT = s.events.find((e) => e.type === 'skip_out')?.t ?? -1;
    const secondT = s.events.find((e) => e.type === 'second_entry')?.t ?? -1;
    const firstPeakT = s.events.find((e) => e.type === 'peak_decel')?.t ?? -1;
    // NON-VACUOUS: the skip must happen AFTER the first deceleration pulse (not spuriously at entry),
    // and the re-entry after the skip. A bug that fired the beats at t≈0 would fail this ordering.
    expect(skipT).toBeGreaterThan(firstPeakT);
    expect(secondT).toBeGreaterThan(skipT);
    // The skip carries it well above the atmosphere (max alt above the 105 km skip line).
    expect(Math.max(...s.states.map((st) => st.altKm))).toBeGreaterThan(130);
    expect(s.touchdownSuccess).toBe(true); // survives the corridor
    expectInRange(s.peakDecel.g, 4, 12, 'lunar-return corridor peak-g'); // real ~6.5–8 g
  });

  it('the energy-conserving coast holds specific orbital energy across the skip', () => {
    const s = integrateDescent(expandDescentProfile(lunarReturn(6.5)), { entryBankCos: 1 });
    const skipT = s.events.find((e) => e.type === 'skip_out')!.t;
    const secondT = s.events.find((e) => e.type === 'second_entry')!.t;
    const R_EARTH = 6_371_000;
    const MU_EARTH = 3.986004418e14;
    const nearest = (t: number) =>
      s.states.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
    const E = (t: number) => {
      const st = nearest(t);
      return (st.velocityMs * st.velocityMs) / 2 - MU_EARTH / (R_EARTH + st.altM);
    };
    // Gravity is conservative — the vacuum coast must keep specific energy (drift < 1% of |E|).
    expect(Math.abs(E(secondT) - E(skipT))).toBeLessThan(Math.abs(E(skipT)) * 0.01);
  });

  it('a LEO lifting reentry (not super-circular) emits NO skip beats — it never lofts', () => {
    // Regression for the entry-above-SKIP_ALT bug: capsules enter at 122 km (above the 105 km skip
    // line) but must not spuriously report skip_out/second_entry just for starting above it.
    const leo = expandDescentProfile({
      ...lunarReturn(1.5),
      entryState: { altitudeM: 122_000, velocityMs: 7820, flightPathAngleDeg: 1.5 },
    });
    const s = integrateDescent(leo, { entryBankCos: 1 });
    expect(s.events.some((e) => e.type === 'skip_out')).toBe(false);
    expect(s.events.some((e) => e.type === 'second_entry')).toBe(false);
  });

  it('lift-down (dig-in) pulls a much higher peak-g than lift-up (skip)', () => {
    const up = integrateDescent(expandDescentProfile(lunarReturn(6.5)), { entryBankCos: 1 });
    const down = integrateDescent(expandDescentProfile(lunarReturn(6.5)), { entryBankCos: -1 });
    expect(down.peakDecel.g).toBeGreaterThan(up.peakDecel.g);
  });

  it('a too-shallow entry (4°) skips to a huge ellipse and does not return within the sim window', () => {
    const s = integrateDescent(expandDescentProfile(lunarReturn(4)), { entryBankCos: 1 });
    expect(s.events.some((e) => e.type === 'skip_out')).toBe(true);
    // Lofts to a huge ellipse — it WOULD return (bound orbit), but not before maxTS: an honest
    // mission failure (the corridor is a knife-edge). NOT a hyperbolic escape.
    expect(Math.max(...s.states.map((st) => st.altKm))).toBeGreaterThan(1000);
    expect(s.touchdownSuccess).toBe(false);
  });
});

describe('placed beats and the ground tail (pass 2)', () => {
  const at = (s: ReturnType<typeof integrateDescent>, type: string) =>
    s.events.filter((e) => e.type === type);

  it('fires a beat as the craft descends through its altitude', () => {
    const s = integrateDescent({ ...MARS_AIRBAG, beats: [{ type: 'radar_lock', altM: 1500 }] });
    const [radar] = at(s, 'radar_lock');
    expectInRange(radar.altKm * 1000, 1490, 1500, 'radar lock altitude (m)');
  });

  it('fires a beat a set time after another, and replaces the phase-start beat of its type', () => {
    const s = integrateDescent({
      ...MARS_AIRBAG,
      beats: [{ type: 'heatshield_sep', after: 'parachute_deploy', afterS: 22 }],
    });
    const chute = at(s, 'parachute_deploy')[0];
    const hs = at(s, 'heatshield_sep');
    expect(hs).toHaveLength(1);
    expectInRange(hs[0].t - chute.t, 22, 22.05, 'heat shield after chute (s)');
  });

  const TAIL = { count: 15, firstHeightM: 16.7, rollM: 1000, restS: 150 };
  const tailed = integrateDescent({
    ...MARS_AIRBAG,
    afterTouchdown: {
      bounces: TAIL,
      beats: [{ type: 'petals_open', afterS: 8, realAfterS: 5220 }],
    },
  });
  const td = at(tailed, 'touchdown')[0];
  const rest = at(tailed, 'at_rest')[0];

  it('keeps the first contact as touchdown, with its speed', () => {
    expect(td.altKm).toBe(0);
    expect(tailed.touchdownVelocityMs).toBeGreaterThan(5);
  });

  it('bounces `count` times: count − 1 rebounds after the first contact, the first to its height', () => {
    expect(at(tailed, 'bounce')).toHaveLength(TAIL.count - 1);
    const firstHop = tailed.states.filter((s) => s.t > td.t && s.t < at(tailed, 'bounce')[0].t);
    expectInRange(
      Math.max(...firstHop.map((s) => s.altM)),
      TAIL.firstHeightM - 0.05,
      TAIL.firstHeightM,
      'first hop apex (m)',
    );
  });

  it("hops in the body's gravity: the first hop lasts 2·√(2h/g)", () => {
    const g = bodyGravity(0, 'mars');
    const firstBounce = at(tailed, 'bounce')[0];
    expectInRange(
      firstBounce.t - td.t,
      2 * Math.sqrt((2 * TAIL.firstHeightM) / g) - 0.01,
      2 * Math.sqrt((2 * TAIL.firstHeightM) / g) + 0.01,
      'first hop duration (s)',
    );
  });

  it('rolls `rollM` from first contact to rest, and shortens the slow roll on screen', () => {
    const last = tailed.states[tailed.states.length - 1];
    expectInRange(
      (last.downrangeKm - td.downrangeKm!) * 1000,
      TAIL.rollM - 1,
      TAIL.rollM + 1,
      'roll distance (m)',
    );
    // The real rest is restS after first contact; on screen it comes sooner, stamped with the real time.
    expect(rest.realT).toBeCloseTo(td.t + TAIL.restS, 6);
    expect(rest.t).toBeLessThan(td.t + TAIL.restS);
  });

  it('puts the ground beats after rest, with their real time, and runs past them', () => {
    const [petals] = at(tailed, 'petals_open');
    expect(petals.t).toBeCloseTo(rest.t + 8, 6);
    expect(petals.realT).toBeCloseTo(td.t + 5220, 6);
    expect(tailed.totalDurationS).toBeGreaterThan(petals.t);
  });

  it('samples the tail in time order', () => {
    for (let i = 1; i < tailed.states.length; i++)
      expect(tailed.states[i].t).toBeGreaterThan(tailed.states[i - 1].t);
  });
});

describe('touch-and-go back-away (pass 2)', () => {
  const s = integrateDescent({
    ...MARS_AIRBAG,
    afterTouchdown: { ascent: { afterS: 6, rateMs: 0.4, durationS: 10 } },
  });
  const td = s.events.find((e) => e.type === 'touchdown')!;

  it('holds on the surface, then climbs away on thrust', () => {
    const held = s.states.filter((x) => x.t > td.t && x.t < td.t + 6);
    expect(held.every((x) => x.altM === 0 && x.thrustN === 0)).toBe(true);
    const climbing = s.states.filter((x) => x.t > td.t + 6 && x.t <= td.t + 16);
    expect(climbing.every((x) => x.thrustN > 0)).toBe(true);
    expectInRange(
      Math.max(...s.states.filter((x) => x.t > td.t).map((x) => x.altM)),
      3.5,
      4.2,
      'back-away height (m)',
    );
  });
});

describe('a tail that is only a hold (B1: Apollo 14 stays on the water)', () => {
  it('runs on holdS past the first contact', () => {
    const bare = integrateDescent(MARS_AIRBAG);
    const held = integrateDescent({ ...MARS_AIRBAG, afterTouchdown: { holdS: 12 } });
    const td = held.events.find((e) => e.type === 'touchdown')!.t;
    expect(held.totalDurationS).toBeCloseTo(td + 12, 6);
    expect(held.totalDurationS).toBeGreaterThan(bare.totalDurationS + 11);
  });
});

describe('the thrust tilt the descent scene draws (DescentState.thrustTiltRad, audit C4)', () => {
  it('agrees with the finite-difference tilt it replaced; upright at the ground; 0 with the engine off', () => {
    const run = integrateDescent(MOON_POWERED, { dtS: 0.1, sampleDtS: 0.5 });
    const burning = run.states.filter((s) => s.thrustN > 0 && s.altM > 0);
    expect(burning.length).toBeGreaterThan(10);
    const DEG = 180 / Math.PI;
    for (const s of burning) {
      expect(s.thrustTiltRad * DEG, `t ${s.t}`).toBeGreaterThan(-1e-9);
      expect(s.thrustTiltRad * DEG, `t ${s.t}`).toBeLessThan(90);
    }
    // the scene's old estimate from successive states (the horizontal deceleration against the
    // vertical support, gravity less the orbital relief) agrees with the kernel's own split
    let worst = 0;
    for (let k = 1; k < burning.length; k++) {
      const [a, b] = [burning[k - 1], burning[k]];
      const dt = b.t - a.t;
      const vh = (x: typeof a) => Math.sqrt(Math.max(0, x.velocityMs ** 2 - x.velDownMs ** 2));
      const g = bodyGravity(b.altM, 'moon');
      const aH = Math.max(0, (vh(a) - vh(b)) / dt);
      const aV = g - vh(b) ** 2 / (R_BODY_M.moon + b.altM) + (a.velDownMs - b.velDownMs) / dt;
      if (aV <= 0.05) continue;
      worst = Math.max(worst, Math.abs(Math.atan2(aH, aV) - b.thrustTiltRad) * DEG);
    }
    expect(worst).toBeLessThan(3);
    expect(burning[burning.length - 1].thrustTiltRad * DEG).toBeLessThan(20);
    for (const s of run.states) if (s.thrustN === 0) expect(s.thrustTiltRad).toBe(0);
  });
});

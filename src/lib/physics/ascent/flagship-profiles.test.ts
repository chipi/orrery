/**
 * Flagship launch-profile guard (RFC-034 §6 · epic #412 · Track A).
 *
 * Two tiers:
 *
 *  1. DATA SHAPE — every hand-authored flagship JSON must be a well-formed
 *     multi-stage profile (wet > dry, Isp in a physical band, ≥ 2 stages).
 *     Catches a mass/thrust/Isp digit typo in the sourced data.
 *
 *  2. GENUINE ORBIT — the profile integrates to a STABLE orbit: perigee above
 *     the decaying atmosphere, near circular speed at LEO altitude, still up
 *     after the post-SECO coast — not a suborbital lob that trips the orbit gate
 *     on the way *down*.
 *
 * As of #416, ALL 14 flagships reach a genuine orbit. The three enabling pieces:
 *  - Earth-rotation launch credit (the pad carries 465·cos(lat) m/s eastward,
 *    airspeed-relative drag + steering) — the missing physics that put the two
 *    thinnest-margin, most-equatorial vehicles (ariane-5 @ Kourou 5.2°, h-iia @
 *    Tanegashima 30.4°) over the line.
 *  - PEG + lofted-boost guidance for the genuinely low-TWR upper stages
 *    (Centaur, ESC-A, LE-5B) — they fly a lofted direct injection, gated by the
 *    `loftBoost` profile flag; adequately-powered vehicles are untouched.
 *  - Spec corrections: Shuttle Orbiter empty mass (real 78 t), atlas-v as the
 *    541 heavy variant, ariane-5 at a representative dual-GTO payload.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { integrateAscent, type LaunchProfile } from './ascent-physics';
import { R_EARTH_M, MU_EARTH_M3_S2 } from './ascent-physics-constants';

/** Osculating perigee/apoapsis/eccentricity from the final integrated state. */
function orbitElements(s: ReturnType<typeof integrateAscent>) {
  const last = s.states[s.states.length - 1];
  const r = R_EARTH_M + s.finalAltKm * 1000;
  const v = s.finalSpeedKms * 1000;
  const vr = (last?.velUpKms ?? 0) * 1000;
  const vh = Math.sqrt(Math.max(0, v * v - vr * vr));
  const energy = (v * v) / 2 - MU_EARTH_M3_S2 / r;
  const a = -MU_EARTH_M3_S2 / (2 * energy);
  const ecc = Math.sqrt(Math.max(0, 1 + (2 * energy * (r * vh) ** 2) / MU_EARTH_M3_S2 ** 2));
  return {
    periKm: (a * (1 - ecc) - R_EARTH_M) / 1000,
    apoKm: (a * (1 + ecc) - R_EARTH_M) / 1000,
    ecc,
  };
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');

function load(id: string): LaunchProfile {
  return JSON.parse(
    readFileSync(resolve(ROOT, `static/data/launch-profiles/${id}.json`), 'utf-8'),
  ) as LaunchProfile;
}

const ALL_FLAGSHIPS = [
  'falcon-9',
  'atlas-v',
  'saturn-v',
  'saturn-ib',
  'proton-k',
  'titan-ii-glv',
  'vostok-k',
  'ariane-5',
  'h-iia',
  'atlas-lv-3b',
  'space-shuttle-stack',
  'voskhod-11a57',
  'soyuz',
  'long-march-2f',
  'sls-block-1',
  'long-march-3a',
  'long-march-3b',
  'long-march-5',
  'pslv',
  'lvm3',
  'h3',
  'm-v',
  'ariane-1',
  'vega',
  'vega-c',
  'delta-ii',
  'atlas-centaur',
  'atlas-agena',
  'titan-ii-g',
  'titan-iiie-centaur',
  'titan-ivb-centaur',
  'falcon-heavy',
  'molniya-m',
  'athena-ii',
  'delta-iv-heavy',
  'new-glenn',
  'sputnik-8k71ps',
  'soyuz-fg-fregat',
  'proton-m-briz-m',
  'ariane-5g',
  'energia',
  'saturn-v-skylab',
  'spectrum',
];
// All of them reach a genuine orbit (#416).
const GENUINE_ORBIT = ALL_FLAGSHIPS;

/** Flights whose core stage really ends on an eccentric coast orbit before the upper stage's
 *  departure burn, with the apogee band they must land in. */
const ECCENTRIC_COAST: Record<
  string,
  { apoKm: [number, number]; maxSpeedKms?: number; minPeriKm?: number }
> = {
  // V158 (Rosetta): the EPC left the EPS and Rosetta on a 200 × 4,000 km coast orbit
  // (spaceflightnow.com/ariane/v158/040224ascent.html); a light payload on Ariane 5G+.
  'ariane-5g': { apoKm: [2000, 10000] },
  // LVM3-M4 (Chandrayaan-3): the C25 injects into 170 × 36,500 km (ISRO brochure), a transfer
  // orbit whose perigee speed is about 10.2 km/s (the profile's injectionOrbit).
  lvm3: { apoKm: [36000, 37000], maxSpeedKms: 10.5 },
  // Buran 1K1: its first ODU burn left it on 114 x 256 km (buran.ru), raised 34 min later to
  // about 251 x 263 km by the second; the ascent ends on the first (the profile's insertionBurn).
  energia: { apoKm: [240, 290], minPeriKm: 100 },
  // Vega and Vega C: the AVUM's first burn ends on an elliptical transfer orbit and a second burn
  // circularises (VV12 kit; Vega C user's manual: cutoff at 300 km and 7,885 m/s, about 300 x 680 km
  // derived). The model's transfer is 140 x 777 km (Vega) and 140 x 1,001 km (Vega C): the Zefiro
  // 9 still runs a little fast. Before 0.9.16 it was 140 x 1,500-1,900 km, mostly PEG chasing its
  // own rising apoapsis (the circularising altitude is now fixed when PEG takes over); owner's go
  // to move the band, 2026-12-27. 0.9.17: Vega's pitch table is fitted to VV12's own states (kit
  // page 8: first AVUM cutoff at 353 km and 7,752 m/s Earth-relative, near circular speed there);
  // band 300-600 km, owner's go 2026-12-28. Its first burn then ends on that near-circular orbit
  // (the perigee cutoff), so Vega may also pass the circular check; it stays on this list for its
  // band.
  vega: { apoKm: [300, 600] },
  'vega-c': { apoKm: [600, 1500] },
  // Spectrum flight 2: SECO-1 onto 180 x 500 km, circularised later (Isar mission updates).
  spectrum: { apoKm: [450, 600] },
};

describe.each(ALL_FLAGSHIPS)('flagship profile %s — data shape', (id) => {
  const p = load(id);
  it('is a well-formed multi-stage flagship profile', () => {
    expect(p.source_tier).toBe('flagship');
    // A stage-and-a-half Atlas stages by dropping its booster section: one core stage plus
    // the jettisoned strap-on group.
    expect(p.stages.length + (p.boosters ? 1 : 0)).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(p.pitchProgram)).toBe(true);
    // Energia's payload is its last stage, the orbiter (Buran, with nothing in the bay that
    // has a published mass); every other flagship carries a payload of its own.
    expect(p.payloadKg).toBeGreaterThan(id === 'energia' ? -1 : 0);
    for (const st of p.stages) {
      expect(st.wetKg).toBeGreaterThan(st.dryKg);
      expect(st.ispVacS).toBeGreaterThan(150);
      expect(st.ispVacS).toBeLessThan(500);
      expect(st.thrustVacKN).toBeGreaterThan(0);
    }
    // A launch latitude is required — the Earth-rotation credit (#416) reads it.
    expect(typeof p.launchSite?.lat).toBe('number');
    expect(Math.abs(p.launchSite!.lat)).toBeLessThanOrEqual(90);
  });
});

describe.each(GENUINE_ORBIT)('flagship profile %s — genuine orbit', (id) => {
  const s = integrateAscent(load(id));

  it('reaches orbit', () => {
    expect(s.reachedOrbit).toBe(true);
  });

  it('inserts into a stable, non-decaying orbit', () => {
    const o = orbitElements(s);
    // Perigee above the decaying atmosphere is the honest stability measure. A
    // very-low-TWR direct insertion (Centaur) legitimately lands slightly
    // elliptical — real Atlas V parking orbits do too — so the ecc bound is
    // loose; perigee is the load-bearing check.
    const coast = ECCENTRIC_COAST[id];
    expect(o.periKm).toBeGreaterThan(coast?.minPeriKm ?? 130);
    if (coast) {
      expect(o.apoKm).toBeGreaterThan(coast.apoKm[0]);
      expect(o.apoKm).toBeLessThan(coast.apoKm[1]);
    } else {
      expect(o.ecc).toBeLessThan(0.05);
    }
  });

  it('is still up at ~circular speed after the post-SECO coast', () => {
    expect(s.finalAltKm).toBeGreaterThan(90);
    expect(s.finalSpeedKms).toBeGreaterThan(7.0);
    // At perigee of an eccentric coast orbit the speed is above circular.
    expect(s.finalSpeedKms).toBeLessThan(
      ECCENTRIC_COAST[id] ? (ECCENTRIC_COAST[id].maxSpeedKms ?? 9.5) : 8.5,
    );
    const seco = s.events.find((e) => e.type === 'seco');
    expect(seco).toBeDefined();
    expect(seco!.t).toBeGreaterThan(120);
    // A single-RL10 Centaur / LE-5B insertion burn runs 12–15 min — widened from
    // 900 s (#416); the 2000 s integrator cap still bounds a runaway. A direct insertion ends
    // with the circularising burn at apogee half an orbit after MECO (the Shuttle's OMS-2:
    // STS-68 cutoff T+2208 s), under its own 4000 s cap.
    expect(seco!.t).toBeLessThan(load(id).mecoTarget ? 2400 : 1500);
  });
});

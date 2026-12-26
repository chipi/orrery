/**
 * Physics + unit constants for the powered-descent engine — the inverse
 * of ascent-physics-constants.ts (RFC-034 §9: Entry, Descent & Landing).
 *
 * Where ascent is Earth-only, descent lands on three destination bodies —
 * the Moon (vacuum), Mars (thin CO₂) and Venus (dense CO₂) — so the μ / R /
 * atmosphere constants are keyed per body. The engine works in SI
 * internally (m, s, kg, N, Pa); readouts convert at the summary boundary.
 *
 * Sources:
 *   - G0: CGPM 1901 standard gravity (defines Isp; also the felt-g unit).
 *   - μ (GM): IAU/JPL body gravitational parameters.
 *   - R: IAU mean (volumetric) radii.
 *   - Mars atmosphere: ~0.020 kg·m⁻³ near the MOLA datum, ~11 km scale
 *     height (Mars-GRAM / Viking-era single-exponential fit).
 *   - Venus atmosphere: ~65 kg·m⁻³ at the surface, ~15.9 km scale height
 *     (VIRA reference below the cloud deck).
 *   - Speed of sound: representative near-surface values (Mars cold CO₂
 *     ~240 m·s⁻¹; Venus hot CO₂ ~410 m·s⁻¹); the Moon has none.
 */

import type { DescentBody } from './descent-physics';
import { MOONS } from '../transfer/moon-transfer.constants';
import { EQUATORIAL_RADIUS_KM, GM_KM3_S2 } from '../transfer/planet-constants';
import { MU_EARTH_M3_S2, MU_MOON_KM3_S2, R_EARTH_M } from '../util/constants';

/** The airless bodies a /plan landing reaches (RFC-044 step 6d): their gravity and size from the
 *  kernel's own tables (the moons' and NAIF's), not a second copy. */
const PLAN_AIRLESS = [
  'io',
  'europa',
  'ganymede',
  'callisto',
  'enceladus',
  'triton',
  'phobos',
  'deimos',
  'pluto',
  'ceres',
  'vesta',
  'psyche',
] as const;
type PlanAirless = (typeof PLAN_AIRLESS)[number];
const moonOf = (id: PlanAirless) => MOONS.find((m) => m.id === id);
const planAirless = <T>(f: (id: PlanAirless) => T) =>
  Object.fromEntries(PLAN_AIRLESS.map((id) => [id, f(id)])) as Record<PlanAirless, T>;
const PLAN_AIRLESS_MU = planAirless(
  (id) => (moonOf(id)?.muMoon ?? GM_KM3_S2[id as 'pluto' | 'ceres' | 'vesta' | 'psyche']) * 1e9,
);
const PLAN_AIRLESS_R = planAirless(
  (id) =>
    (moonOf(id)?.radiusKm ?? EQUATORIAL_RADIUS_KM[id as 'pluto' | 'ceres' | 'vesta' | 'psyche']) *
    1000,
);

/** Standard gravity (m·s⁻²) — the g₀ in Isp·g₀, and the unit for felt-g decel. The kernel's one definition. */
export { G0 } from '../util/constants';

/** Newtons per kilonewton — profiles quote retro thrust in kN. */
export const N_PER_KN = 1_000;

/** Body gravitational parameter μ = GM (m³·s⁻²). */
export const MU_BODY_M3_S2: Record<DescentBody, number> = {
  moon: MU_MOON_KM3_S2 * 1e9,
  mars: GM_KM3_S2.mars * 1e9,
  venus: GM_KM3_S2.venus * 1e9,
  titan: MOONS.find((m) => m.id === 'titan')!.muMoon * 1e9,
  earth: MU_EARTH_M3_S2,
  jupiter: GM_KM3_S2.jupiter * 1e9,
  mercury: GM_KM3_S2.mercury * 1e9,
  comet_67p: 6.662e2, // 67P/Churyumov–Gerasimenko, M≈9.98e12 kg
  itokawa: 2.342, // M≈3.51e10 kg
  ryugu: 29.8, // GM 29.8±0.3 measured directly (Hayabusa2 orbit determination), not G×M(est)
  bennu: 4.892, // M≈7.33e10 kg
  eros: 4.463e5, // 433 Eros, M≈6.687e15 kg
  ...PLAN_AIRLESS_MU,
};

/** Body mean (volumetric) radius (m). */
export const R_BODY_M: Record<DescentBody, number> = {
  moon: 1_737_400,
  mars: 3_389_500,
  venus: 6_051_800,
  titan: 2_574_700,
  earth: R_EARTH_M,
  jupiter: 69_911_000, // 1-bar volumetric radius (the "datum"; probe descends below)
  mercury: 2_439_700,
  comet_67p: 1_720, // mean radius of the bilobed nucleus
  itokawa: 165, // mean radius of the 535×294×209 m body
  ryugu: 448,
  bennu: 245,
  eros: 8_420, // equivalent radius from volume (34×11×11 km)
  ...PLAN_AIRLESS_R,
};

/** Sea-level (datum/surface) atmospheric density (kg·m⁻³). Moon = vacuum. */
export const SURFACE_DENSITY_KGM3: Record<DescentBody, number> = {
  moon: 0,
  mars: 0.02,
  venus: 65.28, // datum row of the measured profile (descent-atmosphere-tables.ts)
  titan: 5.345, // Huygens HASI at the surface (~1.47 bar, 93.5 K); profile in descent-atmosphere-tables.ts
  earth: 1.225, // ISA sea-level density (1013 hPa, 15 °C)
  jupiter: 0.174, // Galileo ASI at the 1-bar datum; profile in descent-atmosphere-tables.ts
  mercury: 0, // exosphere only — airless for EDL purposes
  comet_67p: 0, // airless
  itokawa: 0,
  ryugu: 0,
  bennu: 0,
  eros: 0,
  ...planAirless(() => 0), // airless
};

/** Atmospheric scale height (m) for the single-exponential ρ(h)=ρ₀·exp(−h/H). */
export const ATM_SCALE_HEIGHT_M: Record<DescentBody, number> = {
  moon: 1, // unused (density 0); kept non-zero to avoid /0 in exp
  mars: 11_000,
  venus: 15_900, // unused: Venus, Titan and Jupiter fly the measured profiles (descent-atmosphere-tables.ts)
  titan: 40_000, // unused (measured profile)
  earth: 8_500, // unused: Earth flies the US Standard Atmosphere 1976 (descent-atmosphere-tables.ts)
  jupiter: 27_000, // unused (measured profile)
  mercury: 1, // airless (density 0)
  comet_67p: 1, // airless (density 0)
  itokawa: 1,
  ryugu: 1,
  bennu: 1,
  eros: 1,
  ...planAirless(() => 1), // unused (density 0)
};

/** Representative near-surface speed of sound (m·s⁻¹) for the Mach readout.
 *  Moon = 0 → Mach is meaningless in vacuum and reported as 0. */
export const SOUND_SPEED_MS: Record<DescentBody, number> = {
  moon: 0,
  mars: 240,
  venus: 410,
  titan: 194, // cold N₂
  earth: 340, // dry air, 15 °C
  jupiter: 800, // H₂/He
  mercury: 0, // airless → Mach meaningless
  comet_67p: 0, // airless → Mach meaningless
  itokawa: 0,
  ryugu: 0,
  bennu: 0,
  eros: 0,
  ...planAirless(() => 0),
};

/** Human labels for the destination bodies (HUD dossier). */
export const BODY_LABEL: Record<DescentBody, string> = {
  moon: 'Moon',
  mars: 'Mars',
  venus: 'Venus',
  titan: 'Titan',
  earth: 'Earth',
  jupiter: 'Jupiter',
  mercury: 'Mercury',
  comet_67p: '67P/C-G',
  itokawa: 'Itokawa',
  ryugu: 'Ryugu',
  bennu: 'Bennu',
  eros: 'Eros',
  io: 'Io',
  europa: 'Europa',
  ganymede: 'Ganymede',
  callisto: 'Callisto',
  enceladus: 'Enceladus',
  triton: 'Triton',
  pluto: 'Pluto',
  ceres: 'Ceres',
  vesta: 'Vesta',
  psyche: 'Psyche',
  phobos: 'Phobos',
  deimos: 'Deimos',
};

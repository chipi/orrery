/**
 * Body-level physical stats for the Tactical-Scan HUD (PRD-023 Slice E.4,
 * amended 2026-07-08 to span /explore + the surface routes, #382).
 *
 * Single source of truth for the "gravity / atmosphere / temp / wind /
 * rotation" scan. `/explore` reads it at planet focus; `/moon`, `/mars`,
 * and `/earth` (via SurfaceScene) read it for their own body so the same
 * facts read identically whether you fly to a world or stand on it.
 *
 * Values are real: surface gravity in g (derived from the kernel's μ and radii), atmospheric pressure in bar
 * (0 for airless bodies; gas giants use the 1-bar level by convention),
 * sidereal rotation in hours, mean diameter in km, escape velocity in
 * km/s. `atmoComposition` stays English — chemistry symbols are universal
 * (matches the rest of the scan's label convention).
 */

import {
  G0,
  MOON_ORBIT_RADIUS_KM,
  MU_EARTH_M3_S2,
  MU_MOON_KM3_S2,
  R_EARTH_EQ_KM,
  R_MOON_KM,
} from './constants';
import { EQUATORIAL_RADIUS_KM, GM_KM3_S2 } from '../transfer/planet-gm';
import { MOONS } from '../transfer/moon-transfer.constants';

/** Surface gravity in g from the kernel's μ (km³/s²) and a radius (km): gravity alone, μ/R² at the
 *  equatorial radius (the 1-bar level for a gas giant) for a planet and the mean radius for the
 *  Moon and Titan (audit C7, operator F5: one source, not two-figure multiples, which made Mercury
 *  and Mars both 0.38 g). NASA's fact sheet includes the equator's rotation, so it reads lower for
 *  the fast spinners: Jupiter 23.1 against 24.8 m/s², Saturn 9.0 against 10.4. */
const gOf = (muKm3S2: number, rKm: number): number => (muKm3S2 * 1e9) / (rKm * 1e3) ** 2 / G0;
const TITAN = MOONS.find((m) => m.id === 'titan')!;

export type SurfaceKind = 'rocky' | 'rocky-liquid' | 'rocky-ice' | 'gas-giant' | 'ice-giant';
export type RadiationLevel = 'shielded' | 'moderate' | 'high' | 'extreme';

export type PlanetStats = {
  diameterKm: number;
  diameterRatioEarth: number;
  surfaceGravityG: number;
  /** Surface atmospheric pressure in bar. 0 for airless bodies; gas
   *  giants use the 1-bar pressure level by convention. */
  atmoBar: number;
  atmoComposition: string;
  /** Mean surface temperature in kelvin (1-bar level for gas giants). */
  surfaceTempK: number;
  /** Maximum sustained surface wind in m/s. 0 for airless bodies. */
  maxWindMs: number;
  /** Escape velocity at the equator in km/s. */
  escapeKms: number;
  surfaceKind: SurfaceKind;
  /** Radiation category — informs spacecraft approach decisions. */
  radiation: RadiationLevel;
};

export const PLANET_STATS: Record<string, PlanetStats> = {
  mercury: {
    diameterKm: 4880,
    diameterRatioEarth: 0.38,
    surfaceGravityG: gOf(GM_KM3_S2.mercury, EQUATORIAL_RADIUS_KM.mercury),
    atmoBar: 0,
    atmoComposition: 'Na · K · O · H exosphere (trace)',
    surfaceTempK: 440,
    maxWindMs: 0,
    escapeKms: 4.3,
    surfaceKind: 'rocky',
    radiation: 'extreme',
  },
  venus: {
    diameterKm: 12104,
    diameterRatioEarth: 0.95,
    surfaceGravityG: gOf(GM_KM3_S2.venus, EQUATORIAL_RADIUS_KM.venus),
    atmoBar: 92,
    atmoComposition: 'CO₂ 96.5% · N₂ 3.5% · H₂SO₄ cloud deck',
    surfaceTempK: 737,
    maxWindMs: 1,
    escapeKms: 10.4,
    surfaceKind: 'rocky',
    radiation: 'shielded',
  },
  earth: {
    diameterKm: 12742,
    diameterRatioEarth: 1.0,
    surfaceGravityG: gOf(MU_EARTH_M3_S2 / 1e9, R_EARTH_EQ_KM),
    atmoBar: 1.0,
    atmoComposition: 'N₂ 78% · O₂ 21% · Ar 0.9%',
    surfaceTempK: 288,
    maxWindMs: 50,
    escapeKms: 11.2,
    surfaceKind: 'rocky-liquid',
    radiation: 'shielded',
  },
  // The Moon is a satellite (absent from /explore's PLANET_STATS, which
  // is planet-keyed); it gets a full entry here so the /moon surface
  // route can run the same scan. Temp is the equatorial mean — the
  // surface swings ~100 K (night) to ~390 K (noon) with no atmosphere
  // to buffer it. Radiation is 'high': no global field, no air.
  moon: {
    diameterKm: 3474,
    diameterRatioEarth: 0.273,
    surfaceGravityG: gOf(MU_MOON_KM3_S2, R_MOON_KM),
    atmoBar: 0,
    atmoComposition: 'He · Ar · Na exosphere (trace)',
    surfaceTempK: 250,
    maxWindMs: 0,
    escapeKms: 2.38,
    surfaceKind: 'rocky',
    radiation: 'high',
  },
  // Titan is a satellite (P3 · #527 — the Huygens descent lesson): the only moon
  // with a substantial atmosphere — 1.45 bar of N₂/CH₄ at a tenth of Earth's
  // gravity, which makes it the gentlest EDL target in the solar system. Winds
  // near the surface measured by Huygens were ~0.3 m/s. The haze + Saturn's
  // magnetosphere shield the surface.
  titan: {
    diameterKm: 5150,
    diameterRatioEarth: 0.404,
    surfaceGravityG: gOf(TITAN.muMoon, TITAN.radiusKm),
    atmoBar: 1.45,
    atmoComposition: 'N₂ ~95% · CH₄ ~5% · organic haze',
    surfaceTempK: 94,
    maxWindMs: 1,
    escapeKms: 2.64,
    surfaceKind: 'rocky-ice',
    radiation: 'shielded',
  },
  mars: {
    diameterKm: 6779,
    diameterRatioEarth: 0.53,
    surfaceGravityG: gOf(GM_KM3_S2.mars, EQUATORIAL_RADIUS_KM.mars),
    atmoBar: 0.006,
    atmoComposition: 'CO₂ 95% · N₂ 2.8% · Ar 2%',
    surfaceTempK: 210,
    maxWindMs: 30,
    escapeKms: 5.0,
    surfaceKind: 'rocky',
    radiation: 'high',
  },
  jupiter: {
    diameterKm: 139820,
    diameterRatioEarth: 10.97,
    surfaceGravityG: gOf(GM_KM3_S2.jupiter, EQUATORIAL_RADIUS_KM.jupiter),
    atmoBar: 1,
    atmoComposition: 'H₂ 90% · He 10% · NH₃/H₂O/CH₄ clouds',
    surfaceTempK: 165,
    maxWindMs: 100,
    escapeKms: 59.5,
    surfaceKind: 'gas-giant',
    radiation: 'extreme',
  },
  saturn: {
    diameterKm: 116460,
    diameterRatioEarth: 9.14,
    surfaceGravityG: gOf(GM_KM3_S2.saturn, EQUATORIAL_RADIUS_KM.saturn),
    atmoBar: 1,
    atmoComposition: 'H₂ 96% · He 3% · CH₄/NH₃ clouds',
    surfaceTempK: 134,
    maxWindMs: 500,
    escapeKms: 35.5,
    surfaceKind: 'gas-giant',
    radiation: 'high',
  },
  uranus: {
    diameterKm: 50724,
    diameterRatioEarth: 3.98,
    surfaceGravityG: gOf(GM_KM3_S2.uranus, EQUATORIAL_RADIUS_KM.uranus),
    atmoBar: 1,
    atmoComposition: 'H₂ 83% · He 15% · CH₄ 2.3%',
    surfaceTempK: 76,
    maxWindMs: 250,
    escapeKms: 21.3,
    surfaceKind: 'ice-giant',
    radiation: 'moderate',
  },
  neptune: {
    diameterKm: 49244,
    diameterRatioEarth: 3.86,
    surfaceGravityG: gOf(GM_KM3_S2.neptune, EQUATORIAL_RADIUS_KM.neptune),
    atmoBar: 1,
    atmoComposition: 'H₂ 80% · He 19% · CH₄ 1.5%',
    surfaceTempK: 72,
    maxWindMs: 580,
    escapeKms: 23.5,
    surfaceKind: 'ice-giant',
    radiation: 'moderate',
  },
  pluto: {
    diameterKm: 2376,
    diameterRatioEarth: 0.19,
    surfaceGravityG: gOf(GM_KM3_S2.pluto, EQUATORIAL_RADIUS_KM.pluto),
    atmoBar: 1e-6,
    atmoComposition: 'N₂ + CH₄ + CO (~10 μbar, sublimates)',
    surfaceTempK: 44,
    maxWindMs: 0,
    escapeKms: 1.2,
    surfaceKind: 'rocky-ice',
    radiation: 'shielded',
  },
};

/** Light-time to a body from the Sun and (coarse mean) from Earth, in
 *  minutes. `fromEarthMin` is null when unknown; 0 for Earth itself
 *  (the scan suppresses the Earth-distance clause when it isn't > 0). */
export type LightTime = { fromSunMin: number; fromEarthMin: number | null };

/** Light-time of 1 AU in minutes (IAU 2012). */
export const LIGHT_MINUTES_PER_AU = 8.317;
const KM_PER_LIGHT_MINUTE = 299_792.458 * 60;

/**
 * Light-time from semi-major axes (AU). Earth-distance is the coarse
 * mean |a_body − a_earth| — the real value swings through the synodic
 * period, but this matches /explore's constant-r orbit visualisation so
 * the two routes agree.
 */
export function auLightTime(aAu: number, earthAu = 1): LightTime {
  return {
    fromSunMin: aAu * LIGHT_MINUTES_PER_AU,
    fromEarthMin: Math.abs(aAu - earthAu) * LIGHT_MINUTES_PER_AU,
  };
}

/**
 * Light-time for a body whose Earth separation is better expressed as a
 * fixed distance than as |Δa| — the Moon, whose heliocentric semi-major
 * axis is ~1 AU (so |Δa| ≈ 0) but which sits 384 400 km from Earth.
 */
export function kmEarthLightTime(fromSunAu: number, earthKm: number): LightTime {
  return {
    fromSunMin: fromSunAu * LIGHT_MINUTES_PER_AU,
    fromEarthMin: earthKm / KM_PER_LIGHT_MINUTE,
  };
}

/**
 * Per-body kinematics the surface routes need for the scan but that
 * aren't in `PlanetStats` (rotation lives in planets.json for planets;
 * the Moon isn't a planet, so it's centralised here). `rotationHours`
 * is sidereal; negative would mean retrograde (none of the three are).
 */
export interface BodyKinematics {
  rotationHours: number;
  lightTime: LightTime;
}

export const SURFACE_BODY_KINEMATICS: Record<'moon' | 'mars' | 'earth' | 'venus', BodyKinematics> =
  {
    earth: { rotationHours: 23.93, lightTime: auLightTime(1.0) },
    // Tidally locked: sidereal rotation = orbital period, 27.32 d.
    moon: { rotationHours: 655.7, lightTime: kmEarthLightTime(1.0, MOON_ORBIT_RADIUS_KM) },
    mars: { rotationHours: 24.62, lightTime: auLightTime(1.524) },
    // Venus rotates retrograde, 243 Earth days — the slowest in the solar system.
    venus: { rotationHours: 5832.5, lightTime: auLightTime(0.723) },
  };

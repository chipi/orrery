/**
 * Bodies a mission only passes on its way (Galileo at Gaspra and Ida, NEAR at
 * Mathilde, Rosetta at Steins and Lutetia, Lucy at Dinkinesh, Giotto at
 * Grigg-Skjellerup). They are not destinations: no ephemeris, no orbit ring,
 * no label of their own, so the flyby cinema places one where the ship's
 * trajectory puts the encounter, just off its track at the event's peak, and
 * composes it with an existing small-body preset (flyby review call 1).
 *
 * A moon (Voyager 1 at Titan, Voyager 2 at Triton) is the exception: near its planet the ship's track runs inside the
 * planet's drawn size, so the moon sits on its ring in the moon layer instead, round, and the
 * ship passes it on a drawn pass.
 */

import type { PlanetId } from './flyby-camera-plan';

export interface EncounterBody {
  id: string;
  /** Matches the flight event's English label. */
  label: RegExp;
  /** Scene radius, stylised on the scale of PLANET_SIZES' small bodies. */
  size: number;
  color: number;
  /** Long-axis stretch of the stand-in ellipsoid (Ida is 60 × 25 km). */
  stretch: number;
  /** The PLANET_COMPOSITION preset the shot borrows. */
  standIn: PlanetId;
  /** A moon: its planet and the radius of its ring in the moon layer (fly-helio-scene MOON_SYSTEM). */
  moonOf?: { parent: 'jupiter' | 'saturn' | 'uranus' | 'neptune'; orbitUnits: number };
  /** A body under thick air: the colour of the haze that softens its limb and terminator. */
  haze?: number;
  /** A moon of the body, drawn beside it: its radius and its distance from the body's centre, in
   *  the body's own `size`. */
  companion?: { size: number; distance: number };
}

export const ENCOUNTER_BODIES: readonly EncounterBody[] = [
  {
    id: 'gaspra',
    label: /\bgaspra\b/i,
    size: 0.3,
    color: 0x9c8f80,
    stretch: 1.9,
    standIn: 'donaldjohanson',
  },
  {
    id: 'ida',
    label: /\bida\b/i,
    size: 0.38,
    color: 0x9a8e7f,
    stretch: 2.3,
    standIn: 'donaldjohanson',
    // Dactyl, about 1.5 km across against Ida's 60 km (Galileo End of Mission press kit), drawn
    // larger than to scale to be seen, and nearer than its real orbit.
    companion: { size: 0.12, distance: 2.2 },
  },
  {
    id: 'mathilde',
    label: /\bmathilde\b/i,
    size: 0.38,
    color: 0x4a4744,
    stretch: 1.3,
    standIn: 'donaldjohanson',
  },
  {
    id: 'steins',
    label: /\bsteins\b/i,
    size: 0.25,
    color: 0xb8b2a8,
    stretch: 1.3,
    standIn: 'donaldjohanson',
  },
  {
    id: 'lutetia',
    label: /\blutetia\b/i,
    size: 0.42,
    color: 0x8a8580,
    stretch: 1.3,
    standIn: 'donaldjohanson',
  },
  {
    id: 'dinkinesh',
    label: /\bdinkinesh\b/i,
    size: 0.22,
    color: 0x9d9284,
    stretch: 1.1,
    standIn: 'donaldjohanson',
  },
  {
    id: 'grigg-skjellerup',
    label: /\bgrigg[-\s]skjellerup\b/i,
    size: 0.25,
    color: 0x3d3a38,
    stretch: 1.4,
    standIn: 'halley',
  },
  {
    // 2,575 km, larger than Mercury: drawn at Mercury's size and composed with its preset.
    id: 'titan',
    // A Titan flyby only: not the Titan rockets, not Huygens' entry into its air.
    label: /^titan\b.*\bflyby\b/i,
    size: 1.0,
    color: 0xc59b62,
    stretch: 1,
    standIn: 'mercury',
    moonOf: { parent: 'saturn', orbitUnits: 14 },
    // The orange haze Voyager 1 saw, extending hundreds of km above the surface: no hard edge.
    haze: 0xd8a45e,
  },
  {
    // 2,707 km, about half Titan: on Triton's ring in the Neptune moon layer, composed like Titan.
    id: 'triton',
    label: /^triton\b.*\bflyby\b/i,
    size: 0.55,
    color: 0xcdbba6,
    stretch: 1,
    standIn: 'mercury',
    moonOf: { parent: 'neptune', orbitUnits: 8 },
  },
];

export function findEncounterBody(label: string | null | undefined): EncounterBody | null {
  if (!label) return null;
  return ENCOUNTER_BODIES.find((b) => b.label.test(label)) ?? null;
}

/** Scene position of a moon on its ring around `parent`, toward where the ship came in from. */
export function moonScenePos(
  parent: { x: number; z: number },
  shipBefore: { x: number; z: number },
  orbitUnits: number,
): { x: number; z: number } {
  let dx = shipBefore.x - parent.x;
  let dz = shipBefore.z - parent.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-9) {
    const r = Math.hypot(parent.x, parent.z) || 1;
    [dx, dz] = [-parent.x / r, -parent.z / r];
  } else [dx, dz] = [dx / d, dz / d];
  return { x: parent.x + dx * orbitUnits, z: parent.z + dz * orbitUnits };
}

/** Separation of the body's centre from the ship's peak position, in body radii. */
const OFF_TRACK_RADII = 2.5;

/**
 * Scene position of an encounter body: OFF_TRACK_RADII radii from the ship's
 * peak position, across its track and on the side away from the Sun, so the
 * camera on the ship's side looks at the lit face. Without a later sample the
 * offset runs outward along the Sun line.
 */
export function encounterScenePos(
  peak: { x: number; z: number },
  after: { x: number; z: number } | null,
  size: number,
): { x: number; z: number } {
  const r = Math.hypot(peak.x, peak.z) || 1;
  const out = { x: peak.x / r, z: peak.z / r };
  let dir = out;
  if (after) {
    const vx = after.x - peak.x;
    const vz = after.z - peak.z;
    const v = Math.hypot(vx, vz);
    if (v > 1e-9) {
      let px = -vz / v;
      let pz = vx / v;
      if (px * out.x + pz * out.z < 0) {
        px = -px;
        pz = -pz;
      }
      dir = { x: px, z: pz };
    }
  }
  const d = size * OFF_TRACK_RADII;
  return { x: peak.x + dir.x * d, z: peak.z + dir.z * d };
}

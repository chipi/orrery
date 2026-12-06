/**
 * Rendering scale functions for the 2D solar-system view (AU → pixels) and
 * the Earth-orbit log scale (km altitude → pixels).
 *
 * These are visual-mapping functions — they do not represent physical truth.
 * Both are documented in CLAUDE.md §physics and TA.md §components/scale-library.
 */

/** AU → visual radius lookup (px from solar-system centre).
 *  Compressed log-linear scale: inner planets are spread, outer planets compressed.
 *  Verified against P01 prototype. */
const AU_PX: ReadonlyArray<readonly [number, number]> = [
  [0, 15],
  [0.387, 52],
  [0.723, 83],
  [1.0, 113],
  [1.524, 155],
  [2.2, 192],
  [3.2, 237],
  [5.2, 248],
  [9.54, 320],
  [19.2, 378],
  [30.07, 430],
  [39.5, 448],
  [50, 470],
  [80, 498],
  [150, 512],
];

/**
 * Map a heliocentric distance (AU) to a visual radius (px) for the 2D
 * solar-system view. Linear interpolation between 15 reference points;
 * clamps to 512 px past Planet Nine territory.
 */
export function auToPx(au: number): number {
  for (let i = 0; i < AU_PX.length - 1; i++) {
    const [a0, p0] = AU_PX[i];
    const [a1, p1] = AU_PX[i + 1];
    if (au >= a0 && au <= a1) return p0 + ((au - a0) / (a1 - a0)) * (p1 - p0);
  }
  return 512;
}

/** Heliocentric ecliptic AU → /explore scene units: the mission paths' projection (log-radial
 *  `auToPx`, ecliptic z as the scene's height). Planets, small bodies and the paths all go
 *  through it, so a flyby point and its body coincide. */
export function eclipticToScene(v: { x: number; y: number; z: number }): [number, number, number] {
  const r = Math.hypot(v.x, v.y, v.z);
  if (r === 0) return [0, 0, 0];
  const k = auToPx(r) / r;
  return [v.x * k, v.z * k, v.y * k];
}

/**
 * Earth-orbit 3D scene scale: altitude (km) → scene-units from Earth
 * centre. Used by /earth to place satellites on a single legible scene
 * spanning LEO (~408 km) → L2 (~1.5M km).
 *
 * Earth is rendered at radius 8 units. The 0.5-unit surface gap keeps
 * LEO visibly separated from the ground; the log compression keeps GEO
 * inside the camera frame while preserving the LEO/MEO/GEO order.
 *
 * Reference radii at canonical altitudes:
 *   ISS (408 km)      → ~10.9
 *   GPS (20180 km)    → ~19.4
 *   GEO (35786 km)    → ~20.5
 *   Moon (384400 km)  → ~25.6
 *   L2 (1.5M km)      → ~28.6
 */
export function altToOrbitRadius(altKm: number): number {
  return 8.5 + 5.2 * Math.log10(1 + altKm / 200);
}

/**
 * Shift `altToOrbitRadius` so altitude 0 km lands AT the SurfaceScene
 * planet surface (`planetRadius` scene units) instead of at the legacy
 * EarthOrbitalScene `EARTH_RADIUS = 8` baseline (where 0 km mapped to
 * 8.5). Preserves the log compression that keeps LEO/MEO/GEO/Moon all
 * in the same camera frame.
 *
 * Before this shift the unified /earth route (#290) was rendering every
 * orbital layer (Kármán shell, ozone caps, orbit rings, satellites,
 * moon-ghost) at radii 8.5–25.6 — entirely inside the 30-unit planet
 * sphere, fully occluded. (#303 follow-up.)
 *
 * Reference radii at canonical altitudes (planetRadius=30):
 *   surface (0 km)        → 30
 *   ozone (30 km)         → ~30.3
 *   Kármán (100 km)       → ~30.9
 *   ISS (408 km)          → ~32.4
 *   GEO (35786 km)        → ~42
 *   Moon (384400 km)      → ~47.1
 */
export function altToSurfaceScene(planetRadius: number, altKm: number): number {
  return planetRadius + (altToOrbitRadius(altKm) - altToOrbitRadius(0));
}

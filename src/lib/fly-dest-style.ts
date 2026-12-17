// Per-destination size and colour, shared by the 3D scene (fly-helio-scene) and the 2D plan view
// (fly-2d-draw). Plain data, so the 2D drawing does not load the WebGL scene.
export interface DestinationStyle {
  size: number;
  color: number;
}

/**
 * Per-destination visual styling (sphere radius + colour) for the
 * heliocentric scene. Sizes are tuned for /fly's scale — smaller
 * than /explore because the camera here sits much closer to the
 * body. Outer-planet diameters are compressed so even Jupiter
 * doesn't dominate the scene at default zoom.
 */
export const DEST_STYLE: Record<string, DestinationStyle> = {
  mercury: { size: 1.0, color: 0x9b9b9b },
  venus: { size: 2.5, color: 0xc9b870 },
  mars: { size: 1.9, color: 0xc1440e },
  jupiter: { size: 5.5, color: 0xc88b3a },
  saturn: { size: 4.8, color: 0xe4d191 },
  uranus: { size: 3.4, color: 0x7de8e8 }, // a3-keep: planet / Earth identity colour, palette review at the end
  neptune: { size: 3.4, color: 0x3f54ba },
  pluto: { size: 0.9, color: 0xb9a895 },
  ceres: { size: 0.6, color: 0xa8a499 },
  // Arrokoth — real radius ~18 km vs Pluto's 1188 km, but cinematically
  // it needs presence on screen during the NH 2019 flyby beat. Size 0.5
  // is the smallest body in DEST_STYLE that still reads at the iconic
  // composition distance. Color #9b5a48 — the canonical deep-red of
  // cold-classical KBOs (Stern et al., Science 2020).
  arrokoth: { size: 0.5, color: 0x9b5a48 },
  // Other asteroid destinations — Dawn at Vesta, OSIRIS-REx at Bennu,
  // Psyche mission to Psyche. Visual radii stylised (small enough to
  // distinguish from planets, big enough to compose iconic shots).
  vesta: { size: 0.45, color: 0xb8a890 },
  psyche: { size: 0.4, color: 0xa8a090 },
  bennu: { size: 0.3, color: 0x605a55 },
  // Comet nuclei — dark dusty bodies (Giotto/Halley + Rosetta/67P).
  // Halley nucleus reflectance ~0.04 (one of the darkest solar-system
  // bodies); 67P similar dark-grey. Colors stylised slightly brighter
  // than real albedo so the silhouette reads against the bloom.
  halley: { size: 0.35, color: 0x4a4744 },
  '67p': { size: 0.3, color: 0x5a5550 },
  // #341 Batch 5 small bodies — see PLANET_SIZES for size rationale.
  // Colors stylised per spectral class:
  //   - S-type (Itokawa, Didymos, Dimorphos): tan / silicate
  //   - C-type (Donaldjohanson, Eurybates): dark grey / carbonaceous
  //   - P-type (Polymele, Patroclus, Menoetius): dark brown-grey
  //   - D-type (Leucus, Orus): dark red-brown / primitive outer disc
  itokawa: { size: 0.35, color: 0xc1a075 },
  didymos: { size: 0.4, color: 0xb89570 },
  dimorphos: { size: 0.25, color: 0xa88860 },
  donaldjohanson: { size: 0.3, color: 0x3a3530 },
  eurybates: { size: 0.45, color: 0x4a4540 },
  polymele: { size: 0.35, color: 0x4a3f38 },
  leucus: { size: 0.4, color: 0x5a3a30 },
  orus: { size: 0.4, color: 0x5a4030 },
  patroclus: { size: 0.55, color: 0x4a3a30 },
  menoetius: { size: 0.5, color: 0x4a3a30 },
  ryugu: { size: 0.35, color: 0x5a524a },
  eros: { size: 0.45, color: 0xb08a62 },
};

/**
 * Writes scripts/anatomy/batch-2026-12-03.json — watercolor cutaways of the five ESA craft that
 * flew on Vega and Vega C (LISA Pathfinder, IXV, Aeolus, Sentinel-1C, Biomass), operator go
 * 2026-12-03.
 *
 *   node scripts/anatomy/build-batch-2026-12-03.mjs
 *
 * The house watercolor template and the closed-label rule of build-batch-2026-12-02.mjs, copied
 * verbatim (docs/anatomy-art-runbook.md golden rules).
 */
import { readFileSync, writeFileSync } from 'node:fs';

const history = JSON.parse(readFileSync('scripts/anatomy/prompts-history.json', 'utf8')).images;
const job = (path) => {
  const g = history[path];
  if (!g) throw new Error(`no shipped generation for ${path}`);
  return g.generation_id;
};

const NO_SEALS = 'No logos, stamps or seals on the paper other than the markings named.';
const styleClause = (craft) =>
  `Match the reference image's art style exactly (paper, ink-wash, palette, annotation hand), but the reference shows a different craft: do NOT copy its shape, parts, text or markings — draw only ${craft}, exactly as described.`;
const watercolor = (craft, parts, markings, palette) =>
  `Technical cutaway illustration of ${craft}, watercolor and ink-wash on faint graph paper, exposed internal structure — ${parts}. Handwritten engineering annotations, dimension lines, faint physics equations in the margins, ink-splatter wash clouds, ${palette}, vintage scientific sketchbook / editorial infographic aesthetic. ${markings} markings. ${NO_SEALS} ${styleClause(craft)}`;
const closed = (prompt, title, markings, labels, dims) => {
  const dimText = dims.length
    ? `${dims.map(([span, v]) => `One dimension line spans ${span}; its only text is ${v}.`).join(' ')} No other number or unit is written anywhere on the sheet.`
    : 'There are no dimension lines, and no number or unit is written anywhere on the sheet.';
  return `${prompt} The only title on the sheet reads exactly "${title}". The sheet carries exactly these ${labels.length} part labels and no others, in clear legible capitals, each arrow ending on its own part: ${labels.join('; ')}. Each of these ${labels.length} labels appears exactly one time on the whole sheet; no label is repeated and no other word labels a part. ${dimText} The margin equations are generic orbital mechanics, never chemistry. The ${markings} marking appears once, small, in one corner; no flags and no other emblems. This text is a brief for the artist: none of its sentences are copied onto the sheet.`;
};

// Layouts from ESA's mission pages and the mission records (static/data/missions/*); the
// reference is picked by layout (golden rule 4): no shipped cutaway shares these shapes, so each
// takes the nearest drawn ESA or Earth-facing craft for style only.
const C = {
  'lisa-pathfinder': {
    craft: "ESA's LISA Pathfinder gravitational-wave technology probe",
    parts:
      'a squat octagonal science spacecraft about 2.1 m across with the flat solar array covering its sun-facing top deck; cut open in the middle, the LISA Technology Package: two small gold-platinum cubes, each floating free inside its own electrode housing in a vacuum enclosure, with the laser-interferometer optical bench between them; small cold-gas micro-thrusters and colloid thrusters on the side panels; below it, the separable cylindrical propulsion module with its main engine, which was dropped before arrival',
    ref: 'anatomy/smart-1',
    labels: [
      'SOLAR ARRAY',
      'TEST MASSES',
      'OPTICAL BENCH',
      'COLD-GAS MICRO-THRUSTERS',
      'COLLOID THRUSTERS',
      'PROPULSION MODULE',
    ],
    dims: [['the width of the octagonal spacecraft', '2.1 m']],
    title: 'LISA PATHFINDER',
  },
  ixv: {
    craft: "ESA's IXV (Intermediate eXperimental Vehicle) uncrewed re-entry demonstrator",
    parts:
      'a wingless lifting body 5 m long, shaped like a rounded flat-bottomed wedge with a blunt nose, no wings and no tail fin; the dark ceramic nose cap and dark ceramic panels on the flat underside, light ablative heat-shield panels on the upper body, two small body flaps at the rear for steering, small attitude thrusters at the rear, the parachute bay and the flotation balloons packed inside the upper body, avionics and instrument racks inside',
    ref: 'anatomy/x37b',
    labels: [
      'CERAMIC NOSE CAP',
      'CERAMIC UNDERSIDE PANELS',
      'ABLATIVE UPPER PANELS',
      'BODY FLAPS',
      'ATTITUDE THRUSTERS',
      'PARACHUTE BAY',
      'FLOTATION BALLOONS',
    ],
    dims: [['the length of the vehicle', '5 m']],
    title: 'IXV',
  },
  aeolus: {
    craft: "ESA's Aeolus wind-measuring satellite",
    parts:
      'a box-shaped spacecraft bus with the ALADIN Doppler wind lidar: a large 1.5 m telescope in a short open barrel pointing down and slanted off to one side, the ultraviolet laser transmitter and the receiver inside the bus behind it, two solar-array wings, one on each side, a small antenna',
    ref: 'anatomy/gaia',
    labels: [
      'ALADIN TELESCOPE',
      'LASER TRANSMITTER',
      'RECEIVER',
      'SOLAR-ARRAY WINGS',
      'SPACECRAFT BUS',
    ],
    dims: [['the diameter of the telescope', '1.5 m']],
    title: 'AEOLUS',
  },
  'sentinel-1c': {
    craft: "ESA's Sentinel-1C radar satellite (Copernicus)",
    parts:
      // The first render hung the radar antenna on a boom like a third wing and pointed AIS at the
      // bus: the antenna is now a flat panel mounted flush on one face, the AIS a stub on the deck.
      'a box-shaped spacecraft bus; the long, thin, flat rectangular C-band radar antenna, 12.3 m long and much longer than the bus, mounted flush against one long side face of the bus with no boom; two solar-array wings on the opposite sides; a small rod-shaped AIS ship-tracking antenna standing on the Earth-facing deck, an X-band data antenna dish and star trackers on the bus',
    ref: 'anatomy/magellan',
    labels: [
      'C-BAND RADAR ANTENNA',
      'SOLAR-ARRAY WINGS',
      'SPACECRAFT BUS',
      'AIS ANTENNA',
      'X-BAND DATA ANTENNA',
    ],
    dims: [['the length of the radar antenna', '12.3 m']],
    title: 'SENTINEL-1C',
  },
  biomass: {
    craft: "ESA's Biomass forest-radar satellite",
    parts:
      'a box-shaped spacecraft bus with the P-band radar feed array on its top deck, a large 12 m round gold mesh reflector held out at the end of a long folding lattice boom so the feed illuminates it from an offset angle, one solar-array wing, the radar electronics inside the bus',
    ref: 'anatomy/magellan',
    labels: [
      'MESH REFLECTOR',
      'REFLECTOR BOOM',
      'P-BAND RADAR FEED',
      'SOLAR-ARRAY WING',
      'SPACECRAFT BUS',
    ],
    dims: [['the diameter of the reflector', '12 m']],
    title: 'BIOMASS',
  },
};

const requests = Object.entries(C).map(([id, c]) => ({
  path: `anatomy/${id}`,
  kind: 'watercolor',
  model: 'nano_banana_pro',
  aspect_ratio: '3:2',
  resolution: '2k',
  reference: { generation: job(c.ref), why: `style reference: shipped ${c.ref}` },
  prompt: closed(
    watercolor(c.craft, c.parts, 'ESA', 'warm muted metallic palette'),
    c.title,
    'ESA',
    c.labels,
    c.dims,
  ),
}));

writeFileSync(
  'scripts/anatomy/batch-2026-12-03.json',
  JSON.stringify({ built_by: 'scripts/anatomy/build-batch-2026-12-03.mjs', requests }, null, 2) +
    '\n',
);
console.log(`${requests.length} requests`);

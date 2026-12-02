/**
 * Writes scripts/anatomy/batch-2026-12-02.json — the cutaways of the fleet entries added since
 * the 2026-10-23 batch (0.9.12 review round V5): 10 pencil launchers and 17 watercolor craft.
 *
 *   node scripts/anatomy/build-batch-2026-12-02.mjs
 *
 * Same house templates and reference rules as build-batch-2026-10-23.mjs (copied verbatim, only
 * the bracketed parts swapped; docs/anatomy-art-runbook.md golden rules). Added since then: "no
 * logos, stamps or seals on the paper" where the builder is not the only mark (rule 6), and the
 * craft's sister cutaway as the reference where one exists.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const history = JSON.parse(readFileSync('scripts/anatomy/prompts-history.json', 'utf8')).images;
const job = (path) => {
  const g = history[path];
  if (!g) throw new Error(`no shipped generation for ${path}`);
  return g.generation_id;
};

const PENCIL_REF = '1191305d-f91f-41fc-b5ac-8b1f1966a646';
const NO_SEALS = 'No logos, stamps or seals on the paper other than the markings named.';

// ── pencil anatomy (launchers) ──────────────────────────────────────────────
// Wave 2 (2026-12-02) drew three of four launchers with the stages pulled apart once the prompt
// lost wave 1's "single straight cylinder", and one with scribbled labels: ASSEMBLED and LEGIBLE
// put both back for the redos without a negation the model could letter onto the page.
const ASSEMBLED =
  'The whole rocket drawn assembled as it stands on the pad, one continuous column from the engines to the tip, with no gaps between the stages.';
const LEGIBLE = 'Every label written once, in clear legible block capitals.';
const pencil = (craft, structure) =>
  `Loose hand-drawn pencil sketch of the ${craft} rocket, vertical, on white sketchbook paper. Graphite shading, expressive cross-hatching, rough artistic linework, monochrome grey, engineering concept sketch. ${structure} A few sketchy handwritten labels.`;
const pencilRedo = (craft, structure) =>
  `Loose hand-drawn pencil sketch of the ${craft} rocket, vertical, on white sketchbook paper. Graphite shading, expressive cross-hatching, rough artistic linework, monochrome grey, engineering concept sketch. ${structure} ${ASSEMBLED} A few sketchy handwritten labels. ${LEGIBLE}`;

const PENCIL = {
  'atlas-agena-b': pencil(
    'Atlas-Agena B',
    'Stage-and-a-half stainless-steel balloon-tank Atlas LV-3 booster: two outboard LR89 booster engines in a jettisonable skirt at the base, a central LR105 sustainer engine, two small vernier thrusters — a single slim cylinder with no strap-on boosters — topped by a short conical adapter and the slimmer Agena B upper stage with its single Bell 8081 engine, capped by a pointed payload shroud over a Ranger lunar probe.',
  ),
  vega: pencil(
    'Vega',
    'A slim four-stage rocket: the large P80 solid first stage with its single nozzle at the base, the Zefiro 23 solid second stage, the Zefiro 9 solid third stage, the small AVUM liquid upper stage with its single engine, capped by an ogive payload fairing; a single straight cylinder with no strap-on boosters.',
  ),
  'vega-c': pencil(
    'Vega C',
    'A slim four-stage rocket, taller and wider at the base than Vega: the large P120C solid first stage with its single nozzle at the base, the Zefiro 40 solid second stage, the Zefiro 9 solid third stage, the AVUM+ liquid upper stage with its single engine, capped by a larger ogive payload fairing; a single straight cylinder with no strap-on boosters.',
  ),
  spectrum: pencil(
    'Isar Aerospace Spectrum',
    'A slim two-stage small rocket, 28 m tall and 2 m wide: the first stage with nine Aquila engines (liquid oxygen and propane) clustered at the base, the second stage with a single vacuum Aquila engine, capped by a short ogive payload fairing; no strap-on boosters, no fins.',
  ),
  'rfa-one': pencilRedo(
    'RFA One',
    'A slim three-stage small rocket, 30 m tall and 2 m wide, a single straight cylinder: the first stage with nine Helix staged-combustion engines (liquid oxygen and kerosene) clustered at the base, the second stage with a single vacuum Helix engine, the Redshift orbital transfer stage inside the payload fairing at the top.',
  ),
  'miura-1': pencil(
    'PLD Space Miura 1',
    'A small single-stage suborbital rocket, 12.7 m tall: one TEPREL-B engine (liquid oxygen and kerosene) at the base, the cylindrical propellant tanks above it, a parachute recovery bay and the payload section under the nose cone; no upper stage, no strap-on boosters.',
  ),
  sr75: pencil(
    'HyImpulse SR75',
    'A slender single-stage suborbital hybrid rocket, about 11 m tall and only 0.64 m wide: the hybrid motor at the base with its paraffin fuel grain inside the combustion chamber and a single nozzle, the liquid-oxygen tank above it, the payload section under a pointed nose cone; no upper stage.',
  ),
  // Planned launchers: layouts from the builders' published designs (research 2026-12-02,
  // en.wikipedia Maia_(rocket) / Long_March_10, latitude.eu/launcher).
  'latitude-zephyr': pencilRedo(
    'Latitude Zephyr',
    'A slender two-stage small rocket, 19 m tall and 1.5 m wide, a single straight cylinder: the first stage with seven 3D-printed Navier engines clustered at its base, the second stage stacked directly on it with its single vacuum Navier engine hidden inside the interstage, capped by a short ogive payload fairing.',
  ),
  // Three renders drew a gap between the stages, each naming the hidden second-stage engine. The
  // fourth copies the wording of the shipped Falcon 9 sketch (the same reusable two-stage layout,
  // one unbroken column) and takes that sketch as its reference (PENCIL_REF_FOR).
  maia: pencil(
    'MaiaSpace Maia',
    'Slender two-stage rocket, three Prometheus engines clustered at the base, four grid fins near the top of the first stage, four landing legs folded against its base, second stage and ogive payload fairing on top, one continuous cylinder from the engines to the nose.',
  ),
  'long-march-10': pencilRedo(
    'Long March 10',
    'A heavy rocket about 90 m tall: a 5 m wide core stage with two identical 5 m side boosters strapped tight against it, the core and each booster with seven YF-100K engines at its base (twenty-one at liftoff); stacked directly on the core, the second stage with two YF-100M engines and the third stage with three YF-75E engines; on top, a fairing enclosing the blunt cone-shaped Mengzhou crew capsule, and the pointed launch-escape tower on the very top.',
  ),
};

// ── watercolor anatomy (payload craft) ──────────────────────────────────────
// PROMISE drawn on Curiosity's layout carried Curiosity's filler text and arrows onto the sheet.
const SISTER = new Set(['im-2-athena']);
const styleClause = (craft, sister) =>
  sister
    ? `Match the reference image's art style and overall layout exactly (paper, ink-wash, palette, annotation hand) — it shows a sister craft of the same family; change only the details described above and the name, so the drawing is ${craft}.`
    : `Match the reference image's art style exactly (paper, ink-wash, palette, annotation hand), but the reference shows a different craft: do NOT copy its shape, parts, text or markings — draw only ${craft}, exactly as described.`;
const watercolor = (
  craft,
  parts,
  markings,
  refPath,
  palette = 'warm muted metallic palette',
  sister = false,
) =>
  `Technical cutaway illustration of ${craft}, watercolor and ink-wash on faint graph paper, exposed internal structure — ${parts}. Handwritten engineering annotations, dimension lines, faint physics equations in the margins, ink-splatter wash clouds, ${palette}, vintage scientific sketchbook / editorial infographic aesthetic. ${markings} markings. ${NO_SEALS} ${styleClause(craft, sister)}`;

// Wave 2 lettered the reference's own title (CHANDRAYAAN-1) and invented parts (an ion engine on
// Kaguya): from the redos on, the title is given verbatim and the labels are held to the parts named.
// SPHEREx and Mariner 2 were kept from wave 2, so they keep the prompt they were drawn from.
const TITLE = {
  roman: 'NANCY GRACE ROMAN SPACE TELESCOPE',
  chandrayaan2: 'CHANDRAYAAN-2 ORBITER',
  kaguya: 'KAGUYA (SELENE)',
  'near-shoemaker': 'NEAR SHOEMAKER',
  'new-horizons': 'NEW HORIZONS',
  hera: 'HERA',
  mmx: 'MMX',
  'im-2-athena': 'IM-2 ATHENA',
  'blue-ghost': 'BLUE GHOST',
  peregrine: 'PEREGRINE',
  lanyue: 'LANYUE',
  mengzhou: 'MENGZHOU',
  escapade: 'ESCAPADE',
  promise: 'PROMISE',
  'tesla-roadster': 'TESLA ROADSTER',
  spherex: 'SPHEREX',
  'mariner-2': 'MARINER 2',
};
const titled = (prompt, title) =>
  `${prompt} The only title on the sheet reads exactly "${title}". Every label names one of the parts described above, each written once, in clear legible capitals.`;

// nano_banana_pro still wrote "each written once" labels twice, invented dimensions (2.0 mm,
// 156 in), drew extra agency emblems and flags, and put chemistry in the margins. A closed label
// list, the only numbers allowed and one marking hold it to the parts named.
const LABELS = {
  escapade: {
    labels: [
      'COMPACT BUS',
      'PROPELLANT TANKS',
      'SOLAR-ARRAY WING',
      'FLAT-PANEL HIGH-GAIN ANTENNA',
      'MAGNETOMETER BOOM',
      'STAR TRACKER',
      'THRUSTERS',
    ],
    dims: '"4.9 m" across the two wing tips',
  },
  peregrine: {
    labels: [
      'PAYLOAD DECK',
      'SOLAR PANEL',
      'X-BAND ANTENNA',
      'PROPELLANT TANKS',
      'MAIN ENGINES (5)',
      'ATTITUDE-CONTROL THRUSTERS',
      'LANDING LEGS',
    ],
    dims: '"2.5 m" for the width and "1.9 m" for the height',
  },
  // The first render put the battery and motor arrows in the front trunk; the Roadster is
  // mid-engined, battery behind the seats and motor at the rear axle.
  'tesla-roadster': {
    labels: [
      'STARMAN',
      'BATTERY PACK (BEHIND THE SEATS)',
      'ELECTRIC MOTOR (REAR AXLE)',
      'PAYLOAD ADAPTER',
      'CAMERA BOOMS',
      'FALCON HEAVY UPPER STAGE',
    ],
    dims: null,
  },
  // The first render stood the escape tower beside the craft as a small rocket with boosters; like
  // Orion and Shenzhou, the craft is drawn without its tower.
  mengzhou: {
    labels: [
      'CREW CAPSULE',
      'ASTRONAUT SEATS',
      'PARACHUTE BAY',
      'HEAT SHIELD',
      'SERVICE MODULE',
      'PROPELLANT TANKS',
      'ENGINES',
      'SOLAR ARRAYS',
    ],
    dims: '"4.5 m" across the capsule',
  },
  'new-horizons': {
    labels: [
      'HIGH-GAIN ANTENNA',
      'RTG',
      'LORRI',
      'RALPH',
      'ALICE',
      'SWAP',
      'PEPSSI',
      'STUDENT DUST COUNTER',
      'THRUSTERS',
    ],
    dims: '"2.1 m" across the dish',
  },
  kaguya: {
    // The redo wrote OKINA on both sub-satellites; each name goes on one of them.
    labels: [
      'SOLAR PADDLE',
      'HIGH-GAIN ANTENNA',
      'MAGNETOMETER BOOM',
      'RADAR SOUNDER ANTENNAS',
      'TERRAIN CAMERA',
      'MAIN ENGINE',
      'PROPELLANT TANKS',
      'OKINA (one sub-satellite)',
      'OUNA (the other sub-satellite)',
    ],
    dims: null,
  },
  chandrayaan2: {
    labels: [
      'SOLAR ARRAY',
      'HIGH-GAIN ANTENNA',
      'TERRAIN MAPPING CAMERA',
      'OHRC',
      'IMAGING INFRARED SPECTROMETER',
      'DUAL-FREQUENCY SAR',
      'MAIN ENGINE',
    ],
    dims: null,
  },
  'near-shoemaker': {
    labels: [
      'HIGH-GAIN ANTENNA',
      'MAGNETOMETER',
      'SOLAR PANELS',
      'MULTISPECTRAL IMAGER',
      'NEAR-INFRARED SPECTROMETER',
      'X-RAY / GAMMA-RAY SPECTROMETERS',
      'LASER RANGEFINDER',
      'MAIN ENGINE',
    ],
    dims: '"1.5 m" across the dish',
  },
  mmx: {
    labels: [
      'PROPULSION MODULE',
      'EXPLORATION MODULE',
      'RETURN MODULE',
      'SOLAR-ARRAY WINGS',
      'HIGH-GAIN ANTENNA',
      'LANDING LEGS',
      'CORING SAMPLER ARM',
      'PNEUMATIC SAMPLER',
      'IDEFIX ROVER',
    ],
    dims: null,
  },
  // The pro render pointed a "MENGZHOU" label at the docking port; the list holds it to the lander.
  lanyue: {
    labels: [
      'ASCENT CABIN',
      'DOCKING MECHANISM',
      'SOLAR-ARRAY WINGS',
      'LANDING LEGS',
      'LADDER',
      'DESCENT ENGINES',
      'PROPELLANT TANKS',
      'ROVER',
      'PROPULSION MODULE',
    ],
    dims: null,
  },
  promise: {
    labels: [
      'CAMERA MAST',
      'MMRTG',
      'TRIDENT DRILL',
      'NEUTRON SPECTROMETER',
      'ROCKER-BOGIE SUSPENSION',
      'ROVER BODY',
    ],
    dims: null,
  },
  // Wave 3 left these five unmastered (2026-12-02): Athena wrote VR900 and SOLAR PANELS twice and
  // pointed MAPP at the hopper; Roman drew four NASA seals; SPHEREx stretched "20 cm" across the
  // shields; Mariner 2 garbled words and contradicted its own dimensions; Blue Ghost's tank arrow
  // ended on a thruster. Blue Ghost's legs and footpads: Firefly's carbon-composite legs with
  // crush-core footpads (Wikipedia, Firefly Aerospace Blue Ghost).
  'blue-ghost': {
    labels: [
      'MAIN ENGINE',
      'REACTION-CONTROL THRUSTERS',
      'PROPELLANT TANKS',
      'SOLAR PANELS',
      'ANTENNA',
      'SCIENCE PAYLOADS',
      'CARBON-COMPOSITE LANDING LEGS',
      'CRUSHABLE FOOTPADS',
    ],
    dims: null,
  },
  'im-2-athena': {
    labels: [
      'VR900 MAIN ENGINE',
      'LIQUID-OXYGEN TANK',
      'METHANE TANK',
      'SOLAR PANELS',
      'PRIME-1 ICE DRILL',
      'MASS SPECTROMETER',
      'MICRO-NOVA HOPPER GRACE',
      'MAPP ROVER',
      'LANDING LEGS (6)',
    ],
    dims: null,
  },
  roman: {
    labels: [
      'PRIMARY MIRROR',
      'APERTURE COVER',
      'WIDE FIELD INSTRUMENT',
      'CORONAGRAPH INSTRUMENT',
      'SOLAR ARRAY AND SUNSHADE',
      'SPACECRAFT BUS',
      'HIGH-GAIN ANTENNA',
    ],
    dims: null,
  },
  spherex: {
    labels: [
      'PHOTON SHIELDS',
      'TELESCOPE',
      'INFRARED DETECTORS',
      'SPACECRAFT BUS',
      'SOLAR PANEL',
      'ANTENNA',
    ],
    dims: null,
  },
  'mariner-2': {
    labels: [
      'HEXAGONAL BUS',
      'SOLAR PANELS',
      'HIGH-GAIN ANTENNA',
      'OMNIDIRECTIONAL ANTENNA',
      'MICROWAVE RADIOMETER',
      'INFRARED RADIOMETER',
      'MAGNETOMETER',
      'MID-COURSE ENGINE',
    ],
    dims: null,
  },
};
// "Dimension lines show only "1.5 m" across the dish" came back on the NEAR sheet as `1.5 m" only`,
// and the redo still doubled labels (LORRI, OKINA) and invented numbers (0.225 m, 4.3 m): the
// dimension is now stated as a span plus its label, and the count rule is spelled out.
const DIMS = {
  escapade: [['the full width across the two wing tips', '4.9 m']],
  peregrine: [
    ['the width of the lander', '2.5 m'],
    ['the height of the lander', '1.9 m'],
  ],
  mengzhou: [['the width of the crew capsule', '4.5 m']],
  'new-horizons': [['the diameter of the dish', '2.1 m']],
  'near-shoemaker': [['the diameter of the dish', '1.5 m']],
  'blue-ghost': [
    ['the height of the lander', '2 m'],
    ['the width of the lander', '3.5 m'],
  ],
  'im-2-athena': [['the height of the lander', '4.3 m']],
  roman: [['the diameter of the primary mirror', '2.4 m']],
};
const closed = (prompt, title, markings, { labels }, id) => {
  const d = DIMS[id] ?? [];
  const dimText = d.length
    ? `${d.map(([span, v]) => `One dimension line spans ${span}; its only text is ${v}.`).join(' ')} No other number or unit is written anywhere on the sheet.`
    : 'There are no dimension lines, and no number or unit is written anywhere on the sheet.';
  return `${prompt} The only title on the sheet reads exactly "${title}". The sheet carries exactly these ${labels.length} part labels and no others, in clear legible capitals, each arrow ending on its own part: ${labels.join('; ')}. Each of these ${labels.length} labels appears exactly one time on the whole sheet; no label is repeated and no other word labels a part. ${dimText} The margin equations are generic orbital mechanics, never chemistry. The ${markings} marking appears once, small, in one corner; no flags and no other emblems. This text is a brief for the artist: none of its sentences are copied onto the sheet.`;
};

const W = {
  // observatories
  roman: [
    "NASA's Nancy Grace Roman Space Telescope",
    'a 2.4 m primary mirror inside an open-ended tubular telescope barrel with a hinged deployable aperture cover at the top, the Wide Field Instrument and the Coronagraph Instrument in the instrument carrier behind the mirror, one single flat solar-array panel that doubles as a sunshade running straight along one side of the barrel, the hexagonal spacecraft bus at the base with a high-gain dish antenna on a short boom at its side, 12.7 m long',
    'NASA',
    'anatomy/euclid',
  ],
  spherex: [
    "NASA's SPHEREx all-sky survey observatory",
    'three nested cone-shaped photon shields opening upward like a megaphone around a small 20 cm telescope that cools itself passively, the telescope and its linear-variable-filter infrared detectors at the bottom of the cones, the hexagonal spacecraft bus underneath with a single fixed solar panel and a small antenna',
    'NASA / JPL',
    'anatomy/tess',
  ],
  // orbiters
  chandrayaan2: [
    'the Chandrayaan-2 lunar orbiter (ISRO)',
    'a cuboid bus wrapped in gold foil, one single solar-array wing on one side only, a steerable high-gain dish antenna, the terrain mapping camera, the high-resolution camera (OHRC), the imaging infrared spectrometer and the dual-frequency synthetic-aperture radar antenna on the lower deck, the 440 N main engine at the base',
    'ISRO',
    'anatomy/chandrayaan1',
  ],
  kaguya: [
    "Japan's Kaguya (SELENE) lunar orbiter",
    'a large box-shaped main orbiter wrapped in gold foil with a single long solar paddle, a high-gain dish antenna, a long magnetometer boom, the four long lunar-radar-sounder wire antennas, the terrain camera on the Moon-facing deck, the bipropellant main engine and its propellant tanks in the lower body, and the two small octagonal sub-satellites Okina and Ouna released from its top',
    'JAXA',
    'anatomy/lro',
  ],
  'mariner-2': [
    "NASA's Mariner 2 Venus probe",
    'a hexagonal magnesium frame bus derived from Ranger, two rectangular solar panels of unequal length, a dish high-gain antenna hanging below the bus, a tall tripod tower with the omnidirectional antenna on top, the small microwave radiometer dish and the infrared radiometer on the tower, the magnetometer, the single mid-course engine',
    'NASA',
    'anatomy/mariner-4',
    'warm muted ochre-metallic palette',
  ],
  'near-shoemaker': [
    "NASA's NEAR Shoemaker asteroid probe",
    'an octagonal prism bus, four fixed rectangular solar panels around the top in a windmill, a fixed 1.5 m high-gain dish antenna on top with the magnetometer on its feed, the multispectral imager, the near-infrared spectrometer, the X-ray and gamma-ray spectrometers and the laser rangefinder on the bottom deck, the bipropellant main engine',
    'NASA / Johns Hopkins APL',
    'anatomy/messenger',
  ],
  'new-horizons': [
    "NASA's New Horizons Pluto probe",
    'a flat triangular body wrapped in gold foil (a triangle seen from above, not a box), a 2.1 m high-gain dish antenna on top, the single cylindrical RTG power source cantilevered from one corner, the LORRI telescope and the Ralph, Alice, SWAP and PEPSSI instruments on the body, the student dust counter panel underneath, small hydrazine thrusters',
    'NASA',
    'anatomy/ulysses',
  ],
  hera: [
    "ESA's Hera asteroid probe",
    'a box-shaped bus, two solar-array wings, a steerable high-gain dish antenna, the Asteroid Framing Camera, the thermal infrared imager and hyperspectral imager on one face, a laser altimeter, and the two shoebox-sized CubeSats Milani and Juventas inside their deployers',
    'ESA',
    'anatomy/dart',
  ],
  mmx: [
    "JAXA's MMX (Martian Moons eXploration) probe",
    'three modules stacked: the propulsion module at the base, the exploration module with two large solar-array wings, a high-gain dish antenna, four landing legs, a robotic coring sampler arm and a pneumatic sampler mounted on its body, the IDEFIX wheeled rover clamped to one side, and the return module with the sample capsule on top',
    'JAXA',
    'anatomy/hayabusa-2',
    'warm muted rusty-metallic palette',
  ],
  // landers
  'im-2-athena': [
    'the Intuitive Machines IM-2 Athena lunar lander',
    'a tall hexagonal lander body 4.3 m high on six landing legs, the liquid-oxygen and methane tanks inside, the single VR900 main engine underneath, the PRIME-1 ice drill and mass spectrometer, the Micro-Nova hopper Grace and the small MAPP rover carried on the side, solar panels on the body faces',
    'Intuitive Machines',
    'anatomy/im-1-odysseus',
    'warm muted metallic grey and silver palette',
  ],
  'blue-ghost': [
    'the Firefly Blue Ghost lunar lander',
    'a low, wide octagonal lander about 2 m tall and 3.5 m across on four splayed carbon-composite landing legs with crushable footpads, a single LEROS main engine underneath, small reaction-control thrusters at the corners, propellant tanks inside the body, solar panels on the sides, science payloads bolted around the top deck, an X-band antenna',
    'Firefly Aerospace',
    'anatomy/beresheet',
    'warm muted metallic grey and silver palette',
  ],
  peregrine: [
    'the Astrobotic Peregrine lunar lander',
    'a squat aluminium box-frame lander about 2.5 m wide and 1.9 m tall on four landing legs, four spherical propellant tanks inside the frame, five main engines underneath, twelve small attitude-control thrusters, a solar panel and an X-band antenna on top, customer payloads mounted on the top deck',
    'Astrobotic',
    'anatomy/hakuto-r',
    'warm muted metallic grey and silver palette',
  ],
  lanyue: [
    "China's Lanyue crewed lunar lander",
    'two stacked parts: the lander and ascent module on top, with a pressurised cabin for two astronauts, a docking mechanism on its roof for Mengzhou, four landing legs with a ladder, four solar-array wings, its descent engines underneath and its propellant tanks inside, and a small four-wheeled rover stowed on its side; beneath it the propulsion module with its own engine, which is dropped before touchdown',
    'CMSA',
    'anatomy/apollo-lm',
    'warm muted metallic grey and silver palette',
  ],
  mengzhou: [
    "China's Mengzhou crew spacecraft",
    'the spacecraft alone as one single vertical stack: on top, the blunt-cone crew capsule 4.5 m wide with its astronaut seats, heat shield and parachute bay; below it, the cylindrical expendable service module with its engines, propellant tanks and deployable solar arrays',
    'CMSA',
    'anatomy/orion',
  ],
  escapade: [
    "one of NASA's twin ESCAPADE Mars orbiters",
    'a single small spacecraft drawn alone: a compact bus with its propellant tanks inside, two deployed solar-array wings about 4.9 m tip to tip, a flat rectangular high-gain antenna panel (not a dish), a 2 m magnetometer boom, star trackers and small thrusters',
    'NASA / Rocket Lab',
    'anatomy/maven',
    'warm muted rusty-metallic palette',
  ],
  promise: [
    "NASA's proposed PROMISE lunar rover",
    'a car-sized six-wheeled rover built from the Curiosity test twin: the rocker-bogie suspension, the rover body with its electronics, a camera mast with stereo cameras, the MMRTG nuclear power source at the rear, the TRIDENT drill and the neutron spectrometer on the body, driving on grey lunar regolith in the low sunlight of the south pole',
    'NASA',
    'anatomy/curiosity',
    'warm muted metallic grey and silver palette',
  ],
  // Added by the operator 2026-12-02; the Apollo rover is the nearest drawn vehicle.
  'tesla-roadster': [
    "Elon Musk's Tesla Roadster, the dummy payload of Falcon Heavy's first flight (2018)",
    'a cherry-red 2008 first-generation Tesla Roadster sports car with its soft top removed, the Starman mannequin in a white SpaceX pressure suit at the wheel, the lithium-ion battery pack behind the two seats, the electric motor at the rear axle, the car mounted tilted at a steep angle, not level, on the payload adapter bracket above the Falcon Heavy upper stage, three small cameras on booms filming the car, coasting in sunlight with a small blue Earth behind it',
    'SpaceX',
    'anatomy/lrv-apollo',
    'warm muted metallic palette with cherry-red accents',
  ],
};

const PENCIL_REF_FOR = {
  maia: {
    generation: job('anatomy/falcon-9'),
    why: 'shipped Falcon 9 pencil sketch: same two-stage reusable layout',
  },
};

const requests = [];
for (const [id, prompt] of Object.entries(PENCIL))
  requests.push({
    path: `anatomy/${id}`,
    kind: 'pencil',
    model: 'nano_banana_pro',
    aspect_ratio: '2:3',
    resolution: '2k',
    reference: PENCIL_REF_FOR[id] ?? {
      media: PENCIL_REF,
      why: 'house pencil style reference (2026-08-02 backfills)',
    },
    prompt,
  });
for (const [id, [craft, parts, markings, refPath, palette]] of Object.entries(W))
  requests.push({
    path: `anatomy/${id}`,
    kind: 'watercolor',
    model: 'nano_banana_pro',
    aspect_ratio: '3:2',
    resolution: '2k',
    reference: { generation: job(refPath), why: `style reference: shipped ${refPath}` },
    prompt: LABELS[id]
      ? closed(
          watercolor(craft, parts, markings, refPath, palette, SISTER.has(id)),
          TITLE[id],
          markings,
          LABELS[id],
          id,
        )
      : TITLE[id]
        ? titled(watercolor(craft, parts, markings, refPath, palette, SISTER.has(id)), TITLE[id])
        : watercolor(craft, parts, markings, refPath, palette, SISTER.has(id)),
  });

writeFileSync(
  'scripts/anatomy/batch-2026-12-02.json',
  JSON.stringify({ built_by: 'scripts/anatomy/build-batch-2026-12-02.mjs', requests }, null, 2) +
    '\n',
);
console.log(`${requests.length} requests`);

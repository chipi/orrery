/**
 * V5 (2026-12-02): exploded views for the ten launchers that got cutaways in the V5 round.
 * Same prompt as build-batch-2026-10-23.mjs, moved to nano_banana_pro, with two changes
 * learned on the lander batch: the shipped cutaway of the same rocket rides along as a second
 * reference (several of these rockets are too new for the model to know), and the label list
 * is closed, because open lists came back with invented and doubled labels.
 *
 * `node scripts/anatomy/launcher-exploded-2026-12.mjs <out.json> [id…]` writes the batch requests.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { EXPLODED_SPECS } from './exploded-specs.mjs';

const history = JSON.parse(readFileSync('scripts/anatomy/prompts-history.json', 'utf8')).images;
const job = (path) => {
  const g = history[path];
  if (!g) throw new Error(`no shipped generation for ${path}`);
  return g.generation_id;
};

// Empty since 2026-12-02: prose-only tries for Atlas-Agena B and Long March 10 came back with a
// fanned Atlas and stubby side boosters, so both now ride on hand-laid sketches (below).
export const MANUAL_REF = {};
// Empty since the first Atlas-Agena B try: "keep the sister's page layout" carried over the
// LV-3B sheet's diagonal fan and squashed the Atlas into a stubby bulb.
const SISTER = new Set();
// Built by build-cutaway-sketches.mjs and uploaded 2026-12-02. Atlas-Agena B and Long March 10
// are hand-laid one-off SVGs instead: the generator only draws tandem stacks (style guide §5).
export const SKETCH_MEDIA = {
  'atlas-agena-b': 'b73e5e0b-8cfd-4015-aa13-cf7aefeb0a69',
  'long-march-10': '161f9e29-af66-4363-9f1b-69b74a2ce058',
  'latitude-zephyr': '65c18aab-df0a-4bb1-b6a9-28e030605d05',
  maia: '9a01ba2f-2309-4b33-885d-bb0e78e07444',
  'miura-1': '850195bb-4d9e-4ac0-9279-c21d9aafb806',
  'rfa-one': 'df45e32d-5b89-4c44-b9d6-b499599a118b',
  spectrum: '581f2908-92e8-41de-bd2b-a40bfde77880',
  sr75: '81a4b46c-c78a-495a-9d1d-9f333d060dea',
  vega: 'd9f8bd44-c375-430e-b21a-19ab1f960640',
  'vega-c': '81994fd7-c02a-46ee-898e-75aebf3e81cb',
};

export const EXPLODED = {
  'atlas-agena-b': {
    h: 30,
    mk: 'NASA and USAF',
    counts:
      'two LR89 booster engines on the drop-off skirt, one LR105 sustainer and two tiny vernier engines on the Atlas, one Bell 8081 engine on the Agena B',
    prop: 'LOX / RP-1 in the Atlas and UDMH / IRFNA in the Agena',
    extra:
      'Follow the sketch exactly: the Atlas is ONE long slender upright cylinder of constant 3 m diameter, never a bulb or a cone; the booster skirt with its 2 engines sits separately just below it; the narrower Agena B and the pointed fairing stand in the second column. Every piece stands upright, nothing on a diagonal.',
    labels: ['ATLAS BOOSTER (LR89 ×2)', 'ATLAS SUSTAINER (LR105)', 'AGENA B', 'FAIRING', 'PAYLOAD'],
  },
  'latitude-zephyr': {
    h: 19,
    mk: 'Latitude logo and French flag',
    counts:
      'seven Navier engines on stage 1, one in the centre and six around it; one Navier vacuum engine on stage 2',
    prop: 'LOX / methane',
    extra:
      'Stage 1 has exactly 7 engine bells mounted under it in a tight cluster, one in the centre and six around it, no more, never loose in a row. No other flag.',
    labels: ['STAGE 1 (NAVIER ×7)', 'STAGE 2', 'FAIRING', 'PAYLOAD'],
  },
  'long-march-10': {
    h: 90,
    mk: 'CMSA and Chinese flag',
    counts:
      'seven YF-100K engines under each of the three 5 m cores (21 in all), two YF-100M engines on stage 2, three YF-75E engines on stage 3',
    prop: 'LOX / RP-1 in the cores and stage 2 and LOX / LH2 in stage 3',
    extra:
      'Follow the sketch exactly: the three cores stand side by side, each a TALL SLENDER cylinder of the same width; the two side boosters end in long pointed nose cones, never rounded domes or short chubby bodies. The second column holds, top to bottom, the escape tower, the Mengzhou capsule, the two shroud halves, stage 3 and stage 2. MENGZHOU points at the crew capsule itself, not at a shroud half; the engine counts are drawn, never written.',
    labels: ['SIDE BOOSTER ×2', 'CORE STAGE', 'STAGE 2', 'STAGE 3', 'MENGZHOU', 'ESCAPE TOWER'],
  },
  maia: {
    h: 50,
    mk: 'MaiaSpace',
    counts: 'three Prometheus engines on stage 1, one Prometheus vacuum engine on stage 2',
    prop: 'LOX / methane',
    labels: ['STAGE 1', 'STAGE 2', 'PROMETHEUS ×3', 'FAIRING', 'PAYLOAD'],
    extra:
      'Stage 1 has a flat top (the interstage) and no nose cone: the only pointed piece on the sheet is the fairing.',
  },
  'miura-1': {
    h: 12.7,
    mk: 'PLD Space',
    counts: 'one TEPREL-B engine; a single-stage suborbital rocket',
    prop: 'LOX / kerosene',
    labels: ['TEPREL-B ENGINE', 'LOX', 'KEROSENE', 'PAYLOAD BAY'],
  },
  'rfa-one': {
    h: 30,
    mk: 'Rocket Factory Augsburg',
    counts:
      'nine Helix engines on stage 1, one Helix vacuum engine on stage 2, the Redshift orbital transfer vehicle on top',
    prop: 'LOX / RP-1',
    labels: ['STAGE 1', 'HELIX ×9', 'STAGE 2', 'REDSHIFT OTV', 'FAIRING', 'PAYLOAD'],
    extra:
      'The nine Helix engines are mounted under stage 1 in a 3 × 3 cluster, never drawn loose in a row.',
  },
  spectrum: {
    h: 28,
    mk: 'Isar Aerospace',
    counts: 'nine Aquila engines on stage 1, one Aquila vacuum engine on stage 2',
    prop: 'LOX / propane',
    labels: ['STAGE 1', 'AQUILA ×9', 'STAGE 2', 'FAIRING', 'PAYLOAD'],
    extra:
      'The nine Aquila engines are mounted under stage 1 in a 3 × 3 cluster, never on loose pipes or in a row. Stage 2 is drawn once.',
  },
  sr75: {
    h: 11,
    mk: 'HyImpulse',
    counts: 'one hybrid rocket motor; a single-stage suborbital rocket',
    prop: 'paraffin fuel grain and LOX',
    labels: ['HYBRID MOTOR', 'PARAFFIN GRAIN', 'LOX TANK', 'PAYLOAD BAY'],
    single: true,
    internals: 'the LOX tank, the paraffin fuel grain with its central bore, the nozzle',
  },
  vega: {
    h: 30,
    mk: 'ESA and Avio',
    counts:
      'three solid motors (P80FW, Zefiro 23, Zefiro 9) and one small RD-843 engine on the AVUM upper stage',
    prop: 'solid propellant grain in the three lower stages and UDMH / N2O4',
    labels: ['P80FW', 'ZEFIRO 23', 'ZEFIRO 9', 'AVUM', 'FAIRING', 'PAYLOAD'],
  },
  'vega-c': {
    h: 35,
    mk: 'ESA and Avio',
    counts:
      'three solid motors (P120C, Zefiro 40, Zefiro 9) and one small RD-843 engine on the AVUM+ upper stage',
    prop: 'solid propellant grain in the three lower stages and UDMH / N2O4',
    labels: ['P120C', 'ZEFIRO 40', 'ZEFIRO 9', 'AVUM+', 'FAIRING', 'PAYLOAD'],
    internals:
      'each solid motor one casing filled with a single solid propellant grain around a central bore and ONE nozzle, no tanks; small UDMH and N2O4 tanks only in the AVUM+',
  },
};

const q = (l) => `'${l}'`;
const CLOSED = (e, title) =>
  `The sheet carries the handwritten title ${q(title)} and exactly these ${e.labels.length} part labels and no others, in English, each arrow ending on its own part: ${e.labels.join('; ')}. Each label appears exactly one time; no other word labels a part. The only dimensions written are '${e.h} m' and '1.8 m', the 1.8 m beside the human figure. No handwritten notes, sentences or engine counts anywhere: the only words on the sheet are the title, these labels and the two dimensions. At most three short standard equations in the margins (Δv = vₑ ln(m₀/m_f), F = ma), Latin letters only. Every part is drawn exactly once; PAYLOAD points at the payload inside the fairing. No logos, stamps, seals or copyright marks on the paper or in the corners.${e.extra ? ` ${e.extra}` : ''}`;

export function explodedPrompt(id) {
  const e = EXPLODED[id];
  const spec = EXPLODED_SPECS[id];
  const title = `${spec.name.toUpperCase()} — EXPLODED`;
  const craftRef =
    'The second reference is a cutaway of this same rocket: draw its stages, colours and markings as they look there, but not its layout or its text.';
  if (e.manual)
    return `Exploded technical cutaway illustration of the ${spec.name} rocket, watercolor and ink-wash on faint aged graph paper, warm muted metallic palette, ink-splatter wash, preserving tall slender proportions. ${SISTER.has(id) ? 'The first reference shows a sister rocket of the same family: keep its art style, page layout and shared structure, and change the details to match the description below.' : 'The first reference shows a DIFFERENT rocket: take only its art style and page layout — do NOT copy its stages, engines, tank labels, payload or text.'} ${craftRef} IMPORTANT vehicle layout: ${spec.manual}. Show the pieces exploded apart with leader lines, each piece cut open to reveal its ${spec.propellant} tanks with the engines drawn at the base in the exact counts given. At far left a small assembled scale-reference of the whole vehicle in its true silhouette, a tiny 1.8 m human figure, and a '${e.h} m' dimension line. ${e.mk} markings on the rocket only. ${CLOSED(e, title)} A warm hand-painted sketchbook cutaway — not a flat vector chart, not photorealistic.`;
  const layout = e.single
    ? `at far left a small assembled scale-reference rocket in correct proportion with a tiny human figure beside it and a '${e.h} m' dimension line; to its right the SAME single-stage rocket drawn ONE more time only, cut open and pulled apart vertically into its sections (nose and payload bay, tank section, motor) with gaps between them. Never draw a second whole rocket.`
    : `at far left a small assembled scale-reference rocket in correct proportion with a tiny human figure beside it and a '${e.h} m' dimension line; the stages exploded apart in two columns, each stage a TALL SLENDER cylinder cut open with its engines attached at the base.`;
  const internals = e.internals ?? 'propellant tanks, feed lines, engine bells';
  return `Exploded technical cutaway illustration of the ${spec.name} rocket, watercolor and ink-wash on faint aged graph paper, exposed internal structure. The first reference is a wordless structural sketch: follow its layout, preserving the tall-and-narrow proportions of every stage (do NOT make them short or fat): ${layout} ${craftRef} Exposed internals: ${internals}. Thin ruled leader lines, ink-splatter wash clouds, warm muted metallic palette (brass, steel, copper on cream paper), vintage scientific sketchbook / editorial infographic aesthetic. ${e.mk} markings on the rocket only. KEEP the engine counts exact (${e.counts}) and the cut-open ${e.prop} tanks. ${CLOSED(e, title)} A warm hand-painted sketchbook cutaway — not a flat vector chart, not photorealistic.`;
}

export function request(id) {
  const first = EXPLODED[id].manual ? job(MANUAL_REF[id]) : SKETCH_MEDIA[id];
  return {
    key: `anatomy-exploded/${id}`,
    reference: EXPLODED[id].manual
      ? { generation: first, why: `style reference: shipped ${MANUAL_REF[id]} (manual exception)` }
      : {
          media: first,
          sketch: `docs/diagram-sources/launcher-cutaways/${id}.png`,
          why: 'structural layout sketch',
        },
    craft_reference: { generation: job(`anatomy/${id}`), why: `shipped anatomy/${id}` },
    params: {
      model: 'nano_banana_pro',
      count: 1,
      use_unlim: false,
      resolution: '2k',
      aspect_ratio: '3:2',
      medias: [
        { value: first, role: 'image_references' },
        { value: job(`anatomy/${id}`), role: 'image_references' },
      ],
      prompt: explodedPrompt(id),
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(3);
  const reqs = Object.keys(EXPLODED)
    .filter((id) => !only.length || only.includes(id))
    .map(request);
  const out = process.argv[2];
  if (!out) {
    console.error('usage: node scripts/anatomy/launcher-exploded-2026-12.mjs <out.json> [id…]');
    process.exit(2);
  }
  writeFileSync(out, JSON.stringify(reqs.map((r, index) => ({ index, params: r.params }))));
  for (const r of reqs) console.log(r.key, r.params.prompt.length);
  for (const r of reqs) console.log(`\n${r.key}\n${r.params.prompt}`);
}

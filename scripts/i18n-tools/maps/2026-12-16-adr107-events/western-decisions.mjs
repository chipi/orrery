import { writeFileSync } from 'node:fs';
const T = process.argv[2];
const D = 'missions/ceres/dawn.json',
  C = 'missions/saturn/cassini.json';
const common = (traj, thr) => [
  {
    rel: C,
    at: 'events.flyby-4.description',
    term: 'trajectory',
    decision: 'keep',
    why: 'trajectory omitted naturally (gravity supplies the 2.5 km/s), as in ru, hi, ar',
  },
  {
    rel: D,
    at: 'events.flyby.description',
    term: 'thrust',
    decision: 'keep',
    why: `variant: ${thr} (ion propulsion is the thrust source; correct for the sense)`,
  },
];
const label = (find, replace) => ({
  rel: D,
  at: 'events.tli-or-tmi.label',
  term: 'thrust',
  decision: 'change',
  find,
  replace,
  why: 'ion-thrust spiral keeps the thrust, as ru, hi, ar',
});
const out = {
  de: [
    ...common('', 'Ionenantrieb'),
    label('Ionenspirale', 'Spirale mit Ionenschub'),
    {
      rel: 'missions/moon/change1.json',
      at: 'events.edl-or-oi-3.description',
      term: 'inclination',
      decision: 'keep',
      why: 'variant: stark geneigte (high-inclination), correct',
    },
    {
      rel: 'missions/jupiter/pioneer-10.json',
      at: 'events.milestone-1.description',
      term: 'asteroid belt',
      decision: 'keep',
      why: 'variant: Hauptgürtel der Asteroiden (main asteroid belt)',
    },
    {
      rel: 'missions/didymos/hera.json',
      at: 'events.launch.description',
      term: 'binary star',
      decision: 'keep',
      why: 'different sense: binary asteroid system (Doppelsystem)',
    },
  ],
  fr: [
    ...common('', 'propulsion ionique'),
    label('spirale ionique', 'spirale à poussée ionique'),
    {
      rel: 'missions/psyche/psyche-mission.json',
      at: 'events.edl-or-oi.label',
      term: 'orbit insertion',
      decision: 'keep',
      why: 'stem gap: Insertion de Psyche en orbite (the name sits inside the term)',
    },
  ],
  es: [...common('', 'propulsión iónica'), label('espiral iónica', 'espiral de empuje iónico')],
  it: [...common('', 'propulsione ionica'), label('spirale ionica', 'spirale a spinta ionica')],
  'pt-BR': [...common('', 'propulsão iônica'), label('espiral iônica', 'espiral de empuxo iônico')],
};
for (const [l, e] of Object.entries(out))
  writeFileSync(`${T}/${l}-edits.json`, JSON.stringify(e, null, 1));

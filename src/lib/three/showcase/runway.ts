/**
 * A landing runway and its surroundings for the W12 winged returns, real metres. The threshold of
 * the landing end is at the origin and the runway runs along +z (the craft lands moving +z),
 * surface at y = 0, x across (+x on the craft's left).
 *
 * Sourced per runway in its winged profile (static/data/winged-profiles/*.json `runway`): length,
 * width, surface, the landing heading (which numbers the runway and turns the surroundings to the
 * compass) and the site. The concrete runway's markings follow the FAA precision-runway pattern
 * (AC 150/5340-1: threshold stripes, the runway number, the aiming point and touchdown-zone bars, a
 * dashed centre line); the lights follow what AirNav lists for the Shuttle Landing Facility and
 * Vandenberg today (high-intensity edge lights, ALSF-2 approach lights with sequenced flashers,
 * and the SLF's 10,000 ft of centre-line lights). The SLF's 1,001 ft paved overruns are from
 * Wikipedia. A lakebed runway (Rogers Dry Lake) is a strip marked on the lake, not a pavement,
 * and has no lights. The runway number is the magnetic heading's; the compass turns by the true
 * heading (`trueHeadingDeg`).
 * Yubileyniy (Baikonur, Buran's runway) is not an FAA runway: buran.ru names its touchdown marks,
 * two white lengthwise strips, and the white diamond 1,000 m from the threshold; no FAA aiming
 * point, touchdown-zone bars, overruns or approach lights are drawn there. Measured on Esri World
 * Imagery (zoom 17, 0.83 m/px, 2026-11-29): the threshold stripes 20 m long from 6 m in, and the
 * strip pair whose far end lies 770 m in (buran.ru: Buran touched down 20-30 m past it), each
 * 22 x 3 m, 12.6 m either side of the centre line. Today's imagery also shows an aiming-point pair
 * and touchdown-zone pairs that buran.ru does not name for 1988; they are not drawn. The diamond is
 * gone: its size is not measured.
 * ESTIMATED (not sourced): every marking's exact place, the colours, the rubber on the touchdown
 * zones, the canals' and forest's layout, the hills' heights and distances, the coastline and
 * lagoons, the lakebed's extent. They are drawn to look like the place, not surveyed.
 */
import * as THREE from 'three';
import type { WingedRunway } from '$lib/fly/winged-profile';

const FT = 0.3048;
const DEG = Math.PI / 180;

export type RunwaySite =
  'ksc' | 'edwards-lakebed' | 'edwards' | 'vandenberg' | 'baikonur' | 'generic';

export function runwaySite(id: string, surface: WingedRunway['surface']): RunwaySite {
  if (id.startsWith('ksc')) return 'ksc';
  if (id.startsWith('edwards')) return surface === 'lakebed' ? 'edwards-lakebed' : 'edwards';
  if (id.startsWith('vandenberg')) return 'vandenberg';
  if (id.startsWith('yubileyniy')) return 'baikonur';
  return 'generic';
}

/** The runway number painted at the landing end (heading 150 -> 15, 360 -> 36). */
export function runwayNumber(headingDeg: number): number {
  const n = Math.round(headingDeg / 10) % 36;
  return n === 0 ? 36 : n;
}

const mat = (color: number, rough = 0.95) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });

// ── value noise for the ground's mottling and the hills ──
function hash(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, seed);
  const b = hash(ix + 1, iz, seed);
  const c = hash(ix, iz + 1, seed);
  const d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbm(x: number, z: number, seed: number): number {
  return (
    noise(x, z, seed) * 0.55 +
    noise(x * 2.1, z * 2.1, seed + 1) * 0.3 +
    noise(x * 4.3, z * 4.3, seed + 2) * 0.15
  );
}

/** Flat quads on the ground, merged into one mesh per material. */
class Quads {
  readonly pos: number[] = [];
  count = 0;
  /** A `w` x `l` rectangle centred at (x, z), turned `rot` rad about the vertical. */
  add(x: number, z: number, w: number, l: number, rot = 0) {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const pts = [
      [-w / 2, -l / 2],
      [w / 2, -l / 2],
      [w / 2, l / 2],
      [-w / 2, l / 2],
    ].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
    for (const i of [0, 2, 1, 0, 3, 2]) this.pos.push(pts[i][0], 0, pts[i][1]);
    this.count++;
  }
  mesh(m: THREE.Material, y: number, name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m);
    mesh.position.y = y;
    mesh.name = name;
    mesh.userData.count = this.count;
    return mesh;
  }
}

// Seven-segment glyphs for the runway number (FAA numerals are blocky; ESTIMATE: the shapes).
const SEGS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
};
/** Paint `text` centred on the centre line with its foot at z0, read by a pilot moving `dir`
 *  (+1: along +z, so up is +z and right is -x; -1: the reciprocal end). 60 ft tall (FAA). */
function paintNumber(q: Quads, text: string, z0: number, dir: 1 | -1) {
  const H = 60 * FT;
  const Wd = 20 * FT;
  const t = 5 * FT;
  const gap = 15 * FT;
  const total = text.length * Wd + (text.length - 1) * gap;
  [...text].forEach((ch, i) => {
    // Glyph-local (u right, v up) -> runway (x, z).
    const u0 = -total / 2 + i * (Wd + gap);
    const at = (u: number, v: number): [number, number] => [-dir * (u0 + u), z0 + dir * v];
    const bar = (u: number, v: number, du: number, dv: number) => {
      const [x, z] = at(u, v);
      q.add(x, z, du, dv);
    };
    for (const s of SEGS[ch] ?? '') {
      if (s === 'a') bar(Wd / 2, H - t / 2, Wd, t);
      if (s === 'g') bar(Wd / 2, H / 2, Wd, t);
      if (s === 'd') bar(Wd / 2, t / 2, Wd, t);
      if (s === 'b') bar(Wd - t / 2, (H * 3) / 4, t, H / 2);
      if (s === 'c') bar(Wd - t / 2, H / 4, t, H / 2);
      if (s === 'f') bar(t / 2, (H * 3) / 4, t, H / 2);
      if (s === 'e') bar(t / 2, H / 4, t, H / 2);
    }
  });
}

/** Unit vector in the runway frame of a compass bearing, for a runway landing on `headingDeg`. */
export function bearingDir(bearingDeg: number, headingDeg: number): { x: number; z: number } {
  const rel = (bearingDeg - headingDeg) * DEG;
  return { x: -Math.sin(rel), z: Math.cos(rel) };
}

interface SitePalette {
  /** The ground far out (two tones, mottled) and next to the runway. */
  far: [number, number];
  near: [number, number];
  /** Hills: [bearing deg, distance km, height m, half-width deg]. */
  hills: [number, number, number, number][];
  /** Open water: [bearing deg, distance km] to its near shore. */
  water: [number, number][];
  trees: boolean;
}

// ESTIMATES drawn from the maps, not surveyed.
const SITES: Record<RunwaySite, SitePalette> = {
  // Merritt Island: scrub and pine flatwoods, the Banana River and the Atlantic to the east, the
  // Indian River lagoon to the west; nothing higher than the trees.
  ksc: {
    far: [0x56683c, 0x6e7c47],
    near: [0x7d9752, 0x8ea65e],
    hills: [],
    water: [
      [75, 4.5],
      [265, 6.5],
    ],
    trees: true,
  },
  // Rogers Dry Lake: the lakebed, the Mojave around it, the San Gabriels far to the south and
  // the Tehachapis to the west-north-west.
  'edwards-lakebed': {
    far: [0xc9b791, 0xb9a47c],
    near: [0xd3c29d, 0xc8b690],
    hills: [
      [190, 70, 2200, 40],
      [290, 55, 1500, 30],
      [40, 45, 500, 35],
      [110, 40, 400, 30],
    ],
    water: [],
    trees: false,
  },
  edwards: {
    far: [0xa89878, 0x988a68],
    near: [0xb8a984, 0xa99a75],
    hills: [
      [190, 70, 2200, 40],
      [290, 55, 1500, 30],
      [40, 45, 500, 35],
      [110, 40, 400, 30],
    ],
    water: [],
    trees: false,
  },
  // Vandenberg: coastal scrub on rolling hills, the Pacific a few kilometres west, the Casmalia
  // and Solomon hills to the north, the Santa Ynez range to the south-east.
  vandenberg: {
    far: [0x5d6441, 0x7a7350],
    near: [0x7b8452, 0x8c8a5c],
    hills: [
      [10, 14, 450, 35],
      [60, 22, 500, 25],
      [130, 32, 1100, 35],
      [175, 18, 400, 25],
    ],
    water: [[270, 6]],
    trees: false,
  },
  // Yubileyniy: the flat Syr Darya steppe in November, dry grass and bare ground to the horizon
  // (buran.ru's landing photographs).
  baikonur: {
    far: [0x8a836c, 0x7b7560],
    near: [0x958d74, 0x878068],
    hills: [],
    water: [],
    trees: false,
  },
  generic: {
    far: [0x77745a, 0x6a6850],
    near: [0x7f7c60, 0x77745a],
    hills: [],
    water: [],
    trees: false,
  },
};

interface Tones {
  tones: [number, number];
  scale: number;
  seed: number;
}
function toneAt(t: Tones, x: number, z: number, out: THREE.Color): THREE.Color {
  const k = Math.min(1, Math.max(0, (fbm(x / t.scale, z / t.scale, t.seed) - 0.3) * 2));
  return out.set(t.tones[0]).lerp(new THREE.Color(t.tones[1]), k);
}

/** A mottled ground plane `sx` x `sz` m centred at (cx, cz), vertex-coloured; with `edge`, its
 *  colours fade into that palette over `margin` m at its border, so it has no visible edge. */
function groundPlane(
  sx: number,
  sz: number,
  seg: number,
  cx: number,
  cz: number,
  tones: Tones,
  edge?: { tones: Tones; margin: number },
) {
  const segZ = Math.max(1, Math.round((seg * sz) / sx));
  const g = new THREE.PlaneGeometry(sx, sz, seg, segZ);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const e = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx;
    const z = p.getZ(i) + cz;
    toneAt(tones, x, z, c);
    if (edge) {
      const d = Math.min(sx / 2 - Math.abs(p.getX(i)), sz / 2 - Math.abs(p.getZ(i)));
      const k = Math.min(1, Math.max(0, d / edge.margin));
      c.lerp(toneAt(edge.tones, x, z, e), 1 - k * k * (3 - 2 * k));
    }
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(cx, 0, cz);
  return mesh;
}

/** A ring of hills on the horizon: peaks at the site's bearings, fading out between them. */
function hillRing(
  site: SitePalette,
  headingDeg: number,
  tone: number,
  seed: number,
): THREE.Mesh | null {
  if (!site.hills.length) return null;
  const N = 360;
  const rings = 5;
  const pos: number[] = [];
  const idx: number[] = [];
  const height = (b: number) => {
    let h = 0;
    let dist = 0;
    let wsum = 0;
    for (const [hb, dk, hm, hw] of site.hills) {
      const d = Math.abs(((b - hb + 540) % 360) - 180);
      const w = Math.max(0, 1 - d / hw);
      const k = w * w * (3 - 2 * w);
      h = Math.max(h, hm * k);
      dist += dk * 1000 * (k + 1e-3);
      wsum += k + 1e-3;
    }
    return { h, r: dist / wsum };
  };
  for (let i = 0; i <= N; i++) {
    const b = (i / N) * 360;
    const { h, r } = height(b);
    const d = bearingDir(b, headingDeg);
    for (let j = 0; j <= rings; j++) {
      const u = j / rings;
      const rr = r * (0.8 + 0.6 * u);
      const ridge = Math.sin(u * Math.PI) ** 0.8;
      const y =
        (h * ridge * (0.65 + 0.35 * fbm(b / 6, u * 3, seed)) - 60) *
        (j === 0 || j === rings ? 0 : 1);
      pos.push(d.x * rr, y, d.z * rr);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < rings; j++) {
      const a = i * (rings + 1) + j;
      const b2 = a + rings + 1;
      // wound so the faces (and their normals) look up: the compass runs clockwise from above
      idx.push(a, b2, a + 1, a + 1, b2, b2 + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(tone, 1));
  m.name = 'hills';
  return m;
}

let glowTex: THREE.DataTexture | null = null;
/** A soft round spot: a lamp's glow, not a square pixel. */
function glowTexture(): THREE.DataTexture {
  if (glowTex) return glowTex;
  const n = 32;
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const a = Math.max(0, 1 - r) ** 1.8;
      d.set([255, 255, 255, Math.round(255 * a)], (y * n + x) * 4);
    }
  glowTex = new THREE.DataTexture(d, n, n);
  // an alpha mask in white: no colour to convert
  glowTex.colorSpace = THREE.NoColorSpace;
  glowTex.needsUpdate = true;
  return glowTex;
}

/** Lights as screen-sized points (they read as lamps from any distance, as real ones do). */
function lamps(pts: number[], color: number, name: string): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const m = new THREE.PointsMaterial({
    color,
    size: 2,
    map: glowTexture(),
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, m);
  p.name = name;
  p.frustumCulled = false;
  return p;
}

export function buildRunway(
  rw: Pick<WingedRunway, 'id' | 'surface' | 'lengthM' | 'widthM' | 'headingDeg' | 'trueHeadingDeg'>,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'runway';
  const L = rw.lengthM;
  const W = rw.widthM;
  const lake = rw.surface === 'lakebed';
  const siteId = runwaySite(rw.id, rw.surface);
  const site = SITES[siteId];
  // The number is the magnetic heading's; the compass (sites, Sun) turns by the true heading.
  const n0 = runwayNumber(rw.headingDeg);
  const hdg = rw.trueHeadingDeg;
  const n1 = ((n0 + 17) % 36) + 1;
  // The FAA pattern (US runways) or Yubileyniy's own marks.
  const faa = siteId !== 'baikonur';

  // The ground: far (mottled, 60 km) and near the runway (finer mottling, mown grass on the SLF),
  // fading into the far ground at its border.
  const farTones: Tones = { tones: site.far, scale: 2500, seed: 11 };
  const ground = groundPlane(60_000, 60_000, 150, 0, L / 2, farTones);
  ground.position.y = -0.3;
  ground.name = 'ground';
  g.add(ground);
  if (!lake) {
    const apron = groundPlane(
      1400,
      L + 2600,
      70,
      0,
      L / 2,
      { tones: site.near, scale: 120, seed: 23 },
      { tones: farTones, margin: 450 },
    );
    apron.name = 'apron';
    g.add(apron);
  }
  // A lakebed next to the Edwards main runway: Rogers Dry Lake lies to its east.
  if (siteId === 'edwards') {
    const d = bearingDir(80, hdg);
    const lakebed = groundPlane(
      14_000,
      14_000,
      60,
      d.x * 9000,
      L / 2 + d.z * 9000,
      { tones: [0xd8c8a2, 0xcdbb98], scale: 1500, seed: 31 },
      { tones: farTones, margin: 2500 },
    );
    lakebed.name = 'lakebed';
    g.add(lakebed);
  }
  g.userData.farColor = site.far[0];

  // Open water, its near shore `dist` km out along its bearing.
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x58788f,
    roughness: 0.45,
    metalness: 0,
  });
  for (const [b, dk] of site.water) {
    const d = bearingDir(b, hdg);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(200_000, 200_000), waterMat);
    w.rotation.x = -Math.PI / 2;
    w.rotation.z = Math.atan2(d.x, d.z);
    const r = dk * 1000 + 100_000;
    w.position.set(d.x * r, 0, L / 2 + d.z * r);
    w.name = 'water';
    g.add(w);
  }
  const hills = hillRing(site, hdg, site.far[1], 41);
  if (hills) {
    hills.position.z = L / 2;
    g.add(hills);
  }

  if (!lake) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(W, L), mat(0xa3a19b, 0.9));
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0, L / 2);
    strip.name = 'strip';
    g.add(strip);
  }
  if (!lake && faa) {
    // Paved overruns at both ends (1,001 ft at the SLF), a shade darker, yellow chevrons.
    const ovL = 1001 * FT;
    const ov = new Quads();
    ov.add(0, -ovL / 2, W, ovL);
    ov.add(0, L + ovL / 2, W, ovL);
    g.add(ov.mesh(mat(0x8f8c84, 0.95), 0, 'overrun'));
    const chev = new Quads();
    // Each chevron: two 45 deg bars from the edges meeting on the centre line, pointing at the
    // runway, 100 ft apart.
    const half = W / 2 - 2;
    for (let zc = -half - 3; zc > -ovL + 3; zc -= 100 * FT) {
      for (const [zb, s] of [
        [zc, 1],
        [L - zc, -1],
      ] as const) {
        for (const side of [-1, 1])
          chev.add(
            (side * half) / 2,
            zb + (s * half) / 2,
            3 * FT,
            half * Math.SQRT2,
            Math.atan2(-side, s),
          );
      }
    }
    g.add(chev.mesh(mat(0xd9b23a, 0.8), 0, 'chevrons'));
  }
  if (!lake && faa) {
    // Tyre rubber on both touchdown zones: thin streaks along the main gears' tracks, a few metres
    // either side of the centre line (ESTIMATE: extent and tone). Not at Yubileyniy, which saw a
    // few landings a year.
    const rub = new Quads();
    for (const [z0, s] of [
      [0, 1],
      [L, -1],
    ] as const) {
      for (let i = 0; i < 40; i++) {
        const x = (hash(i, 3, 5) < 0.5 ? -1 : 1) * (1.5 + hash(i, 8, 5) * 6);
        const len = 80 + hash(i, 4, 5) * 520;
        const z = z0 + s * (150 + len / 2 + hash(i, 6, 5) * 600);
        rub.add(x, z, 0.25 + hash(i, 7, 5) * 0.5, len);
      }
    }
    const rubMat = mat(0x92908a, 0.9);
    g.add(rub.mesh(rubMat, 0, 'rubber'));
  }

  // Markings: white paint on concrete, dark lines on the lakebed.
  const white = mat(lake ? 0x4a3f33 : 0xf2f2ee, 0.8);
  white.name = 'marking';
  const q = new Quads();
  const edge = lake ? 1.5 : 3 * FT;
  for (const s of [-1, 1]) q.add(s * (W / 2 - edge / 2 - 0.5), L / 2, edge, L);
  const thrLen = faa ? 150 * FT : 20;
  const thrStart = faa ? 20 * FT : 6;
  const numStart = thrStart + thrLen + 20 * FT;
  const numEnd = numStart + 60 * FT;
  // Centre line: 120 ft stripes, 80 ft gaps, 3 ft wide, between the runway numbers.
  for (let z = numEnd + 20 * FT; z + 120 * FT < L - numEnd - 20 * FT; z += 200 * FT)
    q.add(0, z + 60 * FT, lake ? 1 : 3 * FT, 120 * FT);
  // Threshold stripes: 16 on a 300 ft runway, 8 a side either side of the centre line.
  const perSide = W >= 80 ? 8 : W >= 55 ? 6 : 4;
  const sw = 5.75 * FT;
  for (const [z0, s] of [
    [0, 1],
    [L, -1],
  ] as const) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const x = side * (3 + sw / 2 + (i * (W / 2 - 6)) / perSide);
        q.add(x, z0 + s * (thrStart + thrLen / 2), sw, thrLen);
      }
    }
    paintNumber(q, String(s === 1 ? n0 : n1), z0 + s * numStart, s);
    if (!faa) {
      // Yubileyniy: the two touchdown strips, 748-770 m in (measured; Buran touched down 20-30 m
      // past their far end, about 800 m in), and the white diamond centred 1,000 m from the
      // threshold (buran.ru). ESTIMATE: the diamond's size.
      for (const side of [-1, 1]) q.add(side * 12.6, z0 + s * 759, 3, 22);
      q.add(0, z0 + s * 1000, 12, 12, Math.PI / 4);
    }
    if (!lake && faa) {
      // Aiming point (1,020 ft) and touchdown-zone bars (500 ft apart, 3-3-2-2-1-1), FAA.
      for (const side of [-1, 1]) {
        q.add(side * (36 * FT + 15 * FT), z0 + s * (1020 * FT + 75 * FT), 30 * FT, 150 * FT);
        for (const [dz, nb] of [
          [500, 3],
          [1500, 3],
          [2000, 2],
          [2500, 2],
          [3000, 1],
          [3500, 1],
        ] as const) {
          for (let k = 0; k < nb; k++) {
            q.add(
              side * (36 * FT + 3 * FT + k * 11 * FT),
              z0 + s * (dz * FT + 37.5 * FT),
              6 * FT,
              75 * FT,
            );
          }
        }
      }
    }
  }
  g.add(q.mesh(white, 0, 'markings'));

  // Lights (concrete runways only): edge, threshold green, far-end red, centre line, touchdown
  // zone, and the ALSF-2 approach lights with their sequenced flashers at both ends.
  const lights: THREE.Points[] = [];
  const flashers: THREE.Points[] = [];
  if (!lake) {
    const edgeP: number[] = [];
    for (let z = 0; z <= L + 0.1; z += 200 * FT)
      for (const s of [-1, 1]) edgeP.push(s * (W / 2 + 1), 0.4, z);
    const cl: number[] = [];
    // AirNav lists centre-line lights for the SLF (10,000 ft of them), not for Vandenberg
    if (siteId === 'ksc')
      for (let z = 25 * FT; z < 10_000 * FT; z += 50 * FT) cl.push(0.4, 0.05, z);
    const tdz: number[] = [];
    const green: number[] = [];
    const red: number[] = [];
    const appr: number[] = [];
    const apprRed: number[] = [];
    for (const [z0, s] of [
      [0, 1],
      [L, -1],
    ] as const) {
      if (faa)
        for (let z = 100 * FT; z <= 3000 * FT; z += 100 * FT)
          for (const side of [-1, 1])
            for (let k = 0; k < 3; k++) tdz.push(side * (11 + k * 1.5), 0.05, z0 + s * z);
      // The landing end shows green to an approaching pilot, the far end red; drawn both ways.
      for (let x = -W / 2; x <= W / 2 + 0.1; x += 3) {
        green.push(x, 0.4, z0 - s * 1);
        red.push(x, 0.4, z0 + s * 1);
      }
      if (!faa) continue;
      for (let ft = 100; ft <= 2400; ft += 100) {
        const d = ft * FT;
        for (let k = -2; k <= 2; k++) appr.push(k * 1.07, 0.6 + d * 0.004, z0 - s * d);
        if (ft === 1000)
          for (let x = -15; x <= 15; x += 1.5) appr.push(x, 0.6 + d * 0.004, z0 - s * d);
        if (ft <= 1000)
          for (const side of [-1, 1])
            for (let k = 0; k < 3; k++) apprRed.push(side * (11 + k * 1.5), 0.5, z0 - s * d);
      }
    }
    lights.push(
      lamps(edgeP, 0xfff2d6, 'lights-edge'),
      lamps(cl, 0xffffff, 'lights-centre'),
      lamps(tdz, 0xffffff, 'lights-tdz'),
      lamps(green, 0x5cff8a, 'lights-threshold'),
      lamps(red, 0xff4a3a, 'lights-end'),
      lamps(appr, 0xfff6e0, 'lights-approach'),
      lamps(apprRed, 0xff4a3a, 'lights-approach-red'),
    );
    // Sequenced flashers: the ALSF "rabbit", running toward the threshold twice a second.
    for (const [z0, s] of faa
      ? ([
          [0, 1],
          [L, -1],
        ] as const)
      : []) {
      for (let ft = 1000; ft <= 2400; ft += 100) {
        const d = ft * FT;
        const f = lamps([0, 1.2 + d * 0.004, z0 - s * d], 0xffffff, 'flasher');
        f.userData.d = d;
        flashers.push(f);
      }
    }
    for (const l of [...lights, ...flashers]) g.add(l);
  }

  // Trees: pine flatwoods and scrub in patches beyond the canals (KSC).
  if (site.trees) {
    // The drainage canals that run along both sides of the SLF and loop round its ends.
    const cq = new Quads();
    const cx = W / 2 + 110;
    const zA = -600;
    const zB = L + 600;
    for (const s of [-1, 1]) cq.add(s * cx, (zA + zB) / 2, 22, zB - zA);
    cq.add(0, zA, 2 * cx + 22, 22);
    cq.add(0, zB, 2 * cx + 22, 22);
    g.add(cq.mesh(waterMat.clone(), 0, 'canals'));
    const crowns: THREE.Matrix4[] = [];
    const pines: THREE.Matrix4[] = [];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 24_000 && crowns.length < 5000; i++) {
      const x = (hash(i, 1, 77) - 0.5) * 9000;
      const z = L / 2 + (hash(i, 2, 77) - 0.5) * (L + 9000);
      if (Math.abs(x) < cx + 300 || (z > zA - 500 && z < zB + 500 && Math.abs(x) < cx + 300))
        continue;
      if (z < zA - 80 && Math.abs(x) < 300 && z > -800) continue;
      if (fbm(x / 400, z / 400, 9) < 0.5) continue;
      // Mostly rounded crowns (oak and palmetto scrub), a slim pine in five (ESTIMATE).
      const pine = hash(i, 5, 77) < 0.2;
      const h = pine ? 10 + hash(i, 3, 77) * 6 : 4 + hash(i, 3, 77) * 5;
      const r = pine ? 1.6 + hash(i, 4, 77) : 3 + hash(i, 4, 77) * 4;
      m4.compose(
        new THREE.Vector3(x, pine ? h / 2 : h * 0.55, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(i, 6, 77) * 6),
        new THREE.Vector3(r, pine ? h : h * 0.55, r * (0.8 + 0.4 * hash(i, 7, 77))),
      );
      (pine ? pines : crowns).push(m4.clone());
    }
    const shades = [0x3c5230, 0x485f35, 0x34482a, 0x52683c];
    const forest = (geo: THREE.BufferGeometry, ms: THREE.Matrix4[], name: string) => {
      const im = new THREE.InstancedMesh(geo, mat(0xffffff, 1), ms.length);
      const c = new THREE.Color();
      ms.forEach((mm, i) => {
        im.setMatrixAt(i, mm);
        im.setColorAt(i, c.set(shades[Math.floor(hash(i, 9, name.length) * shades.length)]));
      });
      im.name = name;
      return im;
    };
    g.add(forest(new THREE.IcosahedronGeometry(1, 1), crowns, 'trees'));
    g.add(forest(new THREE.ConeGeometry(1, 1, 7), pines, 'pines'));
  }

  // The ground and the flat layers on it are painted first, in this order, with no depth test or
  // write: flat ground never hides anything standing on it, and coplanar layers kilometres away
  // cannot fight. The craft, trees, hills and lamps draw after them with depth among themselves.
  // `renderOrder` runs from -0.8 (above the scene's sky at -2 and stars at -1).
  const FLAT = [
    'ground',
    'water',
    'lakebed',
    'apron',
    'canals',
    'overrun',
    'strip',
    'rubber',
    'chevrons',
    'markings',
  ];
  g.traverse((o) => {
    const i = FLAT.indexOf(o.name);
    if (i < 0) return;
    const m = (o as THREE.Mesh).material as THREE.Material;
    m.depthWrite = false;
    m.depthTest = false;
    o.renderOrder = -0.8 + i * 0.01;
  });

  /** Night 0..1: the lamps grow from the specks they are by day to points of light. */
  g.userData.setNight = (k: number) => {
    for (const l of lights) {
      const m = l.material as THREE.PointsMaterial;
      m.size = 2 + 3 * k;
      m.opacity = 0.35 + 0.65 * k;
    }
  };
  /** Scene time (s): the approach flashers run toward the threshold, twice a second. */
  g.userData.setTime = (t: number, night: number) => {
    const phase = (t * 2) % 1;
    for (const f of flashers) {
      const u = 1 - (f.userData.d - 1000 * FT) / (1400 * FT);
      const on = Math.abs(phase - u) < 0.06;
      const m = f.material as THREE.PointsMaterial;
      m.size = on ? 3 + 8 * night : 0;
      m.opacity = on ? 0.5 + 0.5 * night : 0;
    }
  };
  g.userData.setNight(0);
  g.userData.lengthM = L;
  g.userData.widthM = W;
  return g;
}

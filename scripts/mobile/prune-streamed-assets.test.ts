import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Integration test: build a fake build/ tree, run the prune with cwd = temp
// dir, assert exactly the streamed buckets are removed and the on-device
// buckets survive. The script operates on `process.cwd()/build`.

const SCRIPT = path.resolve('scripts/mobile/prune-streamed-assets.mjs');

let dir: string;

function seed(root: string) {
  const b = path.join(root, 'build');
  mkdirSync(path.join(b, 'images/fleet-galleries/dawn'), { recursive: true });
  mkdirSync(path.join(b, 'audio/episodes'), { recursive: true });
  mkdirSync(path.join(b, 'textures'), { recursive: true });
  mkdirSync(path.join(b, 'data/i18n/en-US/missions'), { recursive: true });
  mkdirSync(path.join(b, 'data/i18n/de/missions'), { recursive: true });
  writeFileSync(path.join(b, 'images/fleet-galleries/dawn/01.jpg'), 'x');
  writeFileSync(path.join(b, 'audio/episodes/a.mp3'), 'x');
  writeFileSync(path.join(b, 'textures/2k_mars.jpg'), 'x'); // bundled — must survive
  writeFileSync(path.join(b, 'data/i18n/en-US.json'), '{}'); // default whole bundle — pruned
  writeFileSync(path.join(b, 'data/i18n/en-US.core.json'), '{}'); // default chunk — must survive
  writeFileSync(path.join(b, 'data/i18n/de.json'), '{}'); // non-default — pruned
  writeFileSync(path.join(b, 'data/i18n/de.core.json'), '{}'); // non-default chunk — pruned
  writeFileSync(path.join(b, 'data/i18n/en-US/missions/x.json'), '{}'); // raw tree — pruned
  writeFileSync(path.join(b, 'data/i18n/de/missions/x.json'), '{}'); // raw tree — pruned
  writeFileSync(path.join(b, 'app.js'), 'x'); // survives
  writeFileSync(path.join(b, 'app.js.br'), 'x'); // dead compressed sibling — pruned
  return b;
}

const run = (cwd: string, mobile: boolean) =>
  execFileSync('node', [SCRIPT], {
    cwd,
    env: { ...process.env, MOBILE: mobile ? '1' : '' },
  });

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'prune-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('prune-streamed-assets (MOBILE=1)', () => {
  it('prunes streamed buckets, keeps on-device buckets', () => {
    const b = seed(dir);
    run(dir, true);
    // pruned
    expect(existsSync(path.join(b, 'images'))).toBe(false);
    expect(existsSync(path.join(b, 'audio'))).toBe(false);
    expect(existsSync(path.join(b, 'data/i18n/de.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/i18n/de.core.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/i18n/en-US.json'))).toBe(false); // whole bundle, unused
    expect(existsSync(path.join(b, 'data/i18n/en-US'))).toBe(false); // raw tree
    expect(existsSync(path.join(b, 'data/i18n/de'))).toBe(false);
    expect(existsSync(path.join(b, 'app.js.br'))).toBe(false);
    // kept
    expect(existsSync(path.join(b, 'textures/2k_mars.jpg'))).toBe(true);
    expect(existsSync(path.join(b, 'data/i18n/en-US.core.json'))).toBe(true); // default chunk
    expect(existsSync(path.join(b, 'app.js'))).toBe(true);
  });

  it('drops the build-time-only data files, keeps the data the app fetches', () => {
    const b = seed(dir);
    for (const f of [
      'tech-bom.json',
      'image-phashes.json',
      'entity-thumbs.json',
      'credit-thumbs.json',
    ])
      writeFileSync(path.join(b, 'data', f), '{}');
    run(dir, true);
    expect(existsSync(path.join(b, 'data/tech-bom.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/image-phashes.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/entity-thumbs.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/credit-thumbs.json'))).toBe(true); // /credits fetches it
  });

  it("streams /plan's loop-transfer grids, keeps the single-revolution ones (RFC-045)", () => {
    const b = seed(dir);
    mkdirSync(path.join(b, 'data/porkchop'), { recursive: true });
    for (const f of [
      'earth-to-venus.json',
      'earth-to-venus-1l.json',
      'earth-to-mars-2h.json',
      'earth-to-moon.json',
      'earth-to-moon-baikonur.json',
    ])
      writeFileSync(path.join(b, 'data/porkchop', f), '{}');
    run(dir, true);
    expect(existsSync(path.join(b, 'data/porkchop/earth-to-venus.json'))).toBe(true);
    // the Moon chart: Kennedy's on the device, the other sites streamed (RFC-046)
    expect(existsSync(path.join(b, 'data/porkchop/earth-to-moon.json'))).toBe(true);
    expect(existsSync(path.join(b, 'data/porkchop/earth-to-moon-baikonur.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/porkchop/earth-to-venus-1l.json'))).toBe(false);
    expect(existsSync(path.join(b, 'data/porkchop/earth-to-mars-2h.json'))).toBe(false);
  });

  it("keeps the Moon's 2000–2049 decades on the device, streams the rest (RFC-046)", () => {
    const b = seed(dir);
    mkdirSync(path.join(b, 'data/ephemeris'), { recursive: true });
    for (const d of [1900, 1990, 2000, 2040, 2050, 2090])
      writeFileSync(path.join(b, `data/ephemeris/moon-${d}.json`), '{}');
    run(dir, true);
    const has = (d: number) => existsSync(path.join(b, `data/ephemeris/moon-${d}.json`));
    expect([1900, 1990, 2000, 2040, 2050, 2090].map(has)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('prune-streamed-assets (MOBILE=1) star pages', () => {
  it('drops every /explore/stars/<id> page and its __data.json; keeps the scene route', () => {
    const b = seed(dir);
    for (const prefix of ['', 'de/']) {
      mkdirSync(path.join(b, prefix, 'explore/stars/sirius'), { recursive: true });
      writeFileSync(path.join(b, prefix, 'explore/stars/sirius.html'), 'x');
      writeFileSync(path.join(b, prefix, 'explore/stars/sirius/__data.json'), '{}');
    }
    writeFileSync(path.join(b, 'explore.html'), 'x'); // the scene route — must survive
    run(dir, true);
    expect(existsSync(path.join(b, 'explore/stars'))).toBe(false);
    expect(existsSync(path.join(b, 'de'))).toBe(false);
    expect(existsSync(path.join(b, 'explore.html'))).toBe(true);
  });
});

describe('prune-streamed-assets (MOBILE=1) black-hole pages', () => {
  it('drops every /explore/black-holes/<id> page and its __data.json; keeps the scene route', () => {
    const b = seed(dir);
    for (const prefix of ['', 'de/']) {
      mkdirSync(path.join(b, prefix, 'explore/black-holes/gargantua'), { recursive: true });
      writeFileSync(path.join(b, prefix, 'explore/black-holes/gargantua.html'), 'x');
      writeFileSync(path.join(b, prefix, 'explore/black-holes/gargantua/__data.json'), '{}');
    }
    writeFileSync(path.join(b, 'explore.html'), 'x'); // the scene route — must survive
    run(dir, true);
    expect(existsSync(path.join(b, 'explore/black-holes'))).toBe(false);
    expect(existsSync(path.join(b, 'de'))).toBe(false);
    expect(existsSync(path.join(b, 'explore.html'))).toBe(true);
  });
});

describe('prune-streamed-assets (MOBILE=1) galaxy and structure pages', () => {
  it('drops every /explore/galaxies/<id> and /explore/structures/<id> page and its __data.json; keeps the scene route', () => {
    const b = seed(dir);
    for (const prefix of ['', 'de/']) {
      for (const [folder, id] of [
        ['galaxies', 'lmc'],
        ['structures', 'virgo-cluster'],
      ]) {
        mkdirSync(path.join(b, prefix, `explore/${folder}/${id}`), { recursive: true });
        writeFileSync(path.join(b, prefix, `explore/${folder}/${id}.html`), 'x');
        writeFileSync(path.join(b, prefix, `explore/${folder}/${id}/__data.json`), '{}');
      }
    }
    writeFileSync(path.join(b, 'explore.html'), 'x'); // the scene route — must survive
    run(dir, true);
    expect(existsSync(path.join(b, 'explore/galaxies'))).toBe(false);
    expect(existsSync(path.join(b, 'explore/structures'))).toBe(false);
    expect(existsSync(path.join(b, 'de'))).toBe(false);
    expect(existsSync(path.join(b, 'explore.html'))).toBe(true);
  });
});

describe('prune-streamed-assets (MOBILE unset)', () => {
  it('is a no-op — the browser build is untouched', () => {
    const b = seed(dir);
    run(dir, false);
    expect(existsSync(path.join(b, 'images/fleet-galleries/dawn/01.jpg'))).toBe(true);
    expect(existsSync(path.join(b, 'data/i18n/de.json'))).toBe(true);
    expect(existsSync(path.join(b, 'app.js.br'))).toBe(true);
  });
});

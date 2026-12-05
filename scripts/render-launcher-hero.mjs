/**
 * Render a launcher model (src/lib/three/launcher-models.ts) as a gallery picture, for a vehicle
 * with no free photograph or artist impression (Isar Spectrum, operator 2026-11-27: "our own
 * render"). The output feeds scripts/replace-gallery-slots.ts as a `source: "local"` slot.
 *
 * Usage: node scripts/render-launcher-hero.mjs <launcher-id> <out-dir> [--port 5173]
 * Needs `npm run dev` on that port: the page imports the model from the dev module graph.
 * Writes <out-dir>/<id>-<frame>.png for every frame FRAMES lists for the id.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

// Camera per picture, in metres of the model at its real length: `upper` looks up at the second
// stage and fairing (landscape, the card hero), `full` shows the whole vehicle (portrait).
const FRAMES = {
  vega: {
    length: 30,
    shots: {
      full: { w: 1000, h: 2200, fov: 30, pos: [20, 6, 72], at: [0, 14, 0] },
      upper: { w: 1800, h: 1200, fov: 28, pos: [9, 18, 24], at: [0, 20, 0] },
    },
  },
  'vega-c': {
    length: 35,
    shots: {
      full: { w: 1000, h: 2200, fov: 30, pos: [23, 7, 84], at: [0, 16, 0] },
      upper: { w: 1800, h: 1200, fov: 28, pos: [10, 21, 28], at: [0, 23, 0] },
    },
  },
  spectrum: {
    length: 28,
    shots: {
      upper: { w: 2400, h: 1600, fov: 28, pos: [9, 13, 26], at: [0, 21, 0] },
      full: { w: 1400, h: 2400, fov: 30, pos: [16, 6, 52], at: [0, 14, 0] },
    },
  },
};

const args = process.argv.slice(2);
const portAt = args.indexOf('--port');
const port = portAt === -1 ? '5173' : args[portAt + 1];
const [id, outDir] = args.filter((a, i) => !a.startsWith('--') && i !== portAt + 1);
const spec = FRAMES[id];
if (!spec || !outDir) {
  console.error(
    `usage: node scripts/render-launcher-hero.mjs <${Object.keys(FRAMES).join('|')}> <out-dir> [--port N]`,
  );
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
await page.goto(`http://localhost:${port}/about`, { waitUntil: 'networkidle', timeout: 120000 });
const render = () =>
  page.evaluate(
    async ({ id, spec }) => {
      // three from the same pre-bundled dep the model module imports, so instanceof checks hold
      const src = await (await fetch('/src/lib/three/launcher-models.ts')).text();
      const THREE = await import(
        src.match(/from\s+"(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/)[1]
      );
      const models = await import('/src/lib/three/launcher-models.ts');
      const hero = await import('/src/lib/three/hero-materials.ts');
      const out = {};
      for (const [name, f] of Object.entries(spec.shots)) {
        const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        renderer.setSize(f.w, f.h, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        const scene = new THREE.Scene();
        // a plain dusk-sky gradient: a studio backdrop, not a place
        const bg = document.createElement('canvas');
        bg.width = 8;
        bg.height = 512;
        const g = bg.getContext('2d');
        const grd = g.createLinearGradient(0, 0, 0, 512);
        grd.addColorStop(0, '#0c1a33');
        grd.addColorStop(0.65, '#2b4a74');
        grd.addColorStop(1, '#8aa3bf');
        g.fillStyle = grd;
        g.fillRect(0, 0, 8, 512);
        const tex = new THREE.CanvasTexture(bg);
        tex.colorSpace = THREE.SRGBColorSpace;
        scene.background = tex;
        hero.installHeroEnvironment(renderer, scene);
        scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x30343c, 0.6));
        const sun = new THREE.DirectionalLight(0xfff1df, 2.6);
        sun.position.set(6, 5, 8);
        scene.add(sun);
        const rim = new THREE.DirectionalLight(0x9fb6ff, 0.9);
        rim.position.set(-6, 2, -5);
        scene.add(rim);
        const model = models.buildLauncherModel(id, spec.length);
        scene.add(model.root);
        model.root.updateMatrixWorld(true);
        const size = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
        const cam = new THREE.PerspectiveCamera(f.fov, f.w / f.h, 0.1, 500);
        cam.position.set(...f.pos);
        cam.lookAt(new THREE.Vector3(...f.at));
        renderer.render(scene, cam);
        out[name] = { url: renderer.domElement.toDataURL('image/png'), size: size.toArray() };
        renderer.dispose();
      }
      return out;
    },
    { id, spec },
  );
// A cold dev server re-optimises deps on first import and reloads the page mid-evaluate: once.
const shots = await render().catch(async (e) => {
  if (!/context was destroyed/.test(String(e))) throw e;
  await page.waitForLoadState('networkidle');
  return render();
});
for (const [name, v] of Object.entries(shots)) {
  const file = `${outDir}/${id}-${name}.png`;
  writeFileSync(file, Buffer.from(v.url.split(',')[1], 'base64'));
  console.log(`${file}  model ${v.size.map((n) => n.toFixed(2)).join(' × ')} m`);
}
await browser.close();
if (errors.length) {
  console.error(`page errors:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}

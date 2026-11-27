// Runtime cost of a 3D route on a phone-class profile: draw calls and triangles per frame
// (counted at the WebGL call, so it covers every pass), and frame times over a window.
// W3/W11 level-of-detail assessment, 2026-11-27.
// Run: node docs/wip/2026-11-27-station-lod/runtime.mjs [cpuThrottle]   (dev server on :5199)
import { chromium, devices } from 'playwright';

const BASE = process.env.DEV_URL ?? 'http://localhost:5199';
const THROTTLE = Number(process.argv[2] ?? 4);
const ROUTES = process.env.LOD_ROUTES ? process.env.LOD_ROUTES.split(',').map((r) => [r, 8000]) : [
  ['/iss', 8000],
  ['/tiangong', 8000],
  ['/fly?mission=shenzhou-12&launch=1&deploy=1', 14000],
  ['/fly?mission=soyuz-t-15&launch=1&deploy=1', 14000],
];

const probe = () => {
  const frames = [];
  let cur = { calls: 0, tris: 0 };
  const wrap = (proto) => {
    if (!proto) return;
    const add = (mode, n, inst = 1) => {
      cur.calls++;
      if (mode === 4) cur.tris += (n / 3) * inst;
    };
    const de = proto.drawElements, da = proto.drawArrays;
    proto.drawElements = function (m, c, t, o) { add(m, c); return de.call(this, m, c, t, o); };
    proto.drawArrays = function (m, f, c) { add(m, c); return da.call(this, m, f, c); };
    const dei = proto.drawElementsInstanced, dai = proto.drawArraysInstanced;
    if (dei) proto.drawElementsInstanced = function (m, c, t, o, i) { add(m, c, i); return dei.call(this, m, c, t, o, i); };
    if (dai) proto.drawArraysInstanced = function (m, f, c, i) { add(m, c, i); return dai.call(this, m, f, c, i); };
  };
  wrap(window.WebGL2RenderingContext?.prototype);
  wrap(window.WebGLRenderingContext?.prototype);
  let last = 0;
  const tick = (t) => {
    if (last) frames.push({ dt: t - last, ...cur });
    cur = { calls: 0, tris: 0 };
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__lodFrames = frames;
};

const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const GPU = process.env.LOD_GPU === '1';
const browser = await chromium.launch(
  GPU
    ? { channel: 'chromium', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', ...(process.env.LOD_UNCAP === '1' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] }
    : { args: ['--use-angle=default', '--enable-gpu', '--ignore-gpu-blocklist'] },
);
console.log(`profile: Pixel 5 viewport (393x851 @ DPR 2.75), CPU throttle ${THROTTLE}x, ${GPU ? 'host GPU (Vulkan)' : 'SwiftShader'}`);
console.log('route\tframes\tdrawCalls med/max\ttriangles med/max\tframe ms med/p95');
for (const [route, settleMs] of ROUTES) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'] });
  const page = await ctx.newPage();
  await page.addInitScript(probe);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(BASE + route, { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(settleMs);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await page.evaluate(() => (window.__lodFrames.length = 0));
  await page.waitForTimeout(5000);
  const f = await page.evaluate(() => window.__lodFrames.filter((x) => x.calls > 0));
  const calls = f.map((x) => x.calls), tris = f.map((x) => Math.round(x.tris)), dt = f.map((x) => x.dt);
  console.log(`${route}\t${f.length}\t${pct(calls, 0.5)}/${Math.max(...calls)}\t${pct(tris, 0.5)}/${Math.max(...tris)}\t${pct(dt, 0.5).toFixed(1)}/${pct(dt, 0.95).toFixed(1)}`);
  await ctx.close();
}
await browser.close();

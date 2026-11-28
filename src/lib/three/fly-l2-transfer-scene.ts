/**
 * The /fly transfer view out to the Sun–Earth L2 point (Roman, W14): the coast act of an
 * `EarthOrbitCoast` with `l2` set, in place of the low-orbit loops.
 *
 * Earth-centred, in the frame turning with the Sun–Earth line (the Sun off to −X). The Moon's orbit
 * and the 1.5 million km to L2 are to scale; the Earth and the Moon are drawn at their real size,
 * so they shrink to their markers in the wide shot. The path and the halo orbit are schematic
 * (geometry in `$lib/orbital/l2-transfer`), and the halo's label says so.
 *
 * Camera: it starts beside the departing craft, with the Earth large behind it, pulls back past
 * the Moon's orbit over the first days and holds the whole Earth–L2 system for the long approach.
 * Kilometres throughout, like `fly-leo-coast-scene`. Implements FlightPhaseScene so the coast's
 * `createAscentRenderer` drives it unchanged.
 */
import * as THREE from 'three';
import type { FlightPhaseScene, ForceKey } from './flight-phase-scene';
import type { CoastCamDebug } from './fly-leo-coast-scene';
import { portraitFov } from './phone-framing';
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';
import {
  HALO_SCHEMATIC_KM,
  MOON_ORBIT_KM,
  haloPoint,
  l2PathShare,
  transferControlPoints,
} from '$lib/orbital/l2-transfer';

const R_EARTH_KM = 6371;
const R_MOON_KM = 1737;
const FOV = 46;

export interface L2TransferLabels {
  earth: string;
  moonOrbit: string;
  sun: string;
  l2: string;
  halo: string;
}

export interface L2TransferSceneOptions {
  container: HTMLElement;
  aspect: number;
  distanceKm: number;
  totalDays: number;
  /** Liftoff, ms since the epoch: the Moon is drawn where it was each day. */
  launchUtcMs: number;
  labels: L2TransferLabels;
  /** The craft model (the /fleet showcase), shown while the camera is near it. */
  buildCraft?: () => THREE.Group | null;
  earthTextureUrl?: string;
}

export interface L2TransferState {
  coastFraction: number;
}

/** The coast's camera debug shape, so the DebugPanel and __flyCoastCamDebug read both views. */
export type L2CamDebug = CoastCamDebug;

export interface L2TransferScene extends FlightPhaseScene<L2TransferState> {
  setCentripetalVisible(on: boolean): void;
  getCameraDebug(): L2CamDebug | null;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A text label that keeps its size on screen (sizeAttenuation off). */
function labelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.font = "26px 'Space Mono', monospace";
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.95)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = color;
    ctx.fillText(text, 8, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      sizeAttenuation: false,
    }),
  );
  s.center.set(0, 0.5);
  s.scale.set(0.24, 0.03, 1);
  s.renderOrder = 10;
  return s;
}

/** A round dot that keeps its size on screen. */
function dotSprite(color: number, size: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      sizeAttenuation: false,
    }),
  );
  s.scale.set(size, size, 1);
  s.renderOrder = 9;
  return s;
}

function loop(
  points: THREE.Vector3[],
  color: number,
  opacity: number,
  dashed: boolean,
): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = dashed
    ? new THREE.LineDashedMaterial({
        color,
        transparent: true,
        opacity,
        dashSize: 18_000,
        gapSize: 12_000,
      })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const line = new THREE.Line(geo, mat);
  if (dashed) line.computeLineDistances();
  return line;
}

export function createL2TransferScene(opts: L2TransferSceneOptions): L2TransferScene {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(portraitFov(FOV, opts.aspect), opts.aspect, 10, 1e7);
  const D = opts.distanceKm;

  const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
  sun.position.set(-1, 0.05, 0.1).multiplyScalar(1e6);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x223044, 0.7));

  // Stars on a shell well beyond the system.
  const starN = 1600;
  const starPos = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const r = 6e6;
    const k = Math.sqrt(1 - u * u);
    starPos.set([r * k * Math.cos(a), r * u, r * k * Math.sin(a)], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false }),
    ),
  );

  // Earth at its real size, with a marker for the wide shot.
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x2a4a74, roughness: 1 });
  if (opts.earthTextureUrl) {
    new THREE.TextureLoader().load(opts.earthTextureUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      earthMat.map = tex;
      earthMat.color.set(0xffffff);
      earthMat.needsUpdate = true;
    });
  }
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH_KM, 64, 64), earthMat);
  earth.rotation.z = (23.44 * Math.PI) / 180;
  scene.add(earth);
  const earthDot = dotSprite(0x6fb7ff, 0.022);
  scene.add(earthDot);
  const earthLabel = labelSprite(opts.labels.earth, '#9fc8ff');
  earthLabel.position.set(0, -60_000, 0);
  scene.add(earthLabel);

  // The Moon's orbit (to scale) and the Moon on it.
  const moonRing: THREE.Vector3[] = [];
  for (let i = 0; i <= 256; i++) {
    const a = (i / 256) * Math.PI * 2;
    moonRing.push(new THREE.Vector3(MOON_ORBIT_KM * Math.cos(a), 0, MOON_ORBIT_KM * Math.sin(a)));
  }
  scene.add(loop(moonRing, 0x8a93ad, 0.45, false));
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(R_MOON_KM, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 1 }),
  );
  // Placed each frame from the date: the Sun lies along −X, so the Moon's angle round the Earth is
  // 180° plus its age (Moon minus Sun in ecliptic longitude), counter-clockwise seen from +Y.
  const placeMoon = (days: number): void => {
    const age = moonPhase(new Date(opts.launchUtcMs + days * 86_400_000)).ageDeg;
    const a = Math.PI + (age * Math.PI) / 180;
    moon.position.set(MOON_ORBIT_KM * Math.cos(a), 0, -MOON_ORBIT_KM * Math.sin(a));
  };
  placeMoon(0);
  scene.add(moon);
  const moonDot = dotSprite(0xd9d4c8, 0.012);
  moonDot.position.copy(moon.position);
  scene.add(moonDot);
  const moonLabel = labelSprite(opts.labels.moonOrbit, '#b8bfd6');
  moonLabel.position.set(-MOON_ORBIT_KM * 0.71, 0, MOON_ORBIT_KM * 0.71);
  scene.add(moonLabel);

  // The Sun's direction.
  const sunLabel = labelSprite(opts.labels.sun, '#ffd27a');
  sunLabel.position.set(-0.55 * D, 0, 0);
  scene.add(sunLabel);
  scene.add(
    loop(
      [new THREE.Vector3(-0.08 * D, 0, 0), new THREE.Vector3(-0.5 * D, 0, 0)],
      0xffd27a,
      0.25,
      true,
    ),
  );

  // L2 and its schematic halo.
  const l2Dot = dotSprite(0xffd166, 0.016);
  l2Dot.position.set(D, 0, 0);
  scene.add(l2Dot);
  const l2Label = labelSprite(opts.labels.l2, '#ffd166');
  l2Label.position.set(D + 40_000, 0, 0);
  scene.add(l2Label);
  const halo: THREE.Vector3[] = [];
  for (let i = 0; i <= 256; i++)
    halo.push(new THREE.Vector3(...haloPoint((i / 256) * Math.PI * 2, D)));
  const haloLine = loop(halo, 0xffd166, 0.5, true);
  scene.add(haloLine);
  const haloLabel = labelSprite(opts.labels.halo, '#e8c870');
  haloLabel.position.set(D, -HALO_SCHEMATIC_KM.y - 90_000, 0);
  scene.add(haloLabel);

  // The schematic path: dim in full, bright where flown.
  const curve = new THREE.CatmullRomCurve3(
    transferControlPoints(D).map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const pathPts = curve.getSpacedPoints(600);
  scene.add(loop(pathPts, 0x889fe7, 0.28, false));
  const flownGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
  const flown = new THREE.Line(
    flownGeo,
    new THREE.LineBasicMaterial({ color: 0xb8c8ff, transparent: true, opacity: 0.95 }),
  );
  scene.add(flown);

  // The craft: a marker always, the model while the camera is close.
  const craftDot = dotSprite(0xffc850, 0.02);
  scene.add(craftDot);
  const craftHolder = new THREE.Group();
  const craftModel = opts.buildCraft?.() ?? null;
  if (craftModel) craftHolder.add(craftModel);
  scene.add(craftHolder);

  const lookAt = new THREE.Vector3();
  let fraction = 0;
  let shotName = 'depart';

  function frame(f: number): void {
    const days = f * opts.totalDays;
    const share = l2PathShare(days, opts.totalDays);
    placeMoon(days);
    moonDot.position.copy(moon.position);
    const craftPos = curve.getPointAt(share);
    craftDot.position.copy(craftPos);
    flownGeo.setDrawRange(0, Math.max(2, Math.round(share * pathPts.length)));

    // Shot: 0 = beside the craft, 1 = the Earth–Moon system, 2 = the whole way to L2.
    const pullOut = smooth(0.15, 2.5, days);
    const wide = smooth(2.5, 10, days);
    // The departure keeps the Earth in frame: aim two-thirds of the way out to the craft.
    const near = craftPos.clone().multiplyScalar(0.66);
    const mid = new THREE.Vector3(craftPos.x * 0.5, craftPos.y * 0.5, craftPos.z * 0.5);
    const far = new THREE.Vector3(0.5 * D, -0.15 * D, 0.04 * D);
    lookAt.copy(near).lerp(mid, pullOut).lerp(far, wide);
    const span = Math.max(craftPos.length(), 40_000);
    const fit = 1 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, opts.aspect);
    const distNear = (span + R_EARTH_KM * 4) * 0.75 * fit;
    const distMid = Math.max(span, MOON_ORBIT_KM) * 1.25 * fit;
    const distFar = 0.95 * D * fit;
    const logD =
      Math.log(distNear) +
      (Math.log(distMid) - Math.log(distNear)) * pullOut +
      (Math.log(distFar) - Math.log(distMid)) * wide;
    const dist = Math.exp(logD);
    // Near the Earth the camera sits sunward of the craft, so its lit side shows; it swings to
    // the high three-quarter view of the whole system as it pulls back.
    const dir = new THREE.Vector3(-0.9, 0.35, 0.8)
      .normalize()
      .lerp(new THREE.Vector3(-0.25, 0.62, 1).normalize(), pullOut)
      .normalize();
    camera.position.copy(lookAt).addScaledVector(dir, dist);
    camera.lookAt(lookAt);
    camera.near = Math.max(10, dist * 0.002);
    camera.far = dist * 4 + 8e6;
    camera.updateProjectionMatrix();

    // The model at a fixed share of the view while it can be seen at all; gone in the wide shot.
    const camToCraft = camera.position.distanceTo(craftPos);
    craftHolder.position.copy(craftPos);
    craftHolder.scale.setScalar(camToCraft * 0.09);
    craftHolder.visible = craftModel != null && wide < 0.05 && pullOut < 0.6;
    craftDot.visible = !craftHolder.visible;
    // The markers stand in for the Earth and the Moon only once they are too small to see.
    const camToEarth = camera.position.length();
    earthDot.visible = R_EARTH_KM / camToEarth < 0.012;
    moonDot.visible = R_MOON_KM / camera.position.distanceTo(moon.position) < 0.006;
    earthLabel.position.set(0, -Math.max(R_EARTH_KM * 1.6, camToEarth * 0.03), 0);
    shotName = wide > 0.5 ? 'to-l2' : pullOut > 0.5 ? 'earth-moon' : 'depart';
    fraction = f;
  }

  frame(0);

  return {
    scene,
    camera,
    setState(s) {
      frame(Math.min(1, Math.max(0, s.coastFraction)));
    },
    setAspect(aspect) {
      camera.aspect = aspect;
      camera.fov = portraitFov(FOV, aspect);
      opts.aspect = aspect;
      frame(fraction);
    },
    setForceVisible(_f: ForceKey, _on: boolean) {},
    setForcesVisible(_on: boolean) {},
    setCentripetalVisible(_on: boolean) {},
    snapCamera() {},
    reset() {
      frame(0);
    },
    getCameraDebug() {
      return {
        shot: shotName,
        shotIndex: shotName === 'depart' ? 0 : shotName === 'earth-moon' ? 1 : 2,
        shotCount: 3,
        fraction,
        rev: 0,
        suborbital: false,
        craftKm: craftHolder.scale.x,
        craftFraction:
          craftHolder.scale.x /
          (2 *
            camera.position.distanceTo(craftHolder.position) *
            Math.tan((camera.fov * Math.PI) / 360)),
        camPos: camera.position.toArray() as [number, number, number],
        lookAt: lookAt.toArray() as [number, number, number],
        camDistKm: camera.position.distanceTo(lookAt),
      };
    },
    dispose() {
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        for (const mm of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          (mm as THREE.MeshBasicMaterial).map?.dispose();
          mm.dispose();
        }
      });
    },
  };
}

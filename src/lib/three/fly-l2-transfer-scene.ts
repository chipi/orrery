/**
 * The /fly transfer view out to the Sun–Earth L2 point (Roman, W14): the coast act of an
 * `EarthOrbitCoast` with `l2` set, in place of the low-orbit loops.
 *
 * Earth-centred, in the frame turning with the Sun–Earth line (the Sun off to −X). The Moon's orbit
 * and the 1.5 million km to L2 are to scale; the Earth and the Moon are drawn at their real size,
 * so they shrink to their markers in the wide shot. The path and the halo orbit are schematic
 * (geometry in `$lib/orbital/l2-transfer`), and the halo's label says so.
 *
 * Drawn like the other /fly cruises (operator, 2026-11-28: match the rest of the site): the
 * heliocentric view's star field, trajectory blue (flown bright with a glow, ahead dim), labels and
 * event diamonds, lines a few pixels wide (Line2, as a GL line is one pixel), and the craft's own
 * model in every shot, enlarged to a fixed share of the view.
 *
 * Camera: it starts beside the departing craft, with the Earth large behind it, pulls back past
 * the Moon's orbit over the first days and holds the whole Earth–L2 system for the long approach.
 * Kilometres throughout, like `fly-leo-coast-scene`. Implements FlightPhaseScene so the coast's
 * `createAscentRenderer` drives it unchanged.
 */
import * as THREE from 'three';
import { buildAtmosphereGlow } from './atmosphere-glow';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { buildSpacecraftSprite } from './fly-helio-overlays';
import { createLayeredStarField } from './star-field';
import type { FlightPhaseScene, ForceKey } from './flight-phase-scene';
import type { CoastCamDebug } from './fly-leo-coast-scene';
import { portraitFov } from './phone-framing';
import { deployCraftAt } from './fly-craft';
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';
import {
  HALO_SCHEMATIC_KM,
  MOON_ORBIT_KM,
  l2PathShare,
  orbitLoop,
  transferControlPoints,
  type L2OrbitKind,
  type OrbitSize,
} from '$lib/orbital/l2-transfer';
import { TEXTURE_2D } from './texture-canvas';
import { R_EARTH_KM } from '$lib/physics/util/constants';

const R_MOON_KM = 1737;
const FOV = 46;
/** The camera's distance from the craft in the close shots (km; the model is enlarged to match). */
const CLOSE_KM = 600;

/** The /fly cruise palette (fly-helio-mission): the trajectory blue, flown bright and ahead dim;
 *  the violet of a second leg for the loop round L2; the body-orbit grey for the Moon's orbit. */
const TRAJ = 0x4488ff;
const LOOP = 0x9966ff;
const BODY_ORBIT = 0x8a93ad;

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
  /** The loop round L2 and its size (default: the schematic halo). */
  orbitKind?: L2OrbitKind;
  orbitKm?: OrbitSize;
  /** The course corrections, days after launch: a marker on the path at each. */
  burnsDays?: readonly number[];
  /** L1 puts the Sun beyond the point, on +X; L2 (default) puts it behind the Earth, on −X. */
  point?: 'L1' | 'L2';
  /** The day the craft leaves the Earth after raising its own orbit (see `l2PathShare`). */
  departDays?: number;
  /** The craft model (the /fleet showcase), shown while the camera is near it. */
  buildCraft?: () => THREE.Group | null;
  /** Days the camera holds close on the craft (Webb unfolding, flight-beats `craft_close`); with
   *  any, the departure is close too: the craft leaving with the Earth large behind it. */
  closeDays?: readonly [number, number];
  earthTextureUrl?: string;
  moonTextureUrl?: string;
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
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (ctx) {
    ctx.font = "bold 28px 'Space Mono', monospace";
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 8;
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
  const ctx = canvas.getContext('2d', TEXTURE_2D);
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

/** A diamond marker, the /fly event glyph, a fixed size on screen. */
function diamondSprite(color: number, size: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (ctx) {
    ctx.translate(32, 32);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-14, -14, 28, 28);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-14, -14, 28, 28);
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
  s.renderOrder = 11;
  return s;
}

export function createL2TransferScene(opts: L2TransferSceneOptions): L2TransferScene {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(portraitFov(FOV, opts.aspect), opts.aspect, 10, 1e7);
  const D = opts.distanceKm;
  // The path, the point and its loop always lie on +X; only the Sun changes side.
  const sunSide = opts.point === 'L1' ? 1 : -1;
  const departDays = opts.departDays ?? 0;

  // Lines a fixed number of pixels wide (a GL line is one pixel): every material needs the canvas
  // size, set here and on each resize.
  const lineMats: LineMaterial[] = [];
  const fitLines = (): void => {
    const w = Math.max(1, opts.container.clientWidth);
    const h = Math.max(1, opts.container.clientHeight);
    for (const m of lineMats) m.resolution.set(w, h);
  };
  const lineMat = (
    color: number,
    px: number,
    opacity: number,
    extra: Partial<ConstructorParameters<typeof LineMaterial>[0]> = {},
  ): LineMaterial => {
    const m = new LineMaterial({
      color,
      linewidth: px,
      transparent: true,
      opacity,
      depthWrite: false,
      ...extra,
    });
    lineMats.push(m);
    return m;
  };
  /** A line `px` wide; `glow` lays a wide faint additive copy under it, like the glow tubes. */
  const wideLine = (
    points: THREE.Vector3[],
    color: number,
    px: number,
    opacity: number,
    o: { dashed?: boolean; dashKm?: number; glow?: number } = {},
  ): THREE.Group => {
    const geo = new LineGeometry();
    geo.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
    const g = new THREE.Group();
    if (o.glow) {
      g.add(new Line2(geo, lineMat(color, px * 3.5, o.glow, { blending: THREE.AdditiveBlending })));
    }
    const dash = o.dashKm ?? 18_000;
    const core = new Line2(
      geo,
      lineMat(
        color,
        px,
        opacity,
        o.dashed ? { dashed: true, dashSize: dash, gapSize: dash * 0.66 } : {},
      ),
    );
    if (o.dashed) core.computeLineDistances();
    g.add(core);
    return g;
  };

  const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
  sun.position.set(sunSide, 0.05, 0.1).multiplyScalar(1e6);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x223044, 0.7));

  // The /fly star field (dim, bright and the Milky Way band) on a shell well beyond the system.
  scene.add(
    createLayeredStarField({
      counts: { dim: 2200, bright: 420, milkyWay: 1800 },
      shellRadius: 6e6,
    }),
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
  // The Earth-orbit coast's atmosphere glow, a little thicker so it reads from farther out.
  const atmo = buildAtmosphereGlow({ radius: R_EARTH_KM, thickness: 200, sunDir: sun.position });
  scene.add(atmo);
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
  scene.add(wideLine(moonRing, BODY_ORBIT, 1.6, 0.6));
  const moonMat = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 1 });
  if (opts.moonTextureUrl) {
    new THREE.TextureLoader().load(opts.moonTextureUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      moonMat.map = tex;
      moonMat.color.set(0xffffff);
      moonMat.needsUpdate = true;
    });
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(R_MOON_KM, 48, 48), moonMat);
  // Placed each frame from the date: with the Sun along −X the Moon's angle round the Earth is
  // 180° plus its age (Moon minus Sun in ecliptic longitude), counter-clockwise seen from +Y; with
  // the Sun along +X (L1) it is the age alone.
  const placeMoon = (days: number): void => {
    const age = moonPhase(new Date(opts.launchUtcMs + days * 86_400_000)).ageDeg;
    const a = (sunSide < 0 ? Math.PI : 0) + (age * Math.PI) / 180;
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

  // The Sun's direction: behind the Earth for L2; for L1 beyond the point, off the path's side.
  const sunLabel = labelSprite(opts.labels.sun, '#ffd27a');
  const sunZ = sunSide < 0 ? 0 : 0.42 * D;
  sunLabel.position.set(sunSide < 0 ? -0.55 * D : 0.56 * D, 0, sunZ);
  scene.add(sunLabel);
  scene.add(
    wideLine(
      sunSide < 0
        ? [new THREE.Vector3(-0.08 * D, 0, 0), new THREE.Vector3(-0.5 * D, 0, 0)]
        : [new THREE.Vector3(0.1 * D, 0, sunZ), new THREE.Vector3(0.52 * D, 0, sunZ)],
      0xffd27a,
      1.6,
      0.4,
      { dashed: true, dashKm: 24_000 },
    ),
  );

  // L2 and its schematic halo.
  const l2Dot = diamondSprite(LOOP, 0.024);
  l2Dot.position.set(D, 0, 0);
  scene.add(l2Dot);
  const l2Label = labelSprite(opts.labels.l2, '#c4a8ff');
  l2Label.position.set(D + 40_000, 0, 0);
  scene.add(l2Label);
  const orbitKm = opts.orbitKm ?? HALO_SCHEMATIC_KM;
  const halo = orbitLoop(opts.orbitKind ?? 'halo', D, orbitKm).map((p) => new THREE.Vector3(...p));
  scene.add(wideLine(halo, LOOP, 1.8, 0.8, { glow: 0.1 }));
  const haloLabel = labelSprite(opts.labels.halo, '#c4a8ff');
  haloLabel.position.set(D, -orbitKm.z - 90_000, 0);
  scene.add(haloLabel);

  // The schematic path: dim in full, bright where flown.
  const curve = new THREE.CatmullRomCurve3(
    transferControlPoints(D, orbitKm).map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const pathPts = curve.getSpacedPoints(600);
  // The trajectory as on every /fly cruise: the way ahead dim, the part flown bright, with a glow.
  scene.add(wideLine(pathPts, TRAJ, 1.6, 0.32));
  const flownGeo = new LineGeometry();
  const flownXyz = pathPts.flatMap((p) => [p.x, p.y, p.z]);
  scene.add(
    new Line2(flownGeo, lineMat(TRAJ, 6, 0.16, { blending: THREE.AdditiveBlending })),
    new Line2(flownGeo, lineMat(TRAJ, 2.4, 0.95)),
  );
  let flownN = -1;
  const setFlown = (n: number): void => {
    const k = Math.max(2, Math.min(pathPts.length, n));
    if (k === flownN) return;
    flownN = k;
    flownGeo.setPositions(flownXyz.slice(0, k * 3));
  };
  // A diamond on the path at each course correction.
  // Burns before the departure raise the orbit at the path's start: no marker.
  for (const day of (opts.burnsDays ?? []).filter((d) => d > departDays)) {
    const mark = diamondSprite(0x8fb0ff, 0.016);
    mark.position.copy(curve.getPointAt(l2PathShare(day, opts.totalDays, departDays)));
    scene.add(mark);
  }
  fitLines();

  // The craft: its own model in every shot; the /fly cruise glyph only for a craft without one.
  const craftDot = buildSpacecraftSprite().sprite;
  (craftDot.material as THREE.SpriteMaterial).sizeAttenuation = false;
  craftDot.scale.set(0.036, 0.036, 1);
  scene.add(craftDot);
  const craftHolder = new THREE.Group();
  const craftModel = opts.buildCraft?.() ?? null;
  if (craftModel) {
    craftHolder.add(craftModel);
    // The Earth-orbit coast's self-lit fill: a share of each material's own colour, so the model
    // reads from its shadowed side too in the wide shots.
    craftModel.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.emissive && std.color && std.emissive.getHex() === 0) {
          std.emissive.copy(std.color).multiplyScalar(0.25);
        }
      }
    });
  }
  craftDot.visible = craftModel == null;
  const mirrorPart = opts.closeDays ? (craftModel?.getObjectByName('mirror') ?? null) : null;
  craftHolder.visible = craftModel != null;
  scene.add(craftHolder);

  const lookAt = new THREE.Vector3();
  let fraction = 0;
  let shotName = 'depart';

  function frame(f: number): void {
    const days = f * opts.totalDays;
    const share = l2PathShare(days, opts.totalDays, departDays);
    // The shots follow the cruise, not the weeks of orbit raising before it.
    const cruiseDays = Math.max(0, days - departDays);
    placeMoon(days);
    moonDot.position.copy(moon.position);
    const craftPos = curve.getPointAt(share);
    if (craftModel) deployCraftAt(craftModel, days);
    craftDot.position.copy(craftPos);
    setFlown(Math.round(share * pathPts.length));

    // Shot: 0 = beside the craft, 1 = the Earth–Moon system, 2 = the whole way to L2.
    const pullOut = smooth(0.15, 2.5, cruiseDays);
    const wide = smooth(2.5, 10, cruiseDays);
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
    let dist = Math.exp(logD);
    // Near the Earth the camera sits sunward of the craft, so its lit side shows; it swings to
    // the high three-quarter view of the whole system as it pulls back.
    const dir = new THREE.Vector3(0.9 * sunSide, 0.35, 0.8)
      .normalize()
      .lerp(new THREE.Vector3(-0.25, 0.62, 1).normalize(), pullOut)
      .normalize();
    // Close on the craft: leaving, beyond it with the Earth behind; unfolding, on its cold side
    // (away from the Sun, before the mirror), drifting slowly round it.
    const close = opts.closeDays;
    const kDepart = close ? 1 - smooth(0.3, 0.8, days) : 0;
    const kUnfold = close
      ? smooth(close[0] - 0.35, close[0], days) * (1 - smooth(close[1], close[1] + 0.4, days))
      : 0;
    const kClose = Math.max(kDepart, kUnfold);
    let craftShare = 0.09 - 0.035 * pullOut;
    if (kClose > 0) {
      const departing = kDepart >= kUnfold;
      let closeLook: THREE.Vector3;
      let closeDir: THREE.Vector3;
      let closeDist: number;
      if (departing) {
        // From the side and a little sunward, as the low-orbit coast does: the Earth half lit,
        // its air glowing at the limb, with the craft in front of it on its way out.
        closeLook = craftPos.clone().multiplyScalar(0.62);
        closeDir = new THREE.Vector3(0.35 * sunSide, 0.3, 1).normalize();
        closeDist = Math.max(craftPos.length(), 8_000) * 1.5 + 9_000;
      } else {
        const ph = (days - (close ? close[0] : 0)) * 0.45;
        // The mirror's steps close in on the mirror itself (the secondary, then the wings).
        const kMirror = smooth(10.6, 11.0, days);
        closeLook = craftPos.clone();
        if (mirrorPart && kMirror > 0) {
          craftHolder.updateMatrixWorld(true);
          closeLook.lerp(mirrorPart.getWorldPosition(new THREE.Vector3()), kMirror);
        }
        closeDir = new THREE.Vector3(
          -sunSide * (0.55 + 0.25 * Math.sin(ph)),
          0.42,
          0.78 + 0.2 * Math.cos(ph),
        )
          .normalize()
          // The mirror's last days face the camera: the wings swing up into the frame.
          .lerp(new THREE.Vector3(-sunSide * 0.3, 0.22, 1).normalize(), smooth(12.4, 13.0, days))
          .normalize();
        closeDist = CLOSE_KM * (1 - 0.35 * smooth(10.6, 11.0, days));
      }
      dir.lerp(closeDir, kClose).normalize();
      dist = Math.exp(Math.log(dist) + (Math.log(closeDist) - Math.log(dist)) * kClose);
      // The aim leaves the close subject only as far as the pulled-back frame still holds it.
      const off = lookAt
        .clone()
        .sub(closeLook)
        .multiplyScalar(1 - kClose);
      const len = off.length();
      off.clampLength(0, dist * 0.22 + len * (1 - kClose) ** 3);
      lookAt.copy(closeLook).add(off);
      craftShare += ((departing ? 0.2 : 0.62) - craftShare) * kClose;
    }
    camera.position.copy(lookAt).addScaledVector(dir, dist);
    // Close on the unfolding the frame rolls so the sunshield lies below the telescope.
    camera.up
      .set(0, 1, 0)
      .lerp(new THREE.Vector3(-sunSide, 0.15, 0), kUnfold)
      .normalize();
    camera.lookAt(lookAt);
    camera.near = Math.max(10, dist * 0.002);
    camera.far = dist * 4 + 8e6;
    camera.updateProjectionMatrix();

    // The model at a fixed share of the view, enlarged like every /fly subject: large beside the
    // craft, smaller once the shot holds the whole system. Its sunshield faces the Sun.
    const camToCraft = camera.position.distanceTo(craftPos);
    craftHolder.position.copy(craftPos);
    craftHolder.scale.setScalar(camToCraft * craftShare);
    craftHolder.rotation.z = (sunSide * Math.PI) / 2;
    // The markers stand in for the Earth and the Moon only once they are too small to see.
    const camToEarth = camera.position.length();
    earthDot.visible = R_EARTH_KM / camToEarth < 0.012;
    moonDot.visible = R_MOON_KM / camera.position.distanceTo(moon.position) < 0.006;
    earthLabel.position.set(0, -Math.max(R_EARTH_KM * 1.6, camToEarth * 0.03), 0);
    shotName =
      kClose > 0.5
        ? kDepart >= kUnfold
          ? 'depart-close'
          : 'craft-close'
        : wide > 0.5
          ? 'to-l2'
          : pullOut > 0.5
            ? 'earth-moon'
            : 'depart';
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
      fitLines();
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

/**
 * LEO orbit-coast scene (RFC-034 §13) — the middle act of a Tier-1 Earth-orbit
 * flight: after ascent inserts the capsule into low Earth orbit, it *coasts*,
 * looping the planet before the deorbit burn. Earth-centred, kilometre scene
 * units (like ascent-scene.ts, NOT the 1/10000 cislunar scale that renders LEO
 * sub-pixel), so the capsule sits legibly a few hundred km above a full Earth.
 *
 * The hybrid coast rule (decided with Marko): the capsule renders
 * `min(realRevs, LOOP_CAP)` loops — so 1 / 2 / 3-orbit missions show exactly
 * that many distinct loops, and long marathons (Gemini-7's 206) render a few
 * representative loops while the *real* scale is carried by the MET/date clock
 * and the "REV n / N" counter in the HUD (those read the true numbers). A
 * ground-track builds under the path on the rotating Earth. A suborbital hop
 * renders a single ballistic arc instead of a closed loop.
 *
 * Implements FlightPhaseScene<CoastState> so it plugs into the same
 * ascent-renderer composer + clock-driven player as the launch + descent scenes.
 */

import * as THREE from 'three';
import type { BeatGround, BeatSight, BeatView } from '$lib/fly/flight-beats';
import { earthSubSolar, SIM_DAY_EPOCH_MS } from '$lib/orbital/cislunar/cislunar-sun';
import { geoDir, geoRegister } from './geo-register';
import { parkingOrbit } from '$lib/orbital/cislunar/cislunar-geometry';
import type { FlightPhaseScene, ForceKey } from './flight-phase-scene';
import { BoldArrow } from './bold-arrow';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { portraitFov } from './phone-framing';
import { buildAtmosphereGlow } from './atmosphere-glow';
import {
  CRAFT_ENLARGEMENT,
  craftScreenFraction,
  keplerRing,
  markerOpacity,
  markerWorldSize,
} from '$lib/orbital/coast-craft';

const R_EARTH_KM = 6371;
/** A long suborbital arc ends at about the entry interface (km). */
const ARC_END_KM = 120;
/** Rendered orbit loops are capped here; the REV counter still shows real N. */
export const LOOP_CAP = 3;
/** Above this apogee an eccentric orbit gets the high-orbit shots (OTV-7's 38,838 km keeps the
 *  low-orbit ones). */
const HIGH_ORBIT_APOGEE_KM = 50_000;
const WORLD_UP = new THREE.Vector3(0, 1, 0);
/** How far above the craft the SUNRISE camera rides (km). */
const SUNRISE_RISE_KM = 380;

/** The headless state the clock feeds the coast scene each frame. */
export interface CoastState {
  /** Fraction through the whole coast phase, [0, 1] — drives rendered position. */
  coastFraction: number;
  /** Real mission-elapsed seconds so far (HUD MET/date clock reads this). */
  metS: number;
  /** Real revolutions completed so far (HUD "REV n" reads this). */
  rev: number;
}

/** Live camera state for the DebugPanel coast-camera view + __flyCoastCamDebug. */
export interface CoastCamDebug {
  shot: string;
  shotIndex: number;
  shotCount: number;
  fraction: number;
  rev: number;
  suborbital: boolean;
  camPos: [number, number, number];
  lookAt: [number, number, number];
  camDistKm: number;
  /** The enlarged craft's size (km) and its share of the view height in this frame. */
  craftKm: number;
  craftFraction: number;
}

export interface LeoCoastSceneOptions {
  container: HTMLElement;
  aspect: number;
  /** Orbit altitude (km) — apogee/perigee mean is fine for the ring. */
  altitudeKm: number;
  /** The orbit's real apsides (km above the surface): an eccentric orbit (OTV-7) draws its ellipse,
   *  a near-circular one keeps the mean-altitude circle. */
  apogeeKm?: number;
  perigeeKm?: number;
  inclinationDeg: number;
  /** Real total revolutions (drives the rendered-loop cap + is shown as N). */
  totalRevs: number;
  /** Suborbital hop → render one ballistic arc, not a closed loop. */
  suborbital?: boolean;
  /** A long suborbital arc's span over the Earth (deg), e.g. Starship Flight 5; absent = the short
   *  lofted hop (Mercury-Redstone). */
  arcDeg?: number;
  /** Builds the capsule mesh (family-specific, e.g. buildMercuryCapsule). */
  buildCapsule: () => THREE.Group;
  /** Earth day-map texture URL (e.g. `${base}/textures/2k_earth_daymap.jpg`). */
  earthTextureUrl?: string;
  /** The flight's signature beats (flight-beats.ts) as coast fractions: the span the beat's view
   *  holds and the moment itself. */
  beats?: CoastBeat[];
}

export interface CoastBeat {
  fromF: number;
  atF: number;
  toF: number;
  view: BeatView;
  sight?: BeatSight;
  ground?: BeatGround;
  /** Coast seconds of the beat's moment. */
  atMetS: number;
}

export interface LeoCoastScene extends FlightPhaseScene<CoastState> {
  /** Toggle the centripetal-acceleration arrow. Orbit-specific — centripetal is
   *  the role gravity plays, not a `ForceKey`, so it gets its own control. */
  setCentripetalVisible(on: boolean): void;
  /** Live camera + active-shot state for the DebugPanel (dev-only). */
  getCameraDebug(): CoastCamDebug | null;
}

/** Rotate a local-equatorial orbit point into the inclined plane (about +X). */
function inclined(pt: { x: number; y: number; z: number }, incRad: number): THREE.Vector3 {
  const c = Math.cos(incRad);
  const s = Math.sin(incRad);
  // cislunar-geometry emits equatorial (y≈0); tilt about X so it reads as inclination:
  // rotating (x, 0, z) about +X by inc → (x, z·sin, z·cos).
  return new THREE.Vector3(pt.x, pt.z * s, pt.z * c);
}

/** The coast camera's landscape field of view (deg); a phone widens it (phone-framing.ts). */
const COAST_FOV = 48;

export function createLeoCoastScene(opts: LeoCoastSceneOptions): LeoCoastScene {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    portraitFov(COAST_FOV, opts.aspect),
    opts.aspect,
    10,
    200_000,
  );

  const renderedLoops = Math.max(1, Math.min(LOOP_CAP, Math.round(opts.totalRevs)));
  const incRad = (opts.inclinationDeg * Math.PI) / 180;
  // An eccentric orbit (apsides more than 1,500 km apart) is drawn as its ellipse.
  const eccentric =
    !opts.suborbital &&
    opts.apogeeKm != null &&
    opts.perigeeKm != null &&
    Math.abs(opts.apogeeKm - opts.perigeeKm) > 1500;
  const rOrbit = R_EARTH_KM + (eccentric ? (opts.apogeeKm as number) : opts.altitudeKm);
  // The establishing camera's distance: 2.4 orbit radii; a tall narrow view (a phone) also fits an
  // eccentric orbit's width, which a circular LEO ring never needs.
  const camDist =
    eccentric && opts.aspect < 1
      ? Math.max(
          rOrbit * 2.4,
          (rOrbit * 1.15) / (Math.tan((camera.fov * Math.PI) / 360) * opts.aspect),
        )
      : rOrbit * 2.4;
  // The star shell lies beyond the camera at every distance (a star seen from outside the shell
  // was a big square) and the far plane beyond the shell.
  const starShell = Math.max(120_000, camDist * 1.8);
  camera.far = starShell * 1.6;
  camera.updateProjectionMatrix();

  // ── Lighting: a sun key + soft fill so the day side reads + the capsule glints.
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
  sun.position.set(1, 0.35, 0.6).multiplyScalar(100_000);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x223044, 0.9));

  // ── Earth ───────────────────────────────────────────────────────────
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x2a4a74, roughness: 1, metalness: 0 });
  if (opts.earthTextureUrl) {
    new THREE.TextureLoader().load(opts.earthTextureUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      earthMat.map = tex;
      earthMat.color.set(0xffffff);
      earthMat.needsUpdate = true;
    });
  }
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH_KM, 96, 96), earthMat);
  scene.add(earth);

  // The atmosphere: a glow brightest at the limb, fading out ~150 km up, on the day side only.
  scene.add(buildAtmosphereGlow({ radius: R_EARTH_KM, thickness: 150, sunDir: sun.position }));

  // ── Star field (cheap procedural points on a far shell) ───────────────
  const starGeo = new THREE.BufferGeometry();
  const starN = 1400;
  const starPos = new Float32Array(starN * 3);
  // Deterministic scatter (no Math.random — varies by index) on a big shell.
  for (let i = 0; i < starN; i++) {
    const a = i * 2.399963; // golden-angle spiral
    const y = 1 - (2 * (i + 0.5)) / starN;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    starPos[i * 3] = Math.cos(a) * r * starShell;
    starPos[i * 3 + 1] = y * starShell;
    starPos[i * 3 + 2] = Math.sin(a) * r * starShell;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xcfd8ff,
        size: 260 * (starShell / 120_000),
        sizeAttenuation: true,
      }),
    ),
  );

  // ── Orbit ring (one closed loop) or suborbital arc ────────────────────
  const RING_STEPS = 240;
  const ringRaw =
    opts.suborbital && opts.arcDeg
      ? // A long suborbital arc (Starship Flight 5): it follows the Earth's curve over `arcDeg`,
        // peaking at altitudeKm mid-way and down to ARC_END_KM at both ends (cutoff, entry).
        Array.from({ length: RING_STEPS + 1 }, (_, i) => {
          const th = ((i / RING_STEPS - 0.5) * opts.arcDeg! * Math.PI) / 180;
          const h =
            ARC_END_KM + (opts.altitudeKm - ARC_END_KM) * Math.cos((th * 180) / opts.arcDeg!);
          return { x: (R_EARTH_KM + h) * Math.sin(th), y: 0, z: (R_EARTH_KM + h) * Math.cos(th) };
        })
      : opts.suborbital
        ? // A lofted ballistic arc: half an ellipse peaking at altitudeKm.
          Array.from({ length: RING_STEPS + 1 }, (_, i) => {
            const t = i / RING_STEPS;
            const ang = Math.PI * (t - 0.5); // −90°..+90° arc over the limb
            return {
              x: rOrbit * Math.sin(ang) * 0.6,
              y: 0,
              z: R_EARTH_KM + opts.altitudeKm * Math.cos(ang) - 0, // peak at apogee
            };
          }).map((p) => ({ x: p.x, y: p.y, z: p.z }))
        : eccentric
          ? keplerRing(opts.perigeeKm as number, opts.apogeeKm as number, RING_STEPS)
          : parkingOrbit(opts.altitudeKm, 0, 1, RING_STEPS);
  const ringPts = ringRaw
    .map((p) => inclined(p, incRad))
    .map((p) => new THREE.Vector3(p.x, p.y, p.z));
  // The orbit: a fine line of constant pixel width (a world-size tube was a fat band in the wides
  // and swamped the close shots), faint all round, with a brighter wake trailing the craft and
  // fading out over the last eighth of the orbit, so the direction of flight reads.
  const lineMats: LineMaterial[] = [];
  const fineLine = (pts: THREE.Vector3[], width: number, opacity: number, colors?: number[]) => {
    const geo = new LineGeometry();
    geo.setPositions(pts.flatMap((p) => [p.x, p.y, p.z]));
    if (colors) geo.setColors(colors);
    const mat = new LineMaterial({
      color: colors ? 0xffffff : 0x8cc4ff,
      vertexColors: !!colors,
      linewidth: width,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: colors ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    lineMats.push(mat);
    return new Line2(geo, mat);
  };
  const ring = fineLine(opts.suborbital ? ringPts : [...ringPts, ringPts[0]], 1.4, 0.32);
  scene.add(ring);
  const WAKE_N = 32;
  const wakeSpan = opts.suborbital ? 0.25 : 0.125;
  const wakeColors = Array.from({ length: WAKE_N }, (_, i) => {
    const k = Math.pow(i / (WAKE_N - 1), 1.6);
    return [0.62 * k, 0.86 * k, 1.0 * k];
  }).flat();
  const wake = fineLine(
    Array.from({ length: WAKE_N }, () => ringPts[0]),
    2.6,
    0.95,
    wakeColors,
  );
  wake.frustumCulled = false;
  scene.add(wake);

  // ── Capsule ───────────────────────────────────────────────────────────
  const capsule = opts.buildCapsule();
  // Scale the ~1-unit model up so it reads against the 6371-km Earth — heavily
  // exaggerated (a real capsule would be sub-pixel), like every /fly subject.
  capsule.scale.setScalar(CRAFT_ENLARGEMENT);
  scene.add(capsule);
  // A modest self-lit fill so the craft reads on the night side (the limb shot): a share of each
  // material's own colour, so no light touches the Earth's dark side. Materials already emissive
  // (lit windows, engine glow) keep theirs.
  capsule.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const std = m as THREE.MeshStandardMaterial;
      if (std.emissive && std.color && std.emissive.getHex() === 0) {
        std.emissive.copy(std.color).multiplyScalar(0.32);
      }
    }
  });
  // Its size in km once enlarged (the debug readout and the marker's fade read it).
  const craftBox = new THREE.Box3().setFromObject(capsule);
  const craftKm = Math.max(...craftBox.getSize(new THREE.Vector3()).toArray()) || 1;

  // A marker ring that finds the craft for the eye at the start of the establishing shot, where even the
  // enlarged craft is a few pixels: a constant 7 % of the view's height, fading out as the craft
  // itself grows to a readable size (the follow and limb shots show the craft alone).
  const markerTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const ctx = cv.getContext('2d')!;
    ctx.strokeStyle = '#c4d0ff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 5;
    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]) {
      ctx.beginPath();
      ctx.moveTo(64 + dx * 52, 64 + dy * 52);
      ctx.lineTo(64 + dx * 62, 64 + dy * 62);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const marker = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: markerTex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      opacity: 0,
    }),
  );
  marker.renderOrder = 999;
  scene.add(marker);

  // ── Science-Lens force vectors (orbit trio) ───────────────────────────
  // A LEO coast is free-fall: no thrust or drag. The teachable diagram is
  // velocity (tangent) plus gravity (radially inward) — and the whole
  // point of orbit is that gravity IS the centripetal force, so the inward
  // gravity + inward centripetal arrows sit alongside each other to show they
  // coincide. Colors match the ascent/descent force legend (weight=red,
  // velocity=accent blue) with a distinct gold centripetal.
  const COAST_FORCE_COLORS = { weight: 0xff5a5a, velocity: 0x8aa0ff, centripetal: 0xffc850 };
  // Length is set per-frame from the camera distance so the arrows hold a
  // constant on-screen size (~11% of the view) instead of a fixed world size
  // that balloons on the close TRACK shots — construct at a placeholder.
  const mkArrow = (hex: number): BoldArrow =>
    new BoldArrow(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, hex);
  const arrWeight = mkArrow(COAST_FORCE_COLORS.weight);
  const arrVel = mkArrow(COAST_FORCE_COLORS.velocity);
  const arrCentripetal = mkArrow(COAST_FORCE_COLORS.centripetal);
  arrWeight.setLabel('GRAVITY', '#ffb3b3');
  arrVel.setLabel('VELOCITY', '#c4d0ff');
  arrCentripetal.setLabel('CENTRIPETAL', '#ffdf9a');
  arrWeight.visible = false;
  arrVel.visible = false;
  arrCentripetal.visible = false;
  const forces = new THREE.Group();
  forces.add(arrWeight, arrVel, arrCentripetal);
  scene.add(forces);

  // ── Ground-track (builds under the sub-satellite point) ───────────────
  const trackPositions = new Float32Array((RING_STEPS + 4) * 3);
  const trackGeo = new THREE.BufferGeometry();
  trackGeo.setAttribute('position', new THREE.BufferAttribute(trackPositions, 3));
  // Ground-track grows point-by-point each frame, so it stays a Line (a tube
  // would need a full rebuild per step) — but brighter + fully opaque so it
  // reads as a crisp trail on the rotating Earth.
  const track = new THREE.Line(
    trackGeo,
    new THREE.LineBasicMaterial({ color: 0x8aa0ff, transparent: true, opacity: 1 }),
  );
  trackGeo.setDrawRange(0, 0);
  scene.add(track);
  let trackCount = 0;
  let lastTrackFraction = -1;

  // Position on the orbit at a rendered-angle parameter u∈[0,1] of ONE loop.
  const orbitPointAt = (u: number): THREE.Vector3 => {
    const idx = Math.min(RING_STEPS, Math.max(0, Math.round(u * RING_STEPS)));
    return ringPts[idx].clone();
  };

  // A beat tied to the map turns the Earth so the ground under the craft at the beat is the real
  // one, the craft on its real heading, and puts the Sun where it stood that hour. The drawn arc is
  // a diagram, so the rest of the coast is only as true as that one moment.
  const groundBeat = (opts.beats ?? []).find((b) => b.ground) ?? null;
  const groundQ = (() => {
    if (!groundBeat?.ground) return null;
    const g = groundBeat.ground;
    const u = opts.suborbital ? groundBeat.atF : (groundBeat.atF * renderedLoops) % 1;
    const p = orbitPointAt(u);
    const t = orbitPointAt(Math.min(1, u + 0.01)).sub(p);
    const q = geoRegister(p, t, g.latDeg, g.lonDeg, g.headingDeg);
    const sub = earthSubSolar((g.utcMs - SIM_DAY_EPOCH_MS) / 86_400_000);
    sun.position.copy(geoDir(sub.latDeg, sub.lonDeg).applyQuaternion(q).multiplyScalar(100_000));
    return q;
  })();
  const earthAxis = new THREE.Vector3(0, 1, 0);
  if (groundQ) earthAxis.applyQuaternion(groundQ);
  const earthQ = new THREE.Quaternion();

  // ── Cinematic camera (fly-cinematic-shot-language.md) — a shot schedule that
  //    cuts across the coast: an establishing wide of the capsule against the
  //    sunlit Earth → a trailing tracking shot → a low limb shot with the blue
  //    atmosphere rim behind → a high ground-track shot. The pose lerps toward
  //    each shot's target so the cuts read as smooth crane/dolly moves.
  const baseCamPos = new THREE.Vector3(camDist * 0.7, camDist * 0.55, camDist * 0.7);

  // A high ellipse (XMM-Newton's 7,000 x 114,000 km) seen from the fixed diagonal lay edge-on, a
  // straight line, and the low-orbit offsets put the craft against empty sky. Its wides look down
  // on the orbit plane instead, and its close shots aim between the craft and the Earth.
  const highOrbit = eccentric && (opts.apogeeKm as number) > HIGH_ORBIT_APOGEE_KM;
  let orbitNormal = new THREE.Vector3(0, 1, 0);
  const orbitCentre = new THREE.Vector3();
  let apoDir = new THREE.Vector3(1, 0, 0);
  let wideDist = camDist;
  if (highOrbit) {
    let peri = ringPts[0];
    let apo = ringPts[0];
    for (const p of ringPts) {
      if (p.lengthSq() < peri.lengthSq()) peri = p;
      if (p.lengthSq() > apo.lengthSq()) apo = p;
    }
    orbitCentre.copy(peri).add(apo).multiplyScalar(0.5);
    apoDir = apo.clone().normalize();
    const quarter = ringPts[Math.round(RING_STEPS / 4)];
    orbitNormal = peri.clone().cross(quarter).normalize();
    if (orbitNormal.y < 0) orbitNormal.negate();
    const halfMajor = peri.distanceTo(apo) / 2;
    const halfFov = (camera.fov * Math.PI) / 360;
    wideDist = (halfMajor * 1.5) / (Math.tan(halfFov) * Math.min(1, opts.aspect));
  }
  const widePose = (tilt: number, swing: number): CoastShot => {
    const across = orbitNormal.clone().cross(apoDir).normalize();
    const dir = orbitNormal
      .clone()
      .multiplyScalar(Math.cos(tilt))
      .addScaledVector(apoDir, -Math.sin(tilt) * Math.cos(swing))
      .addScaledVector(across, Math.sin(tilt) * Math.sin(swing))
      .normalize();
    return { pos: orbitCentre.clone().addScaledVector(dir, wideDist), target: orbitCentre.clone() };
  };
  // Near the craft, looking along the bisector of craft and Earth: the craft in the foreground,
  // the Earth small behind it.
  const homewardPose = (
    pos: THREE.Vector3,
    offset: { radial: number; side: number; tangent: number },
    radial: THREE.Vector3,
    side: THREE.Vector3,
    tangent: THREE.Vector3,
  ): CoastShot => {
    const cam = pos
      .clone()
      .addScaledVector(radial, offset.radial)
      .addScaledVector(side, offset.side)
      .addScaledVector(tangent, offset.tangent);
    const toCraft = pos.clone().sub(cam);
    const dist = toCraft.length();
    const craftDir = toCraft.normalize();
    const earthDir = cam.clone().negate().normalize();
    // Swing from the craft toward the Earth by half the angle between them, but never so far that
    // the craft leaves the frame (near perigee the Earth is too wide an angle away to share it).
    const between = craftDir.angleTo(earthDir);
    const swing = Math.min(between / 2, ((camera.fov * Math.PI) / 360) * 0.6);
    const axis = craftDir.clone().cross(earthDir);
    const look =
      axis.lengthSq() > 1e-12 ? craftDir.applyAxisAngle(axis.normalize(), swing) : craftDir;
    return { pos: cam, target: cam.clone().addScaledVector(look, dist) };
  };
  if (highOrbit) baseCamPos.copy(widePose(0.45, 0).pos);

  // The SUNRISE shot: every orbit flies through about sixteen dawns a day, so the Sun is set where
  // the craft crosses the terminator into daylight in the middle of that shot, ahead of it on the
  // horizon, 20° out of the orbit plane (the beta angle). The establishing wide then looks at the
  // Earth from 55° off the Sun, so it shows the day side with the night beyond the terminator.
  const sunrise = !opts.suborbital && !highOrbit;
  // A window-sunrise beat owns the dawn: the craft meets it at the beat's moment, seen from the
  // window (no camera rise).
  const dawnBeat = (opts.beats ?? []).find((b) => b.view === 'window_sunrise') ?? null;
  if (sunrise) {
    const u = ((dawnBeat ? dawnBeat.atF : 0.69) * renderedLoops) % 1;
    const p = orbitPointAt(u);
    const t = orbitPointAt((u + 0.01) % 1)
      .sub(p)
      .normalize();
    const n = p.clone().cross(t).normalize();
    const beta = (20 * Math.PI) / 180;
    // On the horizon as the SUNRISE camera (SUNRISE_RISE_KM above the craft) sees it at the shot's
    // midpoint, so the Sun breaks the limb in frame.
    const dip = Math.acos(R_EARTH_KM / (p.length() + (dawnBeat ? 0 : SUNRISE_RISE_KM)));
    const sDir = t
      .clone()
      .multiplyScalar(Math.cos(beta) * Math.cos(dip))
      .addScaledVector(n, Math.sin(beta))
      .addScaledVector(p.clone().normalize(), -Math.sin(dip))
      .normalize();
    sun.position.copy(sDir).multiplyScalar(100_000);
    const off = new THREE.Vector3(0, 1, 0).addScaledVector(sDir, -sDir.y);
    if (off.lengthSq() < 1e-6) off.set(1, 0, 0);
    off.normalize();
    const away = (55 * Math.PI) / 180;
    baseCamPos
      .copy(sDir)
      .multiplyScalar(Math.cos(away))
      .addScaledVector(off, Math.sin(away))
      .normalize()
      .multiplyScalar(camDist);
  }
  // A high orbit's wides look down on the orbit plane from far out: the Sun sits 55° off that
  // view, so they show a lit Earth with its terminator (the night side alone was a black disc).
  if (highOrbit) {
    const c = baseCamPos.clone().normalize();
    const off = orbitNormal.clone().cross(c);
    if (off.lengthSq() < 1e-6) off.set(1, 0, 0);
    off.normalize();
    const away = (55 * Math.PI) / 180;
    sun.position
      .copy(c)
      .multiplyScalar(Math.cos(away))
      .addScaledVector(off, Math.sin(away))
      .normalize()
      .multiplyScalar(100_000);
  }
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: (() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 256;
        const ctx = cv.getContext('2d')!;
        const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, 'rgba(255,255,250,1)');
        g.addColorStop(0.06, 'rgba(255,248,225,1)');
        g.addColorStop(0.14, 'rgba(255,214,150,0.45)');
        g.addColorStop(0.4, 'rgba(255,170,90,0.1)');
        g.addColorStop(1, 'rgba(255,150,80,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      })(),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  const sunDist = starShell * 0.8;
  sunGlow.position.copy(sun.position).normalize().multiplyScalar(sunDist);
  sunGlow.scale.setScalar(sunDist * 0.3);
  scene.add(sunGlow);
  camera.position.copy(baseCamPos);
  const camLookAt = new THREE.Vector3(0, 0, 0);
  camera.lookAt(camLookAt);

  // Active shot index over the coast — SINGLE source (the pose + the debug
  // readout both call it, so they can never drift). Suborbital hops get 2 shots
  // (there's little time); full orbits get the 4-shot establish→track→limb→
  // ground-track sequence.
  const SHOT_NAMES = opts.suborbital
    ? ['ESTABLISH', 'TRACK']
    : highOrbit
      ? ['ESTABLISH', 'TRACK', 'HOMEWARD', 'WIDE']
      : ['ESTABLISH', 'TRACK', 'SUNRISE', 'GROUND-TRACK'];
  const shotIndexAt = (f: number): number =>
    opts.suborbital ? (f < 0.5 ? 0 : 1) : f < 0.28 ? 0 : f < 0.55 ? 1 : f < 0.82 ? 2 : 3;

  type CoastShot = { pos: THREE.Vector3; target: THREE.Vector3 };
  // The high orbit's last shot is a wide, fixed like the establishing one.
  const followShot = (f: number): boolean => {
    const i = shotIndexAt(f);
    return i > 0 && !(highOrbit && i === 3);
  };
  const coastShotPose = (f: number, pos: THREE.Vector3, radial: THREE.Vector3): CoastShot => {
    // In-plane basis around the capsule: tangent (velocity) + side.
    const ahead2 = orbitPointAt(
      opts.suborbital ? Math.min(1, f + 0.02) : (f * renderedLoops + 0.02) % 1,
    );
    const tangent = ahead2.clone().sub(pos).normalize();
    const side = tangent.clone().cross(radial).normalize();
    const shot = shotIndexAt(f);
    if (highOrbit) {
      if (shot === 1)
        return homewardPose(
          pos,
          { radial: 3000, side: 1500, tangent: -1500 },
          radial,
          side,
          tangent,
        );
      if (shot === 2)
        return homewardPose(
          pos,
          { radial: 1600, side: -3600, tangent: 900 },
          radial,
          side,
          tangent,
        );
      return shot === 3 ? widePose(0.7, 2.2) : widePose(0.45, 0);
    }
    switch (shot) {
      case 1: // TRACK — trail behind + above the capsule
        return {
          pos: pos
            .clone()
            .addScaledVector(tangent, -3400)
            .addScaledVector(radial, 1700)
            .addScaledVector(side, 700),
          target: pos.clone().addScaledVector(tangent, 600),
        };
      case 2: // SUNRISE — trailing the craft just above it, looking ahead along the horizon
        return {
          pos: pos
            .clone()
            .addScaledVector(tangent, -2600)
            .addScaledVector(radial, SUNRISE_RISE_KM)
            .addScaledVector(side, 520),
          target: pos.clone().addScaledVector(tangent, 6000).addScaledVector(radial, -1500),
        };
      case 3: // GROUND-TRACK — high over the sub-satellite point, looking down
        return {
          pos: radial
            .clone()
            .multiplyScalar(rOrbit + 8500)
            .addScaledVector(tangent, -2600),
          target: radial.clone().multiplyScalar(R_EARTH_KM + 200),
        };
      default: // ESTABLISH — wide, the capsule small against the full Earth
        return { pos: baseCamPos.clone(), target: new THREE.Vector3(0, 0, 0) };
    }
  };

  let earthSpin = 0;
  let lastCamMs: number | null = null;
  let lastCraftPos: THREE.Vector3 | null = null;
  let camDebug: CoastCamDebug | null = null;

  // Glenn's "fireflies": small luminous yellow-green specks drifting slowly past the window, lit as
  // the Sun came up. They travel with the craft, so they sit in its frame: ahead of the window,
  // `fwd` km out along the track, `lat` across and `up` above (as fractions of `fwd`).
  const fireflies = (() => {
    const tex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      if (g) {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,255,235,1)');
        r.addColorStop(0.18, 'rgba(225,250,160,0.9)');
        r.addColorStop(0.5, 'rgba(170,230,90,0.25)');
        r.addColorStop(1, 'rgba(150,220,80,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, 64, 64);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();
    const sets = [
      { n: 900, size: 4 },
      { n: 220, size: 8 },
      { n: 40, size: 15 },
    ].map(({ n, size }) => {
      const local = Array.from({ length: n }, () => ({
        fwd: 20 + Math.random() * 70,
        // Across the whole window (wider than the frame, so they drift in from its edges) and
        // thinning toward the top.
        lat: (Math.random() - 0.5) * 1.8,
        up: -0.3 + Math.pow(Math.random(), 1.6) * 0.95,
        dLat: (Math.random() - 0.5) * 0.12,
        dUp: (Math.random() - 0.5) * 0.06,
      }));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const mat = new THREE.PointsMaterial({
        map: tex,
        color: 0xffffff,
        size,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.visible = false;
      scene.add(pts);
      return { pts, mat, geo, local };
    });
    const place = (
      on: boolean,
      opacity: number,
      t: number,
      pos: THREE.Vector3,
      look: THREE.Vector3,
      up: THREE.Vector3,
    ): void => {
      const across = look.clone().cross(up).normalize();
      for (const st of sets) {
        st.pts.visible = on;
        if (!on) continue;
        st.mat.opacity = opacity;
        const arr = st.geo.attributes.position.array as Float32Array;
        st.local.forEach((l, i) => {
          const p = pos
            .clone()
            .addScaledVector(look, l.fwd)
            .addScaledVector(across, l.fwd * (l.lat + l.dLat * t))
            .addScaledVector(up, l.fwd * (l.up + l.dUp * t));
          arr.set([p.x, p.y, p.z], i * 3);
        });
        st.geo.attributes.position.needsUpdate = true;
      }
    };
    return { place };
  })();
  const glowUniforms = (() => {
    let u: Record<string, THREE.IUniform> | null = null;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (!u && m?.uniforms?.strength && m.uniforms.haze) u = m.uniforms;
    });
    return u as Record<string, THREE.IUniform> | null;
  })();
  const glowBase = glowUniforms
    ? { strength: glowUniforms.strength.value as number, haze: glowUniforms.haze.value as number }
    : null;
  const beatOf = (f: number): CoastBeat | null =>
    (opts.beats ?? []).find((b) => f >= b.fromF && f <= b.toF) ?? null;

  const setState = (s: CoastState): void => {
    // Hybrid rule: the rendered angle sweeps `renderedLoops` loops over the coast;
    // the HUD counter (s.rev / totalRevs) carries the real count separately.
    const swept = s.coastFraction * renderedLoops; // total loops rendered so far
    const u = opts.suborbital ? Math.min(1, s.coastFraction) : swept % 1;
    const pos = orbitPointAt(u);
    capsule.position.copy(pos);
    // Orient heat-shield-down (−local-radial), nose along the velocity.
    const radial = pos.clone().normalize();
    capsule.up.copy(radial);
    const ahead = orbitPointAt((u + 0.01) % 1);
    capsule.lookAt(ahead);

    // Science-Lens force arrows: velocity along the tangent, gravity + the
    // centripetal it supplies both radially inward. Size them to a constant
    // fraction of the camera distance so they read the same on-screen whether
    // the camera is on the wide establishing shot or the close track shot.
    const inward = radial.clone().negate();
    const tangent = ahead.clone().sub(pos).normalize();
    const armLen = camera.position.distanceTo(pos) * 0.13;
    for (const a of [arrWeight, arrVel, arrCentripetal]) {
      a.setLength(armLen, armLen * 0.3, armLen * 0.1);
    }
    arrWeight.position.copy(pos);
    arrWeight.setDirection(inward);
    arrVel.position.copy(pos);
    arrVel.setDirection(tangent);
    // Offset the centripetal arrow slightly downrange so it reads as a distinct
    // vector beside gravity — the lesson being they coincide (gravity IS the
    // centripetal force).
    arrCentripetal.position.copy(pos).addScaledVector(tangent, armLen * 0.5);
    arrCentripetal.setDirection(inward);

    // Earth rotates through the coast (a full mission is many hours → visible spin).
    earthSpin = ((s.metS - (groundBeat?.atMetS ?? 0)) / 86_400) * Math.PI * 2; // one turn per day
    earthQ.setFromAxisAngle(earthAxis, earthSpin);
    if (groundQ) earthQ.multiply(groundQ);
    earth.quaternion.copy(earthQ);

    // Ground-track: drop a point on the surface under the capsule, at intervals.
    if (s.coastFraction - lastTrackFraction > 0.004 && trackCount < RING_STEPS + 3) {
      const sub = radial.clone().multiplyScalar(R_EARTH_KM + 40);
      // Counter-rotate into Earth's spinning frame so the track "sticks".
      sub.applyQuaternion(earthQ.clone().invert());
      trackPositions.set([sub.x, sub.y, sub.z], trackCount * 3);
      trackCount++;
      trackGeo.setDrawRange(0, trackCount);
      trackGeo.attributes.position.needsUpdate = true;
      lastTrackFraction = s.coastFraction;
    }
    track.quaternion.copy(earthQ); // ride the spin so the track stays on the ground

    // Cinematic camera: lerp toward the active shot's pose for smooth crane moves. A beat's view
    // takes the frame over the schedule.
    const beat = beatOf(s.coastFraction);
    const periscope = beat?.view === 'periscope' && beat.ground ? beat.ground : null;
    const windowView = beat?.view === 'window_sunrise' || !!periscope;
    let shot = coastShotPose(s.coastFraction, pos, radial);
    if (periscope) {
      // The pilot's eye at the craft's real height, looking down at the ground he named.
      const eye = radial.clone().multiplyScalar(R_EARTH_KM + periscope.altKm);
      const at = geoDir(periscope.lookLatDeg, periscope.lookLonDeg)
        .applyQuaternion(earthQ)
        .multiplyScalar(R_EARTH_KM);
      shot = { pos: eye, target: at };
    } else if (windowView && !periscope) {
      // The crew's eye at the craft: level on the horizon ahead, the horizon in the lower third.
      const dip = Math.acos(R_EARTH_KM / pos.length());
      const el = -dip + (6 * Math.PI) / 180;
      const look = tangent
        .clone()
        .multiplyScalar(Math.cos(el))
        .addScaledVector(radial, Math.sin(el));
      shot = { pos: pos.clone(), target: pos.clone().addScaledVector(look, 5000) };
    }
    capsule.visible = !windowView;
    wake.visible = !windowView;
    ring.visible = !windowView;
    {
      // Sunlit ice: dark until the Sun clears the horizon, then lit all at once, drifting slowly
      // across the window.
      const on = windowView && beat?.sight === 'fireflies';
      const k = beat
        ? THREE.MathUtils.smoothstep(
            s.coastFraction,
            beat.atF,
            beat.atF + 0.45 * (beat.toF - beat.atF),
          )
        : 0;
      const t = beat ? (s.coastFraction - beat.fromF) / Math.max(1e-6, beat.toF - beat.fromF) : 0;
      const look = shot.target.clone().sub(shot.pos).normalize();
      fireflies.place(on && k > 0, k, t, pos, look, radial);
    }
    // From inside the window the limb is a thin line, not the wide glow the outside shots want.
    if (glowUniforms && glowBase) {
      glowUniforms.strength.value = windowView ? glowBase.strength * 0.4 : glowBase.strength;
      glowUniforms.haze.value = windowView ? glowBase.haze * 0.4 : glowBase.haze;
    }
    // The ease is 0.06 per 60 Hz frame, scaled to the real frame time: a per-frame factor made the
    // camera trail the craft by seconds on a slow device (the craft left the frame in the follow
    // and limb shots).
    const nowMs = performance.now();
    const frames =
      lastCamMs == null ? 1 : Math.min(12, Math.max(0, (nowMs - lastCamMs) / (1000 / 60)));
    lastCamMs = nowMs;
    const kCam = 1 - Math.pow(1 - 0.06, frames);
    // The follow shots (track, limb, ground-track) ride with the craft: the camera is carried by the
    // craft's own motion each frame and only the shot's offset is eased, so a fast pass (perigee of
    // an eccentric orbit, a quick coast) never leaves it behind. The establishing wide stays fixed.
    if ((followShot(s.coastFraction) || windowView) && lastCraftPos) {
      const carry = pos.clone().sub(lastCraftPos);
      camera.position.add(carry);
      camLookAt.add(carry);
    }
    lastCraftPos = pos.clone();
    // The wake: from an eighth of an orbit behind the craft up to it (rebuilt each frame).
    const wakePts = Array.from({ length: WAKE_N }, (_, i) => {
      const w = u - wakeSpan * (1 - i / (WAKE_N - 1));
      return orbitPointAt(opts.suborbital ? Math.max(0, w) : ((w % 1) + 1) % 1);
    });
    wake.geometry.setPositions(wakePts.flatMap((p) => [p.x, p.y, p.z]));
    if (typeof window !== 'undefined') {
      for (const m of lineMats) m.resolution.set(window.innerWidth, window.innerHeight);
    }
    // The window view is the craft's own eye: no ease into it from outside (the camera would fly
    // through the hull), a cut.
    const cut = windowView ? 1 : kCam;
    camera.position.lerp(shot.pos, cut);
    camLookAt.lerp(shot.target, cut);
    // The sunrise is framed on the local horizon: the camera's up eases to the craft's vertical.
    camera.up
      .lerp(windowView || (sunrise && shotIndexAt(s.coastFraction) === 2) ? radial : WORLD_UP, cut)
      .normalize();
    camera.lookAt(camLookAt);

    // The craft marker draws the eye to the craft as the coast opens, then goes for good: it fades
    // out between 12 % and 20 % of the coast, inside the establishing shot, and sooner if the craft
    // is already readable.
    const dCraft = camera.position.distanceTo(pos);
    const frac = craftScreenFraction(craftKm, dCraft, camera.fov);
    const opening = 1 - THREE.MathUtils.smoothstep(s.coastFraction, 0.12, 0.2);
    marker.position.copy(pos);
    marker.scale.setScalar(markerWorldSize(dCraft, camera.fov, 0.07));
    (marker.material as THREE.SpriteMaterial).opacity = 0.9 * markerOpacity(frac) * opening;
    marker.visible = frac < 0.16 && opening > 0 && !windowView;

    // Debug mirror for the DebugPanel + __flyCoastCamDebug hook (dev-only).
    const si = shotIndexAt(s.coastFraction);
    camDebug = {
      shot: windowView ? 'WINDOW' : (SHOT_NAMES[si] ?? String(si)),
      shotIndex: si,
      shotCount: SHOT_NAMES.length,
      fraction: s.coastFraction,
      rev: s.rev,
      suborbital: !!opts.suborbital,
      camPos: [camera.position.x, camera.position.y, camera.position.z],
      lookAt: [camLookAt.x, camLookAt.y, camLookAt.z],
      camDistKm: camera.position.distanceTo(pos),
      craftKm,
      craftFraction: frac,
    };
  };

  const setAspect = (aspect: number): void => {
    camera.aspect = aspect;
    camera.fov = portraitFov(COAST_FOV, aspect);
    camera.updateProjectionMatrix();
  };

  // Free-fall coast: thrust + drag don't apply, but gravity (weight) + velocity
  // do. Centripetal isn't a ForceKey (it's the role gravity plays), so it has
  // its own control the CoastScene wires from the `centripetal` lens layer.
  const setForceVisible = (force: ForceKey, on: boolean): void => {
    if (force === 'weight') arrWeight.visible = on;
    else if (force === 'velocity') arrVel.visible = on;
    // thrust / drag: no-op in free-fall.
  };
  const setCentripetalVisible = (on: boolean): void => {
    arrCentripetal.visible = on;
  };
  const setForcesVisible = (on: boolean): void => {
    arrWeight.visible = on;
    arrVel.visible = on;
    arrCentripetal.visible = on;
  };

  const reset = (): void => {
    trackCount = 0;
    lastTrackFraction = -1;
    trackGeo.setDrawRange(0, 0);
    earth.quaternion.identity();
    track.quaternion.identity();
    capsule.position.copy(orbitPointAt(0));
  };

  const dispose = (): void => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = (m as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) (mat as THREE.Material).dispose();
    });
  };

  return {
    scene,
    camera,
    setState,
    setAspect,
    setForceVisible,
    setForcesVisible,
    setCentripetalVisible,
    getCameraDebug: () => camDebug,
    // The shot schedule + per-frame lerp own the camera; snap is a no-op so a
    // scrub doesn't kick it back to the establishing wide every frame.
    snapCamera: () => {},
    reset,
    dispose,
  };
}

/**
 * The arrival act's scene (RFC-044 step 6): the destination at the centre, at true scale with the
 * path, in planet radii. The approach hyperbola and the first orbit come from the kernel
 * (`transfer/arrival-path`), the shots from `orbital/arrival-director`. The orbit plane is the
 * scene's horizontal plane: the periapsis frame's x is the scene's x, its y the scene's −z.
 *
 * The craft is a marker held at a constant size on screen (a spacecraft is metres across here);
 * during a capture burn an amber plume streams ahead of it, as the engine fires against the motion.
 */
import * as THREE from 'three';
import type { ArrivalPath } from '$lib/physics/transfer/arrival-path';
import { arrivalFrame, type ArrivalShot } from '$lib/orbital/arrival-director';
import { buildAtmosphereGlow } from './atmosphere-glow';
import type { FlightPhaseScene } from './flight-phase-scene';

export interface ArrivalSceneOptions {
  path: ArrivalPath;
  radiusKm: number;
  textureUrl: string;
  /** Atmosphere rim colour (linear RGB), or none for an airless body. */
  rim?: [number, number, number] | null;
  /** The capture burn's span either side of periapsis (s). */
  burnHalfS: number;
  /** A moon trip's host leg: the moon's orbit and the moon where the craft meets it (true-scale
   *  orbit; the moon drawn at a constant size on screen, as the craft is). */
  moon?: { orbitRadiusKm: number; radiusKm: number; textureUrl: string };
}

export interface ArrivalSceneState {
  /** Seconds from periapsis. */
  t: number;
}

export interface ArrivalScene extends FlightPhaseScene<ArrivalSceneState> {
  readonly shot: ArrivalShot;
}

const DASH = 0xa8b6ff;
const ORBIT = 0x5070ff;
const AMBER = 0xf5b44a;
// The camera sits above the orbit plane and off its axis, so the ellipse reads as an ellipse.
const ELEVATION = (24 * Math.PI) / 180;
const AZIMUTH = (-62 * Math.PI) / 180;
/** The wide shots' direction from their target (the act's; the in-orbit tour looks down steeper,
 *  `elevation` in radians, so years of orbits read as orbits, not slivers). */
export function wideDirection(elevation = ELEVATION): THREE.Vector3 {
  return new THREE.Vector3(
    Math.cos(elevation) * Math.sin(AZIMUTH),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(AZIMUTH),
  );
}

function toScene(p: { x: number; y: number }, radiusKm: number): THREE.Vector3 {
  return new THREE.Vector3(p.x / radiusKm, 0, -p.y / radiusKm);
}

/** Times from `t0` to `t1` dense near periapsis: the path bends there in minutes and runs straight
 *  for days elsewhere. */
function sampleTimes(t0: number, t1: number, n: number): number[] {
  const span = Math.max(Math.abs(t0), Math.abs(t1));
  const k = Math.asinh(span / 600);
  const u = (t: number) => Math.asinh(t / 600) / k;
  const inv = (v: number) => 600 * Math.sinh(v * k);
  const a = u(t0);
  const b = u(t1);
  return Array.from({ length: n + 1 }, (_, i) => inv(a + ((b - a) * i) / n));
}

export function line(points: THREE.Vector3[], color: number, dashed: boolean): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = dashed
    ? new THREE.LineDashedMaterial({
        color,
        dashSize: 0.6,
        gapSize: 0.45,
        transparent: true,
        opacity: 0.9,
      })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const l = new THREE.Line(geo, mat);
  if (dashed) l.computeLineDistances();
  return l;
}

/** The body at true scale (radius 1, scene units are its radii), its texture and atmosphere rim,
 *  and the Sun's light; returns the Sun's direction. The arrival act's and the tour's. */
export function addBody(
  scene: THREE.Scene,
  textureUrl: string,
  rim: [number, number, number] | null,
): THREE.Vector3 {
  // Lit from above, between the periapsis side (+x, the close shot's) and the wide shots' camera
  // (−x, +z): both see a lit planet, the burn over the day side.
  const sunDir = new THREE.Vector3(0.35, 0.55, 0.75).normalize();

  scene.add(new THREE.AmbientLight(0xffffff, 0.06));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.copy(sunDir).multiplyScalar(100);
  scene.add(sun);

  const tex = new THREE.TextureLoader().load(textureUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 }),
  );
  scene.add(planet);
  if (rim) {
    scene.add(
      buildAtmosphereGlow({
        radius: 1,
        thickness: 0.025,
        sunDir,
        low: rim,
        strength: 0.8,
        haze: 0.4,
      }),
    );
  }

  return sunDir;
}

/** The craft: a cone at a constant size on screen (the caller scales it). */
export function craftMarker(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1.4, 12),
    new THREE.MeshBasicMaterial({ color: 0xe6e9f2 }),
  );
}

export function createArrivalScene(o: ArrivalSceneOptions): ArrivalScene {
  const { path, radiusKm } = o;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.004, 50000);
  addBody(scene, o.textureUrl, o.rim ?? null);

  // The approach: dashed, from the sphere of influence to periapsis (or the entry interface).
  const tIn = path.kind === 'entry' ? path.tEnd : 0;
  const approach = line(
    sampleTimes(path.tStart, tIn, 600).map((t) => toScene(path.at(t).pos, radiusKm)),
    DASH,
    true,
  );
  scene.add(approach);
  // After periapsis: the first orbit (solid) or the flyby's way out (solid).
  if (path.kind !== 'entry') {
    scene.add(
      line(
        sampleTimes(0, path.tEnd, 900).map((t) => toScene(path.at(t).pos, radiusKm)),
        ORBIT,
        false,
      ),
    );
  }

  let moonMesh: THREE.Mesh | null = null;
  let moonTrueR = 0;
  if (o.moon) {
    const rM = o.moon.orbitRadiusKm / radiusKm;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rM * 0.998, rM * 1.002, 256),
      new THREE.MeshBasicMaterial({
        color: 0xc9d3ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    const mTex = new THREE.TextureLoader().load(o.moon.textureUrl);
    mTex.colorSpace = THREE.SRGBColorSpace;
    moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.MeshStandardMaterial({ map: mTex, roughness: 1 }),
    );
    // Where the host leg ends: the meeting, where the moon is placed to be.
    moonMesh.position.copy(toScene(path.at(path.tEnd).pos, radiusKm));
    moonTrueR = o.moon.radiusKm / radiusKm;
    scene.add(moonMesh);
  }

  const craft = craftMarker();
  scene.add(craft);
  const plume = new THREE.Mesh(
    new THREE.ConeGeometry(0.35, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: AMBER,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  plume.visible = false;
  scene.add(plume);

  const camTarget = new THREE.Vector3();
  let camDistance = 10;
  let snap = true;
  let shot: ArrivalShot = 'wide';
  const up = new THREE.Vector3(0, 1, 0);
  const camDir = new THREE.Vector3(0, 1, 0);

  function setState(s: ArrivalSceneState): void {
    const t = Math.min(path.tEnd, Math.max(path.tStart, s.t));
    const here = toScene(path.at(t).pos, radiusKm);
    const ahead = toScene(path.at(Math.min(path.tEnd, t + 30)).pos, radiusKm);
    const behind = toScene(path.at(Math.max(path.tStart, t - 30)).pos, radiusKm);
    const dir = ahead.sub(behind).normalize();

    const frame = arrivalFrame(path, t, radiusKm);
    shot = frame.shot;
    const target = toScene(
      { x: frame.target.x * radiusKm, y: frame.target.y * radiusKm },
      radiusKm,
    );
    const k = snap ? 1 : 0.06;
    camTarget.lerp(target, k);
    camDistance += (frame.distance - camDistance) * k;
    snap = false;
    // Wide: from a fixed side, so the ellipse reads as one. Close: from above the craft, outward
    // from the planet and a little behind it, so the planet lies below and the burn ahead.
    const wideDir = wideDirection();
    const closeDir = here
      .clone()
      .normalize()
      .multiplyScalar(0.75)
      .addScaledVector(up, 0.45)
      .addScaledVector(dir, -0.5)
      .normalize();
    camDir.lerp(shot === 'close' ? closeDir : wideDir, k).normalize();
    camera.position.copy(camTarget).addScaledVector(camDir, camDistance);
    camera.lookAt(camTarget);

    // A constant size on screen: a fraction of the distance to the camera.
    const size = camera.position.distanceTo(here) * 0.012;
    craft.position.copy(here);
    // Visible from far out, never as large as the host it orbits, never below its true size.
    if (moonMesh)
      moonMesh.scale.setScalar(
        Math.min(0.35, Math.max(moonTrueR, camera.position.distanceTo(moonMesh.position) * 0.006)),
      );
    craft.scale.setScalar(size);
    craft.quaternion.setFromUnitVectors(up, dir);
    const burning = path.dv > 0 && Math.abs(t) <= o.burnHalfS;
    plume.visible = burning;
    if (burning) {
      // The exhaust streams ahead: the engine faces along the motion to slow the craft.
      plume.position.copy(here).addScaledVector(dir, size * 2.2);
      plume.scale.setScalar(size);
      plume.quaternion.setFromUnitVectors(up, dir.clone().negate());
    }
  }

  return {
    scene,
    camera,
    get shot() {
      return shot;
    },
    setState,
    setAspect(aspect: number) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
    setForceVisible() {},
    setForcesVisible() {},
    snapCamera() {
      snap = true;
    },
    reset() {
      snap = true;
    },
    dispose() {
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        // Each material with its map (the body's and the moon's textures).
        for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        }
      });
    },
  };
}

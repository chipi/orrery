/**
 * The in-orbit tour (RFC-044 step 6g, decisions 19, 20): after its arrival act, Juno's, Cassini's
 * or Galileo's film stays in the planet scene, the craft flying its real orbits (JPL Horizons,
 * planet-centred, static/data/fly-tours/<id>.json). The arrival act's planet, light and craft
 * marker; the whole tour faint, the orbit the craft is on bright. The frame follows the craft,
 * close near periapsis and wide near apoapsis, and holds the whole tour at its two ends. Loaded
 * with the tour; the beats keep their pass scenes (fly-moon-pass-view.ts).
 */
import * as THREE from 'three';
import { addBody, craftMarker, line, wideDirection } from './arrival-scene';
import { buildSaturnRings } from './fly-helio-rings';
import { SIM_DAY_EPOCH_MS } from '$lib/physics/util/constants';

export interface TourData {
  t0Utc: string;
  /** The planet's pole in the tour's frame (its equator holds the rings). */
  pole: [number, number, number];
  /** [minutes from t0, x, y, z km, vx, vy, vz km/s] */
  samples: number[][];
}

export interface TourViewOptions {
  data: TourData;
  radiusKm: number;
  textureUrl: string;
  rim?: [number, number, number] | null;
  rings?: boolean;
}

/** Days at each end of the tour over which the frame eases from the whole tour to the craft. */
const ENDS_DAYS = 40;

/** Planet radii, three.js axes (y up = the tour frame's +z). */
const toScene = (x: number, y: number, z: number, R: number) =>
  new THREE.Vector3(x / R, z / R, -y / R);

/** The tour's position at t seconds from t0: cubic Hermite between the samples around it. */
export function tourPosition(s: number[][], t: number): [number, number, number] {
  const m = t / 60;
  let lo = 0;
  let hi = s.length - 1;
  if (m <= s[0][0]) return [s[0][1], s[0][2], s[0][3]];
  if (m >= s[hi][0]) return [s[hi][1], s[hi][2], s[hi][3]];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (s[mid][0] <= m) lo = mid;
    else hi = mid;
  }
  const a = s[lo];
  const b = s[hi];
  const dt = (b[0] - a[0]) * 60;
  const f = (m - a[0]) / (b[0] - a[0]);
  const f2 = f * f;
  const f3 = f2 * f;
  const h00 = 2 * f3 - 3 * f2 + 1;
  const h10 = f3 - 2 * f2 + f;
  const h01 = -2 * f3 + 3 * f2;
  const h11 = f3 - f2;
  return [1, 2, 3].map(
    (k) => h00 * a[k] + h10 * dt * a[k + 3] + h01 * b[k] + h11 * dt * b[k + 3],
  ) as [number, number, number];
}

/** Indices of the samples nearest each periapsis (local minima of the distance). */
export function tourPeriapses(s: number[][]): number[] {
  const r = (i: number) => Math.hypot(s[i][1], s[i][2], s[i][3]);
  const out = [0];
  for (let i = 1; i < s.length - 1; i++) if (r(i) < r(i - 1) && r(i) <= r(i + 1)) out.push(i);
  return out;
}

export function createTourView(o: TourViewOptions) {
  const R = o.radiusKm;
  const s = o.data.samples;
  const t0Day = (Date.parse(o.data.t0Utc) - SIM_DAY_EPOCH_MS) / 86_400_000;
  const tEnd = s[s.length - 1][0] * 60;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.004, 50000);
  addBody(scene, o.textureUrl, o.rim ?? null);
  const pole = new THREE.Vector3(...toScene(...o.data.pole, 1).toArray()).normalize();
  if (o.rings) {
    const rings = buildSaturnRings(1);
    rings.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pole);
    scene.add(rings);
  }

  // The whole tour, faint: each sample and four Hermite points between, so periapses stay curves.
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < s.length - 1; i++)
    for (let k = 0; k < 5; k++) {
      const p = tourPosition(s, (s[i][0] + ((s[i + 1][0] - s[i][0]) * k) / 5) * 60);
      pts.push(toScene(...p, R));
    }
  const whole = line(pts, 0x6e82ff, false);
  (whole.material as THREE.LineBasicMaterial).opacity = 0.22;
  scene.add(whole);
  // The whole tour's box: its centre and the radius that holds it.
  const box = new THREE.Box3().setFromPoints(pts);
  const centre = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2;

  // The orbit the craft is on, bright: rebuilt when it moves to the next.
  const peris = tourPeriapses(s);
  const current = line([new THREE.Vector3(), new THREE.Vector3()], 0x5070ff, false);
  scene.add(current);
  let orbit = -1;
  function showOrbit(k: number) {
    if (k === orbit) return;
    orbit = k;
    const a = s[peris[k]][0] * 60;
    const b = (k + 1 < peris.length ? s[peris[k + 1]][0] : s[s.length - 1][0]) * 60;
    const n = 600;
    current.geometry.setFromPoints(
      Array.from({ length: n + 1 }, (_, i) =>
        toScene(...tourPosition(s, a + ((b - a) * i) / n), R),
      ),
    );
  }

  const craft = craftMarker();
  scene.add(craft);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = wideDirection((60 * Math.PI) / 180);
  let distance = 0;
  const target = new THREE.Vector3();

  return {
    scene,
    camera,
    /** The sim days the tour spans. */
    startDay: t0Day,
    endDay: t0Day + tEnd / 86_400,
    /** The HUD's numbers at the sim day: the orbit the craft is on (1 = the first after the
     *  insertion) of how many, its period (days), altitude (km) and speed (km/s) relative to the
     *  planet, and the days to the next periapsis (null after the last). */
    stateAt(simDay: number) {
      const t = Math.min(tEnd, Math.max(0, (simDay - t0Day) * 86_400));
      const p = tourPosition(s, t);
      const q = tourPosition(s, Math.min(tEnd, t + 60));
      const speed = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 60;
      let k = 0;
      while (k + 1 < peris.length && s[peris[k + 1]][0] * 60 <= t) k++;
      const next = k + 1 < peris.length ? s[peris[k + 1]][0] * 60 : null;
      const end = next ?? s[s.length - 1][0] * 60;
      return {
        orbit: k + 1,
        orbits: peris.length,
        periodDays: (end - s[peris[k]][0] * 60) / 86_400,
        altKm: Math.hypot(...p) - R,
        speedKms: speed,
        toPeriapsisDays: next == null ? null : (next - t) / 86_400,
      };
    },
    /** Draw the tour at the sim day: the craft, its orbit, the frame. */
    render(renderer: THREE.WebGLRenderer, aspect: number, simDay: number) {
      const t = Math.min(tEnd, Math.max(0, (simDay - t0Day) * 86_400));
      const here = toScene(...tourPosition(s, t), R);
      const ahead = toScene(...tourPosition(s, Math.min(tEnd, t + 60)), R);
      let k = 0;
      while (k + 1 < peris.length && s[peris[k + 1]][0] * 60 <= t) k++;
      showOrbit(k);
      // Follow the craft round the planet (the frame holds it with room, never closer than 3.2
      // radii, so the planet is large at periapsis); hold the whole tour for its first and last
      // days, easing between. The distance that fits a radius comes from the view's angle and the
      // screen's shorter side.
      const fit = (r: number) =>
        r / (Math.tan(((camera.fov / 2) * Math.PI) / 180) * Math.min(1, aspect)) / 0.8;
      const days = Math.min(t, tEnd - t) / 86_400;
      const u = Math.min(1, Math.max(0, 1 - days / ENDS_DAYS));
      const w = u * u * (3 - 2 * u);
      const want = fit(Math.max(3.2, here.length())) * (1 - w) + fit(radius) * w;
      distance = distance === 0 ? want : distance + (want - distance) * 0.08;
      target.copy(centre).multiplyScalar(w);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.position.copy(target).addScaledVector(dir, distance);
      camera.lookAt(target);
      craft.position.copy(here);
      craft.scale.setScalar(camera.position.distanceTo(here) * 0.012);
      craft.quaternion.setFromUnitVectors(up, ahead.sub(here).normalize());
      renderer.render(scene, camera);
    },
  };
}

export type TourView = ReturnType<typeof createTourView>;

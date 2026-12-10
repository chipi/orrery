import * as THREE from 'three';
import { SCALE_3D } from '$lib/fly-scene-constants';
import { ionTail, type CometTrack } from '$lib/fly/comet-ion-tail';

/** simDay 0 is 2000-01-01 00:00 UTC (sim-day.ts). */
const JD_AT_SIM_DAY_0 = 2451544.5;

/**
 * A comet a beat shows (Hyakutake for Ulysses' tail crossing): a bright head and its ion tail as
 * the solar wind carries it (comet-ion-tail.ts), drawn as a glowing tube, not a line, so a clean
 * beat frame keeps it. The track loads on first use; hidden otherwise.
 */
export function createCometTail(scene: THREE.Scene) {
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xe8f4ff }),
  );
  head.name = 'comet-head';
  head.visible = false;
  scene.add(head);
  // An ion tail glows blue: a bright core inside a wide soft sheath.
  const glow = (opacity: number) =>
    new THREE.MeshBasicMaterial({
      color: 0x7fb8ff,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  const coreMat = glow(0.7);
  const sheathMat = glow(0.12);
  let tail: THREE.Mesh | null = null;
  let sheath: THREE.Mesh | null = null;
  const tracks = new Map<string, CometTrack | 'loading'>();

  const toScene = (p: readonly [number, number, number]) =>
    new THREE.Vector3(p[0] * SCALE_3D, p[2] * SCALE_3D, p[1] * SCALE_3D);

  function hide(): void {
    head.visible = false;
    if (tail) tail.visible = false;
    if (sheath) sheath.visible = false;
  }

  /** Show comet `id` as it is on `simDay`, or hide it with null. */
  function update(id: string | null, simDay: number): void {
    if (!id) return hide();
    const track = tracks.get(id);
    if (!track) {
      tracks.set(id, 'loading');
      fetch(`/data/fly-trajectories/${id}.json`)
        .then((r) => r.json())
        .then((d: { points: CometTrack }) => tracks.set(id, d.points))
        .catch(() => tracks.delete(id));
      return hide();
    }
    if (track === 'loading') return hide();
    const pts = ionTail(track, simDay + JD_AT_SIM_DAY_0);
    if (pts.length < 3) return hide();
    head.position.copy(toScene(pts[0]!));
    head.visible = true;
    const curve = new THREE.CatmullRomCurve3(pts.map(toScene));
    tail?.geometry.dispose();
    sheath?.geometry.dispose();
    const core = new THREE.TubeGeometry(curve, 96, 0.8, 8, false);
    const wide = new THREE.TubeGeometry(curve, 96, 3.2, 12, false);
    if (!tail || !sheath) {
      tail = new THREE.Mesh(core, coreMat);
      sheath = new THREE.Mesh(wide, sheathMat);
      tail.name = 'comet-tail';
      sheath.name = 'comet-tail-sheath';
      scene.add(tail, sheath);
    } else {
      tail.geometry = core;
      sheath.geometry = wide;
    }
    tail.visible = true;
    sheath.visible = true;
  }

  return { update };
}

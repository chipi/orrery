import * as THREE from 'three';
import { beatSpan, type FlightBeat } from '$lib/fly/flight-beats';
import { impactStates } from '$lib/fly/impact-flashes';

/**
 * The fireballs a beat shows on its planet (Shoemaker-Levy 9 on Jupiter, Galileo's direct view):
 * one per fragment across the beat's span, a bright flash that fades to the dark scar the sites
 * left. Drawn on the hemisphere toward the camera, as the craft saw them; the band's latitude
 * (`IMPACT_LAT_DEG`) is a drawing choice, the sources name only the southern hemisphere.
 */
const IMPACT_LAT_DEG = -45;
/** Longitudes either side of the meridian under the camera that the fragments are spread over. */
const SPREAD_DEG = 55;

export function createImpactFlashes() {
  const group = new THREE.Group();
  group.name = 'impact-flashes';
  const flashMat = () =>
    new THREE.MeshBasicMaterial({
      color: 0xfff1c9,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  const scarMat = () =>
    new THREE.MeshBasicMaterial({
      color: 0x1a1208,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
  const flashes: THREE.Mesh[] = [];
  const scars: THREE.Mesh[] = [];
  const flashGeo = new THREE.SphereGeometry(1, 12, 8);
  const scarGeo = new THREE.CircleGeometry(1, 16);
  let host: THREE.Object3D | null = null;
  const local = new THREE.Vector3();

  function hide(): void {
    group.visible = false;
  }

  /** Show `beat`'s impacts at `metS` on `planet` (its sphere's radius `radius`, local units). */
  function update(
    beat: FlightBeat,
    metS: number,
    planet: THREE.Object3D,
    radius: number,
    camera: THREE.Camera,
  ): void {
    const n = beat.impacts ?? 0;
    if (n <= 0) return hide();
    if (host !== planet) {
      group.removeFromParent();
      planet.add(group);
      host = planet;
    }
    while (flashes.length < n) {
      const f = new THREE.Mesh(flashGeo, flashMat());
      const s = new THREE.Mesh(scarGeo, scarMat());
      flashes.push(f);
      scars.push(s);
      group.add(f, s);
    }
    // The meridian under the camera, in the planet's own frame.
    planet.worldToLocal(local.copy(camera.position));
    const lon0 = Math.atan2(local.x, local.z);
    const lat = (IMPACT_LAT_DEG * Math.PI) / 180;
    const span = beatSpan(beat);
    const states = impactStates(n, span.from, span.to, metS);
    for (let k = 0; k < flashes.length; k++) {
      const st = k < n ? states[k]! : { flash: 0, scar: 0 };
      const lon = lon0 + (((k / Math.max(1, n - 1)) * 2 - 1) * SPREAD_DEG * Math.PI) / 180;
      const dir = new THREE.Vector3(
        Math.cos(lat) * Math.sin(lon),
        Math.sin(lat),
        Math.cos(lat) * Math.cos(lon),
      );
      const f = flashes[k]!;
      f.position.copy(dir).multiplyScalar(radius * 1.02);
      f.scale.setScalar(radius * (0.04 + 0.08 * st.flash));
      (f.material as THREE.MeshBasicMaterial).opacity = st.flash;
      f.visible = st.flash > 0.01;
      const s = scars[k]!;
      s.position.copy(dir).multiplyScalar(radius * 1.003);
      s.lookAt(s.position.clone().multiplyScalar(2));
      s.scale.setScalar(radius * 0.05);
      (s.material as THREE.MeshBasicMaterial).opacity = 0.7 * st.scar;
      s.visible = st.scar > 0.01;
    }
    group.visible = true;
  }

  return { update, hide };
}

import * as THREE from 'three';
import { MOON_FLY_RADIUS_AU } from '$lib/fly-moon-arc';
import { SCALE_3D } from '$lib/fly-scene-constants';
import type { Vec2 } from '$lib/physics/transfer/mission-arc';
import { buildInterplanetarySpacecraft } from '$lib/three/interplanetary-spacecraft-models';
import { buildLanderCruiseCraft } from '$lib/three/lander-cruise-models';
import { fitCraft, flyCruiseCraft, flyCraftSource, preloadFlyCraft } from '$lib/three/fly-craft';
import { addSilhouetteOutline } from '$lib/three/silhouette-outline';
import type { OrbitInsertionEngineKind } from '$lib/physics/transfer/orbit-insertion-burns';
import {
  buildTubeGeometry,
  buildTubeMaterial,
  buildLabelSprite,
  drawLabelTexture,
} from '$lib/three/fly-helio-overlays';

/**
 * `/fly` heliocentric PER-MISSION overlay layer (RFC-036 WS-B — scene-host teardown).
 *
 * The mission-specific overlays that swap/rebuild when the mission changes: the
 * outbound/return trajectory tubes, the recognisable per-mission spacecraft model
 * (`applyMissionSpacecraftModel`), the LAUNCH/ARRIVAL/RETURN anchor rings, the moon
 * orbit ring, and the anchor label sprites (`refreshSpriteTextures`). Extracted
 * verbatim from the `onMount` closure. The refs return on the handle and destructure
 * back into the same names the page's mission-swap `$effect`s + the frame loop use;
 * `scModel` (reassigned on every mission swap, read each frame) is a handle getter.
 * Byte-identical to the inline code.
 */

/** The handle the page holds — the per-mission overlay refs + swap methods. */
export interface HelioMissionOverlays {
  outLine: THREE.Mesh;
  retLine: THREE.Mesh;
  depMarker: THREE.Mesh;
  arrMarker: THREE.Mesh;
  retMarker: THREE.Mesh;
  moonOrbitRing: THREE.Mesh;
  depLabelSprite: THREE.Sprite;
  arrLabelSprite: THREE.Sprite;
  retLabelSprite: THREE.Sprite;
  /** The active per-mission 3D model (null for missions that keep the sprite glyph);
   *  reassigned by applyMissionSpacecraftModel, read each frame. */
  readonly scModel: THREE.Group | null;
  /** Swap the spacecraft glyph for the mission's recognisable 3D model (or null). */
  applyMissionSpacecraftModel: (missionId: string) => void;
  /** Show the orbit-insertion burn (kind null hides it) at the ship, exhausting along
   *  `dir` (the velocity: a capture burn fires retrograde), sized to the ship's scale. */
  updateOiPlume: (
    kind: OrbitInsertionEngineKind | null,
    at: THREE.Vector3,
    dir: THREE.Vector3,
    shipScale: number,
    time: number,
  ) => void;
  /** Redraw the LAUNCH/ARRIVAL/RETURN label textures (ret params only for round-trips). */
  refreshSpriteTextures: (
    depLine1: string,
    depLine2: string,
    depColor: string,
    arrLine1: string,
    arrLine2: string,
    arrColor: string,
    retLine1?: string,
    retLine2?: string,
    retColor?: string,
  ) => void;
}

export interface HelioMissionDeps {
  scene: THREE.Scene;
  /** Initial arc points for the first tube build (rebuilt per-swap by the page $effect). */
  outPts: Vec2[];
  retPts: Vec2[];
}

/** Build the per-mission helio overlay layer, add it to the scene, return the handle. */
export function buildHelioMissionOverlays(deps: HelioMissionDeps): HelioMissionOverlays {
  const { scene } = deps;

  const outLine = new THREE.Mesh(
    buildTubeGeometry(deps.outPts, 0.46),
    buildTubeMaterial(0x4488ff, 0.95, 0.22),
  );
  const retLine = new THREE.Mesh(
    buildTubeGeometry(deps.retPts, 0.4),
    buildTubeMaterial(0x9966ff, 0.9, 0.2),
  );
  scene.add(outLine);
  scene.add(retLine);

  let scModel: THREE.Group | null = null;
  let currentModelId = '';
  function applyMissionSpacecraftModel(missionId: string): void {
    currentModelId = missionId;
    if (scModel) {
      scene.remove(scModel);
      (scModel.userData.dispose as (() => void) | undefined)?.();
      scModel = null;
    }
    // The mission's central model (fly-craft.ts) when it has one, else the older builders.
    const craft = flyCruiseCraft(missionId);
    scModel =
      (craft ? fitCraft(craft, 2) : null) ??
      buildInterplanetarySpacecraft(missionId) ??
      buildLanderCruiseCraft(missionId);
    // A showcase craft loads lazily: swap it in once its family chunk is in.
    if (!craft && flyCraftSource(missionId)) {
      void preloadFlyCraft(missionId).then((ok) => {
        if (ok && currentModelId === missionId) applyMissionSpacecraftModel(missionId);
      });
    }
    if (scModel) {
      scModel.scale.setScalar(1.5);
      scModel.renderOrder = 999;
      scModel.userData.showcase = !!craft;
      // Sized by the body: a long boom (userData.boom, Voyager's 13 m magnetometer) is left out.
      const booms: [THREE.Object3D, THREE.Object3D][] = [];
      scModel.traverse((o) => {
        if (o.userData.boom && o.parent) booms.push([o, o.parent]);
      });
      for (const [b, parent] of booms) parent.remove(b);
      const bodyBox = new THREE.Box3().setFromObject(scModel);
      const dim = bodyBox.getSize(new THREE.Vector3());
      for (const [b, parent] of booms) parent.add(b);
      // Matte in flight: looking back at the Sun, the gold boom's glint read as a second Sun.
      for (const [b] of booms)
        b.traverse((o) => {
          const mesh = o as THREE.Mesh;
          const mtl = mesh.material as THREE.MeshStandardMaterial | undefined;
          if (!mesh.isMesh || !mtl?.isMeshStandardMaterial) return;
          mesh.material = Object.assign(mtl.clone(), { metalness: 0.1, roughness: 0.85 });
        });
      // Centred on the body too: centred on the boom, the craft's marker glow sat mid-boom.
      if (booms.length) {
        const c = bodyBox
          .getCenter(new THREE.Vector3())
          .sub(scModel.position)
          .divideScalar(scModel.scale.x);
        for (const child of scModel.children) child.position.sub(c);
      }
      scModel.userData.unitSize = Math.max(dim.x, dim.y, dim.z) / 1.5;
      // Rim-light injection (#84 / T6) — Fresnel emissive via onBeforeCompile so the
      // model reads as a glowing silhouette; per-part emissive bump preserves colour
      // through ACES + bloom. A showcase craft (the /fleet model) keeps its own colours: the
      // warm rim and doubled emissive turned every one the same beige at flyby size (Giotto's
      // dark solar drum, gold bands and white dish all read tan). A neutral rim did the same in
      // grey: on the flat-shaded facets it lit the whole craft, so Cassini's gold foil read as
      // grey plastic. Its rim takes each part's own colour: gold edges glow gold, dark stays dark.
      const ownColour = !!(craft || scModel.userData.detailed);
      const rim = ownColour
        ? { color: 0xffffff, strength: 0.22, power: 5.0, emissiveGain: 1 }
        : { color: 0xffd9a3, strength: 0.5, power: 3.0, emissiveGain: 2 };
      scModel.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshPhongMaterial;
        if (!mat || mat.userData?.rimPatched) return;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.rimColor = { value: new THREE.Color(rim.color) };
          shader.uniforms.rimStrength = { value: rim.strength };
          shader.uniforms.rimPower = { value: rim.power };
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            `#include <common>
              uniform vec3 rimColor;
              uniform float rimStrength;
              uniform float rimPower;`,
          );
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
              {
                vec3 viewDir = normalize(-vViewPosition);
                vec3 nrm = normalize(normal);
                float rim = 1.0 - max(dot(viewDir, nrm), 0.0);
                rim = pow(rim, rimPower) * rimStrength;
                totalEmissiveRadiance += rimColor * rim${ownColour ? ' * diffuseColor.rgb' : ''};
              }`,
          );
        };
        mat.customProgramCacheKey = () => (ownColour ? 'rim-own' : 'rim-warm');
        mat.emissiveIntensity = Math.min(1.0, (mat.emissiveIntensity ?? 0.4) * rim.emissiveGain);
        mat.userData = { ...(mat.userData ?? {}), rimPatched: true };
        mat.needsUpdate = true;
      });
      // The rim separates the craft from black space; over a lit planet the dark edge does.
      const disposeOutline = addSilhouetteOutline(scModel);
      const disposeModel = scModel.userData.dispose as (() => void) | undefined;
      scModel.userData.dispose = () => {
        disposeOutline();
        disposeModel?.();
      };
      scene.add(scModel);
    }
  }

  // ─── Orbit-insertion burn plume ──────────────────────────────────
  // One group per engine kind; each cone is built to extend along −Y from its nozzle, so
  // aiming −Y at the exhaust direction points the flame.
  // Nozzle-wide at the top (y = 0), flaring to r at the far end. Drawn like the ship glyph
  // (the sprite ignores depth so it reads against the planet), just under the ship.
  const flame = (r: number, h: number, color: number, opacity: number): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(r * 0.45, r, h, 20, 1, true);
    g.translate(0, -h / 2, 0);
    const mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.renderOrder = 998;
    return mesh;
  };
  const plumeOf = (r: number, h: number): THREE.Group => {
    const g = new THREE.Group();
    g.add(flame(r, h, 0xff8a3c, 0.45), flame(r * 0.45, h * 0.6, 0xfff1d6, 0.6));
    return g;
  };
  const oiPlumes: Record<OrbitInsertionEngineKind, THREE.Group> = {
    // About one craft length: a capture burn is a modest engine, not a planet-sized flame.
    main: plumeOf(0.22, 1.5),
    // A solid motor: a fatter, brighter, longer flame.
    solid: plumeOf(0.36, 2.4),
    // Four attitude thrusters around the body: thin jets.
    rcs: (() => {
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const jet = plumeOf(0.05, 0.7);
        jet.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
        g.add(jet);
      }
      return g;
    })(),
  };
  const oiPlume = new THREE.Group();
  for (const p of Object.values(oiPlumes)) oiPlume.add(p);
  oiPlume.visible = false;
  scene.add(oiPlume);
  const DOWN = new THREE.Vector3(0, -1, 0);
  function updateOiPlume(
    kind: OrbitInsertionEngineKind | null,
    at: THREE.Vector3,
    dir: THREE.Vector3,
    shipScale: number,
    time: number,
  ): void {
    oiPlume.visible = kind != null && dir.lengthSq() > 0;
    if (!oiPlume.visible || !kind) return;
    for (const [k, p] of Object.entries(oiPlumes)) p.visible = k === kind;
    const d = dir.clone().normalize();
    oiPlume.quaternion.setFromUnitVectors(DOWN, d);
    const s = shipScale / 1.5;
    // Nozzle at the ship's leading end (the engine faces the direction of travel).
    oiPlume.position.copy(at).addScaledVector(d, 0.45 * s);
    const flicker = 1 + 0.08 * Math.sin(time * 37) + 0.04 * Math.sin(time * 91);
    oiPlume.scale.set(s, s * flicker, s);
  }

  // ─── LAUNCH / ARRIVAL / RETURN anchor rings ──────────────────────
  const depMarker = new THREE.Mesh(
    new THREE.TorusGeometry(12, 0.25, 12, 64),
    new THREE.MeshBasicMaterial({
      color: 0x4b9cd3, // a3-keep: Earth identity colour (launch/return), palette review at the end
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  depMarker.rotation.x = Math.PI / 2;
  scene.add(depMarker);
  const arrMarker = new THREE.Mesh(
    new THREE.TorusGeometry(12, 0.25, 12, 64),
    new THREE.MeshBasicMaterial({
      color: 0xc1440e,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  arrMarker.rotation.x = Math.PI / 2;
  scene.add(arrMarker);
  const retMarker = new THREE.Mesh(
    new THREE.TorusGeometry(12, 0.25, 12, 64),
    new THREE.MeshBasicMaterial({
      color: 0x4b9cd3, // a3-keep: Earth identity colour (launch/return), palette review at the end
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  retMarker.rotation.x = Math.PI / 2;
  retMarker.visible = false;
  scene.add(retMarker);

  const moonOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(MOON_FLY_RADIUS_AU * SCALE_3D, 0.05, 8, 96),
    new THREE.MeshBasicMaterial({
      color: 0xcfcfcf,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  );
  moonOrbitRing.rotation.x = Math.PI / 2;
  moonOrbitRing.visible = false;
  scene.add(moonOrbitRing);

  // ─── Anchor label sprites ────────────────────────────────────────
  const dep = buildLabelSprite();
  const arr = buildLabelSprite();
  const ret = buildLabelSprite();
  const depLabelSprite = dep.sprite;
  const arrLabelSprite = arr.sprite;
  const retLabelSprite = ret.sprite;
  const depCanvas = dep.canvas;
  const arrCanvas = arr.canvas;
  const retCanvas = ret.canvas;
  drawLabelTexture(depCanvas, 'LAUNCH', '—', '#4b9cd3'); // a3-keep: Earth identity colour (launch/return), palette review at the end
  drawLabelTexture(arrCanvas, 'ARRIVAL', '—', '#c1440e');
  drawLabelTexture(retCanvas, 'RETURN', '—', '#4b9cd3'); // a3-keep: Earth identity colour (launch/return), palette review at the end
  (depLabelSprite.material.map as THREE.Texture).needsUpdate = true;
  (arrLabelSprite.material.map as THREE.Texture).needsUpdate = true;
  (retLabelSprite.material.map as THREE.Texture).needsUpdate = true;
  retLabelSprite.visible = false;
  scene.add(depLabelSprite);
  scene.add(arrLabelSprite);
  scene.add(retLabelSprite);

  function refreshSpriteTextures(
    depLine1: string,
    depLine2: string,
    depColor: string,
    arrLine1: string,
    arrLine2: string,
    arrColor: string,
    retLine1?: string,
    retLine2?: string,
    retColor?: string,
  ): void {
    drawLabelTexture(depCanvas, depLine1, depLine2, depColor);
    drawLabelTexture(arrCanvas, arrLine1, arrLine2, arrColor);
    const depTex = (depLabelSprite.material as THREE.SpriteMaterial).map;
    const arrTex = (arrLabelSprite.material as THREE.SpriteMaterial).map;
    if (depTex) depTex.needsUpdate = true;
    if (arrTex) arrTex.needsUpdate = true;
    if (retLine1 != null && retLine2 != null && retColor != null) {
      drawLabelTexture(retCanvas, retLine1, retLine2, retColor);
      const retTex = (retLabelSprite.material as THREE.SpriteMaterial).map;
      if (retTex) retTex.needsUpdate = true;
    }
  }

  return {
    outLine,
    retLine,
    depMarker,
    arrMarker,
    retMarker,
    moonOrbitRing,
    depLabelSprite,
    arrLabelSprite,
    retLabelSprite,
    get scModel() {
      return scModel;
    },
    applyMissionSpacecraftModel,
    updateOiPlume,
    refreshSpriteTextures,
  };
}

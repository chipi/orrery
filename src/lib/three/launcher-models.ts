import * as THREE from 'three';
import { heroGold, heroWhite, heroDark, heroMetal } from './hero-materials';
import type { OrbiterLook } from './showcase/orbiter-stance';
import { getLauncherEngines } from '$lib/physics/propulsion/launcher-engines';
import { SHED_EVENTS } from '$lib/orbital/launch-shed-events';
import {
  agencyPalette,
  ringFrames,
  vStringers,
  raceway,
  sweptFin,
  engineCluster,
  detailBell,
  livery,
  stringerRoughness,
} from './launcher-detail';

/**
 * Per-launcher procedural rocket models for /fly's Scene 0 (RFC-034 §8 S11).
 * Each builder composes Three.js primitives into a recognisable silhouette —
 * Saturn V's tapered stack, Soyuz's four strap-ons, Ariane 5's side boosters —
 * so a launch shows the actual vehicle instead of a generic body, the same
 * treatment `interplanetary-spacecraft-models.ts` gives the spacecraft fleet.
 *
 * Every builder returns the SAME part structure (`LauncherModel`) so the scene's
 * separation choreography (booster drop, fairing clamshell, plume, payload
 * spring) drives any vehicle uniformly. All geometry is scaled to `vehLen`.
 */

export interface LauncherModel {
  /** Whole rocket, added to the scene's vehicle group. */
  root: THREE.Group;
  /** First stage (+ strap-ons + interstage) — detaches and tumbles at staging. */
  booster: THREE.Group;
  /** The mesh the exhaust plume attaches to while the booster fires. */
  boosterPlumeAnchor: THREE.Object3D;
  /** Upper stage — continues after staging, drifts back at payload separation. */
  upperStage: THREE.Group;
  /** The mesh the plume attaches to while the upper stage fires. */
  upperPlumeAnchor: THREE.Object3D;
  /** On a vehicle with a `midStage`, the LAST stage's own mesh: the upper anchor sits in the
   *  mid stage and drops with it, so the third-stage burn and the injection burn (Saturn V's
   *  S-IVB, Proton's Blok D) fire from here. Undefined when the upper anchor is the last stage. */
  finalPlumeAnchor?: THREE.Object3D;
  /** The payload rides inside a closed bay (the Shuttle's), not on top under a fairing: it
   *  stays hidden there until it is deployed, then leaves along `deployDir` from `center`
   *  (both in the vehicle frame) instead of springing off the nose. */
  payloadBay?: { center: [number, number, number]; deployDir: [number, number, number] };
  /** Fairing clamshell halves (−X / +X) that split at jettison. */
  fairingL: THREE.Mesh;
  fairingR: THREE.Mesh;
  fairingGroup: THREE.Group;
  /** Base Y positions (scene units) before separation offsets are applied. */
  upperStageBaseY: number;
  fairingBaseY: number;
  payloadMountY: number;
  /** Strap-on boosters that jettison SEPARATELY (before core staging) — e.g.
   *  Atlas V's variable AJ-60A count. Undefined when the vehicle has none or
   *  models them as part of the core `booster` group (Soyuz / Ariane / H-IIA). */
  strapOns?: THREE.Group;
  /** Each strap-on falls away on its own, tumbling outward from the core (Energia's Block A pairs,
   *  which parted on each flank), not the whole set as one body. */
  strapOnsFallApart?: boolean;
  /** Where the core and the upper stage part (vehicle frame), when that is not on the axis at the
   *  upper stage's base: the struts between Energia's core and the orbiter on its side. */
  stageSepAt?: [number, number, number];
  /** Merge the static parts of each moving part into a few meshes, once the scene has measured
   *  them (closeAxisGaps and the scene's stage-top read the parts one by one). */
  settle?: () => void;
  /** Intermediate serial stage that jettisons at the SECOND core staging — the
   *  stage BETWEEN `booster` (first stage) and `upperStage` (final stage), e.g.
   *  Saturn V's S-II sitting between the S-IC and the S-IVB. Undefined for
   *  2-stage vehicles. Any 3+ serial-stage builder can populate it and the scene
   *  drops it on the second core staging event, matching the physics. */
  midStage?: THREE.Group;
  /** A fourth serial stage's predecessor on a four-stage stack (Proton-M's third stage under
   *  Briz-M): it drops at the THIRD core staging, while `upperStage` completes the orbit and
   *  makes the departure burn. */
  lastCoreStage?: THREE.Group;
  /** The fourth stage's own mesh (Briz-M): its orbit-completing and departure burns fire here. */
  injectionPlumeAnchor?: THREE.Object3D;
  /** Parts lost in flight (launch-shed-events.ts): hidden from `atS`, with what shows under
   *  them and the pieces that fly off. */
  shed?: { part: THREE.Object3D; atS: number; debris?: THREE.Group }[];
}

interface Palette {
  body: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  eng: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
}

function palette(bodyColor = 0xeef2f7, accentColor = 0xd8dde3): Palette {
  return {
    body: new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.18 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55, metalness: 0.35 }),
    eng: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.7 }),
    accent: new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5, metalness: 0.2 }),
  };
}

/** A downward-firing engine bell. */
function nozzle(r: number, len: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 14, 1, true), mat);
  m.rotation.x = Math.PI;
  return m;
}

/** A downward-firing engine bell placed at body-axis height `y`. */
function bell(r: number, len: number, mat: THREE.Material, y: number): THREE.Mesh {
  const m = nozzle(r, len, mat);
  m.position.y = y;
  m.userData.engine = true;
  return m;
}

/** A clamshell fairing half (cone sector), positioned at `baseY`. */
function fairingHalf(
  rBody: number,
  vehLen: number,
  thetaStart: number,
  mat: THREE.Material,
): THREE.Mesh {
  // Rounded ogive (payload bay + curved nose), not a sharp cone — the real
  // silhouette. Centered like the old ConeGeometry (base low, tip high) so
  // every caller's `position.y` still lands correctly.
  const fR = rBody * 1.04;
  const fH = vehLen * 0.17;
  const y0 = -fH / 2;
  const pts: THREE.Vector2[] = [new THREE.Vector2(fR, y0), new THREE.Vector2(fR, y0 + fH * 0.38)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    pts.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        y0 + fH * (0.38 + 0.62 * t),
      ),
    );
  }
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 28, thetaStart, Math.PI), mat);
}

/**
 * Generic stylised booster — a Falcon-9-like slender two-stage body. The
 * fallback for launchers without a dedicated builder, and the base other
 * builders start from.
 */
function buildGeneric(vehLen: number, boosterCount = 0): LauncherModel {
  const p = palette();
  const rBody = vehLen * 0.05;
  const root = new THREE.Group();

  // ── Booster (first stage): body + octaweb + 9 engines + legs + grid fins.
  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(
    new THREE.CylinderGeometry(rBody, rBody, vehLen * 0.55, 40),
    p.body,
  );
  stage1.position.y = vehLen * 0.305;
  booster.add(stage1);

  const octaweb = new THREE.Mesh(
    new THREE.CylinderGeometry(rBody, rBody * 0.94, vehLen * 0.03, 40),
    p.dark,
  );
  octaweb.position.y = vehLen * 0.02;
  booster.add(octaweb);
  const merlinGeo = new THREE.ConeGeometry(rBody * 0.22, vehLen * 0.04, 12, 1, true);
  const mkEng = (x: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(merlinGeo, p.eng);
    m.position.set(x, -vehLen * 0.008, z);
    m.rotation.x = Math.PI;
    return m;
  };
  booster.add(mkEng(0, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    booster.add(mkEng(Math.cos(a) * rBody * 0.55, Math.sin(a) * rBody * 0.55));
  }

  const legGeo = new THREE.BoxGeometry(rBody * 0.14, vehLen * 0.2, rBody * 0.08);
  const finGeo = new THREE.BoxGeometry(rBody * 0.5, vehLen * 0.02, rBody * 0.14);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, p.dark);
    leg.position.set(Math.cos(a) * rBody * 1.02, vehLen * 0.11, Math.sin(a) * rBody * 1.02);
    booster.add(leg);
    const af = a + Math.PI / 4;
    const fin = new THREE.Mesh(finGeo, p.dark);
    fin.position.set(Math.cos(af) * rBody * 1.15, vehLen * 0.5, Math.sin(af) * rBody * 1.15);
    fin.rotation.y = -af;
    booster.add(fin);
  }
  const interstage = new THREE.Mesh(
    new THREE.CylinderGeometry(rBody, rBody, vehLen * 0.045, 40),
    p.dark,
  );
  interstage.position.y = vehLen * 0.6;
  booster.add(interstage);
  root.add(booster);

  // ── Strap-on boosters (e.g. Atlas V's 0–5 AJ-60A solids). Built in their OWN
  //    group so the scene jettisons them at strap-on burnout, before core
  //    staging. Clustered around the core base, ~2/3 the core height.
  let strapOnGroup: THREE.Group | undefined;
  if (boosterCount > 0) {
    strapOnGroup = new THREE.Group();
    strapOns(strapOnGroup, boosterCount, rBody, vehLen * 0.42, vehLen, p.accent, p.eng);
    root.add(strapOnGroup);
  }

  // ── Upper stage: body + vacuum bell.
  const upperStageBaseY = vehLen * 0.735;
  const upperStage = new THREE.Group();
  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(rBody, rBody, vehLen * 0.22, 40),
    p.body,
  );
  stage2.position.y = upperStageBaseY;
  const s2nozzle = nozzle(rBody * 0.55, vehLen * 0.06, p.eng);
  s2nozzle.position.y = vehLen * 0.6;
  upperStage.add(stage2, s2nozzle);
  root.add(upperStage);

  // ── Fairing clamshell.
  const fairingBaseY = vehLen * 0.93;
  const fairingL = fairingHalf(rBody, vehLen, Math.PI / 2, p.body);
  const fairingR = fairingHalf(rBody, vehLen, -Math.PI / 2, p.body);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: stage2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.85,
    strapOns: strapOnGroup,
  };
}

/**
 * Saturn V — the unmistakable tapering three-stage stack: a very wide S-IC with
 * five F-1 bells, a narrower S-II, a slim S-IVB, capped by the Apollo CSM and
 * the spindly launch-escape tower.
 */
function buildSaturnV(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('saturn-v')!;
  const pal = agencyPalette('NASA');
  const r = vehLen * 0.05; // Saturn V is stubby (~11:1) but not this fat
  const root = new THREE.Group();

  // S-IC body wears the NASA livery (roll pattern + USA + flag); a ribbed
  // roughness map + ring frames + a systems tunnel give the tank real skin.
  const livMat = new THREE.MeshStandardMaterial({
    map: livery({
      rollPattern: true,
      wordmark: { text: 'U S A', color: '#14161b', size: 0.11, y: 0.7 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.15,
    roughnessMap: stringerRoughness(80),
  });

  // ── S-IC (Stage 1) → booster ──────────────────────────────────────────────
  const booster = new THREE.Group();
  const sic = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.42, 64), livMat);
  sic.position.y = vehLen * 0.23;
  booster.add(sic);
  booster.add(ringFrames(r, vehLen * 0.04, vehLen * 0.43, 12, pal.frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.42, pal.dark));
  const boat = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, vehLen * 0.05, 64), pal.frame);
  boat.position.y = vehLen * 0.02;
  booster.add(boat);
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r,
      vehLen * 0.08,
      0,
      pal.frame,
      pal.eng,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    booster.add(sweptFin(r * 1.02, vehLen * 0.12, vehLen * 0.11, r * 0.7, a, pal.dark));
  }
  root.add(booster);

  // ── S-II (Stage 2) → midStage (jettisons at the SECOND core staging) ───────
  const midStage = new THREE.Group();
  const inter = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.99, r, vehLen * 0.055, 64),
    pal.dark,
  );
  inter.position.y = vehLen * 0.462;
  midStage.add(inter);
  midStage.add(vStringers(r * 0.99, vehLen * 0.438, vehLen * 0.488, 28, pal.frame));
  const sii = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.99, r * 0.99, vehLen * 0.22, 64),
    pal.body,
  );
  sii.position.y = vehLen * 0.6;
  midStage.add(sii);
  midStage.add(ringFrames(r * 0.99, vehLen * 0.5, vehLen * 0.7, 7, pal.frame));
  midStage.add(raceway(r * 0.99, vehLen * 0.5, vehLen * 0.7, pal.dark));
  midStage.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r * 0.9,
      vehLen * 0.05,
      vehLen * 0.487,
      pal.frame,
      pal.eng,
    ),
  );
  root.add(midStage);

  // ── S-IVB (Stage 3) → upperStage ──────────────────────────────────────────
  const upperStage = new THREE.Group();
  const s4t = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.6, r * 0.99, vehLen * 0.06, 64),
    pal.body,
  );
  s4t.position.y = vehLen * 0.745;
  const s4b = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.6, r * 0.6, vehLen * 0.14, 64),
    pal.body,
  );
  s4b.position.y = vehLen * 0.85;
  const foilBand = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.61, r * 0.61, vehLen * 0.03, 48),
    heroGold(0xcaa658),
  );
  foilBand.position.y = vehLen * 0.79;
  upperStage.add(s4t, s4b, foilBand);
  upperStage.add(
    engineCluster(
      spec.stages[2].arrangement,
      spec.stages[2].mainNozzles,
      r * 0.6,
      vehLen * 0.05,
      vehLen * 0.775,
      pal.frame,
      pal.eng,
    ),
  );
  root.add(upperStage);

  // ── Apollo stack as the "fairing": SLA shells + CSM + BPC + LES tower ──────
  const fairingBaseY = vehLen * 0.9;
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.6, vehLen * 0.09, 24, 1, true, theta, Math.PI),
      pal.body,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const sm = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.32, r * 0.32, vehLen * 0.05, 40),
    pal.frame,
  );
  sm.position.y = vehLen * 0.99;
  const cm = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.15, r * 0.32, vehLen * 0.05, 40),
    pal.body,
  );
  cm.position.y = vehLen * 1.035;
  const bpc = new THREE.Mesh(
    new THREE.ConeGeometry(r * 0.15, vehLen * 0.06, 32),
    heroWhite(0xdfe2e6),
  );
  bpc.position.y = vehLen * 1.08;
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.028, r * 0.028, vehLen * 0.1, 10),
    pal.dark,
  );
  tower.position.y = vehLen * 1.15;
  const esc = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.08, r * 0.1, vehLen * 0.055, 20),
    heroDark(0x2a2622),
  );
  esc.position.y = vehLen * 1.21;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, sm, cm, bpc, tower, esc);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: sic,
    upperStage,
    upperPlumeAnchor: sii,
    finalPlumeAnchor: s4t,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: vehLen * 0.6,
    fairingBaseY,
    payloadMountY: vehLen * 0.9,
    midStage,
  };
}

/**
 * Saturn V SA-513, Skylab 1 (14 May 1973): the S-IC and S-II of a Saturn V with no third stage and
 * no Apollo; in their place the Orbital Workshop (built from an S-IVB, 6.6 m across, 14.7 m long)
 * and the instrument unit, under a payload shroud 6.6 m across and 17.1 m long over the airlock,
 * docking adapter and telescope mount (NASA EP-107; MSFC SA-513 flight evaluation report: the
 * shroud "nominally 25,640 lbm", jettisoned at 920 s). The shroud's nose shape is an ESTIMATE.
 */
function buildSaturnVSkylab(vehLen: number): LauncherModel {
  const v = buildSaturnV(vehLen);
  const r = vehLen * 0.05;
  const pal = agencyPalette('NASA');
  // the S-II is the last stage: its group moves from midStage to upperStage
  v.root.remove(v.upperStage, v.fairingGroup);
  const upperStage = v.midStage!;
  const ows0 = vehLen * 0.71;
  const owsH = (14.7 / 110.6) * vehLen;
  const ows = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.6, r * 0.99, vehLen * 0.012, 64),
    pal.body,
  );
  ows.position.y = ows0 + vehLen * 0.006;
  // the white micrometeoroid shield round the workshop, torn off at 63 s; under it the bare tank
  // wall, gold-coloured in the Skylab 2 crew's fly-around photos (NASA sl2-04-248)
  const shieldR = r * 0.615;
  const owsBody = new THREE.Mesh(
    new THREE.CylinderGeometry(shieldR, shieldR, owsH, 64),
    heroWhite(0xe4e6e8),
  );
  owsBody.name = 'ows-shield';
  owsBody.position.y = ows0 + vehLen * 0.012 + owsH / 2;
  const owsBare = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.6, r * 0.6, owsH, 64),
    new THREE.MeshStandardMaterial({ color: 0xc9a24e, roughness: 0.35, metalness: 0.6 }),
  );
  owsBare.position.y = owsBody.position.y;
  // the shield's pieces (ESTIMATE: four panels; the board found it broke up, not how)
  const debris = new THREE.Group();
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0xe4e6e8,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2 + 0.2;
    const geo = new THREE.CylinderGeometry(shieldR, shieldR, owsH * 0.45, 12, 1, true, a0, 1.2);
    const mid = a0 + 0.6;
    const cx = Math.sin(mid) * shieldR;
    const cz = Math.cos(mid) * shieldR;
    geo.translate(-cx, 0, -cz);
    const p = new THREE.Mesh(geo, panelMat);
    p.position.set(cx, owsBody.position.y + (i % 2 ? 0.22 : -0.2) * owsH, cz);
    p.userData.base = p.position.clone();
    debris.add(p);
  }
  debris.visible = false;
  const iuY = ows0 + vehLen * 0.012 + owsH;
  const iu = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.6, r * 0.6, (0.9 / 110.6) * vehLen, 64),
    pal.dark,
  );
  iu.position.y = iuY + (0.45 / 110.6) * vehLen;

  // the payload shroud: a cylinder, then its nose (ESTIMATE: 8 m straight, 9.1 m taper)
  const fairingBaseY = iuY + (0.9 / 110.6) * vehLen;
  const cylH = (8 / 110.6) * vehLen;
  const noseH = (9.1 / 110.6) * vehLen;
  const half = (theta: number): THREE.Group => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.6, r * 0.6, cylH, 32, 1, true, theta, Math.PI),
      heroWhite(0xe8eaec),
    );
    c.position.y = cylH / 2;
    const n = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.08, r * 0.6, noseH, 32, 1, true, theta, Math.PI),
      heroWhite(0xe8eaec),
    );
    n.position.y = cylH + noseH / 2;
    g.add(c, n);
    // the scene moves each half from the shroud's base (ascent-scene.ts)
    g.position.y = fairingBaseY;
    return g;
  };
  const fairingL = half(Math.PI / 2);
  const fairingR = half(-Math.PI / 2);
  // the workshop is the payload: it leaves the S-II with the shroud still round its forward end
  const fairingGroup = new THREE.Group();
  fairingGroup.add(ows, owsBare, owsBody, debris, iu, fairingL, fairingR);
  v.root.add(fairingGroup);
  return {
    root: v.root,
    booster: v.booster,
    boosterPlumeAnchor: v.boosterPlumeAnchor,
    upperStage,
    upperPlumeAnchor: v.upperPlumeAnchor,
    fairingL: fairingL as unknown as THREE.Mesh,
    fairingR: fairingR as unknown as THREE.Mesh,
    fairingGroup,
    upperStageBaseY: v.upperStageBaseY,
    fairingBaseY,
    payloadMountY: fairingBaseY,
    shed: [{ part: owsBody, atS: SHED_EVENTS['saturn-v-skylab'][0].t, debris }],
  };
}

/**
 * Saturn IB — the Apollo LEO workhorse (Apollo 7, Skylab ferries, ASTP). A
 * two-stage stack: the clustered S-IB first stage (eight H-1 engines in an
 * octagon, its tanks built from Redstone/Jupiter bodies giving a banded look)
 * and the same S-IVB as Saturn V's third stage, capped by the Apollo CSM.
 */
function buildSaturnIB(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('saturn-ib')!;
  const pal = agencyPalette('NASA');
  const r = vehLen * 0.05;
  const root = new THREE.Group();
  const livMat = new THREE.MeshStandardMaterial({
    map: livery({
      rollPattern: true,
      wordmark: { text: 'U S A', color: '#14161b', size: 0.08, y: 0.66 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.15,
    roughnessMap: stringerRoughness(70),
  });

  // ── S-IB first stage: clustered-tank body + 8 H-1 in an octagon.
  const booster = new THREE.Group();
  const sib = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.44, 56), livMat);
  sib.position.y = vehLen * 0.24;
  booster.add(sib);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.45, 9, pal.frame)); // banded cluster tanks
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.44, pal.dark));
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.05, vehLen * 0.05, 56),
    pal.dark,
  );
  skirt.position.y = vehLen * 0.03;
  booster.add(skirt);
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r,
      vehLen * 0.06,
      0,
      pal.frame,
      pal.eng,
    ),
  );
  // 8 aft fins.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    booster.add(sweptFin(r * 1.02, vehLen * 0.08, vehLen * 0.07, r * 0.5, a, pal.dark));
  }
  const interstage = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.86, r, vehLen * 0.05, 56),
    pal.dark,
  );
  interstage.position.y = vehLen * 0.485;
  booster.add(interstage);
  root.add(booster);

  // ── S-IVB upper stage + single J-2.
  const upperStageBaseY = vehLen * 0.63;
  const upperStage = new THREE.Group();
  const s4b = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.86, r * 0.86, vehLen * 0.24, 56),
    pal.body,
  );
  s4b.position.y = upperStageBaseY;
  upperStage.add(s4b);
  upperStage.add(ringFrames(r * 0.86, vehLen * 0.52, vehLen * 0.74, 5, pal.frame));
  const foilBand = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.87, r * 0.87, vehLen * 0.03, 48),
    heroGold(0xcaa658),
  );
  foilBand.position.y = vehLen * 0.53;
  upperStage.add(foilBand);
  upperStage.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r * 0.86,
      vehLen * 0.055,
      vehLen * 0.51,
      pal.frame,
      pal.eng,
    ),
  );
  root.add(upperStage);

  // ── Apollo CSM + LES as the "fairing".
  const fairingBaseY = vehLen * 0.78;
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.86, vehLen * 0.09, 24, 1, true, theta, Math.PI),
      pal.body,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const sm = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.42, r * 0.42, vehLen * 0.06, 40),
    pal.frame,
  );
  sm.position.y = vehLen * 0.87;
  const cm = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.2, r * 0.42, vehLen * 0.05, 40),
    pal.body,
  );
  cm.position.y = vehLen * 0.925;
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.03, r * 0.03, vehLen * 0.1, 10),
    pal.dark,
  );
  tower.position.y = vehLen * 1.0;
  const esc = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.09, r * 0.11, vehLen * 0.05, 20),
    heroDark(0x2a2622),
  );
  esc.position.y = vehLen * 1.06;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, sm, cm, tower, esc);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: sib,
    upperStage,
    upperPlumeAnchor: s4b,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.78,
  };
}

/** Add `n` tapered conical strap-on boosters around a core, into `booster`. */
function strapOns(
  booster: THREE.Group,
  n: number,
  coreR: number,
  len: number,
  vehLen: number,
  mat: THREE.Material,
  engMat: THREE.Material,
): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const gr = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(coreR * 0.32, coreR * 0.5, len, 20),
      mat,
    );
    body.position.y = len / 2;
    // tapered nose cone
    const nose = new THREE.Mesh(new THREE.ConeGeometry(coreR * 0.32, len * 0.35, 20), mat);
    nose.position.y = len + len * 0.17;
    gr.add(body, nose, nozzle(coreR * 0.22, vehLen * 0.04, engMat));
    gr.position.set(Math.cos(a) * coreR * 1.25, 0, Math.sin(a) * coreR * 1.25);
    booster.add(gr);
  }
}

/**
 * Soyuz / R-7 (vostok-k) — the iconic "Korolev cross": a central core with a
 * tapered nose, wrapped by four tapered conical strap-on boosters.
 *
 * 'molniya' is the four-stage Molniya-M (Luna 9 / Luna 10) at its real 43.4 m and 2.95 m
 * core: Blok I on its lattice, then the Blok L escape stage and the probe under a cylinder-
 * and-cone shroud. Blok I drops at SECO; Blok L rides into the parking orbit and makes the
 * trans-lunar burn. Proportions from the Molniya-M and Soyuz-U figures (core 27.1 m,
 * strap-ons 19.6 m, Blok I 6.7 m × 2.66 m); shroud shape from memory, not verified.
 *
 * 'fregat' is Soyuz-FG / Fregat (Mars Express): the same R-7 and Blok I, then the squat
 * 3.35 m Fregat and the probe under a wider shroud on a boat-tail. Its 46 m height is summed
 * from the stage lengths with the shroud length estimated, not a published figure.
 *
 * 'sputnik' is the two-stage 8K71PS (Sputnik 1, 29.2 m): no third stage, the core flies to
 * orbit and the satellite rides under the core's nose cone.
 */
function buildSoyuz(
  vehLen: number,
  variant: 'soyuz' | 'vostok' | 'molniya' | 'fregat' | 'sputnik' | 'soyuz2' = 'soyuz',
): LauncherModel {
  const molniya = variant !== 'soyuz' && variant !== 'vostok';
  const heightM =
    variant === 'soyuz2' ? 46.3 : variant === 'fregat' ? 46 : variant === 'sputnik' ? 29.2 : 43.4;
  // Roscosmos grey-white R-7 livery + Russian flag. Vostok-K and Voskhod (1961-66) flew bare
  // light grey, with no flag: the Russian tricolour on them was 30 years early.
  const vostok = variant === 'vostok';
  const base = vostok ? 0xb9bec0 : 0xdfe4ea;
  const body = new THREE.MeshStandardMaterial({
    map: livery(vostok ? { base: '#b9bec0' } : { base: '#dfe4ea', flag: 'rus' }),
    roughness: 0.52,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const plain = heroWhite(base);
  const frame = heroMetal(0xaab0b8, 0.3);
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = molniya ? vehLen * (1.475 / heightM) : vehLen * 0.05;
  // The core's top: 26.9 m up on the three-stage R-7s; the 8K71PS core runs to its nose.
  const coreTop = !molniya ? 0.53 : variant === 'sputnik' ? 0.86 : 26.9 / heightM;
  const root = new THREE.Group();

  // RD-108 core: 4 main chambers (quad) + 4 verniers at the base.
  const rd = (
    g: THREE.Group,
    stageR: number,
    bellR: number,
    mains: number,
    verniers: number,
  ): void => {
    const hs = new THREE.Mesh(
      new THREE.CylinderGeometry(stageR * 0.98, stageR * 0.9, vehLen * 0.01, 24),
      heroDark(0x24262b),
    );
    g.add(hs);
    for (let i = 0; i < mains; i++) {
      const a = (i / mains) * Math.PI * 2 + Math.PI / 4;
      const e = detailBell(bellR, vehLen * 0.05, frame, eng);
      e.position.set(Math.cos(a) * stageR * 0.5, 0, Math.sin(a) * stageR * 0.5);
      g.add(e);
    }
    for (let i = 0; i < verniers; i++) {
      const a = (i / verniers) * Math.PI * 2;
      const v = nozzle(bellR * 0.34, vehLen * 0.03, eng);
      v.position.set(Math.cos(a) * stageR * 0.85, vehLen * 0.005, Math.sin(a) * stageR * 0.85);
      g.add(v);
    }
  };

  const booster = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, vehLen * (coreTop - 0.03), 48),
    body,
  );
  core.position.y = vehLen * (0.03 + (coreTop - 0.03) / 2);
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * (coreTop - 0.03), 5, frame));
  const coreEng = new THREE.Group();
  coreEng.position.y = vehLen * 0.03;
  rd(coreEng, r, r * 0.2, 4, 4); // RD-108
  booster.add(coreEng);
  root.add(booster);

  // The four R-7 strap-ons (Blok B–D): tapered cones, each an RD-107 = 4 mains +
  // 2 verniers. Jettison at the "Korolev cross" (~118 s), before core burnout.
  const strapOnGroup = new THREE.Group();
  const soLen = molniya ? vehLen * (13.45 / heightM) : vehLen * 0.36;
  // At true scale (molniya) the strap-on base is 2.68 m against the 2.95 m core.
  const sk = molniya ? 1.6 : 1;
  const off = r * (molniya ? 1.85 : 1.28);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const gr = new THREE.Group();
    const sb = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.42 * sk, r * 0.56 * sk, soLen, 32),
      plain,
    );
    sb.position.y = soLen / 2;
    const sn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42 * sk, soLen * 0.42, 32), plain);
    sn.position.y = soLen + soLen * 0.2;
    gr.add(sb, sn);
    const se = new THREE.Group();
    rd(se, r * 0.56 * sk, r * 0.15 * sk, 4, 2); // RD-107
    gr.add(se);
    gr.position.set(Math.cos(a) * off, 0, Math.sin(a) * off);
    strapOnGroup.add(gr);
  }
  root.add(strapOnGroup);

  if (variant === 'sputnik')
    return buildSputnikTop(vehLen, r, coreTop, root, booster, core, strapOnGroup, plain);
  if (molniya)
    return buildMolniyaUpper(vehLen, r, root, booster, core, strapOnGroup, rd, {
      plain,
      frame,
      eng,
      heightM,
      coreTop,
      upper: variant === 'fregat' || variant === 'soyuz2' ? 'fregat' : 'blok-l',
      st: variant === 'soyuz2',
    });

  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, vehLen * 0.2, 48), plain);
  s2.position.y = vehLen * 0.64;
  upperStage.add(s2);
  // Blok-I engine: RD-0110/0107 = 4 main chambers + 4 verniers (soyuz/voskhod);
  // vostok-k's RD-0109 is single, but the shared quad reads correct for the pair.
  const upperEng = new THREE.Group();
  upperEng.position.y = vehLen * 0.54;
  rd(upperEng, r * 0.9, r * 0.16, 4, 4);
  upperStage.add(upperEng);
  root.add(upperStage);

  // Payload shroud — the crewed sphere (Vostok/Voskhod) + Soyuz payloads fly
  // under a rounded ogive shroud, not a pointed spike.
  const fairingBaseY = vehLen * 0.82;
  const fairingL = fairingHalf(r * 0.92, vehLen, Math.PI / 2, plain);
  const fairingR = fairingHalf(r * 0.92, vehLen, -Math.PI / 2, plain);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: vehLen * 0.64,
    fairingBaseY,
    payloadMountY: vehLen * 0.74,
    strapOns: strapOnGroup,
  };
}

/**
 * The R-7 above its core for the true-scale variants: Blok I (mid stage) on its lattice,
 * then Blok L (Molniya-M) or Fregat (Soyuz-FG) with the probe, under the shroud.
 */
function buildMolniyaUpper(
  vehLen: number,
  r: number,
  root: THREE.Group,
  booster: THREE.Group,
  core: THREE.Mesh,
  strapOnGroup: THREE.Group,
  rd: (g: THREE.Group, stageR: number, bellR: number, mains: number, verniers: number) => void,
  m: {
    plain: THREE.Material;
    frame: THREE.Material;
    eng: THREE.Material;
    heightM: number;
    coreTop: number;
    upper: 'blok-l' | 'fregat';
    st?: boolean;
  },
): LauncherModel {
  const fregat = m.upper === 'fregat';
  // Blok I (6.7 m) on the hot-staging lattice: RD-0110, 4 chambers + 4 verniers.
  const midStage = new THREE.Group();
  const iBase = m.coreTop + 0.015;
  const iTop = iBase + 6.7 / m.heightM;
  const blokI = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.9, r * 0.9, vehLen * (iTop - iBase), 48),
    m.plain,
  );
  blokI.position.y = vehLen * (iBase + (iTop - iBase) / 2);
  midStage.add(blokI);
  const iEng = new THREE.Group();
  iEng.position.y = vehLen * iBase;
  rd(iEng, r * 0.9, r * 0.16, 4, 4);
  midStage.add(iEng);
  root.add(midStage);

  // Blok L (S1.5400, one chamber), or the squat 3.35 m × 1.5 m Fregat (S5.92), with the
  // probe on top, inside the shroud.
  const upperStage = new THREE.Group();
  const lBase = iTop + 0.015;
  const lLen = fregat ? 1.5 / m.heightM : 0.065;
  const lR = fregat ? vehLen * (1.675 / m.heightM) : r * 0.8;
  const upperBody = new THREE.Mesh(new THREE.CylinderGeometry(lR, lR, vehLen * lLen, 40), m.plain);
  upperBody.position.y = vehLen * (lBase + lLen / 2);
  upperStage.add(upperBody);
  const lEng = detailBell(r * (fregat ? 0.18 : 0.22), vehLen * 0.025, m.frame, m.eng);
  lEng.position.y = vehLen * lBase;
  upperStage.add(lEng);
  root.add(upperStage);

  // Cylinder-and-cone shroud from the top of Blok I to the nose; Fregat's (3.7 m wide,
  // estimated) sits on a boat-tail.
  const fairingBaseY = vehLen * iTop;
  // Soyuz-2's ST fairing is 4.11 m wide with a rounded ogive nose.
  const fR = m.st ? vehLen * (2.055 / m.heightM) : fregat ? vehLen * (1.85 / m.heightM) : r * 0.9;
  const fH = vehLen - fairingBaseY;
  const prof: THREE.Vector2[] = m.st
    ? [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.5)]
    : [
        new THREE.Vector2(fR, 0),
        new THREE.Vector2(fR, fH * 0.55),
        new THREE.Vector2(fR * 0.3, fH * 0.96),
        new THREE.Vector2(0, fH),
      ];
  if (m.st)
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      prof.push(
        new THREE.Vector2(
          Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
          fH * (0.5 + 0.5 * t),
        ),
      );
    }
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 36, theta, Math.PI), m.plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  if (fR > r * 0.92) {
    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(fR, r * 0.9, vehLen * (m.st ? 0.03 : 0.02), 40, 1, true),
      m.plain,
    );
    tail.position.y = fairingBaseY - vehLen * (m.st ? 0.015 : 0.01);
    fairingGroup.add(tail);
  }
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: blokI,
    finalPlumeAnchor: upperBody,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: upperBody.position.y,
    fairingBaseY,
    payloadMountY: vehLen * (lBase + lLen + 0.01),
    midStage,
    strapOns: strapOnGroup,
  };
}

/** Sputnik 8K71PS above the strap-ons: the core runs to its nose cone, the satellite inside. */
function buildSputnikTop(
  vehLen: number,
  r: number,
  coreTop: number,
  root: THREE.Group,
  booster: THREE.Group,
  core: THREE.Mesh,
  strapOnGroup: THREE.Group,
  plain: THREE.Material,
): LauncherModel {
  // No upper stage: a token mount ring at the core's top keeps the model shape whole.
  const upperStage = new THREE.Group();
  const mount = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.6, r * 0.6, vehLen * 0.005, 24),
    plain,
  );
  mount.position.y = vehLen * (coreTop + 0.0025);
  upperStage.add(mount);
  root.add(upperStage);

  // The nose cone over the satellite, tapering from the core's top.
  const fairingBaseY = vehLen * coreTop;
  const fH = vehLen - fairingBaseY;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r * 0.55, fH * 0.45),
    new THREE.Vector2(r * 0.12, fH * 0.97),
    new THREE.Vector2(0, fH),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 36, theta, Math.PI), plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: mount,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: mount.position.y,
    fairingBaseY,
    payloadMountY: fairingBaseY + vehLen * 0.02,
    strapOns: strapOnGroup,
  };
}

/** Two tall side boosters flanking a core + bulbous fairing (Ariane 5 / H-IIA). */
function buildSideBooster(
  vehLen: number,
  opts: {
    boosterLen: number;
    fairingR: number;
    body: number;
    boost: number;
    base: string;
    boostHex: string;
    flag: 'esa' | 'jpn';
    stack?: string[];
  },
): LauncherModel {
  const bodyMat = new THREE.MeshStandardMaterial({
    map: livery({
      base: opts.base,
      stack: opts.stack ? { chars: opts.stack, color: '#c1121f', size: 0.05, y: 0.34 } : undefined,
      flag: opts.flag,
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const boostMat = heroWhite(Number(`0x${opts.boostHex}`));
  const frame = heroMetal(0xc4c8ce, 0.3);
  const dark = heroDark(0x1c1f24);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * 0.045;
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.6, 48), bodyMat);
  core.position.y = vehLen * 0.33;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.06, vehLen * 0.62, 7, frame));
  booster.add(raceway(r, vehLen * 0.07, vehLen * 0.6, dark));
  booster.add(detailBell(r * 0.42, vehLen * 0.055, frame, eng)); // single core engine
  root.add(booster);
  // The two solid boosters jettison well before the core (EAP ~140 s, SRB-A
  // similar) — their own group so the scene drops them at booster-sep.
  const strapOnGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    const gr = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.55, r * 0.55, vehLen * opts.boosterLen, 28),
      boostMat,
    );
    b.position.y = (vehLen * opts.boosterLen) / 2 + vehLen * 0.02;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, vehLen * 0.09, 28), boostMat);
    nose.position.y = vehLen * opts.boosterLen + vehLen * 0.07;
    gr.add(b, nose, detailBell(r * 0.34, vehLen * 0.045, frame, eng));
    gr.position.set(sx * r * 1.5, 0, 0);
    strapOnGroup.add(gr);
  }
  root.add(strapOnGroup);

  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r, vehLen * 0.16, 48), boostMat);
  s2.position.y = vehLen * 0.71;
  upperStage.add(s2, bell(r * 0.35, vehLen * 0.05, eng, vehLen * 0.62));
  root.add(upperStage);

  // Bulbous ogive bullet shroud (lathe) + boat-tail.
  const fairingBaseY = vehLen * 0.81;
  const fR = r * opts.fairingR;
  const shH = vehLen * 0.32;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, shH * 0.44),
    new THREE.Vector2(fR * 0.92, shH * 0.64),
    new THREE.Vector2(fR * 0.64, shH * 0.83),
    new THREE.Vector2(fR * 0.28, shH * 0.96),
    new THREE.Vector2(0, shH * 1.03),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), boostMat);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const boatTail = new THREE.Mesh(
    new THREE.CylinderGeometry(fR, r * 0.95, vehLen * 0.05, 40, 1, true),
    boostMat,
  );
  boatTail.position.y = fairingBaseY - vehLen * 0.025;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, boatTail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: vehLen * 0.71,
    fairingBaseY,
    payloadMountY: vehLen * 0.76,
    strapOns: strapOnGroup,
  };
}

/**
 * SLS Block 1 (sls-block-1) — the Artemis stack: the orange foam core stage with 4 RS-25s,
 * two white five-segment boosters flanking it (jettison at booster burnout), the tapered
 * launch-vehicle stage adapter up to the narrower ICPS, and on top Orion under its
 * spacecraft-adapter panels + the launch-abort-system tower — the jettisoned "fairing".
 * Heights follow the real ~98 m stack: boosters ~54 m, core ~65 m, ICPS ~14 m.
 */
function buildSLS(vehLen: number): LauncherModel {
  const foam = new THREE.MeshStandardMaterial({
    color: 0xc96a26,
    roughness: 0.95,
    metalness: 0.02,
    roughnessMap: stringerRoughness(60), // sprayed-on foam texture
  });
  const white = heroWhite(0xeef0f3);
  const metal = heroMetal(0xc4c9cf, 0.32);
  const eng = heroMetal(0x33373e, 0.5);
  const dark = heroDark(0x1c1f24);
  const r = vehLen * 0.043; // core: 8.4 m of a 98 m stack
  const root = new THREE.Group();

  // Core stage (booster group — drops at core staging).
  const booster = new THREE.Group();
  const coreLen = vehLen * 0.66;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, coreLen, 48), foam);
  core.position.y = vehLen * 0.02 + coreLen / 2;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.3, vehLen * 0.33, 2, dark)); // intertank band
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.66, dark));
  booster.add(engineCluster('quad', 4, r, vehLen * 0.05, vehLen * 0.02, metal, eng));
  // Launch-vehicle stage adapter: core diameter tapering to the ICPS.
  const lvsa = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r, vehLen * 0.04, 48), white);
  lvsa.position.y = vehLen * 0.68 + vehLen * 0.02;
  booster.add(lvsa);
  root.add(booster);

  // Five-segment boosters — their own group so the scene drops them at burnout.
  const strapOns = new THREE.Group();
  const bR = r * 0.44;
  const bLen = vehLen * 0.5;
  for (const sx of [-1, 1]) {
    const gr = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(bR, bR, bLen, 28), white);
    b.position.y = vehLen * 0.02 + bLen / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(bR, vehLen * 0.06, 28), white);
    nose.position.y = vehLen * 0.02 + bLen + vehLen * 0.03;
    gr.add(b, nose, ringFrames(bR, vehLen * 0.08, vehLen * 0.48, 4, dark));
    gr.add(detailBell(bR * 0.7, vehLen * 0.05, metal, eng));
    gr.position.set(sx * (r + bR * 1.05), 0, 0);
    strapOns.add(gr);
  }
  root.add(strapOns);

  // ICPS — the narrow upper stage (5 m) with its single RL10B-2.
  const upperStage = new THREE.Group();
  const usR = r * 0.6;
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(usR, usR, vehLen * 0.12, 40), white);
  s2.position.y = vehLen * 0.76;
  upperStage.add(s2, bell(usR * 0.45, vehLen * 0.04, eng, vehLen * 0.69));
  root.add(upperStage);

  // Orion's spacecraft-adapter panels (the clamshell halves) + the LAS tower on top.
  const fairingBaseY = vehLen * 0.82;
  const fR = usR * 1.02;
  const mkPanel = (theta: number): THREE.Mesh => {
    const panel = new THREE.Mesh(
      new THREE.CylinderGeometry(fR * 0.82, fR, vehLen * 0.07, 40, 1, false, theta, Math.PI),
      white,
    );
    panel.position.y = fairingBaseY + vehLen * 0.035;
    return panel;
  };
  const fairingL = mkPanel(Math.PI / 2);
  const fairingR = mkPanel(-Math.PI / 2);
  const ogive = new THREE.Mesh(new THREE.ConeGeometry(fR * 0.82, vehLen * 0.06, 40), white);
  ogive.position.y = fairingBaseY + vehLen * 0.1;
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(usR * 0.12, usR * 0.16, vehLen * 0.08, 16),
    white,
  );
  tower.position.y = fairingBaseY + vehLen * 0.17;
  const towerTip = new THREE.Mesh(new THREE.ConeGeometry(usR * 0.16, vehLen * 0.025, 16), dark);
  towerTip.position.y = fairingBaseY + vehLen * 0.22;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, ogive, tower, towerTip);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: vehLen * 0.76,
    fairingBaseY,
    payloadMountY: vehLen * 0.82,
    strapOns,
  };
}

/** The HAER orbiter builder the Shuttle stack mounts (showcase/winged.ts buildOrbiterFlying). */
export type StackOrbiter = (variant: 'shuttle' | 'columbia', silts?: boolean) => THREE.Group;
let stackOrbiter: StackOrbiter | null = null;
let stackLook: ((orbiter?: string, date?: string) => OrbiterLook) | null = null;
let stackBuilder: typeof import('./launcher-shuttle-stack').buildShuttleStack | null = null;
/** Buran as it flew (showcase/winged.ts buildBuranFlying), once preloadLauncherModel has loaded it. */
let energiaOrbiter: (() => THREE.Group) | null = null;

/**
 * Load what a launcher's model needs beyond this module (the Shuttle's stack and orbiter, lazy
 * chunks), so buildLauncherModel can stay synchronous. Resolves at once for every other launcher.
 */
export async function preloadLauncherModel(launcherId: string | undefined): Promise<void> {
  if (launcherId === 'energia' && !energiaOrbiter) {
    energiaOrbiter = (await import('./showcase/winged')).buildBuranFlying;
    return;
  }
  if (launcherId !== 'space-shuttle-stack' || stackBuilder) return;
  const [stack, winged, stance] = await Promise.all([
    import('./launcher-shuttle-stack'),
    import('./showcase/winged'),
    import('./showcase/orbiter-stance'),
  ]);
  stackOrbiter = winged.buildOrbiterFlying;
  stackLook = stance.orbiterLook;
  stackBuilder = stack.buildShuttleStack;
}

/** The flight a launcher model is drawn for: the Shuttle's orbiter (fleet id) and launch date
 *  (ISO) set its look (orbiterLook: SILTS, a white tank), loaded with preloadLauncherModel. */
export interface LauncherLook {
  orbiterId?: string;
  date?: string;
}

/** The Space Shuttle stack (launcher-shuttle-stack.ts) once preloaded, else the generic body. */
function buildSpaceShuttle(vehLen: number, boosters = 0, look?: LauncherLook): LauncherModel {
  return stackBuilder
    ? stackBuilder(vehLen, look, stackOrbiter, stackLook)
    : buildGeneric(vehLen, boosters);
}

/**
 * Falcon 9 — identical to the generic body (octaweb + 9 engines + legs +
 * grid fins) but registered under its own key so the scene picks it up
 * explicitly instead of relying on the fallback.
 */
function buildFalcon9(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('falcon-9')!;
  const white = heroWhite(0xf2f4f6);
  const black = heroDark(0x1a1c20);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = vehLen * 0.028; // slender — real F9 is ~19:1 length:diameter
  const root = new THREE.Group();
  const livMat = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#f2f4f6',
      wordmark: { text: 'S P A C E X', color: '#18191c', size: 0.05, y: 0.58 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.12,
    roughnessMap: stringerRoughness(60),
  });

  // ── Stage 1: white body + black interstage, 9-Merlin octaweb, legs + grid fins.
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.5, 48), livMat);
  s1.position.y = vehLen * 0.28;
  booster.add(s1);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.5, 6, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.5, black));
  const octaweb = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.94, vehLen * 0.03, 48), black);
  octaweb.position.y = vehLen * 0.025;
  booster.add(octaweb);
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r,
      vehLen * 0.04,
      vehLen * 0.005,
      frame,
      eng,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, vehLen * 0.18, r * 0.08), frame);
    leg.position.set(Math.cos(a) * r * 1.02, vehLen * 0.11, Math.sin(a) * r * 1.02);
    leg.rotation.y = -a;
    leg.userData.landingLegAngle = a;
    booster.add(leg);
    const af = a + Math.PI / 4;
    const gf = new THREE.Mesh(new THREE.BoxGeometry(r * 0.4, vehLen * 0.015, r * 0.12), frame);
    gf.position.set(Math.cos(af) * r * 1.12, vehLen * 0.48, Math.sin(af) * r * 1.12);
    gf.rotation.y = -af;
    booster.add(gf);
  }
  const interstage = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.04, 48), black);
  interstage.position.y = vehLen * 0.55;
  booster.add(interstage);
  root.add(booster);

  // ── Stage 2: single Merlin Vacuum.
  const upperStageBaseY = vehLen * 0.67;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.2, 48), white);
  s2.position.y = upperStageBaseY;
  upperStage.add(s2);
  upperStage.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.06,
      vehLen * 0.56,
      frame,
      eng,
    ),
  );
  root.add(upperStage);

  // ── Fairing: hammerhead ogive (F9's 5.2 m fairing is ~1.4× the 3.7 m body),
  // a rounded bullet — cylindrical payload bay + ogive nose, not a sharp cone.
  // Kept as clamshell halves so /fly can still split + jettison it.
  const fairingBaseY = vehLen * 0.83;
  const fR = r * 1.35;
  const fH = vehLen * 0.16;
  const ogive: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.42)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    ogive.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        fH * (0.42 + 0.58 * t),
      ),
    );
  }
  const mkFairing = (thetaStart: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(ogive, 28, thetaStart, Math.PI), white);
  const fairingL = mkFairing(Math.PI / 2);
  const fairingR = mkFairing(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.8,
  };
}

/**
 * Atlas V — wide expendable core (no legs, no grid fins), a twin RD-180 at
 * the base (two bells side by side), a narrower Centaur upper stage with a
 * single vacuum bell, and a wide bulbous fairing wider than the core.
 */
function buildAtlasV(vehLen: number, boosterCount = 3): LauncherModel {
  const spec = getLauncherEngines('atlas-v')!;
  const cream = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#efe9dc',
      wordmark: { text: 'A T L A S  V', color: '#3a4a63', size: 0.042, y: 0.6 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(60),
  });
  const body = heroWhite(0xefe9dc);
  const frame = heroMetal(0xc7c2b6, 0.32);
  const dark = heroDark(0x1e2127);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * 0.045; // Atlas V core ~15:1 (SRBs add girth separately)
  const root = new THREE.Group();

  // ── First stage (CCB): uniform cylinder, RD-180 twin-bell at the base.
  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.54, 48), cream);
  stage1.position.y = vehLen * 0.3;
  booster.add(stage1);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.56, 7, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.55, dark));
  // RD-180 — one engine, two nozzles (data-driven pair).
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.06,
      0,
      frame,
      eng,
    ),
  );
  const interstage = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.82, r, vehLen * 0.04, 48),
    dark,
  );
  interstage.position.y = vehLen * 0.59;
  booster.add(interstage);
  root.add(booster);

  // AJ-60A solid strap-ons — the SRB variants (411/541/551) fly 1–5, the 401/501
  // fly none. In their OWN group (sibling of the core) so the scene jettisons them
  // at strap-on burnout — BEFORE core MECO. `boosterCount` is the real per-variant.
  const strapOnGroup = new THREE.Group();
  if (boosterCount > 0)
    strapOns(strapOnGroup, boosterCount, r, vehLen * 0.4, vehLen, heroWhite(0xe6e2d8), eng);
  root.add(strapOnGroup);

  // ── Centaur upper stage: narrower, single RL-10 vacuum bell.
  const upperStageBaseY = vehLen * 0.73;
  const upperStage = new THREE.Group();
  const centaur = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.82, r * 0.82, vehLen * 0.2, 48),
    body,
  );
  centaur.position.y = upperStageBaseY;
  upperStage.add(centaur);
  upperStage.add(
    engineCluster(
      spec.stages[2].arrangement,
      spec.stages[2].mainNozzles,
      r * 0.82,
      vehLen * 0.07,
      vehLen * 0.61,
      frame,
      eng,
    ),
  );
  root.add(upperStage);

  // ── Wide bulbous payload shroud — a smooth OGIVE bullet (lathe profile), split
  //    into clamshell halves, with a boat-tail flaring from the narrower Centaur
  //    up to the shroud so it reads as one continuous shape (not a flat-top tube
  //    with a cone perched on a smaller tube). Atlas V's signature 5 m fairing.
  const fairingBaseY = vehLen * 0.86;
  const fR = r * 1.4;
  const shH = vehLen * 0.3;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, shH * 0.46),
    new THREE.Vector2(fR * 0.95, shH * 0.62),
    new THREE.Vector2(fR * 0.78, shH * 0.78),
    new THREE.Vector2(fR * 0.5, shH * 0.9),
    new THREE.Vector2(fR * 0.18, shH * 0.99),
    new THREE.Vector2(0, shH * 1.04),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), body);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const boatTail = new THREE.Mesh(
    new THREE.CylinderGeometry(fR, r * 0.82, vehLen * 0.06, 40, 1, true),
    body,
  );
  boatTail.position.y = fairingBaseY - vehLen * 0.03;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, boatTail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: centaur,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.85,
    strapOns: strapOnGroup,
  };
}

/**
 * Proton-K / Proton-M — Soviet/Russian heavy. Distinctive cluster: a central
 * oxidizer core with six outboard fuel tanks at the base, each carrying its
 * own engine bell. Narrower 2nd and 3rd stages taper above.
 */
function buildProtonK(vehLen: number): LauncherModel {
  const p = palette(0xdfe4dd, 0x9aaa9d); // grey-green Proton livery
  p.body.map = livery({ base: '#e2e6df', flag: 'rus' });
  p.body.roughnessMap = stringerRoughness(50);
  p.body.needsUpdate = true;
  const frame = heroMetal(0xacb2ab, 0.3);
  const tankMat = heroMetal(0x9aaa9d, 0.34); // grey-green outboard tanks
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = vehLen * 0.065; // stout
  const root = new THREE.Group();

  // ── First stage: central oxidizer tank + 6 outboard fuel tanks with bells.
  const booster = new THREE.Group();
  const core1 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.62, r * 0.62, vehLen * 0.42, 48),
    p.body,
  );
  core1.position.y = vehLen * 0.24;
  booster.add(core1);
  // Six outboard tanks, each with an RD-253 bell (ring-6, the Proton signature).
  const nTanks = 6;
  const tankR = r * 0.28;
  const tankLen = vehLen * 0.28;
  for (let i = 0; i < nTanks; i++) {
    const a = (i / nTanks) * Math.PI * 2;
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(tankR, tankR * 1.06, tankLen, 28),
      tankMat,
    );
    tank.position.set(Math.cos(a) * r * 0.94, tankLen / 2, Math.sin(a) * r * 0.94);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(tankR, tankLen * 0.24, 28), tankMat);
    nose.position.set(Math.cos(a) * r * 0.94, tankLen + tankLen * 0.12, Math.sin(a) * r * 0.94);
    const tankBell = detailBell(tankR * 0.7, vehLen * 0.05, frame, eng);
    tankBell.position.set(Math.cos(a) * r * 0.94, 0, Math.sin(a) * r * 0.94);
    booster.add(tank, nose, tankBell);
  }
  root.add(booster);

  // ── Second stage (mid): own group so the 3-stage serial staging is visible —
  //    drops at the SECOND core staging, between stage 1 and stage 3.
  const upperStageBaseY = vehLen * 0.5;
  const midStage = new THREE.Group();
  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.55, r * 0.62, vehLen * 0.22, 32),
    p.body,
  );
  stage2.position.y = upperStageBaseY + vehLen * 0.11;
  // Stage 2 = 4× RD-0210/0211 (quad), data-driven from the spec.
  const s2spec = getLauncherEngines('proton-k')!.stages[1];
  midStage.add(
    stage2,
    engineCluster(
      s2spec.arrangement,
      s2spec.mainNozzles,
      r * 0.55,
      vehLen * 0.05,
      upperStageBaseY,
      frame,
      p.eng,
    ),
  );
  root.add(midStage);
  // ── Third stage: drops when it shuts down at orbit. Tapers above.
  const lastCoreStage = new THREE.Group();
  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.42, r * 0.55, vehLen * 0.14, 32),
    p.body,
  );
  stage3.position.y = vehLen * 0.79;
  lastCoreStage.add(stage3, bell(r * 0.24, vehLen * 0.04, p.eng, vehLen * 0.72));
  root.add(lastCoreStage);

  // ── Blok D (RD-58): rides with the spacecraft into orbit and makes the departure burn.
  const upperStage = new THREE.Group();
  const blokD = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.36, r * 0.36, vehLen * 0.04, 32),
    p.accent,
  );
  blokD.position.y = vehLen * 0.885;
  const blokDBell = detailBell(r * 0.1, vehLen * 0.012, frame, eng);
  blokDBell.position.y = vehLen * 0.865;
  upperStage.add(blokD, blokDBell);
  root.add(upperStage);

  // ── Fairing over Blok D and the spacecraft: barrel and cone from the third stage's top.
  const fairingBaseY = vehLen * 0.86;
  const fR = r * 0.44;
  const fH = vehLen - fairingBaseY;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, fH * 0.45),
    new THREE.Vector2(fR * 0.2, fH * 0.97),
    new THREE.Vector2(0, fH),
  ];
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 32, theta, Math.PI), p.body);
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core1,
    upperStage,
    upperPlumeAnchor: stage2,
    finalPlumeAnchor: stage3,
    injectionPlumeAnchor: blokD,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.91,
    midStage,
    lastCoreStage,
  };
}

/**
 * Titan II GLV — Gemini's slender two-stage launcher. Uniform diameter top
 * to bottom; first stage has two gimballed engine bells side by side, second
 * stage has one. No fairing: the "fairing" slot holds a short Gemini capsule
 * cone sitting on the second stage.
 */
function buildTitanIIGLV(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('titan-ii-glv')!;
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#e9eaec',
      wordmark: { text: 'U S A F', color: '#20242c', size: 0.04, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.16,
    roughnessMap: stringerRoughness(50),
  });
  const plain = heroWhite(0xe9eaec);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const dark = heroDark(0x1a1c20);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * 0.045; // slender, uniform
  const root = new THREE.Group();

  // ── First stage: uniform cylinder + LR-87 twin-nozzle (data-driven pair).
  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.54, 48), body);
  stage1.position.y = vehLen * 0.3;
  booster.add(stage1);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.56, 6, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.55, dark));
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r,
      vehLen * 0.05,
      0,
      frame,
      eng,
    ),
  );
  const interstage = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.03, 48), dark);
  interstage.position.y = vehLen * 0.585;
  booster.add(interstage);
  root.add(booster);

  // ── Second stage: same diameter, single LR-91 vacuum bell.
  const upperStageBaseY = vehLen * 0.72;
  const upperStage = new THREE.Group();
  const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.24, 48), plain);
  stage2.position.y = upperStageBaseY;
  upperStage.add(stage2);
  upperStage.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.055,
      vehLen * 0.6,
      frame,
      eng,
    ),
  );
  root.add(upperStage);

  // ── Gemini capsule as the "fairing" — short truncated cone (wide base, narrow
  //    top) riding directly atop the second stage.
  const fairingBaseY = vehLen * 0.86;
  const capsuleR = r * 0.82; // Gemini (2.3 m) is narrower than the 3 m Titan body
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      // blunt truncated cone (gumdrop), not a pointed spike
      new THREE.CylinderGeometry(
        capsuleR * 0.42,
        capsuleR,
        vehLen * 0.08,
        20,
        1,
        true,
        theta,
        Math.PI,
      ),
      plain,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: stage2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.88,
  };
}

/**
 * Atlas LV-3B (Mercury-Atlas) — "stage-and-a-half" balloon tank. The flared booster
 * skirt with its two big chambers is a separable strap-on group that drops at BECO
 * (~2 min 9 s); the tank flies on to orbit on the sustainer and two verniers. Small
 * Mercury capsule + escape tower on top as the fairing.
 */
function buildAtlasLV3B(vehLen: number): LauncherModel {
  const p = palette(0xf0f2ef, 0xc0bfba);
  p.body.map = livery({
    base: '#eef0ed',
    wordmark: { text: 'U S A', color: '#2a3038', size: 0.05, y: 0.5 },
    flag: 'usa',
  });
  p.body.roughnessMap = stringerRoughness(50);
  p.body.needsUpdate = true;
  const frame = heroMetal(0xc7c2b6, 0.32);
  // Balloon tank tapers slightly: wider at base, same radius through most of body.
  const rBase = vehLen * 0.058;
  const rTop = vehLen * 0.052;
  const root = new THREE.Group();

  // ── Balloon tank + sustainer + two verniers (stage 0, flies on to orbit).
  const booster = new THREE.Group();
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBase, vehLen * 0.72, 36), p.body);
  tank.position.y = vehLen * 0.4;
  booster.add(tank);
  booster.add(ringFrames(rTop, vehLen * 0.16, vehLen * 0.72, 6, frame));
  booster.add(raceway(rTop, vehLen * 0.16, vehLen * 0.7, p.dark));
  const sustainer = detailBell(rBase * 0.24, vehLen * 0.05, frame, p.eng);
  sustainer.position.y = vehLen * 0.03;
  booster.add(sustainer);
  for (const vz of [-rBase * 0.9, rBase * 0.9]) {
    const v = nozzle(rBase * 0.1, vehLen * 0.03, p.eng);
    v.position.set(0, vehLen * 0.05, vz);
    booster.add(v);
  }
  root.add(booster);

  // ── Booster section: the flared skirt (the Atlas silhouette's signature) and the two
  //    big chambers, jettisoned at BECO. One child per chamber (one flame each), plus the
  //    skirt, which carries no flame.
  const strapOnGroup = new THREE.Group();
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(rBase * 1.02, rBase * 1.4, vehLen * 0.1, 36, 1, true),
    p.dark,
  );
  skirt.position.y = vehLen * 0.08;
  skirt.userData.noFlame = true;
  for (const bx of [-1, 1]) {
    const chamber = new THREE.Group();
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(rBase * 0.3, rBase * 0.4, vehLen * 0.09, 20),
      p.dark,
    );
    pod.position.y = vehLen * 0.085;
    const b = detailBell(rBase * 0.38, vehLen * 0.075, frame, p.eng);
    b.position.y = vehLen * 0.03;
    chamber.add(pod, b);
    chamber.position.x = bx * rBase * 1.0;
    strapOnGroup.add(chamber);
  }
  strapOnGroup.add(skirt);
  root.add(strapOnGroup);

  // ── No true upper stage; sustainer keeps the tank group flying. Use a minimal
  //    invisible group so the LauncherModel shape stays complete.
  const upperStageBaseY = vehLen * 0.78;
  const upperStage = new THREE.Group();
  const sustainerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rTop, vehLen * 0.01, 8),
    p.body,
  );
  sustainerBody.position.y = upperStageBaseY;
  upperStage.add(sustainerBody);
  root.add(upperStage);

  // ── Mercury capsule as the "fairing". Short truncated cone (bell-shape) +
  //    thin escape tower spike above it (mirrors Saturn V escape tower).
  const fairingBaseY = vehLen * 0.81;
  const capR = rTop * 1.0; // small Mercury capsule — not a giant wide cone
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      // blunt bell (truncated cone), not a pointed spike
      new THREE.CylinderGeometry(capR * 0.4, capR, vehLen * 0.085, 20, 1, true, theta, Math.PI),
      p.accent,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  // Escape tower: thin tall cylinder rising above the capsule nose.
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop * 0.05, rTop * 0.05, vehLen * 0.12, 8),
    p.dark,
  );
  tower.position.y = fairingBaseY + vehLen * 0.115;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, tower);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: tank,
    upperStage,
    upperPlumeAnchor: sustainerBody,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.83,
    strapOns: strapOnGroup,
  };
}

/**
 * Mercury-Redstone (Freedom 7, Liberty Bell 7) — America's first crewed launch
 * vehicle. A slim single-stage Redstone (black roll-pattern near the top, four
 * big aerodynamic tail fins, a single A-7 engine) topped by the Mercury capsule
 * + the spindly launch-escape tower. Suborbital.
 */
function buildMercuryRedstone(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('mercury-redstone')!;
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#eef0f2',
      rollPattern: true,
      wordmark: { text: 'U N I T E D   S T A T E S', color: '#16181c', size: 0.032, y: 0.6 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const plain = heroWhite(0xeef0f2);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const dark = heroDark(0x1a1c20);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * 0.04; // very slim
  const root = new THREE.Group();

  // ── Redstone booster (whole first stage — the only powered stage).
  const booster = new THREE.Group();
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.62, 40), body);
  tank.position.y = vehLen * 0.34;
  booster.add(tank);
  booster.add(ringFrames(r, vehLen * 0.06, vehLen * 0.64, 7, frame));
  booster.add(raceway(r, vehLen * 0.07, vehLen * 0.62, dark));
  // Tapered thrust-unit boat-tail + single A-7 engine.
  const boat = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, vehLen * 0.07, 40), frame);
  boat.position.y = vehLen * 0.055;
  booster.add(boat);
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r * 0.72,
      vehLen * 0.07,
      0,
      frame,
      eng,
    ),
  );
  // Four big Redstone tail fins.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    booster.add(sweptFin(r * 0.95, vehLen * 0.1, vehLen * 0.11, r * 0.9, a, plain));
  }
  root.add(booster);

  // ── Minimal upper (the instrument/adapter section carrying the capsule).
  const upperStageBaseY = vehLen * 0.7;
  const upperStage = new THREE.Group();
  const adapter = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, vehLen * 0.06, 40), plain);
  adapter.position.y = upperStageBaseY;
  upperStage.add(adapter);
  root.add(upperStage);

  // ── Mercury capsule + escape tower as the "fairing".
  const fairingBaseY = vehLen * 0.78;
  const capR = r * 0.92; // Mercury (1.9 m) ≈ the 1.8 m Redstone body
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      // blunt bell, not a pointed spike
      new THREE.CylinderGeometry(capR * 0.4, capR, vehLen * 0.075, 20, 1, true, theta, Math.PI),
      plain,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const recovery = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.5, capR * 0.7, vehLen * 0.04, 20),
    frame,
  );
  recovery.position.y = fairingBaseY + vehLen * 0.06;
  // Escape tower: lattice mast + solid escape motor at the tip.
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.05, r * 0.05, vehLen * 0.16, 8),
    dark,
  );
  tower.position.y = fairingBaseY + vehLen * 0.16;
  const escMotor = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.34, capR * 0.4, vehLen * 0.06, 16),
    heroDark(0x2a2622),
  );
  escMotor.position.y = fairingBaseY + vehLen * 0.26;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, recovery, tower, escMotor);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: tank,
    upperStage,
    upperPlumeAnchor: adapter,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.78,
  };
}

/**
 * Long March 2F — Chinese crewed launcher (Shenzhou). Central core + four
 * tapered liquid strap-ons + launch-escape tower with capsule above the fairing.
 */
/** Shared CNSA livery + materials: white body, red bands, 中国航天, red-star flag. */
function cnsaKit(stack: boolean): {
  body: THREE.MeshStandardMaterial;
  plain: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  eng: THREE.MeshStandardMaterial;
} {
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#f0f2f4',
      bands: [
        { y: 0.5, color: '#c1121f', h: 0.016 },
        { y: 0.84, color: '#c1121f', h: 0.02 },
      ],
      stack: stack
        ? { chars: ['中', '国', '航', '天'], color: '#c1121f', size: 0.05, y: 0.32 }
        : undefined,
      flag: 'prc',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(60),
  });
  return {
    body,
    plain: heroWhite(0xf0f2f4),
    frame: heroMetal(0xc4c8ce, 0.3),
    dark: heroDark(0x1c1f24),
    eng: heroMetal(0x40454d, 0.5),
  };
}

function buildLongMarch2F(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('long-march-2f')!;
  const k = cnsaKit(true);
  const r = vehLen * 0.03; // CZ-2F 3.35 m core ~18:1 (crewed Shenzhou stack)
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.52, 48), k.body);
  core.position.y = vehLen * 0.29;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.53, 7, k.frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.52, k.dark));
  // Core cluster: 4× YF-20 in a quad (data-driven from the spec).
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.05,
      0,
      k.frame,
      k.eng,
    ),
  );
  root.add(booster);
  // Four liquid strap-ons in their OWN group — jettison at strap-on burnout.
  const strapOnGroup = new THREE.Group();
  strapOns(strapOnGroup, 4, r, vehLen * 0.32, vehLen, k.plain, k.eng);
  root.add(strapOnGroup);

  const upperStageBaseY = vehLen * 0.66;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, vehLen * 0.18, 48), k.plain);
  s2.position.y = upperStageBaseY;
  upperStage.add(s2, bell(r * 0.38, vehLen * 0.05, k.eng, vehLen * 0.56));
  root.add(upperStage);

  // Capsule half-shells (Shenzhou) + escape tower above — mirrors Saturn V idiom.
  const fairingBaseY = vehLen * 0.86;
  const capsuleR = r * 1.15; // Shenzhou fairing/capsule sits wider than the slim core
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      // blunt shroud/capsule (truncated cone), not a pointed spike
      new THREE.CylinderGeometry(
        capsuleR * 0.42,
        capsuleR,
        vehLen * 0.09,
        20,
        1,
        true,
        theta,
        Math.PI,
      ),
      k.plain,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  // Spiky escape tower rising above the capsule nose.
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.04, r * 0.04, vehLen * 0.09, 8),
    k.dark,
  );
  tower.position.y = fairingBaseY + vehLen * 0.1;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, tower);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.84,
    strapOns: strapOnGroup,
  };
}

/**
 * Long March 3A / 3B family (CZ-3A, CZ-3B/E): a 3.35 m core (4× YF-21C), a 3.35 m second
 * stage (YF-24E) hot-staged over an open truss, and the 3.0 m H-18 cryogenic third stage
 * (2× YF-75) that restarts for the lunar injection; the 3B adds four 2.25 m L-41 strap-ons
 * and a 4.0 m fairing on a boat-tail over the third stage, the 3A a 3.35 m fairing.
 * Proportions from the stage lengths (3B/E 56.3 m: 24.8 / 12.9 / 12.4 m; 3A 52.5 m).
 */
function buildLongMarch3(
  vehLen: number,
  opts: { id: 'long-march-3a' | 'long-march-3b'; strapOnCount: number; fairingScale: number },
): LauncherModel {
  const spec = getLauncherEngines(opts.id)!;
  const core = spec.stages.filter((st) => st.arrangement !== 'per-booster');
  const k = cnsaKit(false);
  const r = vehLen * 0.03; // 3.35 m of ~55 m
  const root = new THREE.Group();

  // ── Stage 1 (core) ──
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.44, 48), k.body);
  s1.position.y = vehLen * 0.25;
  booster.add(s1);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.46, 6, k.frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.45, k.dark));
  booster.add(
    engineCluster(
      core[0].arrangement,
      core[0].mainNozzles,
      r,
      vehLen * 0.05,
      vehLen * 0.03,
      k.frame,
      k.eng,
    ),
  );
  root.add(booster);

  // Four L-41 strap-ons (3B), 2.25 m against the 3.35 m core, conical noses.
  let strapOnGroup: THREE.Group | undefined;
  if (opts.strapOnCount > 0) {
    strapOnGroup = new THREE.Group();
    const rb = r * 0.67;
    const len = vehLen * 0.286;
    for (let i = 0; i < opts.strapOnCount; i++) {
      const a = (i / opts.strapOnCount) * Math.PI * 2 + Math.PI / 4;
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(rb, rb, len, 32), k.plain);
      body.position.y = vehLen * 0.03 + len / 2;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(rb, vehLen * 0.05, 32), k.plain);
      nose.position.y = vehLen * 0.03 + len + vehLen * 0.025;
      g.add(body, nose, detailBell(rb * 0.62, vehLen * 0.045, k.frame, k.eng));
      g.children[2].position.y = vehLen * 0.03;
      g.position.set(Math.cos(a) * (r + rb * 0.98), 0, Math.sin(a) * (r + rb * 0.98));
      strapOnGroup.add(g);
    }
    root.add(strapOnGroup);
  }

  // ── Stage 2 — lit over the open hot-staging truss (closeAxisGaps builds it) ──
  const midStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.22, 48), k.plain);
  s2.position.y = vehLen * 0.6;
  midStage.add(s2);
  midStage.add(ringFrames(r, vehLen * 0.5, vehLen * 0.7, 3, k.frame));
  midStage.add(
    engineCluster(
      core[1].arrangement,
      core[1].mainNozzles,
      r,
      vehLen * 0.04,
      vehLen * 0.49,
      k.frame,
      k.eng,
    ),
  );
  // Conical interstage down to the narrower third stage, dropping with stage 2.
  const r3 = r * 0.9;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(r3, r, vehLen * 0.025, 48), k.dark);
  cone.position.y = vehLen * 0.7225;
  midStage.add(cone);
  root.add(midStage);

  // ── Stage 3 (H-18, 2× YF-75) — restarts for the lunar injection ──
  const upperStage = new THREE.Group();
  const s3 = new THREE.Mesh(new THREE.CylinderGeometry(r3, r3, vehLen * 0.125, 48), k.plain);
  s3.position.y = vehLen * 0.7975;
  upperStage.add(s3);
  upperStage.add(
    engineCluster(
      core[2].arrangement,
      core[2].mainNozzles,
      r3,
      vehLen * 0.035,
      vehLen * 0.735,
      k.frame,
      k.eng,
    ),
  );
  root.add(upperStage);

  // ── Fairing: bulbous ogive, on a boat-tail when wider than the third stage ──
  const fR = r * opts.fairingScale;
  const tail = vehLen * (fR > r3 * 1.02 ? 0.03 : 0.012);
  const fairingBaseY = vehLen * 0.86;
  const shH = vehLen * 0.14;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, shH * 0.44),
    new THREE.Vector2(fR * 0.92, shH * 0.64),
    new THREE.Vector2(fR * 0.66, shH * 0.82),
    new THREE.Vector2(fR * 0.3, shH * 0.96),
    new THREE.Vector2(0, shH * 1.03),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), k.plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const boatTail = new THREE.Mesh(new THREE.CylinderGeometry(fR, r3, tail, 40, 1, true), k.plain);
  boatTail.position.y = fairingBaseY - tail / 2;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, boatTail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    finalPlumeAnchor: s3,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: vehLen * 0.7975,
    fairingBaseY,
    payloadMountY: vehLen * 0.875,
    midStage,
    strapOns: strapOnGroup,
  };
}

/**
 * Long March 5 ("Fat Five") — Chinese heavy-lift. Notably fat cryogenic core +
 * four LARGE liquid strap-on boosters reaching ~60% of core height + wide
 * bulbous fairing.
 */
function buildLongMarch5(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('long-march-5')!;
  const k = cnsaKit(false);
  const r = vehLen * 0.048; // LM5 5 m core ~11:1 (boosters add girth)
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.52, 48), k.body);
  core.position.y = vehLen * 0.3;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.55, 8, k.frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.54, k.dark));
  // Two YF-77 bells at the base (data-driven pair).
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.055,
      0,
      k.frame,
      k.eng,
    ),
  );
  // Four large strap-ons, each with TWO YF-100 nozzles (spec: 8 total) — in their
  // OWN group so the scene jettisons them at strap-on burnout.
  const strapOnGroup = new THREE.Group();
  const soLen = vehLen * 0.36;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const gr = new THREE.Group();
    const sbody = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.44, r * 0.5, soLen, 32), k.plain);
    sbody.position.y = soLen / 2;
    const snose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, soLen * 0.3, 32), k.plain);
    snose.position.y = soLen + soLen * 0.15;
    gr.add(sbody, snose);
    for (const bz of [-r * 0.2, r * 0.2]) {
      const nz = detailBell(r * 0.16, vehLen * 0.05, k.frame, k.eng);
      nz.position.set(0, 0, bz);
      gr.add(nz);
    }
    gr.position.set(Math.cos(a) * r * 1.3, 0, Math.sin(a) * r * 1.3);
    strapOnGroup.add(gr);
  }
  root.add(strapOnGroup);
  const interstage = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.8, r, vehLen * 0.035, 48),
    k.dark,
  );
  interstage.position.y = vehLen * 0.565;
  booster.add(interstage);
  root.add(booster);

  const upperStageBaseY = vehLen * 0.69;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.8, r * 0.8, vehLen * 0.2, 48),
    k.plain,
  );
  s2.position.y = upperStageBaseY;
  upperStage.add(s2);
  upperStage.add(
    engineCluster(
      spec.stages[2].arrangement,
      spec.stages[2].mainNozzles,
      r * 0.8,
      vehLen * 0.055,
      vehLen * 0.585,
      k.frame,
      k.eng,
    ),
  );
  root.add(upperStage);

  // Wide bulbous ogive shroud — the "Fat Five" has a notably wide 5.2 m fairing.
  const fairingBaseY = vehLen * 0.845;
  const fR = r * 1.45;
  const shH = vehLen * 0.3;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, shH * 0.46),
    new THREE.Vector2(fR * 0.92, shH * 0.66),
    new THREE.Vector2(fR * 0.64, shH * 0.83),
    new THREE.Vector2(fR * 0.28, shH * 0.96),
    new THREE.Vector2(0, shH * 1.03),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), k.plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const boatTail = new THREE.Mesh(
    new THREE.CylinderGeometry(fR, r * 0.8, vehLen * 0.06, 40, 1, true),
    k.plain,
  );
  boatTail.position.y = fairingBaseY - vehLen * 0.03;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, boatTail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.87,
    strapOns: strapOnGroup,
  };
}

/**
 * PSLV — Indian Polar Satellite Launch Vehicle. Slender core with SIX solid
 * strap-on boosters at the base (its signature), slim 4-stage stack, small fairing.
 */
/** Shared ISRO kit: warm off-white body + Indian flag livery. */
function isroKit(): {
  body: THREE.MeshStandardMaterial;
  plain: THREE.MeshStandardMaterial;
  boost: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  eng: THREE.MeshStandardMaterial;
} {
  return {
    body: new THREE.MeshStandardMaterial({
      map: livery({ base: '#f2f0ec', flag: 'ind' }),
      roughness: 0.5,
      metalness: 0.14,
      roughnessMap: stringerRoughness(50),
    }),
    plain: heroWhite(0xf2f0ec),
    boost: heroWhite(0xe6dcc4), // khaki solid boosters
    frame: heroMetal(0xc4bfae, 0.3),
    dark: heroDark(0x201e1a),
    eng: heroMetal(0x40454d, 0.5),
  };
}

function buildPSLV(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('pslv')!;
  const k = isroKit();
  const r = vehLen * 0.034; // PSLV 2.8 m ~16:1
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.48, 48), k.body);
  core.position.y = vehLen * 0.27;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.49, 6, k.frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.48, k.dark));
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.05,
      vehLen * 0.02,
      k.frame,
      k.eng,
    ),
  );
  const interstage = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.84, r, vehLen * 0.025, 48),
    k.dark,
  );
  interstage.position.y = vehLen * 0.525;
  booster.add(interstage);
  root.add(booster);
  // Six PSOM solid strap-ons in their OWN group — jettison at strap-on burnout.
  const strapOnGroup = new THREE.Group();
  strapOns(strapOnGroup, 6, r, vehLen * 0.36, vehLen, k.boost, k.eng);
  root.add(strapOnGroup);

  // PS2 / PS3 / PS4 stacked above as upper stage (slimmer).
  const upperStageBaseY = vehLen * 0.65;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.84, r * 0.84, vehLen * 0.24, 48),
    k.plain,
  );
  s2.position.y = upperStageBaseY;
  upperStage.add(s2, bell(r * 0.32, vehLen * 0.045, k.eng, vehLen * 0.525));
  root.add(upperStage);

  // Small ogive fairing atop the slim upper stage.
  const fairingBaseY = vehLen * 0.84;
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.96, vehLen * 0.16, 20, 1, true, theta, Math.PI),
      k.plain,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.79,
    strapOns: strapOnGroup,
  };
}

/**
 * LVM3 (GSLV Mk III) — Indian heavy. A cryogenic core flanked by two very
 * large S200 solid boosters — fat, nearly as tall as the core, one each side.
 * Squat, powerful silhouette.
 */
function buildLVM3(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('lvm3')!;
  const k = isroKit();
  const r = vehLen * 0.052;
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.52, 48), k.body);
  core.position.y = vehLen * 0.3;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.06, vehLen * 0.54, 6, k.frame));
  booster.add(raceway(r, vehLen * 0.07, vehLen * 0.53, k.dark));
  // L110 core = 2 Vikas (data-driven pair).
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.05,
      0,
      k.frame,
      k.eng,
    ),
  );
  root.add(booster);

  // Two large S200 solid boosters — fat (r*0.72) and nearly as tall as the core.
  const strapOnGroup = new THREE.Group();
  const s200Len = vehLen * 0.46;
  for (const sx of [-1, 1]) {
    const gr = new THREE.Group();
    const sbody = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.72, r * 0.72, s200Len, 32),
      k.boost,
    );
    sbody.position.y = s200Len / 2 + vehLen * 0.02;
    const snose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, vehLen * 0.1, 32), k.boost);
    snose.position.y = s200Len + vehLen * 0.07;
    gr.add(sbody, snose, detailBell(r * 0.5, vehLen * 0.055, k.frame, k.eng));
    gr.position.set(sx * r * 1.74, 0, 0);
    strapOnGroup.add(gr);
  }
  root.add(strapOnGroup);

  const upperStageBaseY = vehLen * 0.67;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, vehLen * 0.18, 48), k.plain);
  s2.position.y = upperStageBaseY;
  upperStage.add(s2, bell(r * 0.36, vehLen * 0.055, k.eng, vehLen * 0.575));
  root.add(upperStage);

  const fairingBaseY = vehLen * 0.84;
  const fR = r * 1.2;
  const shH = vehLen * 0.26;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, shH * 0.44),
    new THREE.Vector2(fR * 0.92, shH * 0.64),
    new THREE.Vector2(fR * 0.64, shH * 0.83),
    new THREE.Vector2(fR * 0.28, shH * 0.96),
    new THREE.Vector2(0, shH * 1.03),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), k.plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const boatTail = new THREE.Mesh(
    new THREE.CylinderGeometry(fR, r * 0.9, vehLen * 0.05, 40, 1, true),
    k.plain,
  );
  boatTail.position.y = fairingBaseY - vehLen * 0.025;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, boatTail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.85,
    strapOns: strapOnGroup,
  };
}

/**
 * M-V — Japanese all-solid 3-stage. Blunt, stubby, tapering three-segment
 * stack, no strap-ons, single bell per stage, olive/dark body.
 */
function buildMV(vehLen: number): LauncherModel {
  const body = new THREE.MeshStandardMaterial({
    map: livery({ base: '#6a7050', flag: 'jpn' }),
    roughness: 0.55,
    metalness: 0.12,
    roughnessMap: stringerRoughness(45),
  });
  const plain = heroWhite(0x6a7050); // olive
  const accent = heroWhite(0x8a9070);
  const frame = heroMetal(0x8a906e, 0.32);
  const dark = heroDark(0x30341f);
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = vehLen * 0.043; // M-V ~12:1
  const root = new THREE.Group();

  // First stage — wide solid segment with a single bell (all-solid, no cluster).
  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.4, 48), body);
  stage1.position.y = vehLen * 0.23;
  booster.add(stage1);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.41, 5, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.4, dark));
  booster.add(detailBell(r * 0.5, vehLen * 0.06, frame, eng));
  const interstage1 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.78, r, vehLen * 0.03, 48),
    dark,
  );
  interstage1.position.y = vehLen * 0.445;
  booster.add(interstage1);
  root.add(booster);

  // Second + third stages stacked above, tapering to slim nose.
  const upperStageBaseY = vehLen * 0.54;
  const upperStage = new THREE.Group();
  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.78, r * 0.78, vehLen * 0.24, 48),
    plain,
  );
  stage2.position.y = upperStageBaseY;
  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.54, r * 0.78, vehLen * 0.14, 48),
    plain,
  );
  stage3.position.y = vehLen * 0.78;
  upperStage.add(
    stage2,
    bell(r * 0.42, vehLen * 0.05, eng, vehLen * 0.46),
    stage3,
    bell(r * 0.28, vehLen * 0.04, eng, vehLen * 0.7),
  );
  root.add(upperStage);

  // Small blunt nose fairing.
  const fairingBaseY = vehLen * 0.875;
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.56, vehLen * 0.125, 20, 1, true, theta, Math.PI),
      accent,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: stage2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.82,
  };
}

/**
 * H3 — Japanese cryogenic launcher. Slender core + two (or four) solid strap-on
 * boosters at the base, slim upper stage, bulbous fairing. Warm tan lower core.
 */
function buildH3(vehLen: number, boosterCount = 2): LauncherModel {
  const spec = getLauncherEngines('h3')!;
  const core_orange = new THREE.MeshStandardMaterial({
    map: livery({ base: '#d98a4a', flag: 'jpn' }),
    roughness: 0.6,
    metalness: 0.1,
    roughnessMap: stringerRoughness(50),
  });
  const white = heroWhite(0xecebe6);
  const frame = heroMetal(0xc4a878, 0.32);
  const dark = heroDark(0x2a2018);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * 0.048;
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.54, 48), core_orange);
  core.position.y = vehLen * 0.3;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.56, 6, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.55, dark));
  // LE-9 core = 2 (data-driven pair).
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.055,
      0,
      frame,
      eng,
    ),
  );
  // SRB-3 solid strap-ons evenly round the base: two on the H3-22, four on the H3-24
  // (MMX); a caller that passes no count gets the common H3-22.
  const strapOnGroup = new THREE.Group();
  const srbLen = vehLen * 0.3;
  const nSrb = boosterCount > 0 ? boosterCount : 2;
  for (let i = 0; i < nSrb; i++) {
    const a = (i / nSrb) * Math.PI * 2;
    const gr = new THREE.Group();
    const sbody = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, srbLen, 28), white);
    sbody.position.y = srbLen / 2 + vehLen * 0.015;
    const snose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, vehLen * 0.07, 28), white);
    snose.position.y = srbLen + vehLen * 0.05;
    gr.add(sbody, snose, detailBell(r * 0.32, vehLen * 0.045, frame, eng));
    gr.position.set(Math.cos(a) * r * 1.52, 0, Math.sin(a) * r * 1.52);
    strapOnGroup.add(gr);
  }
  const interstage = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.86, r, vehLen * 0.03, 48),
    dark,
  );
  interstage.position.y = vehLen * 0.575;
  booster.add(interstage);
  root.add(booster);
  root.add(strapOnGroup);

  const upperStageBaseY = vehLen * 0.715;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.86, r * 0.86, vehLen * 0.19, 48),
    white,
  );
  s2.position.y = upperStageBaseY;
  upperStage.add(s2, bell(r * 0.36, vehLen * 0.05, eng, vehLen * 0.6));
  root.add(upperStage);

  // Bulbous 5.4 m-class ogive fairing — wider than the core.
  const fairingBaseY = vehLen * 0.865;
  const fR = r * 1.1; // H3 5.4 m fairing ≈ the 5.2 m core, only slightly wider
  const shH = vehLen * 0.25;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, shH * 0.44),
    new THREE.Vector2(fR * 0.92, shH * 0.64),
    new THREE.Vector2(fR * 0.64, shH * 0.83),
    new THREE.Vector2(fR * 0.28, shH * 0.96),
    new THREE.Vector2(0, shH * 1.03),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), white);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const boatTail = new THREE.Mesh(
    new THREE.CylinderGeometry(fR, r * 0.86, vehLen * 0.05, 40, 1, true),
    white,
  );
  boatTail.position.y = fairingBaseY - vehLen * 0.025;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, boatTail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.87,
    strapOns: strapOnGroup,
  };
}

/**
 * Starship + Super Heavy (SpaceX) — the fully-reusable bare-stainless stack.
 * Super Heavy booster (33 Raptors: 3 centre + 10 + 20 rings, 4 grid fins) is the
 * `booster` (drops at hot-stage sep); Starship upper (6 Raptors: 3 sea-level + 3
 * RVac, 2 forward + 2 aft flaps, ogive nose) is the `upperStage`. No jettisoned
 * fairing — Starship IS the payload volume, so the nose rides as a non-splitting
 * "fairing" (the launch profile omits the fairing event). Bare 304L stainless.
 */
function buildStarship(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('starship')!;
  const pal = agencyPalette('SpaceX'); // bare stainless
  const steel = pal.body;
  const frame = pal.frame;
  const dark = pal.dark;
  const eng = pal.eng;
  const black = heroDark(0x14161a); // chine / heat-shield tiles
  const r = vehLen * 0.04; // Starship 9 m body ~13:1 (chunky but not this fat)
  const root = new THREE.Group();

  // ── Super Heavy booster ──────────────────────────────────────────────────
  const booster = new THREE.Group();
  const shLen = vehLen * 0.56;
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, shLen, 56), steel);
  sh.position.y = vehLen * 0.29;
  booster.add(sh);
  booster.add(ringFrames(r, vehLen * 0.04, vehLen * 0.56, 10, frame));
  booster.add(raceway(r, vehLen * 0.05, vehLen * 0.55, dark));
  // 33 Raptors (data-driven concentric rings) on the thrust puck.
  const puck = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.98, r * 0.9, vehLen * 0.02, 56),
    heroDark(0x24262b),
  );
  puck.position.y = vehLen * 0.02;
  booster.add(puck);
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r,
      vehLen * 0.05,
      0,
      frame,
      eng,
    ),
  );
  // 4 grid fins near the forward end.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const gf = new THREE.Mesh(new THREE.BoxGeometry(r * 0.34, vehLen * 0.05, r * 0.06), frame);
    gf.position.set(Math.cos(a) * r * 1.12, vehLen * 0.5, Math.sin(a) * r * 1.12);
    gf.rotation.y = -a;
    booster.add(gf);
  }
  const hotStage = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.96, r, vehLen * 0.04, 56, 1, true),
    dark,
  );
  hotStage.position.y = vehLen * 0.585;
  hotStage.name = 'hot-stage-ring';
  booster.add(hotStage);
  root.add(booster);

  // ── Starship upper stage ─────────────────────────────────────────────────
  const upperStageBaseY = vehLen * 0.74;
  const upperStage = new THREE.Group();
  const shipLen = vehLen * 0.32;
  const ship = new THREE.Mesh(new THREE.CylinderGeometry(r, r, shipLen, 56), steel);
  ship.position.y = upperStageBaseY;
  upperStage.add(ship);
  upperStage.add(ringFrames(r, vehLen * 0.6, vehLen * 0.88, 4, frame));
  // Windward heat-shield tiles as a dark half-cylinder down one side.
  const tiles = new THREE.Mesh(
    new THREE.CylinderGeometry(
      r * 1.005,
      r * 1.005,
      shipLen,
      56,
      1,
      true,
      Math.PI * 0.55,
      Math.PI * 0.9,
    ),
    black,
  );
  tiles.position.y = upperStageBaseY;
  upperStage.add(tiles);
  // 6 Raptors (3 sea-level + 3 RVac).
  upperStage.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r * 0.9,
      vehLen * 0.04,
      vehLen * 0.585,
      frame,
      eng,
    ),
  );
  // 2 aft flaps (lower) + 2 forward flaps (upper), on the tile side.
  const flap = (y: number, w: number, h: number, side: 1 | -1): THREE.Mesh => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(r * 0.08, h, w), black);
    const a = Math.PI + side * 0.5;
    f.position.set(Math.cos(a) * r * 1.05, y, Math.sin(a) * r * 1.05);
    f.rotation.y = -a;
    return f;
  };
  upperStage.add(
    flap(vehLen * 0.63, r * 0.7, vehLen * 0.09, 1),
    flap(vehLen * 0.63, r * 0.7, vehLen * 0.09, -1),
  );
  upperStage.add(
    flap(vehLen * 0.86, r * 0.5, vehLen * 0.07, 1),
    flap(vehLen * 0.86, r * 0.5, vehLen * 0.07, -1),
  );
  root.add(upperStage);

  // ── Ogive nose as a non-splitting "fairing" (Starship's payload volume). ──
  const fairingBaseY = vehLen * 0.9;
  const shH = vehLen * 0.13;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r * 0.98, shH * 0.34),
    new THREE.Vector2(r * 0.86, shH * 0.6),
    new THREE.Vector2(r * 0.6, shH * 0.82),
    new THREE.Vector2(r * 0.28, shH * 0.96),
    new THREE.Vector2(0, shH * 1.02),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 48, theta, Math.PI), steel);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: sh,
    upperStage,
    upperPlumeAnchor: ship,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.86,
  };
}

/**
 * Ariane 1 — European 1979 three-stage stack. Clean, slender, no strap-ons,
 * single first-stage bell, tapering toward the top. White body.
 */
function buildAriane1(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('ariane-1')!;
  const body = new THREE.MeshStandardMaterial({
    map: livery({ base: '#f4f4f2', flag: 'esa' }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const plain = heroWhite(0xf4f4f2);
  const frame = heroMetal(0xc0c4ca, 0.3);
  const dark = heroDark(0x1e2126);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * 0.04; // Ariane 1 3.8 m ~13:1
  const root = new THREE.Group();

  // First stage (L140): uniform cylinder, 4 Viking engines in a quad.
  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.44, 48), body);
  stage1.position.y = vehLen * 0.25;
  booster.add(stage1);
  booster.add(ringFrames(r, vehLen * 0.05, vehLen * 0.45, 6, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.44, dark));
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r,
      vehLen * 0.055,
      vehLen * 0.02,
      frame,
      eng,
    ),
  );
  const is1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, vehLen * 0.025, 48), dark);
  is1.position.y = vehLen * 0.485;
  booster.add(is1);
  root.add(booster);

  // Second (L33) + third (H8) stages — progressively slimmer.
  const upperStageBaseY = vehLen * 0.625;
  const upperStage = new THREE.Group();
  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.88, r * 0.88, vehLen * 0.2, 48),
    plain,
  );
  stage2.position.y = upperStageBaseY;
  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.65, r * 0.88, vehLen * 0.12, 48),
    plain,
  );
  stage3.position.y = vehLen * 0.785;
  upperStage.add(
    stage2,
    bell(r * 0.36, vehLen * 0.05, eng, vehLen * 0.515),
    stage3,
    bell(r * 0.26, vehLen * 0.04, eng, vehLen * 0.72),
  );
  root.add(upperStage);

  // Small slim conical fairing — the minimalist 1979 look.
  const fairingBaseY = vehLen * 0.875;
  const mkShell = (theta: number): THREE.Mesh =>
    new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.66, vehLen * 0.13, 20, 1, true, theta, Math.PI),
      plain,
    );
  const fairingL = mkShell(Math.PI / 2);
  const fairingR = mkShell(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: stage2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY,
    fairingBaseY,
    payloadMountY: vehLen * 0.82,
  };
}

/** Dispatch table — a dedicated silhouette per launcher; the rest fall back generic. */
/**
 * Delta II 7925 / 7925H — the turquoise Thor-derived first stage (RS-27A + two roll
 * verniers) ringed by nine white GEM solids (the three air-lit ones on longer nozzles), the
 * Delta-K second stage, and the 9.5 ft (2.9 m) fairing on a boat-tail over the 2.44 m body.
 * Proportions from the Payload Planners Guide: 38.9 m, 2.44 m core, 1.02 m GEMs, 8.5 m
 * fairing. The Star 48B third stage rides under the fairing with the spacecraft (the scene
 * draws it as the kick stage). Colours are from memory of launch photos, not verified.
 */
function buildDeltaII(vehLen: number): LauncherModel {
  const spec = getLauncherEngines('delta-ii')!;
  const deltaPaint = new THREE.MeshStandardMaterial({
    // a3-keep: vehicle paint colour, palette review at the end
    map: livery({
      base: '#3f9aa3', // a3-keep: vehicle paint colour, palette review at the end
      wordmark: { text: 'D E L T A', color: '#f4f6f7', size: 0.045, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(60),
  });
  const white = heroWhite(0xf1f2f0);
  const frame = heroMetal(0xbfc4c9, 0.32);
  const dark = heroDark(0x1d2024);
  const eng = heroMetal(0x3d4249, 0.5);
  const r = vehLen * 0.0314; // 2.44 m of 38.9 m
  const root = new THREE.Group();

  // ── Stage 1: isogrid LOX tank, centre body, fuel tank; RS-27A + 2 verniers.
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.59, 48), deltaPaint); // a3-keep: vehicle paint colour, palette review at the end
  s1.position.y = vehLen * 0.325;
  booster.add(s1);
  booster.add(ringFrames(r, vehLen * 0.06, vehLen * 0.6, 7, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * 0.6, dark));
  booster.add(
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r,
      vehLen * 0.045,
      vehLen * 0.03,
      frame,
      eng,
    ),
  );
  for (const sx of [-1, 1]) {
    const vern = detailBell(r * 0.12, vehLen * 0.018, frame, eng);
    vern.position.set(sx * r * 0.82, vehLen * 0.03, 0);
    booster.add(vern);
  }
  // Interstage (white) carrying the second stage + fairing loads.
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.05, 48), white);
  inter.position.y = vehLen * 0.645;
  booster.add(inter);
  root.add(booster);

  // ── Nine GEMs: 6 ground-lit, 3 air-lit (every third, longer nozzles), conical noses.
  const strapOnGroup = new THREE.Group();
  const rg = vehLen * 0.0131; // 1.02 m
  const gLen = vehLen * 0.29;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const air = (i + 1) % 3 === 0;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rg, rg, gLen, 20), white);
    body.position.y = vehLen * 0.03 + gLen / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(rg, vehLen * 0.035, 20), white);
    nose.position.y = vehLen * 0.03 + gLen + vehLen * 0.0175;
    const noz = detailBell(rg * 0.7, vehLen * (air ? 0.035 : 0.022), frame, eng);
    noz.position.y = vehLen * 0.03;
    g.add(body, nose, noz);
    g.position.set(Math.cos(a) * (r + rg * 0.95), 0, Math.sin(a) * (r + rg * 0.95));
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  // ── Stage 2 (Delta-K): short white body + guidance section, AJ10-118K.
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.11, 48), white);
  s2.position.y = vehLen * 0.725;
  upperStage.add(s2);
  upperStage.add(
    engineCluster(
      spec.stages[2].arrangement,
      spec.stages[2].mainNozzles,
      r,
      vehLen * 0.04,
      vehLen * 0.67,
      frame,
      eng,
    ),
  );
  root.add(upperStage);

  // ── 9.5 ft fairing: boat-tail from 2.44 m to 2.9 m, cylinder + ogive nose (bisector).
  const fairingBaseY = vehLen * 0.78;
  const fR = r * 1.19;
  const fH = vehLen * 0.2;
  const prof: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.5)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    prof.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.8, fR * 0.04),
        fH * (0.5 + 0.5 * t),
      ),
    );
  }
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 32, theta, Math.PI), white);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(fR, r, vehLen * 0.02, 40, 1, true), white);
  tail.position.y = fairingBaseY - vehLen * 0.01;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR, tail);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: vehLen * 0.725,
    fairingBaseY,
    payloadMountY: vehLen * 0.8,
    strapOns: strapOnGroup,
  };
}

/**
 * Atlas with an upper stage — Atlas SLV-3C/3D + Centaur (Mariner 9/10, Pioneer 10/11) and
 * Atlas LV-3 + Agena D (Mariner 4). The Atlas is a stage and a half: the flared booster skirt
 * with its two big chambers drops at BECO (a separable strap-on group here) while the
 * stainless balloon tank flies on with the sustainer and two verniers. Centaur: 3.05 m, the
 * Atlas's own width, its LH2 tank in insulation panels under a conical-cylindrical nose
 * fairing. Agena: a slim 1.52 m stage on a tapered adapter under a small shroud. Proportions
 * from NASA TM X-2278 / TM X-1826; colours (bare steel Atlas, white upper stages) from the
 * reports' materials, not verified against photos.
 */
function buildAtlasUpper(vehLen: number, upper: 'centaur' | 'agena'): LauncherModel {
  const steel = heroMetal(0xc9ccd0, 0.55);
  const white = heroWhite(0xf0f1ef);
  const frame = heroMetal(0xaeb3b8, 0.4);
  const dark = heroDark(0x1d2024);
  const eng = heroMetal(0x3d4249, 0.5);
  const centaur = upper === 'centaur';
  const r = vehLen * (centaur ? 0.0443 : 0.0424); // 3.05 m of 34.4 / 36 m
  const root = new THREE.Group();

  // ── Atlas tank + sustainer (stage 0, flies on after BECO).
  const booster = new THREE.Group();
  const tankTop = centaur ? 0.62 : 0.55;
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, vehLen * (tankTop - 0.03), 48),
    steel,
  );
  tank.position.y = vehLen * (0.03 + (tankTop - 0.03) / 2);
  booster.add(tank);
  booster.add(ringFrames(r, vehLen * 0.08, vehLen * tankTop, 6, frame));
  booster.add(raceway(r, vehLen * 0.08, vehLen * tankTop, dark));
  const sustainer = detailBell(r * 0.26, vehLen * 0.045, frame, eng);
  sustainer.position.y = vehLen * 0.03;
  booster.add(sustainer);
  for (const sz of [-1, 1]) {
    const vern = detailBell(r * 0.1, vehLen * 0.015, frame, eng);
    vern.position.set(0, vehLen * 0.05, sz * r * 1.02);
    booster.add(vern);
  }
  // Forward end: Centaur's interstage adapter at full width; Agena's tank taper + cone.
  let stage1Top: number;
  if (centaur) {
    const adapter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.045, 48), white);
    adapter.position.y = vehLen * (tankTop + 0.0225);
    booster.add(adapter);
    stage1Top = tankTop + 0.045;
  } else {
    const rA = vehLen * 0.0211; // Agena 1.52 m
    const taper = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r, vehLen * 0.05, 48), steel);
    taper.position.y = vehLen * (tankTop + 0.025);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(rA, r * 0.66, vehLen * 0.04, 40), white);
    cone.position.y = vehLen * (tankTop + 0.07);
    booster.add(taper, cone);
    stage1Top = tankTop + 0.09;
  }
  root.add(booster);

  // ── Booster section: flared skirt + two big chambers, jettisoned at BECO.
  // One child per chamber (the scene lights one flame per strap-on child), plus the skirt.
  const strapOnGroup = new THREE.Group();
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.02, r * 1.3, vehLen * 0.11, 48, 1, true),
    steel,
  );
  skirt.position.y = vehLen * 0.085;
  skirt.userData.noFlame = true;
  for (const sx of [-1, 1]) {
    const chamber = new THREE.Group();
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.32, r * 0.42, vehLen * 0.1, 20),
      steel,
    );
    pod.position.y = vehLen * 0.08;
    const b = detailBell(r * 0.36, vehLen * 0.05, frame, eng);
    b.position.y = vehLen * 0.03;
    chamber.add(pod, b);
    chamber.position.x = sx * r * 1.25;
    strapOnGroup.add(chamber);
  }
  strapOnGroup.add(skirt);
  root.add(strapOnGroup);

  // ── Upper stage.
  const upperStage = new THREE.Group();
  let upperBody: THREE.Mesh;
  let fairingBaseY: number;
  let fR: number;
  let fH: number;
  let payloadMountY: number;
  if (centaur) {
    upperBody = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.2, 48), white);
    upperBody.position.y = vehLen * (stage1Top + 0.1);
    upperStage.add(upperBody);
    upperStage.add(
      ringFrames(r, vehLen * (stage1Top + 0.02), vehLen * (stage1Top + 0.19), 4, frame),
    );
    upperStage.add(engineCluster('pair', 2, r, vehLen * 0.035, vehLen * stage1Top, frame, eng));
    fairingBaseY = vehLen * (stage1Top + 0.2);
    fR = r;
    fH = vehLen * (1 - stage1Top - 0.2);
    payloadMountY = fairingBaseY + vehLen * 0.02;
  } else {
    const rA = vehLen * 0.0211;
    upperBody = new THREE.Mesh(new THREE.CylinderGeometry(rA, rA, vehLen * 0.175, 32), white);
    upperBody.position.y = vehLen * (stage1Top + 0.0875);
    upperStage.add(upperBody);
    upperStage.add(bell(rA * 0.55, vehLen * 0.03, eng, vehLen * stage1Top));
    fairingBaseY = vehLen * (stage1Top + 0.175);
    fR = vehLen * 0.023; // 1.66 m shroud
    fH = vehLen * 0.11;
    payloadMountY = fairingBaseY + vehLen * 0.015;
  }
  root.add(upperStage);

  // ── Nose fairing: cylinder, cone, rounded cap (conical-cylindrical).
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, fH * 0.45),
    new THREE.Vector2(fR * 0.55, fH * 0.85),
    new THREE.Vector2(fR * 0.3, fH * 0.96),
    new THREE.Vector2(0, fH),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 32, theta, Math.PI), white);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: tank,
    upperStage,
    upperPlumeAnchor: upperBody,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: upperBody.position.y,
    fairingBaseY,
    payloadMountY,
    strapOns: strapOnGroup,
  };
}

/**
 * The Titan family on the 3.05 m Titan core — Titan II(23)G (Clementine): two core stages
 * under a payload fairing; Titan IIIE-Centaur (Viking, Voyager): two 3.05 m five-segment
 * UA1205 solids lift it off (the core lights at ~110 s), the interstage adapter, and the
 * Centaur inside the 4.27 m Centaur Standard Shroud on a boat-tail; Titan IVB-Centaur
 * (Cassini): 3.2 m, 34 m SRMUs and a 5.1 m, 20 m fairing that encloses the 4.3 m Centaur.
 * Proportions from the Titan IIIE Systems Summary, TM X-71692, the Cassini press kit and ESA;
 * colours (light-grey core, white solids and shrouds) not verified against photos.
 */
function buildTitan(vehLen: number, variant: 'ii-g' | 'iiie' | 'ivb'): LauncherModel {
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#e4e6e8',
      wordmark: { text: 'U S A F', color: '#20242c', size: 0.04, y: 0.5 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.16,
    roughnessMap: stringerRoughness(50),
  });
  const plain = heroWhite(0xeef0f1);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const dark = heroDark(0x1a1c20);
  const eng = heroMetal(0x40454d, 0.5);
  const heightM = variant === 'ii-g' ? 36 : variant === 'iiie' ? 48.8 : 55.9;
  const r = vehLen * (1.525 / heightM); // the 3.05 m core
  // Stage-1 top and stage-2 top, in vehicle lengths.
  const [s1Top, s2Top] =
    variant === 'ii-g' ? [0.65, 0.87] : variant === 'iiie' ? [0.42, 0.565] : [0.47, 0.6];
  const root = new THREE.Group();

  // ── Core stage 1 (LR87, two chambers).
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * (s1Top - 0.03), 48), body);
  s1.position.y = vehLen * (0.03 + (s1Top - 0.03) / 2);
  booster.add(s1);
  booster.add(ringFrames(r, vehLen * 0.06, vehLen * s1Top, 6, frame));
  booster.add(raceway(r, vehLen * 0.06, vehLen * s1Top, dark));
  booster.add(engineCluster('pair', 2, r, vehLen * 0.045, vehLen * 0.03, frame, eng));
  root.add(booster);

  // ── Solids: two UA1205 (IIIE) or SRMU (IVB), on opposite sides.
  let strapOnGroup: THREE.Group | undefined;
  if (variant !== 'ii-g') {
    strapOnGroup = new THREE.Group();
    const rs = variant === 'iiie' ? r : vehLen * (1.6 / heightM);
    const len = vehLen * (variant === 'iiie' ? 25.9 / heightM : 34.2 / heightM) - vehLen * 0.05;
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      const sBody = new THREE.Mesh(new THREE.CylinderGeometry(rs, rs, len, 32), plain);
      sBody.position.y = vehLen * 0.03 + len / 2;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(rs, vehLen * 0.05, 32), plain);
      nose.position.y = vehLen * 0.03 + len + vehLen * 0.025;
      const noz = detailBell(rs * 0.6, vehLen * 0.04, frame, eng);
      noz.position.y = vehLen * 0.03;
      g.add(sBody, nose, noz);
      if (variant === 'iiie') {
        // The liquid-injection TVC tank riding alongside each motor.
        const tvc = new THREE.Mesh(
          new THREE.CylinderGeometry(rs * 0.35, rs * 0.35, len * 0.26, 16),
          plain,
        );
        tvc.position.set(0, vehLen * 0.03 + len * 0.3, rs * 1.15);
        g.add(tvc);
      }
      g.position.x = sx * (r + rs * 1.02);
      strapOnGroup.add(g);
    }
    root.add(strapOnGroup);
  }

  // ── Core stage 2 (LR91), plus the Titan/Centaur interstage adapter on the IIIE.
  const midStage = variant === 'ii-g' ? undefined : new THREE.Group();
  const stage2Host = midStage ?? new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * (s2Top - s1Top), 48), plain);
  s2.position.y = vehLen * (s1Top + (s2Top - s1Top) / 2);
  stage2Host.add(s2);
  stage2Host.add(engineCluster('single', 1, r, vehLen * 0.035, vehLen * s1Top, frame, eng));
  let centaurBase = s2Top;
  if (variant === 'iiie') {
    const isa = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.06, 48), plain);
    isa.position.y = vehLen * (s2Top + 0.03);
    stage2Host.add(isa);
    centaurBase = s2Top + 0.06;
  }
  root.add(stage2Host);

  // ── Upper stage: the Centaur (IIIE / IVB, inside the shroud), or stage 2 itself (II G).
  let upperStage: THREE.Group;
  let upperBody: THREE.Mesh;
  if (variant === 'ii-g') {
    upperStage = stage2Host;
    upperBody = s2;
  } else {
    upperStage = new THREE.Group();
    const rc = variant === 'iiie' ? r : vehLen * (2.15 / heightM);
    upperBody = new THREE.Mesh(
      new THREE.CylinderGeometry(rc, rc, vehLen * (9.2 / heightM), 40),
      plain,
    );
    upperBody.position.y = vehLen * (centaurBase + 4.6 / heightM + 0.02);
    upperStage.add(upperBody);
    upperStage.add(
      engineCluster('pair', 2, rc, vehLen * 0.03, vehLen * (centaurBase + 0.02), frame, eng),
    );
    root.add(upperStage);
  }

  // ── Shroud: II G payload fairing; IIIE Centaur Standard Shroud (4.27 m, biconic nose) on a
  //    boat-tail from the core; IVB 5.1 m fairing enclosing the Centaur.
  const fR =
    variant === 'ii-g'
      ? r
      : variant === 'iiie'
        ? vehLen * (2.135 / heightM)
        : vehLen * (2.55 / heightM);
  const fairingBaseY =
    vehLen * (variant === 'ii-g' ? s2Top : s2Top + (variant === 'iiie' ? 0.08 : 0.04));
  const fH = vehLen - fairingBaseY;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, fH * 0.7),
    new THREE.Vector2(fR * 0.62, fH * 0.88),
    new THREE.Vector2(fR * 0.22, fH * 0.98),
    new THREE.Vector2(0, fH),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 36, theta, Math.PI), plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  if (fR > r * 1.02) {
    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(fR, r, vehLen * 0.025, 40, 1, true),
      plain,
    );
    tail.position.y = fairingBaseY - vehLen * 0.0125;
    fairingGroup.add(tail);
  }
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    finalPlumeAnchor: variant === 'ii-g' ? undefined : upperBody,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: upperBody.position.y,
    fairingBaseY,
    payloadMountY:
      variant === 'ii-g'
        ? fairingBaseY + vehLen * 0.02
        : upperBody.position.y + vehLen * (4.6 / heightM) + vehLen * 0.01,
    midStage,
    strapOns: strapOnGroup,
  };
}

/**
 * Falcon Heavy — three Falcon 9 first-stage cores side by side (3.7 m, 9 Merlin 1D each):
 * the side boosters capped by nose cones, with grid fins and landing legs (recovered on
 * Psyche and USSF-52), the centre core without them (expended on all three of Orrery's
 * flights) carrying the black interstage, the Merlin Vacuum second stage and the 5.2 m
 * fairing. Proportions from the Falcon 9 / Falcon Heavy figures (70 m, 3.7 m cores, 13.2 m
 * fairing); colours from memory of launch photos, not verified.
 */
function buildFalconHeavy(vehLen: number): LauncherModel {
  const white = heroWhite(0xf2f4f6);
  const black = heroDark(0x1a1c20);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = vehLen * 0.0264; // 3.7 m of 70 m
  const livMat = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#f2f4f6',
      wordmark: { text: 'S P A C E X', color: '#18191c', size: 0.05, y: 0.58 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.12,
    roughnessMap: stringerRoughness(60),
  });
  const coreLen = vehLen * 0.6;
  const root = new THREE.Group();

  // ── Centre core: F9 first stage + black interstage (no fins or legs — expended).
  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, coreLen, 48), livMat);
  core.position.y = vehLen * 0.03 + coreLen / 2;
  booster.add(core);
  booster.add(ringFrames(r, vehLen * 0.06, vehLen * 0.6, 6, frame));
  booster.add(engineCluster('octaweb-9', 9, r, vehLen * 0.035, vehLen * 0.03, frame, eng));
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.04, 48), black);
  inter.position.y = vehLen * 0.03 + coreLen + vehLen * 0.02;
  booster.add(inter);
  root.add(booster);

  // ── Side boosters: F9 cores with nose cones, grid fins and landing legs.
  const strapOnGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, coreLen, 48), white);
    b.position.y = vehLen * 0.03 + coreLen / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(r, vehLen * 0.07, 40), white);
    nose.position.y = vehLen * 0.03 + coreLen + vehLen * 0.035;
    g.add(b, nose, engineCluster('octaweb-9', 9, r, vehLen * 0.035, vehLen * 0.03, frame, eng));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, vehLen * 0.13, r * 0.08), black);
      leg.position.set(Math.cos(a) * r * 1.02, vehLen * 0.095, Math.sin(a) * r * 1.02);
      leg.rotation.y = -a;
      leg.userData.landingLegAngle = a;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(r * 0.4, vehLen * 0.012, r * 0.12), frame);
      fin.position.set(
        Math.cos(a) * r * 1.12,
        vehLen * 0.03 + coreLen - vehLen * 0.02,
        Math.sin(a) * r * 1.12,
      );
      fin.rotation.y = -a;
      g.add(leg, fin);
    }
    g.position.x = sx * r * 2.04;
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  // ── Second stage: single Merlin Vacuum.
  const s2Bottom = vehLen * 0.03 + coreLen + vehLen * 0.04;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.15, 48), white);
  s2.position.y = s2Bottom + vehLen * 0.075;
  upperStage.add(s2);
  upperStage.add(engineCluster('single', 1, r, vehLen * 0.05, s2Bottom, frame, eng));
  root.add(upperStage);

  // ── 5.2 m ogive fairing (hammerhead over the 3.7 m body).
  const fairingBaseY = s2Bottom + vehLen * 0.15;
  const fR = r * 1.4;
  const fH = vehLen - fairingBaseY;
  const ogive: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.42)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    ogive.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        fH * (0.42 + 0.58 * t),
      ),
    );
  }
  const mkFairing = (thetaStart: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(ogive, 28, thetaStart, Math.PI), white);
  const fairingL = mkFairing(Math.PI / 2);
  const fairingR = mkFairing(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: s2.position.y,
    fairingBaseY,
    payloadMountY: fairingBaseY + vehLen * 0.02,
    strapOns: strapOnGroup,
  };
}

/**
 * Athena II (Lunar Prospector) — an all-solid stack on the 2.36 m Castor 120: two Castor 120
 * stages joined by an aluminium interstage, the Orbus 21D third stage, the hydrazine Orbit
 * Adjust Module on top of it, and the 92-inch fairing with its 15° conical taper over the
 * spacecraft and its Star 37 TLI stage. Proportions from the Lunar Prospector Mission
 * Handbook and Wikipedia (28.2 m; Castor 120 8.8 m; Orbus 21D 3.15 m; OAM ~1 m); colours from
 * memory (white fairing, light casings), not verified against photos.
 */
function buildAthenaII(vehLen: number): LauncherModel {
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#e8eaec',
      wordmark: { text: 'A T H E N A', color: '#1c2a4a', size: 0.05, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(40),
  });
  const plain = heroWhite(0xeef0f1);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const dark = heroDark(0x2a2d33);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * (1.18 / 28.2);
  const root = new THREE.Group();

  // ── Stage 1 Castor 120.
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.31, 40), body);
  s1.position.y = vehLen * (0.02 + 0.155);
  booster.add(s1, ringFrames(r, vehLen * 0.04, vehLen * 0.31, 3, frame));
  const n1 = detailBell(r * 0.55, vehLen * 0.035, frame, eng);
  n1.position.y = vehLen * 0.02;
  booster.add(n1);
  root.add(booster);

  // ── Stage 2 Castor 120 (the interstage below it is bridged as an adapter).
  const midStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.31, 40), plain);
  s2.position.y = vehLen * (0.37 + 0.155);
  midStage.add(s2, ringFrames(r, vehLen * 0.39, vehLen * 0.66, 3, frame));
  const n2 = detailBell(r * 0.6, vehLen * 0.04, frame, eng);
  n2.position.y = vehLen * 0.37;
  midStage.add(n2);
  root.add(midStage);

  // ── Stage 3 Orbus 21D, and the Orbit Adjust Module on top of it.
  const upperStage = new THREE.Group();
  const s3 = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.99, r * 0.99, vehLen * 0.11, 40),
    plain,
  );
  s3.position.y = vehLen * (0.7 + 0.055);
  const n3 = detailBell(r * 0.42, vehLen * 0.03, frame, eng);
  n3.position.y = vehLen * 0.7;
  const oam = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.99, r * 0.99, vehLen * 0.035, 40),
    dark,
  );
  oam.position.y = vehLen * (0.81 + 0.0175);
  upperStage.add(s3, n3, oam);
  root.add(upperStage);

  // ── 92-inch fairing: barrel, 15° cone, rounded nose.
  const fairingBaseY = vehLen * 0.845;
  const fR = r * (1.17 / 1.18);
  const fH = vehLen - fairingBaseY;
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(fR, 0),
    new THREE.Vector2(fR, fH * 0.45),
    new THREE.Vector2(fR * 0.32, fH * 0.95),
    new THREE.Vector2(0, fH),
  ];
  const mkHalf = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 36, theta, Math.PI), plain);
  const fairingL = mkHalf(Math.PI / 2);
  const fairingR = mkHalf(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    finalPlumeAnchor: s3,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: s3.position.y,
    fairingBaseY,
    payloadMountY: fairingBaseY + vehLen * 0.01,
    midStage,
  };
}

/**
 * Delta IV Heavy (Parker Solar Probe) — three 5.1 m Common Booster Cores side by side, each
 * with one RS-68A: the port and starboard CBCs under nose caps, the centre CBC carrying the
 * 5 m Delta Cryogenic Second Stage (RL10B-2) and the 19.1 m (62.7 ft) composite fairing.
 * Proportions from the ULA Parker booklet and Wikipedia (71 m; CBC 40.8 m; DCSS 12 m);
 * colours from memory (orange spray-on foam cores, white fairing), not verified.
 */
function buildDeltaIVHeavy(vehLen: number): LauncherModel {
  const foam = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#d9863c',
      wordmark: { text: 'U L A', color: '#1c2333', size: 0.06, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.75,
    metalness: 0.04,
    roughnessMap: stringerRoughness(30),
  });
  const foamPlain = new THREE.MeshStandardMaterial({ color: 0xd9863c, roughness: 0.78 });
  const white = heroWhite(0xf0f1f2);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const eng = heroMetal(0x40454d, 0.5);
  const r = vehLen * (2.55 / 71);
  const cbcLen = vehLen * 0.575;
  const base = vehLen * 0.015;
  const root = new THREE.Group();

  // ── Centre CBC.
  const booster = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r, r, cbcLen, 48), foam);
  core.position.y = base + cbcLen / 2;
  booster.add(core, ringFrames(r, base + vehLen * 0.03, base + cbcLen, 6, frame));
  const coreBell = detailBell(r * 0.5, vehLen * 0.04, frame, eng);
  coreBell.position.y = base;
  booster.add(coreBell);
  root.add(booster);

  // ── Port and starboard CBCs with nose caps.
  const strapOnGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, cbcLen, 48), foamPlain);
    b.position.y = base + cbcLen / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(r, vehLen * 0.06, 40), foamPlain);
    nose.position.y = base + cbcLen + vehLen * 0.03;
    const bellS = detailBell(r * 0.5, vehLen * 0.04, frame, eng);
    bellS.position.y = base;
    g.add(b, nose, bellS);
    g.position.x = sx * r * 2.04;
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  // ── DCSS 5 m.
  const s2Bottom = base + cbcLen + vehLen * 0.005;
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.13, 48), white);
  s2.position.y = s2Bottom + vehLen * 0.065;
  upperStage.add(s2);
  const s2Bell = detailBell(r * 0.32, vehLen * 0.04, frame, eng);
  s2Bell.position.y = s2Bottom;
  upperStage.add(s2Bell);
  root.add(upperStage);

  // ── 5 m composite fairing (bisector): barrel and ogive nose.
  const fairingBaseY = s2Bottom + vehLen * 0.13;
  const fR = r * 0.98;
  const fH = vehLen - fairingBaseY;
  const ogive: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.5)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    ogive.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        fH * (0.5 + 0.5 * t),
      ),
    );
  }
  const mkFairing = (thetaStart: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(ogive, 28, thetaStart, Math.PI), white);
  const fairingL = mkFairing(Math.PI / 2);
  const fairingR = mkFairing(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: s2.position.y,
    fairingBaseY,
    payloadMountY: fairingBaseY + vehLen * 0.02,
    strapOns: strapOnGroup,
  };
}

/**
 * New Glenn (Blue Moon MK1) — a single 7 m stick: GS1 (57.5 m, seven BE-4 — one centre, six
 * around it — with landing legs and the aft strakes), GS2 (23.4 m, two BE-3U) and the 7 m
 * ogive fairing. Proportions from Wikipedia (98 m; GS1 57.5 m; GS2 23.4 m; the fairing and
 * interstage take the remaining 17.1 m); colours from memory (white/light-grey body, blue
 * lettering), not verified against photos.
 */
function buildNewGlenn(vehLen: number): LauncherModel {
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#eceef0',
      wordmark: { text: 'N E W   G L E N N', color: '#1d3f8f', size: 0.045, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.12,
    roughnessMap: stringerRoughness(60),
  });
  const white = heroWhite(0xeef0f2);
  const dark = heroDark(0x23262c);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = vehLen * (3.5 / 98);
  const base = vehLen * 0.025;
  const s1Len = vehLen * (57.5 / 98) - base;
  const root = new THREE.Group();

  // ── GS1: seven BE-4, legs and the four aft strakes.
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, s1Len, 56), body);
  s1.position.y = base + s1Len / 2;
  booster.add(s1, ringFrames(r, base + vehLen * 0.04, base + s1Len, 6, frame));
  booster.add(engineCluster('cross-5', 7, r, vehLen * 0.025, base, frame, eng));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(r * 0.1, vehLen * 0.07, r * 0.07), dark);
    leg.position.set(Math.cos(a) * r * 1.02, base + vehLen * 0.035, Math.sin(a) * r * 1.02);
    leg.rotation.y = -a;
    leg.userData.landingLegAngle = a;
    booster.add(leg);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strake = new THREE.Mesh(new THREE.BoxGeometry(r * 0.32, vehLen * 0.05, r * 0.05), white);
    strake.position.set(Math.cos(a) * r * 1.14, base + vehLen * 0.06, Math.sin(a) * r * 1.14);
    strake.rotation.y = -a;
    booster.add(strake);
  }
  root.add(booster);

  // ── GS2: two BE-3U.
  const s2Bottom = base + s1Len + vehLen * 0.005;
  const s2Len = vehLen * (23.4 / 98);
  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, s2Len, 56), white);
  s2.position.y = s2Bottom + s2Len / 2;
  upperStage.add(s2);
  upperStage.add(engineCluster('pair', 2, r, vehLen * 0.03, s2Bottom, frame, eng));
  root.add(upperStage);

  // ── 7 m ogive fairing.
  const fairingBaseY = s2Bottom + s2Len;
  const fR = r;
  const fH = vehLen - fairingBaseY;
  const ogive: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.3)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    ogive.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        fH * (0.3 + 0.7 * t),
      ),
    );
  }
  const mkFairing = (thetaStart: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(ogive, 32, thetaStart, Math.PI), white);
  const fairingL = mkFairing(Math.PI / 2);
  const fairingR = mkFairing(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: s2.position.y,
    fairingBaseY,
    payloadMountY: fairingBaseY + vehLen * 0.01,
  };
}

/**
 * Proton-M / Briz-M (ExoMars 2016) at its real 58.2 m: the 4.1 m first stage with six
 * outboard fuel tanks (7.4 m across), each over an RD-276; the 4.1 m second (3× RD-0210 +
 * RD-0211) and third stages (RD-0213 + the RD-0214 vernier); and the 4.35 m, 15.255 m
 * fairing over Briz-M (4.0 m, its drop tank wrapped around the core) and the probe. The
 * third stage drops at SECO; Briz-M rides on and makes the departure burns. Dimensions from
 * Wikipedia and the ILS Proton Mission Planner's Guide; colours (grey-green Proton, white
 * fairing) from memory, not verified.
 */
function buildProtonMBriz(vehLen: number): LauncherModel {
  const p = palette(0xdfe4dd, 0x9aaa9d);
  p.body.map = livery({ base: '#e2e6df', flag: 'rus' });
  p.body.roughnessMap = stringerRoughness(50);
  p.body.needsUpdate = true;
  const white = heroWhite(0xeef0f1);
  const frame = heroMetal(0xacb2ab, 0.3);
  const tankMat = heroMetal(0x9aaa9d, 0.34);
  const eng = heroMetal(0x3a3f47, 0.5);
  const H = 58.2;
  const m = (x: number): number => vehLen * (x / H);
  const r = m(2.05);
  const s1Top = 0.375;
  const s2Top = 0.668;
  const s3Top = 0.738;
  const root = new THREE.Group();

  // ── Stage 1: central oxidizer tank + six outboard fuel tanks, each over an RD-276.
  const booster = new THREE.Group();
  const core1 = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, vehLen * (s1Top - 0.02), 48),
    p.body,
  );
  core1.position.y = vehLen * (0.02 + (s1Top - 0.02) / 2);
  booster.add(core1);
  const tankR = m(0.8);
  const tankLen = vehLen * (s1Top - 0.06);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * m(2.9);
    const z = Math.sin(a) * m(2.9);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(tankR, tankR, tankLen, 24), tankMat);
    tank.position.set(x, vehLen * 0.02 + tankLen / 2, z);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(tankR, vehLen * 0.03, 24), tankMat);
    nose.position.set(x, vehLen * 0.02 + tankLen + vehLen * 0.015, z);
    const b = detailBell(tankR * 0.75, vehLen * 0.035, frame, eng);
    b.position.set(x, vehLen * 0.02, z);
    booster.add(tank, nose, b);
  }
  root.add(booster);

  // ── Stage 2 (mid).
  const midStage = new THREE.Group();
  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, vehLen * (s2Top - s1Top), 48),
    p.body,
  );
  stage2.position.y = vehLen * (s1Top + (s2Top - s1Top) / 2);
  midStage.add(stage2, engineCluster('quad', 4, r, vehLen * 0.03, vehLen * s1Top, frame, eng));
  root.add(midStage);

  // ── Stage 3: drops at the third staging, under Briz-M.
  const lastCoreStage = new THREE.Group();
  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, vehLen * (s3Top - s2Top), 48),
    p.body,
  );
  stage3.position.y = vehLen * (s2Top + (s3Top - s2Top) / 2);
  lastCoreStage.add(
    stage3,
    engineCluster('single', 1, r, vehLen * 0.025, vehLen * s2Top, frame, eng),
  );
  root.add(lastCoreStage);

  // ── Briz-M: the core with its toroidal drop tank (APT) around it, inside the fairing.
  const upperStage = new THREE.Group();
  const brizBase = s3Top + 0.004;
  const brizLen = 2.61 / H;
  const briz = new THREE.Mesh(
    new THREE.CylinderGeometry(m(1.25), m(1.25), vehLen * brizLen, 32),
    white,
  );
  briz.position.y = vehLen * (brizBase + brizLen / 2);
  const apt = new THREE.Mesh(new THREE.TorusGeometry(m(1.55), m(0.45), 16, 40), white);
  apt.rotation.x = Math.PI / 2;
  apt.position.y = vehLen * (brizBase + brizLen * 0.4);
  const brizBell = detailBell(m(0.4), vehLen * 0.015, frame, eng);
  brizBell.position.y = vehLen * brizBase;
  upperStage.add(briz, apt, brizBell);
  root.add(upperStage);

  // ── 4.35 m fairing: barrel and ogive nose, from the top of stage 3.
  const fairingBaseY = vehLen * s3Top;
  const fR = m(2.175);
  const fH = vehLen - fairingBaseY;
  const ogive: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, fH * 0.55)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    ogive.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        fH * (0.55 + 0.45 * t),
      ),
    );
  }
  const mkFairing = (thetaStart: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(ogive, 32, thetaStart, Math.PI), white);
  const fairingL = mkFairing(Math.PI / 2);
  const fairingR = mkFairing(-Math.PI / 2);
  fairingL.position.y = fairingBaseY;
  fairingR.position.y = fairingBaseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: core1,
    upperStage,
    upperPlumeAnchor: stage2,
    finalPlumeAnchor: stage3,
    injectionPlumeAnchor: briz,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: briz.position.y,
    fairingBaseY,
    payloadMountY: vehLen * (brizBase + brizLen + 0.005),
    midStage,
    lastCoreStage,
  };
}

/** Clamshell ogive fairing standing on `baseY`: a barrel for `cylFrac` of its height, then an
 *  ogive to the tip at `baseY + shH`; an optional boat-tail flares from `tail.r` up to the barrel. */
function ogiveFairing(
  root: THREE.Group,
  mat: THREE.Material,
  baseY: number,
  shH: number,
  fR: number,
  cylFrac: number,
  tail?: { r: number; h: number },
): Pick<LauncherModel, 'fairingL' | 'fairingR' | 'fairingGroup'> {
  const prof: THREE.Vector2[] = [new THREE.Vector2(fR, 0), new THREE.Vector2(fR, shH * cylFrac)];
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    prof.push(
      new THREE.Vector2(
        Math.max(fR * Math.cos((t * Math.PI) / 2) ** 0.72, fR * 0.03),
        shH * (cylFrac + (1 - cylFrac) * t),
      ),
    );
  }
  const mk = (theta: number): THREE.Mesh =>
    new THREE.Mesh(new THREE.LatheGeometry(prof, 40, theta, Math.PI), mat);
  const fairingL = mk(Math.PI / 2);
  const fairingR = mk(-Math.PI / 2);
  fairingL.position.y = baseY;
  fairingR.position.y = baseY;
  const fairingGroup = new THREE.Group();
  fairingGroup.add(fairingL, fairingR);
  if (tail) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(fR, tail.r, tail.h, 40, 1, true), mat);
    t.position.y = baseY - tail.h / 2;
    fairingGroup.add(t);
  }
  root.add(fairingGroup);
  return { fairingL, fairingR, fairingGroup };
}

/** A solid-rocket or liquid strap-on: barrel, nose cone and one bell, base at `y0`. */
function barrelStrapOn(
  r: number,
  y0: number,
  barrelTop: number,
  top: number,
  mat: THREE.Material,
  bellMesh: THREE.Object3D,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, barrelTop - y0, 32), mat);
  body.position.y = (y0 + barrelTop) / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(r, top - barrelTop, 32), mat);
  nose.position.y = (barrelTop + top) / 2;
  bellMesh.position.y = y0;
  g.add(body, nose, bellMesh);
  return g;
}

/** Angles for `n` strap-ons round a core: opposite pairs on ±x, an X for four, even spacing else. */
function strapAngles(n: number): number[] {
  if (n === 2) return [0, Math.PI];
  if (n === 4) return [1, 3, 5, 7].map((k) => (k * Math.PI) / 4);
  return Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2 + Math.PI / 6);
}

/**
 * Antares 230+ — Northrop Grumman's Cygnus launcher: a 3.9 m RP-1/LOX first stage on two RD-181s,
 * topped by a Castor 30XL solid second stage that rides inside the 3.9 m fairing. Height (42.5 m)
 * and diameter (3.9 m) from Wikipedia; the first-stage / Castor split is estimated, not published.
 */
function buildAntares(vehLen: number): LauncherModel {
  const H = 42.5;
  const m = (x: number): number => vehLen * (x / H);
  const body = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#eceff2',
      wordmark: { text: 'A N T A R E S', color: '#1b3a6b', size: 0.05, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const white = heroWhite(0xeceff2);
  const castorMat = heroMetal(0x8c929a, 0.4);
  const dark = heroDark(0x1c1f24);
  const frame = heroMetal(0xc4c8ce, 0.3);
  const eng = heroMetal(0x40454d, 0.5);
  const r = m(1.95);
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(25.4), 48), body);
  stage1.position.y = m(2.5 + 12.7);
  booster.add(stage1, ringFrames(r, m(4), m(26.5), 6, frame), raceway(r, m(3), m(27.5), dark));
  booster.add(engineCluster('pair', 2, r, m(2.5), m(2.5), frame, eng)); // two RD-181
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(1.1), 48), dark);
  inter.position.y = m(27.9 + 0.55);
  booster.add(inter);
  root.add(booster);

  const upperStage = new THREE.Group();
  const castor = new THREE.Mesh(
    new THREE.CylinderGeometry(m(1.17), m(1.17), m(5.9), 36),
    castorMat,
  );
  castor.position.y = m(29.0 + 2.95);
  const castorBell = detailBell(m(0.5), m(1.4), frame, eng);
  castorBell.position.y = m(29.0);
  upperStage.add(castor, castorBell);
  root.add(upperStage);

  const fairingBaseY = m(29.0);
  const fair = ogiveFairing(root, white, fairingBaseY, m(13.5), r, 0.6);
  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: castor,
    ...fair,
    upperStageBaseY: castor.position.y,
    fairingBaseY,
    payloadMountY: m(35.3),
  };
}

/**
 * Isar Aerospace Spectrum — 28 m, 2 m, two stages: nine Aquila engines on the first, one on the
 * second (Wikipedia, ESA). The carbon-composite stages are black, the interstage band, skirt and
 * ogive fairing white (ESA photo of the vehicle on the pad at Andøya, 2025). The stage, interstage
 * and fairing lengths are judged from that photo, not published. No marks.
 */
function buildSpectrum(vehLen: number): LauncherModel {
  const H = 28;
  const m = (x: number): number => vehLen * (x / H);
  const carbon = new THREE.MeshStandardMaterial({
    color: 0x1b1c20,
    roughness: 0.42,
    metalness: 0.22,
    roughnessMap: stringerRoughness(40),
  });
  const white = heroWhite(0xeef0f2);
  const dark = heroDark(0x111215);
  const frame = heroMetal(0xb9bec6, 0.3);
  const eng = heroMetal(0x3c4048, 0.5);
  const r = m(1.0);
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(16.9), 48), carbon);
  stage1.position.y = m(0.9 + 8.45);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, m(1.2), 48), white);
  skirt.position.y = m(0.9 + 0.6);
  booster.add(
    stage1,
    skirt,
    ringFrames(r, m(2.4), m(17.3), 5, frame),
    raceway(r, m(2.2), m(17.6), dark),
  );
  booster.add(engineCluster('octaweb-9', 9, r, m(0.9), m(0.9), frame, eng)); // nine Aquila
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(2.4), 48), white);
  inter.position.y = m(17.8 + 1.2);
  booster.add(inter);
  root.add(booster);

  const upperStage = new THREE.Group();
  const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(2.8), 48), carbon);
  stage2.position.y = m(20.2 + 1.4);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, m(0.5), 48), dark);
  ring.position.y = m(23.0 + 0.25);
  const vacBell = detailBell(m(0.45), m(1.3), frame, eng); // the vacuum Aquila, in the interstage
  vacBell.position.y = m(20.2);
  upperStage.add(stage2, ring, vacBell);
  root.add(upperStage);

  const fairingBaseY = m(23.5);
  const fair = ogiveFairing(root, white, fairingBaseY, m(4.5), r, 0.42);
  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: stage2,
    ...fair,
    upperStageBaseY: stage2.position.y,
    fairingBaseY,
    payloadMountY: m(23.7),
  };
}

/**
 * Vega and Vega C — Avio's four-stage solid stack with the liquid AVUM on top, under a
 * two-shell fairing. Vega: 30 m, 3 m, P80 (3 m, ~11.7 m), Zefiro 23 (1.9 m, ~7.5 m), Zefiro 9
 * (1.9 m, ~3.85 m), AVUM (1.9 m, ~1.7 m) and a 2.6 m x 7.9 m fairing (ESA Vega page, Wikipedia
 * Vega / P80 / Zefiro, Arianespace VV04 launch kit). Vega C: 35 m, P120C (3.4 m, ~13.5 m), Zefiro
 * 40 (2.3 m, ~7.6 m), the same Zefiro 9, AVUM+ and a 3.3 m fairing over 9 m tall (ESA Vega-C
 * page, Wikipedia Vega C / P120 / Zefiro, Vega C User's Manual Issue 0 Rev 0). The stage lengths
 * are the "~" figures; their positions are estimated from the published height and photographs,
 * the Zefiro 9 base nested ~0.9 m into the interstage below it. The Vega C fairing height
 * (9.9 m) is from memory, not checked. Livery (white solids, dark interstages) from photographs.
 */
function buildVegaFamily(vehLen: number, id: 'vega' | 'vega-c'): LauncherModel {
  const c = id === 'vega-c';
  const spec = getLauncherEngines(id)!;
  const H = c ? 35 : 30;
  const m = (x: number): number => vehLen * (x / H);
  const r1 = m(c ? 1.7 : 1.5); // P80 / P120C
  const r2 = m(c ? 1.15 : 0.95); // Zefiro 23 / Zefiro 40
  const r3 = m(0.95); // Zefiro 9 and the AVUM
  const fR = m(c ? 1.65 : 1.3);
  const l1 = c ? 13.5 : 11.7;
  const l2 = c ? 7.6 : 7.5;
  const nest = c ? 0 : 0.9;
  const z2 = l1; // Zefiro 23 / 40 base
  const z3 = z2 + l2 - nest; // Zefiro 9 base
  const av = z3 + 3.85; // AVUM base
  const fairH = c ? 9.9 : 7.9;
  const solid = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#d9dbdc',
      wordmark: { text: c ? 'V E G A  C' : 'V E G A', color: '#14161b', size: 0.05, y: 0.55 },
      flag: 'esa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const grey = heroWhite(0xd2d4d6);
  const white = heroWhite(0xeceef0);
  const dark = heroDark(0x1d2024);
  const frame = heroMetal(0xb9bec6, 0.3);
  const eng = heroMetal(0x3c4048, 0.5);
  const root = new THREE.Group();

  // P80 / P120C: one nozzle, dark forward skirt.
  const booster = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(r1, r1, m(l1), 48), solid);
  s1.position.y = m(l1 / 2);
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(r1 * 1.005, r1 * 1.005, m(0.7), 48),
    dark,
  );
  skirt.position.y = m(l1 - 0.35);
  booster.add(s1, skirt, ringFrames(r1, m(2), m(l1 - 1.2), 4, frame));
  booster.add(
    engineCluster(
      spec.stages[0].arrangement,
      spec.stages[0].mainNozzles,
      r1,
      m(2.2),
      m(0.6),
      frame,
      eng,
    ),
  );
  root.add(booster);

  // Zefiro 23 / 40: drops at the second staging.
  const midStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r2, r2, m(l2), 48), grey);
  s2.position.y = m(z2 + l2 / 2);
  const s2band = new THREE.Mesh(new THREE.CylinderGeometry(r2 * 1.01, r2 * 1.01, m(0.5), 48), dark);
  s2band.position.y = m(z2 + 0.25);
  midStage.add(
    s2,
    s2band,
    engineCluster(
      spec.stages[1].arrangement,
      spec.stages[1].mainNozzles,
      r2,
      m(1.2),
      m(z2),
      frame,
      eng,
    ),
  );
  root.add(midStage);

  // Zefiro 9: drops at the third staging, under the AVUM.
  const lastCoreStage = new THREE.Group();
  const s3 = new THREE.Mesh(new THREE.CylinderGeometry(r3, r3, m(3.85), 48), grey);
  s3.position.y = m(z3 + 3.85 / 2);
  const s3band = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 1.01, r3 * 1.01, m(0.4), 48), dark);
  s3band.position.y = m(z3 + 0.2);
  lastCoreStage.add(
    s3,
    s3band,
    engineCluster(
      spec.stages[2].arrangement,
      spec.stages[2].mainNozzles,
      r3,
      m(0.8),
      m(z3),
      frame,
      eng,
    ),
  );
  root.add(lastCoreStage);

  // AVUM / AVUM+: short liquid stage with the RD-843, inside the fairing.
  const upperStage = new THREE.Group();
  const avum = new THREE.Mesh(new THREE.CylinderGeometry(r3, r3, m(1.7), 48), white);
  avum.position.y = m(av + 0.85);
  upperStage.add(
    avum,
    engineCluster(
      spec.stages[3].arrangement,
      spec.stages[3].mainNozzles,
      r3,
      m(0.5),
      m(av),
      frame,
      eng,
    ),
  );
  root.add(upperStage);

  const fairingBaseY = m(H - fairH);
  const fair = ogiveFairing(root, white, fairingBaseY, m(fairH), fR, 0.5);
  return {
    root,
    booster,
    boosterPlumeAnchor: s1,
    upperStage,
    upperPlumeAnchor: s2,
    finalPlumeAnchor: s3,
    injectionPlumeAnchor: avum,
    midStage,
    lastCoreStage,
    ...fair,
    upperStageBaseY: avum.position.y,
    fairingBaseY,
    payloadMountY: m(av + 1.9),
  };
}

/**
 * Ariane 6 — the 5.4 m Vulcain 2.1 core (LLPM), the Vinci upper stage (ULPM) and the 20 m
 * fairing, with two (A62) or four (A64) 3.4 m × 13.5 m P120C boosters. 63 m, 5.4 m, P120C and
 * fairing sizes from Wikipedia; the core / upper-stage split is estimated, not published.
 */
function buildAriane6(vehLen: number, boosterCount = 4): LauncherModel {
  const H = 63;
  const m = (x: number): number => vehLen * (x / H);
  const core = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#e9e7e1',
      wordmark: { text: 'A R I A N E  6', color: '#14161b', size: 0.05, y: 0.55 },
      flag: 'esa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const white = heroWhite(0xe9e7e1);
  const grey = heroWhite(0xcfd2d6);
  const dark = heroDark(0x1c1f24);
  const frame = heroMetal(0xc4c8ce, 0.3);
  const eng = heroMetal(0x40454d, 0.5);
  const r = m(2.7);
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(28.3), 48), core);
  stage1.position.y = m(3.5 + 14.15);
  booster.add(stage1, ringFrames(r, m(5), m(31), 7, frame), raceway(r, m(4), m(31.5), dark));
  const vulcain = detailBell(m(1.0), m(3.5), frame, eng);
  vulcain.position.y = m(3.5);
  booster.add(vulcain);
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(1.2), 48), dark);
  inter.position.y = m(31.8 + 0.6);
  booster.add(inter);
  root.add(booster);

  const strapOnGroup = new THREE.Group();
  const n = boosterCount >= 4 ? 4 : 2;
  for (const a of strapAngles(n)) {
    const g = barrelStrapOn(
      m(1.7),
      m(1.2),
      m(11.7),
      m(13.5),
      grey,
      detailBell(m(0.75), m(1.2), frame, eng),
    );
    g.position.set(Math.cos(a) * m(4.5), 0, Math.sin(a) * m(4.5));
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  const upperStage = new THREE.Group();
  const ulpm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(10), 48), white);
  ulpm.position.y = m(33 + 5);
  const vinci = detailBell(m(0.9), m(2.2), frame, eng);
  vinci.position.y = m(33);
  upperStage.add(ulpm, vinci);
  root.add(upperStage);

  const fairingBaseY = m(43);
  const fair = ogiveFairing(root, white, fairingBaseY, m(20), r, 0.55);
  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: ulpm,
    ...fair,
    upperStageBaseY: ulpm.position.y,
    fairingBaseY,
    payloadMountY: m(45),
    strapOns: strapOnGroup,
  };
}

/**
 * Vulcan Centaur — ULA's 5.4 m methalox first stage on two BE-4s, the 5.4 m Centaur V (10.66 m,
 * Wikipedia) and a 5.4 m fairing, with 0 to 6 GEM 63XL solids (22 m × 1.62 m: Wikipedia). 61.6 m
 * overall from Wikipedia; the first-stage length and the fairing split are estimated.
 */
function buildVulcan(vehLen: number, boosterCount = 0): LauncherModel {
  const H = 61.6;
  const m = (x: number): number => vehLen * (x / H);
  const core = new THREE.MeshStandardMaterial({
    map: livery({
      base: '#eceff0',
      wordmark: { text: 'V U L C A N', color: '#16345c', size: 0.05, y: 0.55 },
      flag: 'usa',
    }),
    roughness: 0.5,
    metalness: 0.14,
    roughnessMap: stringerRoughness(50),
  });
  const white = heroWhite(0xeceff0);
  const grey = heroWhite(0xd5d8dc);
  const dark = heroDark(0x1c1f24);
  const frame = heroMetal(0xc4c8ce, 0.3);
  const eng = heroMetal(0x40454d, 0.5);
  const r = m(2.7);
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(31), 48), core);
  stage1.position.y = m(3 + 15.5);
  booster.add(stage1, ringFrames(r, m(5), m(33), 7, frame), raceway(r, m(4), m(33.5), dark));
  booster.add(engineCluster('pair', 2, r, m(3), m(3), frame, eng)); // two BE-4
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(1), 48), dark);
  inter.position.y = m(34.5);
  booster.add(inter);
  root.add(booster);

  const strapOnGroup = new THREE.Group();
  const n = Math.min(6, Math.max(0, boosterCount));
  for (const a of n === 6
    ? Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2)
    : strapAngles(n)) {
    const g = barrelStrapOn(
      m(0.81),
      m(1),
      m(19.7),
      m(22),
      grey,
      detailBell(m(0.5), m(1), frame, eng),
    );
    g.position.set(Math.cos(a) * m(3.56), 0, Math.sin(a) * m(3.56));
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  const upperStage = new THREE.Group();
  const centaur = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(10.66), 48), white);
  centaur.position.y = m(35 + 5.33);
  const rl10 = engineCluster('pair', 2, r * 0.5, m(1.8), m(35), frame, eng);
  upperStage.add(centaur, rl10);
  root.add(upperStage);

  const fairingBaseY = m(35 + 10.66);
  const fair = ogiveFairing(root, white, fairingBaseY, vehLen - fairingBaseY, r, 0.55);
  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: centaur,
    ...fair,
    upperStageBaseY: centaur.position.y,
    fairingBaseY,
    payloadMountY: m(47),
    strapOns: strapOnGroup,
  };
}

/**
 * Long March 7 — CALT's 3.35 m kerosene/LOX rocket (Tianzhou): a core on two YF-100s, a second
 * stage on four YF-115s, a 3.35 m fairing and 0, 2 or 4 strap-on boosters (27 m × 2.25 m, one
 * YF-100 each). 53.1 m, 3.35 m and the boosters from Wikipedia; stage split estimated.
 */
function buildLongMarch7(vehLen: number, boosterCount = 4): LauncherModel {
  const H = 53.1;
  const m = (x: number): number => vehLen * (x / H);
  const k = cnsaKit(true);
  const r = m(1.675);
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(26.2), 48), k.body);
  stage1.position.y = m(2.8 + 13.1);
  booster.add(stage1, ringFrames(r, m(4), m(28), 6, k.frame), raceway(r, m(3), m(28.5), k.dark));
  booster.add(engineCluster('pair', 2, r, m(2.8), m(2.8), k.frame, k.eng)); // two YF-100
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(1), 48), k.dark);
  inter.position.y = m(29.5);
  booster.add(inter);
  root.add(booster);

  const strapOnGroup = new THREE.Group();
  for (const a of strapAngles(Math.min(4, boosterCount))) {
    const g = barrelStrapOn(
      m(1.125),
      m(2),
      m(23.5),
      m(27),
      k.plain,
      detailBell(m(0.55), m(2), k.frame, k.eng),
    );
    g.position.set(Math.cos(a) * m(2.84), 0, Math.sin(a) * m(2.84));
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  const upperStage = new THREE.Group();
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(11), 48), k.plain);
  s2.position.y = m(30 + 5.5);
  upperStage.add(s2, engineCluster('quad', 4, r, m(1.6), m(30), k.frame, k.eng)); // four YF-115
  root.add(upperStage);

  const fairingBaseY = m(41);
  const fair = ogiveFairing(root, k.plain, fairingBaseY, m(12.1), r, 0.5);
  return {
    root,
    booster,
    boosterPlumeAnchor: stage1,
    upperStage,
    upperPlumeAnchor: s2,
    ...fair,
    upperStageBaseY: s2.position.y,
    fairingBaseY,
    payloadMountY: m(43),
    strapOns: strapOnGroup,
  };
}

/**
 * The Buran orbiter as the Energia stack carries it, in metres: nose up, belly (black tile) toward
 * -z and the dorsal side and fin toward +z, 36.4 m long, 24 m across the double-delta wings.
 */
function buranOrbiter(): { group: THREE.Group; fuselage: THREE.Mesh } {
  const white = heroWhite(0xf1f2ee);
  const tile = heroDark(0x18191d);
  const g = new THREE.Group();
  const prof = [
    [2.1, 0],
    [2.7, 3],
    [2.8, 8],
    [2.8, 24],
    [2.65, 28.5],
    [2.1, 31.5],
    [1.3, 34],
    [0.5, 35.8],
    [0.05, 36.4],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const upper = new THREE.Mesh(new THREE.LatheGeometry(prof, 32, -Math.PI / 2, Math.PI), white);
  const lower = new THREE.Mesh(new THREE.LatheGeometry(prof, 32, Math.PI / 2, Math.PI), tile);
  g.add(upper, lower);
  for (const sx of [-1, 1]) {
    const w = new THREE.Shape();
    w.moveTo(0, 25);
    w.lineTo(sx * 9.4, 4.8);
    w.lineTo(sx * 9.4, 3.2);
    w.lineTo(0, 1.2);
    w.lineTo(0, 25);
    for (const [mat, z, depth] of [
      [tile, -1.4, 0.5],
      [white, -0.9, 0.12],
    ] as const) {
      const geo = new THREE.ExtrudeGeometry(w, { depth, bevelEnabled: false });
      const wing = new THREE.Mesh(geo, mat);
      wing.position.set(sx * 2.4, 0, z);
      g.add(wing);
    }
  }
  const fin = new THREE.Shape();
  fin.moveTo(2.2, 17);
  fin.lineTo(9.6, 4.2);
  fin.lineTo(9.6, 2.6);
  fin.lineTo(2.2, 1.8);
  fin.lineTo(2.2, 17);
  const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.5, bevelEnabled: false });
  finGeo.translate(0, 0, -0.25);
  finGeo.rotateY(-Math.PI / 2);
  g.add(new THREE.Mesh(finGeo, white));
  const glass = heroDark(0x23303d);
  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.2), glass);
    win.position.set(sx * 0.9, 31.4, 2.0);
    win.rotation.z = sx * -0.25;
    g.add(win);
  }
  return { group: g, fuselage: upper };
}

/**
 * Energia–Buran — the 7.75 m LH2/LOX core (four RD-0120) with four 3.92 m Zenit-derived
 * RD-170 strap-ons, Buran riding on the core's flank rather than on top. 58.765 m, 7.75 m core and
 * 39.46 m strap-ons from Wikipedia; Buran is the /fleet orbiter (36.37 m, 23.92 m span) once
 * preloaded; its mounting height is an estimate. The white core with its dark band and the white
 * strap-ons are from photos of the flight hardware (2026-11-29).
 */
function buildEnergia(vehLen: number): LauncherModel {
  const H = 58.765;
  const m = (x: number): number => vehLen * (x / H);
  // The core is white like the strap-ons, with a dark band over the intertank (Commons: the 1988
  // rollout, Energia-rocket-transporter-1.jpg; the Energia in the MIK hangar; the 1:160 pad model).
  const coreMat = heroWhite(0xe6e8e6);
  const band = heroDark(0x3a3c3e);
  const white = heroWhite(0xeceff1);
  const frame = heroMetal(0xbfc4ca, 0.3);
  const dark = heroDark(0x1c1f24);
  const eng = heroMetal(0x3a3f47, 0.5);
  const r = m(3.875);
  const root = new THREE.Group();

  const booster = new THREE.Group();
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m(47), 56), coreMat);
  stage.position.y = m(4 + 23.5);
  const nose = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [3.875, 0],
        [3.76, 2.4],
        [3.2, 4.6],
        [2.2, 6.4],
        [1.0, 7.5],
        [0.1, 7.765],
      ].map(([x, y]) => new THREE.Vector2(m(x), m(y))),
      48,
    ),
    coreMat,
  );
  nose.position.y = m(51);
  // The band from about 29 to 37 m (read off the hangar photo against the core's length; ESTIMATE).
  const intertank = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.004, r * 1.004, m(8), 56),
    band,
  );
  intertank.position.y = m(33);
  booster.add(stage, nose, intertank, ringFrames(r, m(6), m(49), 8, frame));
  booster.add(engineCluster('quad', 4, r, m(4), m(4), frame, eng)); // four RD-0120
  root.add(booster);

  // The strap-ons stand in two pairs, one on each flank of the core square to Buran (+z), not in
  // an X. Measured off the orthographic bottom view of Wikipedia's Energia render (File:Energia
  // Render 3 corrected.png, core 357 px = 7.75 m): every axis 5.9–6.0 m from the core's, one of
  // each pair 12° off the flank line toward Buran, the other 31° away from it (4.4 m apart, a gap
  // between them). Pointed noses; dark grey fairings on the outboard side over the top third and
  // the base (the render's front and side views: 25.6–35.9 m and 0.6–14.9 m).
  const toBuran = (12 * Math.PI) / 180;
  const fromBuran = (31 * Math.PI) / 180;
  const fairingMat = heroWhite(0xa3a8ad);
  const strapOnGroup = new THREE.Group();
  for (const a of [toBuran, -fromBuran, Math.PI - toBuran, Math.PI + fromBuran]) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(m(1.96), m(1.96), m(33.6), 32), white);
    body.position.y = m(3 + 16.8);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(m(1.96), m(3.66), 32), white);
    nose.position.y = m(36.6 + 1.83);
    const bells = engineCluster('quad', 4, m(1.96), m(3), 0, frame, eng); // four RD-170 chambers
    bells.position.y = m(3);
    g.add(body, nose, bells);
    // outboard fairings, on the side away from the core (local +x after the group's turn)
    for (const [y0, y1] of [
      [25.6, 35.9],
      [0.6, 14.9],
    ]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(m(1.4), m(y1 - y0), m(2.8)), fairingMat);
      f.position.set(m(1.96 + 0.3), m((y0 + y1) / 2), 0);
      g.add(f);
    }
    g.rotation.y = -a;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(m(1.97), m(1.97), m(0.5), 40), dark);
    band.position.y = m(35.2);
    g.add(band);
    g.add(ringFrames(m(1.96), m(5), m(34), 4, frame));
    g.position.set(Math.cos(a) * m(5.95), 0, Math.sin(a) * m(5.95));
    strapOnGroup.add(g);
  }
  root.add(strapOnGroup);

  // Buran on the +z flank between the two strap-on pairs, belly to the core. Preloaded, it is
  // the /fleet orbiter (winged.ts frame: the fin tip's trailing corner at y 0, nose +y, belly +z),
  // turned to face the core with its belly; its reference line sits 3.48 m off the core's skin,
  // as the Shuttle's does off its tank (launcher-shuttle-stack.ts). The tail's height on the
  // core is an ESTIMATE (the 1:160 pad model).
  const upperStage = new THREE.Group();
  let fuselage: THREE.Object3D;
  if (energiaOrbiter) {
    const k = vehLen / H;
    const mount = new THREE.Group();
    mount.scale.setScalar(k);
    const og = energiaOrbiter();
    og.rotation.y = Math.PI;
    og.position.set(0, 8, 3.875 + 3.48);
    mount.add(og);
    upperStage.add(mount);
    // The plume anchor: a hidden box over the two orbital-engine bells in the tail.
    const odu = new THREE.Mesh(
      new THREE.BoxGeometry(3.6 * k, 1.4 * k, 1.4 * k),
      new THREE.MeshBasicMaterial(),
    );
    odu.visible = false;
    odu.position.set(0, (8 + 0.9) * k, (3.875 + 3.48 + 0.9) * k);
    upperStage.add(odu);
    fuselage = odu;
  } else {
    const coarse = buranOrbiter();
    coarse.group.scale.setScalar(vehLen / H);
    coarse.group.position.set(0, m(8), m(3.875 + 2.8 + 0.4));
    upperStage.add(coarse.group);
    fuselage = coarse.fuselage;
  }
  for (const yy of [14, 34]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(m(0.3), m(0.3), m(0.7), 10), frame);
    strut.rotation.x = Math.PI / 2;
    strut.position.set(0, m(yy), m(3.875 + 0.35));
    upperStage.add(strut);
  }
  root.add(upperStage);

  // No fairing: the orbiter is the payload. Hidden shells keep the clamshell choreography a no-op.
  const hidden = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const fairingL = new THREE.Mesh(new THREE.ConeGeometry(r * 0.02, r * 0.02, 4), hidden);
  const fairingR = new THREE.Mesh(new THREE.ConeGeometry(r * 0.02, r * 0.02, 4), hidden);
  const fairingGroup = new THREE.Group();
  fairingGroup.visible = false;
  fairingGroup.add(fairingL, fairingR);
  root.add(fairingGroup);

  return {
    root,
    booster,
    boosterPlumeAnchor: stage,
    upperStage,
    upperPlumeAnchor: fuselage,
    fairingL,
    fairingR,
    fairingGroup,
    upperStageBaseY: m(26),
    fairingBaseY: vehLen * 0.9,
    payloadMountY: m(26),
    strapOns: strapOnGroup,
    strapOnsFallApart: true,
    stageSepAt: [0, m(24), m(3.875 + 0.35)],
  };
}

/**
 * N1 — the Soviet Moon rocket, five stages in a cone: Block A (30 NK-15, 16.9 m at the base to
 * 10.3 m, 30.1 m), Block B (8 NK-15V, 20.5 m), Block V (4 NK-21, 11.1 m), Blocks G and D at 4.1 m,
 * and the 5.9 m L3 shroud under the escape tower. Block lengths, cone diameters and 105.3 m from
 * Russian Wikipedia; G, D and shroud lengths and the tower are estimated.
 */
function buildN1(vehLen: number): LauncherModel {
  const H = 105.3;
  const m = (x: number): number => vehLen * (x / H);
  const body = new THREE.MeshStandardMaterial({
    map: livery({ base: '#e6e3da', flag: 'rus' }),
    roughness: 0.52,
    metalness: 0.12,
    roughnessMap: stringerRoughness(50),
  });
  const white = heroWhite(0xe6e3da);
  const frame = heroMetal(0xaab0b8, 0.3);
  const dark = heroDark(0x1f2126);
  const eng = heroMetal(0x3a3f47, 0.5);
  const root = new THREE.Group();
  const frustum = (
    rb: number,
    rt: number,
    y0: number,
    y1: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(m(rt), m(rb), m(y1 - y0), 64), mat);
    mesh.position.y = m((y0 + y1) / 2);
    return mesh;
  };

  // Block A: 24 + 6 NK-15 bells under a conical hull, four grid rudders on its shoulder.
  const booster = new THREE.Group();
  const blockA = frustum(8.45, 5.15, 2.2, 30.1, body);
  const shield = frustum(8.0, 8.0, 1.8, 2.2, dark);
  booster.add(blockA, shield);
  const bellMat = eng;
  for (const [n, ringR] of [
    [24, 7.3],
    [6, 3.0],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (n === 6 ? Math.PI / 6 : 0);
      const b = bell(m(0.55), m(1.8), bellMat, m(0.9));
      b.position.x = Math.cos(a) * m(ringR);
      b.position.z = Math.sin(a) * m(ringR);
      booster.add(b);
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(m(0.3), m(4), m(3.4)), frame);
    fin.position.set(Math.cos(a) * m(6.3), m(27), Math.sin(a) * m(6.3));
    fin.rotation.y = -a;
    booster.add(fin);
  }
  root.add(booster);

  const midStage = new THREE.Group();
  const blockB = frustum(5.15, 3.65, 30.1, 50.6, white);
  midStage.add(blockB);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = bell(m(0.5), m(1.4), eng, m(30.1 + 0.7));
    b.position.x = Math.cos(a) * m(3.6);
    b.position.z = Math.sin(a) * m(3.6);
    midStage.add(b);
  }
  root.add(midStage);

  const lastCoreStage = new THREE.Group();
  const blockV = frustum(3.65, 2.75, 50.6, 61.7, body);
  lastCoreStage.add(blockV);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = bell(m(0.45), m(1.2), eng, m(50.6 + 0.6));
    b.position.x = Math.cos(a) * m(1.6);
    b.position.z = Math.sin(a) * m(1.6);
    lastCoreStage.add(b);
  }
  root.add(lastCoreStage);

  const upperStage = new THREE.Group();
  const blockG = new THREE.Group();
  const gAdapter = frustum(2.75, 2.05, 61.7, 63.2, white);
  const gBody = frustum(2.05, 2.05, 63.2, 70, body);
  const gEng = bell(m(0.7), m(1.5), eng, m(61.7 + 0.75));
  blockG.add(gAdapter, gBody, gEng);
  const blockD = frustum(2.05, 2.05, 70, 74, white);
  const dBell = bell(m(0.5), m(1.1), eng, m(70 + 0.55));
  upperStage.add(blockG, blockD, dBell);
  root.add(upperStage);

  // L3 shroud and the escape tower on top of it — both leave with the fairing.
  const fairingBaseY = m(75.5);
  const fair = ogiveFairing(root, white, fairingBaseY, m(17.5), m(2.95), 0.5, {
    r: m(2.05),
    h: m(1.5),
  });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(m(0.3), m(0.3), m(6), 12), dark);
  tower.position.y = m(93 + 3);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(m(0.62), m(0.62), m(4.5), 20), white);
  motor.position.y = m(99.4);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(m(0.62), m(1.6), 20), white);
  tip.position.y = m(105.3 - 0.8);
  fair.fairingGroup.add(tower, motor, tip);

  return {
    root,
    booster,
    boosterPlumeAnchor: blockA,
    upperStage,
    upperPlumeAnchor: blockB,
    finalPlumeAnchor: blockV,
    injectionPlumeAnchor: blockG.children[1] as THREE.Mesh,
    ...fair,
    upperStageBaseY: m(66),
    fairingBaseY,
    payloadMountY: m(78),
    midStage,
    lastCoreStage,
  };
}

const BUILDERS: Record<
  string,
  (vehLen: number, boosterCount?: number, look?: LauncherLook) => LauncherModel
> = {
  'falcon-9': buildFalcon9,
  starship: buildStarship,
  'saturn-v': buildSaturnV,
  'saturn-v-skylab': buildSaturnVSkylab,
  'saturn-ib': buildSaturnIB,
  'vostok-k': (v) => buildSoyuz(v, 'vostok'),
  'voskhod-11a57': (v) => buildSoyuz(v, 'vostok'),
  soyuz: (v) => buildSoyuz(v),
  'molniya-m': (v) => buildSoyuz(v, 'molniya'),
  'soyuz-fg-fregat': (v) => buildSoyuz(v, 'fregat'),
  'sputnik-8k71ps': (v) => buildSoyuz(v, 'sputnik'),
  'atlas-v': buildAtlasV,
  'proton-k': buildProtonK,
  'titan-ii-glv': buildTitanIIGLV,
  'atlas-lv-3b': buildAtlasLV3B,
  'mercury-redstone': buildMercuryRedstone,
  'ariane-5': (v) =>
    buildSideBooster(v, {
      boosterLen: 0.62,
      fairingR: 1.35,
      body: 0xeae6da,
      boost: 0xd8d2c4,
      base: '#eae6da',
      boostHex: 'd8d2c4',
      flag: 'esa',
    }),
  // Ariane 5G / G+ (Rosetta, SMART-1): the same EAP + EPC silhouette; its shorter EPS is not
  // drawn separately.
  'ariane-5g': (v) => BUILDERS['ariane-5'](v),
  'h-iia': (v) =>
    buildSideBooster(v, {
      boosterLen: 0.38,
      fairingR: 1.15,
      body: 0xf0f0f0,
      boost: 0xdedede,
      base: '#f0f0f0',
      boostHex: 'dedede',
      flag: 'jpn',
    }),
  'space-shuttle-stack': buildSpaceShuttle,
  'sls-block-1': buildSLS,
  'long-march-2f': buildLongMarch2F,
  'long-march-3a': (v) =>
    buildLongMarch3(v, { id: 'long-march-3a', strapOnCount: 0, fairingScale: 1.0 }),
  'long-march-3b': (v) =>
    buildLongMarch3(v, { id: 'long-march-3b', strapOnCount: 4, fairingScale: 1.2 }),
  'long-march-5': buildLongMarch5,
  pslv: buildPSLV,
  lvm3: buildLVM3,
  'm-v': buildMV,
  h3: buildH3,
  'ariane-1': buildAriane1,
  'delta-ii': buildDeltaII,
  'atlas-centaur': (v) => buildAtlasUpper(v, 'centaur'),
  'atlas-agena': (v) => buildAtlasUpper(v, 'agena'),
  'titan-ii-g': (v) => buildTitan(v, 'ii-g'),
  'titan-iiie-centaur': (v) => buildTitan(v, 'iiie'),
  'titan-ivb-centaur': (v) => buildTitan(v, 'ivb'),
  'falcon-heavy': buildFalconHeavy,
  'athena-ii': buildAthenaII,
  'delta-iv-heavy': buildDeltaIVHeavy,
  'new-glenn': buildNewGlenn,
  'proton-m-briz-m': buildProtonMBriz,
  antares: buildAntares,
  spectrum: buildSpectrum,
  vega: (v) => buildVegaFamily(v, 'vega'),
  'vega-c': (v) => buildVegaFamily(v, 'vega-c'),
  'ariane-6': buildAriane6,
  vulcan: buildVulcan,
  'long-march-7': buildLongMarch7,
  energia: buildEnergia,
  n1: buildN1,
  'soyuz-2': (v) => buildSoyuz(v, 'soyuz2'),
};

/** Launcher ids with a dedicated model (the rest draw the generic body). */
export const LAUNCHER_MODEL_IDS = Object.keys(BUILDERS);

/** Radius of a mesh's outline at its lowest or highest point, in the root frame. */
function endRadius(mesh: THREE.Mesh, end: 'top' | 'bottom', toRoot: THREE.Matrix4): number {
  const pos = mesh.geometry.getAttribute('position');
  if (!pos) return 0;
  const m = toRoot.clone().multiply(mesh.matrixWorld);
  const v = new THREE.Vector3();
  let edge = end === 'top' ? -Infinity : Infinity;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    pts.push(v.clone());
    edge = end === 'top' ? Math.max(edge, v.y) : Math.min(edge, v.y);
  }
  const tol = 1e-4 + Math.abs(edge) * 1e-6;
  return Math.max(
    0,
    ...pts.filter((p) => Math.abs(p.y - edge) < tol).map((p) => Math.hypot(p.x, p.z)),
  );
}

/**
 * A real rocket is one connected stack; a model whose parts were placed by hand can leave
 * breaks along the body axis (a fairing floating over its stage, an escape-tower motor
 * over its capsule). Bridge each break with a connector shaped from the real end radii of
 * the part below and the part above: an adapter or interstage, or a thin dark truss when
 * both ends are narrow (an escape tower's legs). The connector belongs to the lower part's
 * group, so it leaves with that part at separation. launcher-models.test.ts guards it.
 */
/** Hot-staging rockets whose upper stage sits on an open lattice truss over the first stage
 *  (its engine fires through it before separation): the joint is struts, not a shroud. */
const LATTICE_INTERSTAGE = new Set([
  'proton-k',
  'soyuz',
  'vostok-k',
  'voskhod-11a57',
  'molniya-m',
  'soyuz-fg-fregat',
  'soyuz-2',
  'long-march-3a',
  'long-march-3b',
]);

/** A ring of slanted struts between y0 and y1 at radius r (a hot-staging lattice). */
function latticeTruss(
  r: number,
  y0: number,
  y1: number,
  strutR: number,
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + ((i % 2 ? -1 : 1) * Math.PI) / n;
    const p0 = new THREE.Vector3(Math.cos(a0) * r, y0, Math.sin(a0) * r);
    const p1 = new THREE.Vector3(Math.cos(a1) * r, y1, Math.sin(a1) * r);
    const len = p0.distanceTo(p1);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(strutR, strutR, len, 6), mat);
    strut.position.copy(p0).add(p1).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
    g.add(strut);
  }
  for (const y of [y0, y1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, strutR * 1.4, 6, 40), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  return g;
}

function closeAxisGaps(model: LauncherModel, vehLen: number, launcherId?: string): void {
  const root = model.root;
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const owners: THREE.Object3D[] = [
    model.fairingGroup,
    model.upperStage,
    ...(model.lastCoreStage ? [model.lastCoreStage] : []),
    ...(model.midStage ? [model.midStage] : []),
    model.booster,
  ];
  const ownerOf = (o: THREE.Object3D): THREE.Object3D => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (owners.includes(p)) return p;
    return root;
  };
  // An upper stage's engines sit inside the interstage on a real stacked rocket; only the
  // first stage's bells hang in the open. So they do not count as structure here, and the
  // joint around them gets an interstage (or a lattice on a hot-staging rocket).
  const isUpperEngine = (o: THREE.Object3D): boolean => {
    let engine = false;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData?.engine) engine = true;
    return engine && ownerOf(o) !== model.booster;
  };
  type Part = { mesh: THREE.Mesh; lo: number; hi: number };
  const parts: Part[] = [];
  const all: THREE.Box3[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    for (let p: THREE.Object3D | null = mesh; p; p = p.parent) {
      if (!p.visible || (model.strapOns && p === model.strapOns)) return;
    }
    const mat = mesh.material as THREE.Material & { opacity?: number };
    if (mat.transparent && (mat.opacity ?? 1) < 0.05) return;
    if (isUpperEngine(mesh)) return;
    const box = new THREE.Box3().setFromObject(mesh).applyMatrix4(toRoot);
    all.push(box);
    parts.push({ mesh, lo: box.min.y, hi: box.max.y });
  });
  const straddles = (b: THREE.Box3): boolean =>
    b.min.x <= 1e-6 && b.max.x >= -1e-6 && b.min.z <= 1e-6 && b.max.z >= -1e-6;
  const coreR = Math.max(
    0,
    ...all.filter(straddles).map((b) => Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2),
  );
  const stack = parts.filter((_, i) => {
    const c = all[i].getCenter(new THREE.Vector3());
    return straddles(all[i]) || Math.hypot(c.x, c.z) < coreR;
  });
  stack.sort((a, b) => a.lo - b.lo);
  if (stack.length < 2) return;
  let top = stack[0];
  const truss = heroDark(0x2b2d33);
  for (const next of stack.slice(1)) {
    const gap = next.lo - top.hi;
    if (gap > vehLen * 0.002) {
      let rLo = endRadius(top.mesh, 'top', toRoot);
      let rHi = endRadius(next.mesh, 'bottom', toRoot);
      // Between two separable parts (stage → fairing, stage → stage) the joint is a
      // full-width adapter even when both ends taper (a fairing boat-tail over a Centaur's
      // forward cone); only inside one assembly (capsule → escape tower) is it a truss.
      if (ownerOf(top.mesh) !== ownerOf(next.mesh)) {
        const halfW = (b: Part): number => {
          const bb = new THREE.Box3().setFromObject(b.mesh).applyMatrix4(toRoot);
          return Math.min(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;
        };
        rLo = rHi = Math.max(rLo, rHi, Math.min(halfW(top), halfW(next)));
      }
      const narrow = Math.max(rLo, rHi) < coreR * 0.3;
      const owner = ownerOf(top.mesh);
      if (
        launcherId &&
        LATTICE_INTERSTAGE.has(launcherId) &&
        owner === model.booster &&
        ownerOf(next.mesh) !== owner
      ) {
        const lattice = latticeTruss(
          Math.min(rLo, rHi) * 0.92,
          top.hi,
          next.lo,
          coreR * 0.025,
          truss,
        );
        lattice.applyMatrix4(owner.matrixWorld.clone().invert().multiply(root.matrixWorld));
        lattice.userData.stackConnector = true;
        owner.add(lattice);
        if (next.hi > top.hi) top = next;
        continue;
      }
      const connector = new THREE.Mesh(
        new THREE.CylinderGeometry(
          Math.max(rHi, narrow ? coreR * 0.06 : coreR * 0.2),
          Math.max(rLo, narrow ? coreR * 0.06 : coreR * 0.2),
          gap,
          32,
        ),
        narrow ? truss : top.mesh.material,
      );
      const centre = new THREE.Vector3(0, top.hi + gap / 2, 0).applyMatrix4(root.matrixWorld);
      owner.worldToLocal(centre);
      connector.position.copy(centre);
      connector.userData.stackConnector = true;
      owner.add(connector);
    }
    if (next.hi > top.hi) top = next;
  }
}

/**
 * The 3D model for a launcher id (its dedicated silhouette if one exists, else
 * the generic body). `vehLen` scales the whole rocket.
 */
export function buildLauncherModel(
  launcherId: string | undefined,
  vehLen: number,
  boosterCount = 0,
  look?: LauncherLook,
): LauncherModel {
  const key = preparedKey(launcherId, vehLen, boosterCount, look);
  const ready = prepared.get(key);
  if (ready) {
    prepared.delete(key);
    return ready;
  }
  return buildNow(launcherId, vehLen, boosterCount, look);
}

// Models built ahead, each handed to one build: the launch scene moves and jettisons their parts.
const prepared = new Map<string, LauncherModel>();
const preparedKey = (
  launcherId: string | undefined,
  vehLen: number,
  boosterCount: number,
  look: LauncherLook | undefined,
) => JSON.stringify([launcherId ?? null, vehLen, boosterCount, look ?? null]);

/**
 * Build a launcher's model ahead, for the next buildLauncherModel with the same arguments. /fly
 * does this while its opening screen waits: built as the launch opened, the Shuttle's took ~200 ms
 * of a 0.6 s frame (STS-1, phone profile, dev, 2026-12-15). Load it with preloadLauncherModel first.
 */
export function prepareLauncherModel(
  launcherId: string | undefined,
  vehLen: number,
  boosterCount = 0,
  look?: LauncherLook,
): LauncherModel {
  const key = preparedKey(launcherId, vehLen, boosterCount, look);
  let model = prepared.get(key);
  if (!model) prepared.set(key, (model = buildNow(launcherId, vehLen, boosterCount, look)));
  return model;
}

function buildNow(
  launcherId: string | undefined,
  vehLen: number,
  boosterCount: number,
  look: LauncherLook | undefined,
): LauncherModel {
  const build = launcherId ? BUILDERS[launcherId] : undefined;
  // Both the dedicated silhouettes and the generic body receive the profile's real
  // per-variant `boosterCount`, so strap-on vehicles draw their strap-ons into a
  // separable group and the scene jettisons them at strap-on burnout (Atlas V's
  // variable 1–5 AJ-60As; 0 = a boosterless variant). Builders that ignore the arg
  // model a fixed cluster (e.g. Soyuz's 4).
  const model = build ? build(vehLen, boosterCount, look) : buildGeneric(vehLen, boosterCount);
  closeAxisGaps(model, vehLen, launcherId);
  return model;
}

/**
 * The ISS, the one model of the station: the /iss page, its AR replay and the /fly dockings (Soyuz
 * TM-31 to the first station, Crew Dragon Demo-2 to Harmony) all draw this (operator decisions
 * 19–20; the station level-of-detail standard, docs/research/sources/2026-11-27-station-lod-standard.md). Built
 * in metres and drawn as of a date: the modules as they arrived and moved, the truss by segment,
 * P6 on Z1 and then at the port end, the eight wings and the eight iROSAs, the radiators,
 * Canadarm2 and Dextre, the ports where the ships dock.
 *
 * Sourced (docs/research/sources/2026-11-27-iss-model-sourced.md: NASA's ISS Utilization Guide 2015 fact
 * sheets, the Reference Guide 2010, the Facts and Figures and Assembly Elements pages, the shuttle
 * press kits): every module's length, diameter, port and dates; the truss 94 m (310 ft) with S0
 * 13.2 m, S1/P1 13.7 m, P3/P4 13.8 m and S3/S4 13.7 m each as one element, P5/S5 3.4 m; the wings 35.1 by
 * 11.6 m, a pair 73 m tip to tip, about 109 m across the arrays; the iROSAs 18.3 by 6.1 m; three
 * HRS radiators of 23.3 by 3.4 m on each of S1 and P1 (each drawn as one panel; each is eight), the PVRs
 * 13.6 by 3.12 m in seven panels (NASA's ISS ATCS overview, 2021); Canadarm2 17.6 m, Dextre
 * 3.5 m; PMA 1.86 m, IDA 1.1 m (the Demo-2 profile's provenance).
 *
 * ESTIMATES: P6/S6 9.5 m along the truss (closes NASA's 94 m; the press kits give no truss-direction
 * length) and every segment's cross-section past S0, S1 and S3/S4; where along the truss the SARJs,
 * BGAs and PVRs sit, and the wings' root offset (the span comes out 74 m against 73 m); which wing
 * of a pair is fore and which aft, and so which iROSA goes on which side; the radiators hanging
 * nadir; P6 on Z1 standing straight up 9.5 m; IDA-2 from 19
 * August 2016; the section lengths of the Russian modules and of Kibo's parts; Prichal's lateral
 * ports' faces; Canadarm2's and Dextre's poses, ERA folded along Nauka; every colour.
 * Dated by the science review (space.com, ESA, collectSPACE): Zarya's arrays furled 28–29 September
 * 2007; PMA-3 on Unity nadir from STS-92, moved to Unity port by STS-102 (March 2001), back to nadir
 * 30 August 2007, to Unity port 7 August 2009, Harmony zenith 25 January 2010, Tranquility's port end
 * 16 February 2010, Harmony zenith 26 March 2017. Dates are installation days, launch days only where
 * a phase says so (`iss-assembly-phases.ts`). Not drawn: the
 * P6 wings' partial retractions of December 2006 and June 2007, the short stays (Harmony on Unity
 * port, October to November 2007; the Cupola on Tranquility's end, 12–15 February 2010; PMA-2 on Z1
 * in 2001; PMA-2 off Destiny, 12–14 November 2007; Kibo's ELM-PS on Harmony's zenith, March
 * to 6 June 2008, US time), handrails, antennas and the external payloads past AMS-02 and Columbus's platforms,
 * Strela, the Mobile Transporter's travel.
 *
 * Frame: metres; the origin on Destiny's centre, on its axis; +x forward (NASA's +X), +y zenith
 * (NASA's −Z), +z starboard (NASA's +Y). `userData.ports` holds each free port's face (local +x out
 * of it).
 */
import * as THREE from 'three';
import { mergeStatic } from './merge-static';
import {
  addPort,
  buildSsvpDrogue,
  dockAt,
  frozenVisitor,
  mat,
  tag,
  wingPair,
  xCyl,
  xRing,
} from './station-kit';
import { SHOWCASE as CLASSIC } from './showcase/capsules-classic';
import { SHOWCASE as COMMERCIAL } from './showcase/capsules-commercial';
import { SHOWCASE as FREIGHTERS } from './showcase/station-freighters';
import {
  ARRAYS,
  CBM,
  DESTINY_LEN,
  DIRS,
  type Dir,
  HARMONY_LEN,
  HARMONY_X,
  IDA_LEN,
  IDA_R,
  IROSAS,
  IROSA_LEN,
  IROSA_W,
  ISS_AT,
  ISS_COMPLETE,
  ISS_PAGE_UNIT_M,
  ISS_VISITOR_SHOWCASE,
  ISS_ZARYA_LEN_M,
  ISS_ZVEZDA_LEN_M,
  type IssPortId,
  type IssVisitorId,
  NAUKA_LEN,
  P6_LEN,
  PMA_LEN,
  PMA_R_NARROW,
  PMA_R_WIDE,
  PRICHAL_R,
  RAD_LEN,
  RAD_W,
  SARJ_Z,
  SEGS,
  TRANQ_LEN,
  TRANQ_Z,
  TRUSS_Y,
  UNITY_LEN,
  UNITY_X,
  US_R,
  VISITS,
  WING_INNER,
  WING_LEN,
  WING_W,
  X,
  Z1_H,
  ZARYA_FWD,
  ZARYA_NADIR_X,
  ZARYA_R,
  ZARYA_SMALL_R,
  ZVEZDA_AFT_X,
  ZVEZDA_FWD,
  ZV_NODE_R,
  ZV_NODE_X,
} from './iss-geometry';

export * from './iss-geometry';

/** Turn `o` (built along its +x) to point along `dir`, its base at `at`. */
function pointAlong(o: THREE.Object3D, dir: Dir, at: THREE.Vector3): void {
  o.quaternion.setFromUnitVectors(X, DIRS[dir]);
  o.position.copy(at);
}

function palette(hull = 0xe9e8e3) {
  return {
    hull: mat(hull, 0.05, 0.82),
    seam: mat(0xb4b3ae, 0.05, 0.8),
    metal: mat(0xbcc0c6, 0.6, 0.35),
    dark: mat(0x2a2c31, 0.3, 0.6),
    gold: mat(0xc9a24a, 0.6, 0.4),
  };
}
type Pal = ReturnType<typeof palette>;

/** A US pressurised module along +x from 0 to `len`: the berthing rings at both ends, the end
 *  cones, the debris-shield panels' seams and lines, a few handrail runs. */
function usModule(g: THREE.Object3D, p: Pal, len: number, r: number, endCone = 0.5): void {
  xCyl(g, p.metal, r * 0.52, r * 0.52, 0, 0.18, 32);
  xCyl(g, p.hull, r * 0.55, r, 0.18, 0.18 + endCone, 44);
  xCyl(g, p.hull, r, r, 0.18 + endCone, len - 0.18 - endCone, 56);
  xCyl(g, p.hull, r, r * 0.55, len - 0.18 - endCone, len - 0.18, 44);
  xCyl(g, p.metal, r * 0.52, r * 0.52, len - 0.18, len, 32);
  const body = len - 0.36 - 2 * endCone;
  const n = Math.max(2, Math.round(body / 1.3));
  for (let i = 0; i <= n; i++) xRing(g, p.seam, r + 0.01, 0.025, 0.18 + endCone + (body * i) / n);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const line = new THREE.Mesh(new THREE.BoxGeometry(body, 0.02, 0.03), p.seam);
    line.position.set(
      0.18 + endCone + body / 2,
      Math.cos(a) * (r + 0.01),
      Math.sin(a) * (r + 0.01),
    );
    line.rotation.x = -a;
    g.add(line);
  }
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(body * 0.8, 0.04, 0.04), p.gold);
    rail.position.set(0.18 + endCone + body / 2, Math.cos(a) * (r + 0.1), Math.sin(a) * (r + 0.1));
    g.add(rail);
  }
}

/** A radial berthing ring on a node, out along `dir` from `c` at radius `r`. */
function cbm(g: THREE.Object3D, p: Pal, c: THREE.Vector3, dir: Dir, r: number): void {
  const ring = new THREE.Group();
  xCyl(ring, p.metal, 1.0, 1.0, 0, CBM, 36);
  xRing(ring, p.seam, 1.0, 0.04, CBM);
  pointAlong(ring, dir, c.clone().addScaledVector(DIRS[dir], r - 0.05));
  g.add(ring);
}

/** A PMA along +x from 0, and the IDA on it when `ida`; returns the length to the mating face. */
function pmaIda(g: THREE.Object3D, p: Pal, ida: boolean): number {
  const pmaMli = mat(0xd8ccb0, 0.15, 0.75);
  xCyl(g, pmaMli, PMA_R_WIDE, PMA_R_NARROW, 0, PMA_LEN, 36);
  for (const k of [0.25, 0.5, 0.75])
    xRing(g, p.seam, PMA_R_WIDE + (PMA_R_NARROW - PMA_R_WIDE) * k + 0.01, 0.012, PMA_LEN * k);
  xRing(g, p.metal, PMA_R_NARROW + 0.03, 0.04, PMA_LEN);
  if (!ida) return PMA_LEN;
  const i0 = PMA_LEN;
  const i1 = i0 + IDA_LEN;
  xCyl(g, p.metal, IDA_R, IDA_R, i0, i0 + 0.55, 40);
  xCyl(g, mat(0xd2d4d6, 0.3, 0.55), IDA_R * 0.92, 0.66, i0 + 0.55, i1 - 0.1, 40);
  xRing(g, p.metal, 0.62, 0.045, i1);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.03), p.metal);
    petal.position.set(i1 + 0.1, Math.cos(a) * 0.56, Math.sin(a) * 0.56);
    petal.rotation.set(-a, 0, 0);
    petal.rotateZ(Math.PI / 2);
    petal.rotateX(0.35);
    g.add(petal);
  }
  for (const s of [-1, 1]) {
    const tgt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.3), p.dark);
    tgt.position.set(i0 + 0.4, 0.1, s * 1.15);
    g.add(tgt);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.45), p.metal);
    arm.position.set(i0 + 0.35, 0.1, s * (IDA_R + 0.2));
    g.add(arm);
  }
  return i1;
}

/** A Russian docking unit (probe-and-drogue) at x0 along +x, `out` from the module. */
function russianPort(g: THREE.Object3D, p: Pal, x0: number, sign: 1 | -1, r = 0.62): void {
  xCyl(g, p.metal, r, r, Math.min(x0, x0 + sign * 0.3), Math.max(x0, x0 + sign * 0.3), 32);
  xRing(g, p.metal, r - 0.04, 0.04, x0 + sign * 0.3);
}

/** A group for one module: built, tagged, merged, named. */
function moduleGroup(id: string, build: (m: THREE.Group) => void, pickable = true): THREE.Group {
  const m = new THREE.Group();
  build(m);
  tag(m, id, pickable);
  mergeStatic(m);
  m.name = id;
  return m;
}

/** Where a module (or PMA) sat, by date. */
function on<T>(moves: [string, T][], date: string): T | null {
  let at: T | null = null;
  for (const [d, v] of moves) if (date >= d) at = v;
  return at;
}

/** Hide `o` on the page's last state and show it in the assembly replay until `replacedBy`'s
 *  event: set on each animated part under it (the walker reads the parts, not the group). */
function replayOnly(o: THREE.Object3D, replacedBy: string): void {
  const walk = (x: THREE.Object3D) => {
    if (x.userData.animModuleId || x.userData.moduleId) {
      x.userData.replacedBy = replacedBy;
      x.visible = false;
      return;
    }
    for (const c of x.children) walk(c);
  };
  walk(o);
}

export interface IssModel extends THREE.Group {
  userData: {
    ports: Partial<Record<IssPortId, THREE.Object3D>>;
    date: string;
    assemblyDrop?: THREE.Vector3;
  };
}

export interface IssOptions {
  /** ISO date: the station as it was that day. Omitted: the page's state (5 November 2026). */
  date?: string;
  /** The page's visiting craft on their ports (the page and AR); the dockings add their own. */
  visitors?: boolean;
  /** Also the parts the assembly replay shows on the way (Pirs, P6 on Z1), hidden (the page). */
  replay?: boolean;
}

// ── US segment ──────────────────────────────────────────────────────────────

function buildUnity(g: THREE.Group, date: string, ports: IssModel['userData']['ports']): void {
  const p = palette();
  const c = new THREE.Vector3(UNITY_X, 0, 0);
  g.add(
    moduleGroup('unity', (m) => {
      const body = new THREE.Group();
      usModule(body, p, UNITY_LEN, US_R, 0.35);
      body.position.x = UNITY_X - UNITY_LEN / 2;
      m.add(body);
      for (const d of ['+y', '-y', '+z', '-z'] as Dir[]) cbm(m, p, c, d, US_R);
      // PMA-1 to Zarya
      const pma1 = new THREE.Group();
      pmaIda(pma1, p, false);
      pointAlong(pma1, '-x', new THREE.Vector3(UNITY_X - UNITY_LEN / 2, 0, 0));
      m.add(pma1);
    }),
  );
  if (date < ISS_AT.destiny) {
    // PMA-2 on Unity's forward port until Destiny came
    const pma2 = moduleGroup('unity', (m) => {
      const a = new THREE.Group();
      pmaIda(a, p, false);
      pointAlong(a, '+x', new THREE.Vector3(UNITY_X + UNITY_LEN / 2, 0, 0));
      m.add(a);
    });
    pma2.name = 'pma2';
    g.add(pma2);
    ports['unity-forward'] = addPort(g, UNITY_X + UNITY_LEN / 2 + PMA_LEN, 0, 0, DIRS['+x']);
  }
  const pma3 = on<Dir | 'harmony' | 'tranquility'>(
    [
      [ISS_AT.z1, '-y'],
      [ISS_AT.pma3UnityPort, '-z'],
      [ISS_AT.pma3UnityNadir, '-y'],
      [ISS_AT.pma3UnityPortAgain, '-z'],
      [ISS_AT.pma3HarmonyZenith, 'harmony'],
      [ISS_AT.pma3Tranquility, 'tranquility'],
      [ISS_AT.pma3Harmony, 'harmony'],
    ],
    date,
  );
  if (pma3 === '-y' || pma3 === '-z') {
    const m = moduleGroup('unity', (mm) => {
      const a = new THREE.Group();
      pmaIda(a, p, false);
      pointAlong(a, pma3, c.clone().addScaledVector(DIRS[pma3], US_R + CBM));
      mm.add(a);
    });
    m.name = 'pma3';
    g.add(m);
  }
  const leonardoOnUnity = date >= ISS_AT.leonardoUnity && date < ISS_AT.leonardoTranquility;
  if (!leonardoOnUnity && pma3 !== '-y')
    ports['unity-nadir'] = addPort(g, UNITY_X, -US_R - CBM, 0, DIRS['-y']);
}

function buildDestiny(g: THREE.Group, date: string, ports: IssModel['userData']['ports']): void {
  const p = palette();
  g.add(
    moduleGroup('destiny', (m) => {
      const body = new THREE.Group();
      usModule(body, p, DESTINY_LEN, US_R, 0.6);
      body.position.x = -DESTINY_LEN / 2;
      m.add(body);
      // the science window, nadir
      const win = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 24), p.dark);
      win.position.set(0.8, -US_R - 0.01, 0);
      m.add(win);
      // the Lab Cradle the truss sits on (from April 2002)
      if (date >= ISS_AT.s0) {
        const cradle = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 2.6), p.metal);
        cradle.position.set(0, US_R + 0.5, 0);
        m.add(cradle);
      }
    }),
  );
  if (date < ISS_AT.pma2Harmony) {
    const pma2 = moduleGroup('destiny', (m) => {
      const a = new THREE.Group();
      pmaIda(a, p, false);
      pointAlong(a, '+x', new THREE.Vector3(DESTINY_LEN / 2, 0, 0));
      m.add(a);
    });
    pma2.name = 'pma2';
    g.add(pma2);
    ports['destiny-forward'] = addPort(g, DESTINY_LEN / 2 + PMA_LEN, 0, 0, DIRS['+x']);
  }
}

function buildQuest(g: THREE.Group): void {
  const p = palette();
  g.add(
    moduleGroup('quest', (m) => {
      // the equipment lock (4.0 m across) and the crew lock, out along +z from Unity
      const a = new THREE.Group();
      xCyl(a, p.metal, 1.0, 1.0, 0, CBM, 32);
      xCyl(a, p.hull, 2.0, 2.0, CBM, CBM + 3.0, 48);
      xCyl(a, p.hull, 2.0, 1.0, CBM + 3.0, CBM + 3.6, 40);
      xCyl(a, p.hull, 1.0, 1.0, CBM + 3.6, 5.5, 32);
      xCyl(a, p.dark, 0.6, 0.6, 5.5, 5.56, 24);
      for (const x of [1.2, 2.2]) xRing(a, p.seam, 2.01, 0.025, x);
      // the high-pressure gas tanks on its flank
      for (const s of [-1, 1]) {
        const tank = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 12), p.hull);
        tank.scale.set(1.8, 1, 1);
        tank.position.set(1.8, s * 1.9, 1.6);
        a.add(tank);
      }
      pointAlong(a, '+z', new THREE.Vector3(UNITY_X, 0, US_R));
      m.add(a);
    }),
  );
}

function buildHarmony(g: THREE.Group, date: string, ports: IssModel['userData']['ports']): void {
  const p = palette();
  const c = new THREE.Vector3(HARMONY_X, 0, 0);
  g.add(
    moduleGroup('harmony', (m) => {
      const body = new THREE.Group();
      usModule(body, p, HARMONY_LEN, US_R, 0.45);
      body.position.x = DESTINY_LEN / 2;
      m.add(body);
      for (const d of ['+y', '-y', '+z', '-z'] as Dir[]) cbm(m, p, c, d, US_R);
    }),
  );
  const fwd = moduleGroup('harmony', (m) => {
    const a = new THREE.Group();
    pmaIda(a, p, date >= ISS_AT.ida2);
    pointAlong(a, '+x', new THREE.Vector3(DESTINY_LEN / 2 + HARMONY_LEN, 0, 0));
    m.add(a);
  });
  fwd.name = 'pma2';
  g.add(fwd);
  const fwdLen = PMA_LEN + (date >= ISS_AT.ida2 ? IDA_LEN : 0);
  ports['harmony-forward'] = addPort(g, DESTINY_LEN / 2 + HARMONY_LEN + fwdLen, 0, 0, DIRS['+x']);
  const zen =
    (date >= ISS_AT.pma3HarmonyZenith && date < ISS_AT.pma3Tranquility) ||
    date >= ISS_AT.pma3Harmony;
  if (zen) {
    const ida = date >= ISS_AT.ida3;
    const z = moduleGroup('harmony', (m) => {
      const a = new THREE.Group();
      pmaIda(a, p, ida);
      pointAlong(a, '+y', new THREE.Vector3(HARMONY_X, US_R + CBM, 0));
      m.add(a);
    });
    z.name = 'pma3';
    g.add(z);
    ports['harmony-zenith'] = addPort(
      g,
      HARMONY_X,
      US_R + CBM + PMA_LEN + (ida ? IDA_LEN : 0),
      0,
      DIRS['+y'],
    );
  }
  ports['harmony-nadir'] = addPort(g, HARMONY_X, -US_R - CBM, 0, DIRS['-y']);
}

function buildColumbus(g: THREE.Group): void {
  const p = palette(0xeceae2);
  g.add(
    moduleGroup('columbus', (m) => {
      const a = new THREE.Group();
      usModule(a, p, 6.9, 2.25, 0.7);
      // the external payload platforms on the far end cone, Bartolomeo on the flank
      for (const [y, zz] of [
        [1.6, 0],
        [-1.6, 0],
      ]) {
        const plat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 1.3), p.metal);
        plat.position.set(6.2, y, zz);
        a.add(plat);
      }
      const bart = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.5), p.metal);
      bart.position.set(3.4, 0, 2.45);
      a.add(bart);
      pointAlong(a, '+z', new THREE.Vector3(HARMONY_X, 0, US_R));
      m.add(a);
    }),
  );
}

function buildKibo(g: THREE.Group, date: string): void {
  const p = palette(0xeceae4);
  const PM = 11.2;
  g.add(
    moduleGroup('kibo', (m) => {
      const a = new THREE.Group();
      usModule(a, p, PM, 2.2, 0.7);
      // ELM-PS on the PM's top (from June 2008; on Harmony's zenith 14 March to June 2008)
      const elm = new THREE.Group();
      usModule(elm, p, 4.2, 2.2, 0.5);
      elm.quaternion.setFromUnitVectors(X, DIRS['+y']);
      elm.position.set(3.4, 2.2, 0);
      a.add(elm);
      // the robotic arm on the PM's end cone, folded along the hull
      const arm = mat(0xdadcd8, 0.2, 0.6);
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.0, 10), arm);
      b1.rotation.z = Math.PI / 2;
      b1.position.set(PM - 2.6, 2.55, -1.2);
      a.add(b1);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.8, 10), arm);
      b2.rotation.z = Math.PI / 2;
      b2.position.set(PM - 3.0, 2.55, 1.2);
      a.add(b2);
      if (date >= ISS_AT.jemEf) {
        // the Exposed Facility: a platform 5.6 m on, 5 m wide, its payloads on top
        const ef = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 5.0), p.metal);
        ef.position.set(PM + 2.8, -0.6, 0);
        a.add(ef);
        for (let i = 0; i < 6; i++) {
          const pay = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.6), p.hull);
          pay.position.set(PM + 1.0 + (i % 3) * 1.8, 0.35, i < 3 ? -1.2 : 1.2);
          a.add(pay);
        }
      }
      pointAlong(a, '-z', new THREE.Vector3(HARMONY_X, 0, -US_R));
      m.add(a);
    }),
  );
}

function buildTranquility(g: THREE.Group, date: string): void {
  const p = palette();
  const c = new THREE.Vector3(UNITY_X, 0, TRANQ_Z);
  g.add(
    moduleGroup('tranquility', (m) => {
      const a = new THREE.Group();
      usModule(a, p, TRANQ_LEN, US_R, 0.45);
      pointAlong(a, '-z', new THREE.Vector3(UNITY_X, 0, -US_R));
      m.add(a);
      for (const d of ['+x', '-x', '+y', '-y'] as Dir[]) cbm(m, p, c, d, US_R);
      if (date >= ISS_AT.pma3Tranquility && date < ISS_AT.pma3Harmony) {
        const pma = new THREE.Group();
        pmaIda(pma, p, false);
        pointAlong(pma, '-z', new THREE.Vector3(UNITY_X, 0, TRANQ_Z - TRANQ_LEN / 2));
        m.add(pma);
      }
    }),
  );
  if (date >= ISS_AT.bishop) {
    // the Bishop airlock on the outboard end: a bell 2 m across (its envelope ESTIMATE)
    const bp = palette(0xe8e6de);
    const b = moduleGroup('tranquility', (m) => {
      const a = new THREE.Group();
      xCyl(a, bp.metal, 1.0, 1.0, 0, 0.25, 32);
      xCyl(a, bp.hull, 1.0, 1.15, 0.25, 0.9, 36);
      xCyl(a, bp.hull, 1.15, 0.8, 0.9, 1.8, 36);
      xCyl(a, bp.dark, 0.8, 0.0, 1.8, 1.95, 24);
      pointAlong(a, '-z', new THREE.Vector3(UNITY_X, 0, TRANQ_Z - TRANQ_LEN / 2));
      m.add(a);
    });
    b.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.userData.animModuleId = 'add-bishop';
    });
    g.add(b);
  }
}

function buildCupola(g: THREE.Group): void {
  const p = palette();
  const glass = mat(0x1a2433, 0.6, 0.15);
  g.add(
    moduleGroup('cupola', (m) => {
      const a = new THREE.Group();
      xCyl(a, p.metal, 1.0, 1.0, 0, CBM, 32);
      xCyl(a, p.hull, 1.5, 1.5, CBM, 0.8, 7);
      xCyl(a, p.hull, 1.5, 0.85, 0.8, 1.35, 7);
      xCyl(a, glass, 0.4, 0.4, 1.35, 1.42, 24);
      xCyl(a, p.hull, 0.85, 0.85, 1.35, 1.38, 7);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.04), glass);
        win.position.set(1.08, Math.cos(ang) * 1.17, Math.sin(ang) * 1.17);
        win.rotation.set(-ang, 0, 0);
        win.rotateZ(Math.atan2(0.65, 0.55));
        a.add(win);
      }
      pointAlong(a, '-y', new THREE.Vector3(UNITY_X, -US_R, TRANQ_Z));
      m.add(a);
    }),
  );
}

function buildLeonardo(g: THREE.Group, date: string): void {
  const p = palette(0xe4e2da);
  const onUnity = date < ISS_AT.leonardoTranquility;
  g.add(
    moduleGroup('leonardo', (m) => {
      const a = new THREE.Group();
      usModule(a, p, 6.67, 2.25, 0.8);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.05, 0.06), p.seam);
        rib.position.set(3.33, Math.cos(ang) * 2.27, Math.sin(ang) * 2.27);
        rib.rotation.x = -ang;
        a.add(rib);
      }
      if (onUnity) pointAlong(a, '-y', new THREE.Vector3(UNITY_X, -US_R, 0));
      else pointAlong(a, '+x', new THREE.Vector3(UNITY_X + US_R, 0, TRANQ_Z));
      m.add(a);
    }),
  );
}

function buildBeam(g: THREE.Group): void {
  const p = palette(0xeeeae0);
  g.add(
    moduleGroup('beam', (m) => {
      const a = new THREE.Group();
      xCyl(a, p.metal, 1.0, 1.0, 0, 0.5, 32);
      xCyl(a, p.hull, 1.0, 1.6, 0.5, 0.9, 40);
      xCyl(a, p.hull, 1.6, 1.6, 0.9, 3.4, 48);
      xCyl(a, p.hull, 1.6, 0.9, 3.4, 4.01, 40);
      for (const x of [1.5, 2.2, 2.9]) xRing(a, p.seam, 1.61, 0.04, x);
      pointAlong(a, '-x', new THREE.Vector3(UNITY_X - US_R, 0, TRANQ_Z));
      m.add(a);
    }),
  );
}

// ── Russian segment ─────────────────────────────────────────────────────────

function rusPalette() {
  return {
    ...palette(0xdcd9cb),
    green: mat(0x8f9a7a, 0.08, 0.85),
  };
}

function buildZarya(g: THREE.Group, date: string, ports: IssModel['userData']['ports']): void {
  const p = rusPalette();
  g.add(
    moduleGroup('zarya', (m) => {
      const a = new THREE.Group();
      // built along +x from its forward face, turned to point aft
      russianPort(a, p, 0, 1);
      xCyl(a, p.hull, ZARYA_SMALL_R, ZARYA_SMALL_R, 0.3, 2.9, 44);
      xCyl(a, p.green, ZARYA_SMALL_R, ZARYA_R, 2.9, 3.9, 48);
      xCyl(a, p.green, ZARYA_R, ZARYA_R, 3.9, 12.0, 56);
      for (const x of [5.2, 7.0, 8.8, 10.6]) xRing(a, p.seam, ZARYA_R + 0.01, 0.03, x);
      xCyl(a, p.hull, ZARYA_R, 1.1, 12.0, 12.65, 44);
      russianPort(a, p, ISS_ZARYA_LEN_M, -1);
      // the propellant tanks' fairings along the flanks
      for (const s of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.5, 0.8), p.hull);
        f.position.set(7.9, s * 1.6, 1.45);
        a.add(f);
      }
      // the nadir docking unit on the forward adapter (Rassvet's from 2010)
      const nadir = new THREE.Group();
      xCyl(nadir, p.metal, 0.62, 0.62, 0, 0.3, 32);
      pointAlong(nadir, '-y', new THREE.Vector3(1.65, -ZARYA_SMALL_R, 0));
      a.add(nadir);
      if (date >= ISS_AT.zaryaFurled) {
        // the two wings furled into their boxes
        for (const s of [-1, 1]) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.8, 1.0), p.metal);
          box.position.set(8.5, 0, s * (ZARYA_R + 0.5));
          a.add(box);
        }
      }
      a.rotation.y = Math.PI;
      a.position.x = ZARYA_FWD;
      m.add(a);
    }),
  );
  if (date < ISS_AT.zaryaFurled) {
    const w = wingPair(10.67, 3.35, ZARYA_R + 0.4, 'zarya');
    w.position.set(ZARYA_FWD - 8.5, 0, 0);
    w.userData.deployAnchor = w.position.clone();
    g.add(w);
  }
  if (date < ISS_AT.rassvet)
    ports['zarya-nadir'] = addPort(g, ZARYA_NADIR_X, -ZARYA_SMALL_R - 0.3, 0, DIRS['-y']);
}

function buildZvezda(g: THREE.Group, ports: IssModel['userData']['ports']): void {
  const p = rusPalette();
  g.add(
    moduleGroup('zvezda', (m) => {
      const a = new THREE.Group();
      // along +x from the forward face, turned aft: the transfer node and its four ports, the
      // work compartment's small and large sections, the aft transfer section and its drogue
      russianPort(a, p, 0, 1);
      const node = new THREE.Mesh(new THREE.SphereGeometry(ZV_NODE_R + 0.15, 32, 20), p.hull);
      node.position.x = ZV_NODE_R + 0.2;
      a.add(node);
      for (const dir of [DIRS['+y'], DIRS['-y'], DIRS['+z'], DIRS['-z']]) {
        const u = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.3, 28), p.metal);
        u.position.set(ZV_NODE_R + 0.2, 0, 0).addScaledVector(dir, ZV_NODE_R + 0.2);
        u.quaternion.setFromUnitVectors(DIRS['+y'], dir);
        a.add(u);
      }
      const w0 = 2.4;
      xCyl(a, p.green, 1.45, 1.45, w0, w0 + 3.5, 48);
      for (const k of [0.33, 0.66]) xRing(a, p.seam, 1.46, 0.025, w0 + 3.5 * k);
      xCyl(a, p.green, 1.45, 2.1, w0 + 3.5, w0 + 4.4, 48);
      xCyl(a, p.green, 2.1, 2.1, w0 + 4.4, w0 + 9.1, 56);
      for (const k of [0, 0.5, 1]) xRing(a, p.seam, 2.11, 0.03, w0 + 4.4 + 4.7 * k);
      xCyl(a, p.hull, 2.1, 1.0, w0 + 9.1, w0 + 9.7, 48);
      xCyl(a, p.hull, 1.0, 1.0, w0 + 9.7, ISS_ZVEZDA_LEN_M - 0.32, 36);
      const aft = buildSsvpDrogue(true);
      aft.name = '';
      (aft as THREE.Object3D).userData = {};
      aft.position.x = ISS_ZVEZDA_LEN_M;
      a.add(aft);
      a.rotation.y = Math.PI;
      a.position.x = ZVEZDA_FWD;
      m.add(a);
    }),
  );
  const w = wingPair((29.7 - 4.2) / 2 - 0.4, 3.3, 2.1 + 0.4, 'zvezda');
  w.position.set(ZVEZDA_FWD - 9.2, 0, 0);
  w.userData.deployAnchor = w.position.clone();
  g.add(w);
  ports['zvezda-aft'] = addPort(g, ZVEZDA_AFT_X, 0, 0, DIRS['-x']);
}

/** A small Russian module (Pirs, Poisk): docking units both ends, the body 2.55 m across. */
function mrm(g: THREE.Object3D, p: ReturnType<typeof rusPalette>, len: number): void {
  russianPort(g, p, 0, 1, 0.6);
  xCyl(g, p.hull, 1.0, 1.275, 0.3, 0.9, 36);
  xCyl(g, p.green, 1.275, 1.275, 0.9, len - 0.9, 44);
  xRing(g, p.seam, 1.285, 0.03, len / 2);
  xCyl(g, p.hull, 1.275, 0.8, len - 0.9, len - 0.3, 36);
  russianPort(g, p, len, -1, 0.6);
  // the EVA hatch rings on the flanks
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24), p.metal);
    h.position.set(len / 2, 0, s * 1.28);
    h.rotation.x = Math.PI / 2;
    g.add(h);
  }
}

function buildPoisk(g: THREE.Group, ports: IssModel['userData']['ports']): void {
  const p = rusPalette();
  g.add(
    moduleGroup('poisk', (m) => {
      const a = new THREE.Group();
      mrm(a, p, 4.9);
      pointAlong(a, '+y', new THREE.Vector3(ZV_NODE_X, ZV_NODE_R + 0.2, 0));
      m.add(a);
    }),
  );
  ports['poisk-zenith'] = addPort(g, ZV_NODE_X, ZV_NODE_R + 0.2 + 4.9, 0, DIRS['+y']);
}

function buildPirs(
  g: THREE.Group,
  date: string,
  ports: IssModel['userData']['ports'],
  replay: boolean,
): void {
  if (date >= ISS_AT.pirsGone && !replay) return;
  const p = rusPalette();
  const pirs = moduleGroup('pirs', (m) => {
    const a = new THREE.Group();
    mrm(a, p, 4.9);
    pointAlong(a, '-y', new THREE.Vector3(ZV_NODE_X, -ZV_NODE_R - 0.2, 0));
    m.add(a);
  });
  g.add(pirs);
  if (date >= ISS_AT.pirsGone) {
    // the page's last state has Nauka on this port: Pirs is drawn only while the replay passes
    // 2001–2021
    replayOnly(pirs, 'nauka');
  } else ports['pirs-nadir'] = addPort(g, ZV_NODE_X, -ZV_NODE_R - 0.2 - 4.9, 0, DIRS['-y']);
}

function buildRassvet(g: THREE.Group, ports: IssModel['userData']['ports']): void {
  const p = rusPalette();
  const LEN = 6.0;
  const y0 = -ZARYA_SMALL_R - 0.3;
  g.add(
    moduleGroup('rassvet', (m) => {
      const a = new THREE.Group();
      russianPort(a, p, 0, 1, 0.6);
      xCyl(a, p.hull, 1.0, 1.175, 0.3, 0.8, 36);
      xCyl(a, p.hull, 1.175, 1.175, 0.8, LEN - 0.8, 44);
      for (const x of [2.2, 3.6]) xRing(a, p.seam, 1.185, 0.03, x);
      xCyl(a, p.hull, 1.175, 0.9, LEN - 0.8, LEN - 0.3, 36);
      russianPort(a, p, LEN, -1, 0.6);
      // the airlock and radiator it carried, on its flank until moved to Nauka
      const pw = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.9), p.metal);
      pw.position.set(3.2, 0, 1.45);
      a.add(pw);
      pointAlong(a, '-y', new THREE.Vector3(ZARYA_NADIR_X, y0, 0));
      m.add(a);
    }),
  );
  ports['rassvet-nadir'] = addPort(g, ZARYA_NADIR_X, y0 - LEN, 0, DIRS['-y']);
}

function buildNauka(g: THREE.Group, date: string, ports: IssModel['userData']['ports']): void {
  const p = rusPalette();
  const y0 = -ZV_NODE_R - 0.2;
  g.add(
    moduleGroup('nauka', (m) => {
      const a = new THREE.Group();
      russianPort(a, p, 0, 1, 0.6);
      xCyl(a, p.hull, 1.0, 1.0, 0.3, 0.9, 36);
      xCyl(a, p.hull, 1.0, 1.45, 0.9, 2.2, 40);
      xCyl(a, p.green, 1.45, 1.45, 2.2, 5.0, 44);
      xCyl(a, p.green, 1.45, 2.125, 5.0, 5.9, 48);
      xCyl(a, p.green, 2.125, 2.125, 5.9, NAUKA_LEN - 0.7, 56);
      for (const x of [7.6, 9.4, 11.2]) xRing(a, p.seam, 2.135, 0.03, x);
      xCyl(a, p.hull, 2.125, 1.0, NAUKA_LEN - 0.7, NAUKA_LEN - 0.3, 44);
      russianPort(a, p, NAUKA_LEN, -1, 0.6);
      // ERA folded along the hull: two limbs and the elbow
      const era = mat(0xd6d8d4, 0.2, 0.6);
      for (const [x0, len] of [
        [6.2, 5.0],
        [11.4, -4.8],
      ] as const) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, Math.abs(len), 10), era);
        b.rotation.z = Math.PI / 2;
        b.position.set(x0 + len / 2, 0.9, 2.45);
        a.add(b);
      }
      // the radiator moved over from Rassvet, the airlock
      const rad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.6), mat(0xeeeeea, 0.1, 0.6));
      rad.position.set(8.0, 0, -2.9);
      a.add(rad);
      pointAlong(a, '-y', new THREE.Vector3(ZV_NODE_X, y0, 0));
      m.add(a);
    }),
  );
  if (date < ISS_AT.prichal) return;
  const cy = y0 - NAUKA_LEN - 0.2 - PRICHAL_R;
  g.add(
    moduleGroup('prichal', (m) => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(PRICHAL_R, 32, 20), p.hull);
      ball.position.set(ZV_NODE_X, cy, 0);
      m.add(ball);
      for (const dir of ['+x', '-x', '+y', '-y', '+z', '-z'] as Dir[]) {
        const u = new THREE.Group();
        xCyl(u, p.metal, 0.62, 0.62, PRICHAL_R - 0.1, PRICHAL_R + 0.25, 28);
        pointAlong(u, dir, new THREE.Vector3(ZV_NODE_X, cy, 0));
        m.add(u);
      }
    }),
  );
  ports['prichal-nadir'] = addPort(g, ZV_NODE_X, cy - PRICHAL_R - 0.25, 0, DIRS['-y']);
}

// ── Truss, arrays, radiators, robotics ──────────────────────────────────────

/** A truss segment along z from z0 to z1, centred on (x, y): four longerons, a frame and
 *  diagonals every bay, the equipment boxes on its faces. */
function trussLattice(
  g: THREE.Object3D,
  frame: THREE.Material,
  box: THREE.Material,
  z0: number,
  z1: number,
  d: number,
  h: number,
  cx = 0,
  cy = TRUSS_Y,
): void {
  const len = z1 - z0;
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r = 0.08) => {
    const l = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(r, l, r), frame);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(DIRS['+y'], b.clone().sub(a).normalize());
    g.add(m);
  };
  const c = [
    [-d / 2, -h / 2],
    [d / 2, -h / 2],
    [d / 2, h / 2],
    [-d / 2, h / 2],
  ];
  const P = (i: number, z: number) => new THREE.Vector3(cx + c[i][0], cy + c[i][1], z);
  for (let i = 0; i < 4; i++) rod(P(i, z0), P(i, z1), 0.16);
  const bays = Math.max(1, Math.round(len / 2.3));
  for (let b = 0; b <= bays; b++) {
    const z = z0 + (len * b) / bays;
    for (let i = 0; i < 4; i++) rod(P(i, z), P((i + 1) % 4, z));
    if (b === bays) break;
    const zn = z0 + (len * (b + 1)) / bays;
    for (let i = 0; i < 4; i++) rod(P(i, b % 2 ? z : zn), P((i + 1) % 4, b % 2 ? zn : z), 0.06);
  }
  // the orbital replacement units on the top and bottom faces
  for (let b = 0; b < bays; b++) {
    const z = z0 + (len * (b + 0.5)) / bays;
    for (const s of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(d * 0.55, 0.55, (len / bays) * 0.6), box);
      o.position.set(cx + ((b % 2) - 0.5) * d * 0.3, cy + s * (h / 2 - 0.35), z);
      g.add(o);
    }
  }
}

function trussMats() {
  return {
    frame: mat(0xc8ccd2, 0.35, 0.55),
    box: mat(0xe2e2de, 0.15, 0.7),
    metal: mat(0xa9adb3, 0.6, 0.4),
  };
}

/** One part of the truss: tagged with its replay phase, not pickable, merged. */
function trussPart(name: string, phase: string, build: (m: THREE.Group) => void): THREE.Group {
  const m = new THREE.Group();
  build(m);
  tag(m, 'truss', false);
  m.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      delete o.userData.moduleId;
      o.userData.animModuleId = phase;
    }
  });
  mergeStatic(m);
  m.name = name;
  m.userData.animModuleId = phase;
  m.userData.stationPickable = false;
  return m;
}

/** A blanket wing's look (the SAWs and iROSAs). */
const SAW_LOOK = { base: '#1c2c52', line: '#3b4f86', spine: '#b08a3e' };

/**
 * An array pair turning to the Sun about the truss (the SARJ's alpha): the wing pair along ±x,
 * its PVR, and the iROSAs installed by `date` (each its own replay phase, so outside the pair's
 * deploy; turning with it as they share the frame and the axis).
 */
function arrayPair(
  g: THREE.Group,
  id: keyof typeof ARRAYS,
  phase: string,
  date: string,
  center: THREE.Vector3,
): void {
  const holder = new THREE.Group();
  holder.position.copy(center);
  holder.userData = { tracksSun: true, sadaAxis: 'z', baseRotation: 0 };
  const pair = wingPair(WING_LEN, WING_W, WING_INNER, phase, SAW_LOOK);
  pair.rotation.y = Math.PI / 2;
  pair.userData.tracksSun = false;
  pair.userData.deployAnchor = pair.position.clone();
  holder.add(pair);
  const t = trussMats();
  // the mast canisters, the beta gimbals and the PVR (13.6 m, along the holder's y)
  holder.add(
    trussPart(`pv_${id}`, phase, (m) => {
      for (const s of [-1, 1]) {
        const can = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.2), t.metal);
        can.position.set(s * (WING_INNER - 0.6), 0, 0);
        m.add(can);
      }
      // seven panels in a row, their seams drawn (deployed flat: 13.6 m by 3.12 m)
      const white = mat(0xeeeeea, 0.1, 0.6);
      const zc = Math.sign(center.z) * -4.2;
      const pvr = new THREE.Mesh(new THREE.BoxGeometry(0.12, 13.6, 3.12), white);
      pvr.position.set(0, -2.6 - 6.8, zc);
      m.add(pvr);
      for (let i = 1; i < 7; i++) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 3.12), t.metal);
        seam.position.set(0, -2.6 - (13.6 / 7) * i, zc);
        m.add(seam);
      }
    }),
  );
  g.add(holder);
  for (const r of IROSAS) {
    if (r.anchor !== id || date < r.at) continue;
    const ih = new THREE.Group();
    ih.position.copy(center);
    ih.userData = { tracksSun: true, sadaAxis: 'z', baseRotation: 0 };
    const blanket = new THREE.MeshStandardMaterial({
      color: 0x6b7390,
      metalness: 0.45,
      roughness: 0.4,
      side: THREE.DoubleSide,
    });
    const ir = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(IROSA_LEN, 0.04, IROSA_W), blanket);
    sheet.position.set(r.side * (WING_INNER + 0.6 + IROSA_LEN / 2), 1.1, 0);
    ir.add(sheet);
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), t.metal);
      strut.position.set(r.side * (WING_INNER + 1.0), 0.55, s * 2.0);
      ir.add(strut);
    }
    const spine = new THREE.Mesh(new THREE.BoxGeometry(IROSA_LEN, 0.08, 0.14), t.metal);
    spine.position.set(r.side * (WING_INNER + 0.6 + IROSA_LEN / 2), 1.14, 0);
    ir.add(spine);
    tag(ir, 'truss', false);
    ir.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        delete o.userData.moduleId;
        o.userData.animModuleId = r.phase;
      }
    });
    mergeStatic(ir);
    ir.name = `irosa_${id}_${r.side > 0 ? 'fwd' : 'aft'}`;
    ir.userData.animModuleId = r.phase;
    ir.userData.stationPickable = false;
    ih.add(ir);
    g.add(ih);
  }
}

function buildTruss(g: THREE.Group, date: string, replay: boolean): void {
  const t = trussMats();
  // Z1 on Unity's zenith port, its CMGs and the S-band and Ku-band booms
  g.add(
    trussPart('truss_z1', 'truss-z1', (m) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, Z1_H, 4.2), t.box);
      body.position.set(UNITY_X, US_R + CBM + Z1_H / 2, 0);
      m.add(body);
      for (let i = 0; i < 4; i++) {
        const cmg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 20), t.metal);
        cmg.position.set(UNITY_X + (i % 2 ? 1.0 : -1.0), US_R + CBM + 1.0, i < 2 ? 1.2 : -1.2);
        m.add(cmg);
      }
      const ku = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), t.metal);
      ku.position.set(UNITY_X - 1.0, US_R + CBM + Z1_H + 1.3, 1.2);
      m.add(ku);
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 20, 8, 0, Math.PI * 2, 0, 0.5),
        t.box,
      );
      dish.position.set(UNITY_X - 1.0, US_R + CBM + Z1_H + 2.6, 1.2);
      m.add(dish);
    }),
  );
  // P6 on Z1, 2 December 2000 to 30 October 2007: the truss upright, its wings along ±z
  const z1Top = US_R + CBM + Z1_H;
  const onZ1 = date >= ISS_AT.p6 && date < ISS_AT.p6Moved;
  if (onZ1 || (replay && date >= ISS_AT.p6Moved)) {
    const early = new THREE.Group();
    early.name = 'p6_on_z1';
    early.add(
      trussPart('truss_p6_z1', 'truss-p6', (m) => {
        const lat = new THREE.Group();
        trussLattice(lat, t.frame, t.box, 0, P6_LEN, 3.6, 3.6, 0, 0);
        lat.rotation.x = -Math.PI / 2;
        lat.position.set(UNITY_X, z1Top, 0);
        m.add(lat);
        // an EEATCS radiator (13.6 by 3.12 m, the PVR's ORU) on the long spacer
        const pvr = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.3, 3.12), mat(0xeeeeea, 0.1, 0.6));
        pvr.position.set(UNITY_X - 6.8 - 2.0, z1Top + 4.0, 0);
        m.add(pvr);
      }),
    );
    const w = wingPair(WING_LEN, WING_W, WING_INNER, 'truss-p6', SAW_LOOK);
    w.position.set(UNITY_X, z1Top + P6_LEN - 1.0, 0);
    w.userData.deployAnchor = w.position.clone();
    early.add(w);
    if (!onZ1) {
      // the page's last state has P6 at the port end: on Z1 only while the replay passes 2000–2007
      replayOnly(early, 'truss-p6-move');
    }
    g.add(early);
  }
  for (const s of SEGS) {
    if (date < s.at) continue;
    g.add(
      trussPart(`truss_${s.id}`, s.phase, (m) => {
        trussLattice(m, t.frame, t.box, s.z0, s.z1, s.d, s.h);
        if (s.id === 's0' || s.id === 's1' || s.id === 'p1') {
          // the Mobile Transporter's rails on the forward face
          for (const y of [-1.2, 1.2]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, s.z1 - s.z0), t.metal);
            rail.position.set(s.d / 2 + 0.1, TRUSS_Y + y, (s.z0 + s.z1) / 2);
            m.add(rail);
          }
        }
        if (s.id === 's3s4' || s.id === 'p3p4') {
          // the SARJ (a 3.2 m ring inside the truss), drawn as a collar round it
          const zz = Math.sign(s.z0) * SARJ_Z;
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.45, 0.9, 40), t.metal);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(0, TRUSS_Y, zz);
          m.add(ring);
        }
      }),
    );
  }
  // the HRS radiators on S1 and P1: three 23.3 m by 3.4 m radiators each (one panel drawn for
  // each radiator's eight), hanging nadir
  for (const id of ['s1', 'p1'] as const) {
    const s = SEGS.find((x) => x.id === id)!;
    if (date < s.at) continue;
    const sign = Math.sign(s.z0 + s.z1);
    g.add(
      trussPart(`radiator_${id}`, s.phase, (m) => {
        const white = mat(0xf0f0ec, 0.1, 0.55);
        for (let i = 0; i < 3; i++) {
          const zc = sign * (8.8 + RAD_W / 2 + i * (RAD_W + 0.3));
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.12, RAD_LEN, RAD_W), white);
          panel.position.set(-0.6, TRUSS_Y - s.h / 2 - 0.5 - RAD_LEN / 2, zc);
          m.add(panel);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 3 * RAD_W + 0.6), t.metal);
        beam.position.set(-0.6, TRUSS_Y - s.h / 2 - 0.3, sign * (8.8 + 1.5 * RAD_W + 0.3));
        m.add(beam);
      }),
    );
  }
  for (const id of ['p4', 'p6', 's4', 's6'] as const) {
    const a = ARRAYS[id];
    const s = SEGS.find((x) => x.id === a.seg)!;
    if (date < s.at) continue;
    arrayPair(g, id, s.phase, date, new THREE.Vector3(0, TRUSS_Y, a.z));
  }
  if (date >= ISS_AT.ams) {
    // AMS-02 on S3's upper face
    g.add(
      trussPart('ams_02', 'truss-ams', (m) => {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.0, 4.0), t.box);
        cube.position.set(0, TRUSS_Y + 2.3 + 1.5, 26.5);
        m.add(cube);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.25, 10, 32), t.metal);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, TRUSS_Y + 2.3 + 3.2, 26.5);
        m.add(ring);
      }),
    );
  }
}

/** Canadarm2 on the Mobile Base System, Dextre on Tranquility's zenith port. */
function buildRobotics(g: THREE.Group, date: string): void {
  if (date < ISS_AT.canadarm2) return;
  const arm = mat(0xe6e6e2, 0.2, 0.55);
  const joint = mat(0x4a4c52, 0.4, 0.5);
  g.add(
    moduleGroup('canadarm2', (m) => {
      const boom = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 14), arm);
        c.position.copy(a).add(b).multiplyScalar(0.5);
        c.quaternion.setFromUnitVectors(DIRS['+y'], b.clone().sub(a).normalize());
        m.add(c);
        const j = new THREE.Mesh(new THREE.SphereGeometry(r * 1.6, 14, 10), joint);
        j.position.copy(b);
        m.add(j);
      };
      const onMbs = date >= ISS_AT.mbs;
      if (onMbs) {
        const mbs = new THREE.Mesh(new THREE.BoxGeometry(2.9, 4.5, 5.7), mat(0xb8bcc2, 0.5, 0.45));
        mbs.position.set(2.45 + 1.45 + 0.1, TRUSS_Y, 0);
        m.add(mbs);
      }
      // the arm's pose (ESTIMATE): shoulder on the MBS (on Destiny before June 2002), the elbow
      // up, the wrist out over Kibo's ELM
      const base = onMbs
        ? new THREE.Vector3(4.6, TRUSS_Y + 2.3, -1.5)
        : new THREE.Vector3(1.5, 2.3, -1.6);
      const shoulder = base.clone().add(new THREE.Vector3(0.3, 1.2, -0.2));
      const elbow = shoulder.clone().add(new THREE.Vector3(2.2, 6.7, -1.8));
      const wrist = elbow.clone().add(new THREE.Vector3(5.8, -3.5, -2.2));
      const tip = wrist.clone().add(new THREE.Vector3(0.6, -1.4, -0.2));
      boom(base, shoulder, 0.22);
      boom(shoulder, elbow, 0.18);
      boom(elbow, wrist, 0.18);
      boom(wrist, tip, 0.2);
    }),
  );
  if (date < ISS_AT.dextre || date < ISS_AT.tranquility) return;
  const dex = moduleGroup('canadarm2', (m) => {
    const y0 = US_R + CBM;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 3.5, 16), arm);
    body.position.set(UNITY_X, y0 + 1.75, TRANQ_Z);
    m.add(body);
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.9), joint);
      sh.position.set(UNITY_X, y0 + 2.9, TRANQ_Z + s * 0.7);
      m.add(sh);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.35, 10), arm);
      limb.position.set(UNITY_X + 0.6, y0 + 1.6, TRANQ_Z + s * 1.0);
      limb.rotation.z = 0.35;
      m.add(limb);
    }
  });
  // Dextre came on STS-123 (11 March 2008), the flight that brought Kibo's ELM-PS: the replay
  // flies it in with that date
  dex.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.userData.animModuleId = 'kibo';
  });
  dex.name = 'dextre';
  g.add(dex);
}

// ── Visitors ────────────────────────────────────────────────────────────────

/** A showcase craft that visits the ISS, by its showcase id, standing nose up (the dockings'
 *  neighbours). */
export function buildShowcaseCraft(key: string): THREE.Group | undefined {
  const entry = CLASSIC[key] ?? COMMERCIAL[key] ?? FREIGHTERS[key];
  return entry?.build() as THREE.Group | undefined;
}

/** The showcase model of a page visitor, standing nose up (the page and the line-up). */
export function buildIssVisitor(id: IssVisitorId): THREE.Group {
  return buildShowcaseCraft(ISS_VISITOR_SHOWCASE[id])!;
}

function addVisitors(g: IssModel): void {
  for (const v of VISITS) {
    const port = g.userData.ports[v.port];
    if (!port) continue;
    const holder = frozenVisitor(buildIssVisitor(v.id), v);
    if (v.notBefore) holder.userData.notBefore = v.notBefore;
    if (v.away) holder.userData.away = v.away;
    if (v.until) {
      holder.userData.until = v.until;
      holder.visible = false;
    }
    g.add(holder);
    dockAt(holder, port, g);
  }
}

// ── The station ─────────────────────────────────────────────────────────────

export function buildIss(opts: IssOptions = {}): IssModel {
  const date = opts.date ?? ISS_COMPLETE;
  const g = new THREE.Group() as IssModel;
  g.name = 'iss';
  const ports: IssModel['userData']['ports'] = {};
  buildZarya(g, date, ports);
  if (date >= ISS_AT.unity) buildUnity(g, date, ports);
  if (date >= ISS_AT.zvezda) buildZvezda(g, ports);
  if (date >= ISS_AT.z1) buildTruss(g, date, !!opts.replay);
  if (date >= ISS_AT.destiny) buildDestiny(g, date, ports);
  buildRobotics(g, date);
  if (date >= ISS_AT.quest) buildQuest(g);
  if (date >= ISS_AT.pirs) buildPirs(g, date, ports, !!opts.replay);
  if (date >= ISS_AT.harmony) buildHarmony(g, date, ports);
  if (date >= ISS_AT.columbus) buildColumbus(g);
  if (date >= ISS_AT.kibo) buildKibo(g, date);
  if (date >= ISS_AT.poisk) buildPoisk(g, ports);
  if (date >= ISS_AT.tranquility) buildTranquility(g, date);
  if (date >= ISS_AT.cupola) buildCupola(g);
  if (date >= ISS_AT.rassvet) buildRassvet(g, ports);
  if (date >= ISS_AT.leonardoUnity) buildLeonardo(g, date);
  if (date >= ISS_AT.beam) buildBeam(g);
  if (date >= ISS_AT.nauka) buildNauka(g, date, ports);
  g.userData = { ports, date };
  if (opts.visitors) addVisitors(g);
  return g;
}

/**
 * The model as /iss and its AR replay draw it: the page's state, scaled to page units, Destiny at
 * the origin. The assembly fly-in drops 3 page units from page-up.
 */
export function buildIssPage(): THREE.Group {
  const model = buildIss({ visitors: true, replay: true });
  const wrap = new THREE.Group();
  wrap.name = 'iss_root';
  model.scale.setScalar(1 / ISS_PAGE_UNIT_M);
  model.userData.assemblyDrop = new THREE.Vector3(0, 3 * ISS_PAGE_UNIT_M, 0);
  wrap.add(model);
  return wrap;
}

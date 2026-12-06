/**
 * Skylab for the /skylab page: the showcase model (early-stations.ts, as flown after the 1973
 * repair) with each module tagged for picking, an Apollo CSM on the docking adapter's axial port
 * (every crew docked there), and the page's scale and blueprint layout. The showcase stands on
 * its aft end (+y up the cluster, the Sun toward +z); the page lays it along +x like Mir and
 * Tiangong, the axial port forward.
 */
import * as THREE from 'three';
import { mergeStatic } from './merge-static';
import { addPort, dockAt, frozenVisitor, tag, type Visit } from './station-kit';
import { SHOWCASE as EARLY, SKYLAB_AXIAL_PORT } from './showcase/early-stations';
import { buildApolloCsmForDocking } from './showcase/station-freighters';

export const SKYLAB_MODULE_IDS = [
  'orbital-workshop',
  'instrument-unit',
  'airlock-module',
  'docking-adapter',
  'telescope-mount',
] as const;

const CSM: Visit = { id: 'apollo-csm', event: 'dock-skylab-2' };

// Along the cluster axis (m, from the workshop's aft end; early-stations.ts EP-107 figures).
const OWS_TOP = 14.6;
const IU_TOP = 15.4;
const MDA_BOT = 19.9;
const SKY_R = 3.3;
const MDA_R = 1.6;
const ATM_Y = 16.85;
const ATM_Z0 = 3.4;
const ATM_Z1 = 7.78;
const ATM_R = 1.7;
const CSM_LEN = 11;
const CSM_R = 1.96;
const WING_Y = 6.2;
const WING_LEN = 10.3;

export interface SkylabOptions {
  /** The Apollo CSM on the axial port (the page and AR). */
  visitors?: boolean;
}

export function buildSkylabStation(opts: SkylabOptions = {}): THREE.Group {
  const model = EARLY.skylab.build() as THREE.Group;
  const g = new THREE.Group();
  g.name = 'skylab';
  g.add(model);
  for (const id of SKYLAB_MODULE_IDS) {
    const part = model.getObjectByName(id);
    if (!part) throw new Error(`skylab model has no ${id}`);
    // the showcase shares materials between modules; the selection highlight writes a material's
    // emissive, so each module gets its own copies
    const own = new Map<THREE.Material, THREE.Material>();
    part.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const src = mesh.material;
      if (!own.has(src)) own.set(src, src.clone());
      mesh.material = own.get(src)!;
    });
    tag(part, id);
    // a handful of draw calls per module; the wing, the parasol and the windmill stay findable
    mergeStatic(part, { intoPinned: true });
  }
  const port = addPort(g, 0, SKYLAB_AXIAL_PORT.y, 0, new THREE.Vector3(0, 1, 0));
  g.userData.dockingPort = port;
  if (opts.visitors) {
    const holder = frozenVisitor(buildApolloCsmForDocking(), CSM);
    g.add(holder);
    dockAt(holder, port, g);
  }
  return g;
}

/** Metres per page unit: the same as Mir's, so the camera frames both alike. */
export const SKYLAB_PAGE_UNIT_M = 13.13 / 2.6;
/** The cluster with its CSM, workshop aft end to the CSM's engine bell. */
const PAGE_LEN_M = SKYLAB_AXIAL_PORT.y + CSM_LEN;

/** The page form: complete with its CSM, scaled to page units, laid along +x, centred. */
export function buildSkylabPage(): THREE.Group {
  const model = buildSkylabStation({ visitors: true });
  const wrap = new THREE.Group();
  wrap.name = 'skylab_root';
  model.scale.setScalar(1 / SKYLAB_PAGE_UNIT_M);
  // +y (up the cluster) to +x; +z (the Sun) stays +z
  model.rotation.z = -Math.PI / 2;
  model.position.x = -PAGE_LEN_M / 2 / SKYLAB_PAGE_UNIT_M;
  model.userData.assemblyDrop = new THREE.Vector3(0, 3 * SKYLAB_PAGE_UNIT_M, 0);
  wrap.add(model);
  return wrap;
}

export interface SkylabLayoutItem {
  id: string;
  x: number;
  y: number;
  z: number;
  len: number;
  radius: number;
  axis: 'x' | 'y' | 'z';
  kind?: 'visitor' | 'solar';
}

/** The page's 2D blueprint, in page units and the page's frame (the centre of each part). */
export function skylabPageLayout(): SkylabLayoutItem[] {
  const u = SKYLAB_PAGE_UNIT_M;
  const along = (y0: number, y1: number, r: number, id: string): SkylabLayoutItem => ({
    id,
    x: ((y0 + y1) / 2 - PAGE_LEN_M / 2) / u,
    y: 0,
    z: 0,
    len: (y1 - y0) / u,
    radius: r / u,
    axis: 'x',
  });
  return [
    along(0, OWS_TOP, SKY_R, 'orbital-workshop'),
    along(OWS_TOP, IU_TOP, SKY_R, 'instrument-unit'),
    along(IU_TOP, MDA_BOT, SKY_R, 'airlock-module'),
    along(MDA_BOT, SKYLAB_AXIAL_PORT.y, MDA_R, 'docking-adapter'),
    {
      id: 'telescope-mount',
      x: (ATM_Y - PAGE_LEN_M / 2) / u,
      y: 0,
      z: (ATM_Z0 + ATM_Z1) / 2 / u,
      len: (ATM_Z1 - ATM_Z0) / u,
      radius: ATM_R / u,
      axis: 'z',
    },
    { ...along(SKYLAB_AXIAL_PORT.y, PAGE_LEN_M, CSM_R, CSM.id), kind: 'visitor' },
    // the one workshop wing, out on the showcase's +x: the page's -y
    {
      id: 'ows-wing',
      x: (WING_Y - PAGE_LEN_M / 2) / u,
      y: -(SKY_R + WING_LEN / 2) / u,
      z: 0,
      len: WING_LEN / u,
      radius: 3.2 / u,
      axis: 'y',
      kind: 'solar',
    },
  ];
}

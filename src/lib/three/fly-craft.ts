/**
 * /fly craft from the showcase families (src/lib/three/showcase/): the true-size /fleet models
 * reused for the missions whose craft they are. Each family is a lazy chunk, loaded once
 * (preloadFlyCraft) before a scene needs it, so the scenes stay synchronous (flyCraft).
 */
import * as THREE from 'three';
import type { ShowcaseModel } from './showcase/types';
import { mergeStatic } from './merge-static';
import { lunokhodOnStage, STOWED } from './lander-stacks';

type Family = Record<string, unknown> & { SHOWCASE?: Record<string, ShowcaseModel> };

const FAMILIES = import.meta.glob<Family>(['./showcase/*.ts', '!./showcase/*.test.ts']);

/** Mission id → [family file, showcase fleet id or exported builder name]. */
const FLY_CRAFT: Record<string, readonly [string, string]> = {
  'apollo-1': ['station-freighters', 'apollo-csm-block-i'],
  apollo7: ['station-freighters', 'apollo-csm-block-ii'],
  apollo8: ['station-freighters', 'apollo-csm-block-ii'],
  apollo9: ['station-freighters', 'apollo-csm-block-ii'],
  'skylab-2': ['station-freighters', 'apollo-csm-block-ii'],
  'skylab-3': ['station-freighters', 'apollo-csm-block-ii'],
  'skylab-4': ['station-freighters', 'apollo-csm-block-ii'],
  'apollo-soyuz': ['station-freighters', 'apollo-csm-block-ii'],
  'soyuz-1': ['capsules-classic', 'soyuz-7k-ok'],
  'soyuz-11': ['capsules-classic', 'soyuz-7k-ok'],
  // the 7K-TM with APAS-75, the same craft the Apollo–Soyuz docking draws
  'soyuz-19': ['capsules-classic', 'buildSoyuz19'],
  'shenzhou-1': ['station-freighters', 'shenzhou'],
  'shenzhou-5': ['station-freighters', 'shenzhou'],
  'shenzhou-12': ['station-freighters', 'shenzhou'],
  'soyuz-tm-31': ['capsules-classic', 'soyuz-tm'],
  'soyuz-t-13': ['capsules-classic', 'soyuz-t'],
  'soyuz-t-15': ['capsules-classic', 'soyuz-t'],
  // In flight: gear up (the showcase stands on it). STS-1 predates Columbia's SILTS pod.
  'sts-1': ['winged', 'buildColumbiaSts1'],
  'sts-107': ['winged', 'buildColumbiaFlying'],
  'sts-51-l': ['winged', 'buildShuttleFlying'],
  // The Shuttle-launched observatories: the coast and the landing fly the orbiter (the deploy
  // scene builds the observatory itself). Discovery and Atlantis share the Shuttle look; Columbia
  // carried SILTS by 1999.
  hubble: ['winged', 'buildShuttleFlying'],
  'compton-gro': ['winged', 'buildShuttleFlying'],
  chandra: ['winged', 'buildColumbiaFlying'],
  // Atlantis to Mir: the coast and the landing fly the orbiter; the docking builds the one with
  // its docking system (showcase/orbiter-ods.ts).
  'sts-71': ['winged', 'buildShuttleFlying'],
  // Buran 1K1: the orbiter as it flew, gear up.
  'buran-1k1': ['winged', 'buildBuranFlying'],
  inspiration4: ['capsules-commercial', 'crew-dragon'],
  'polaris-dawn': ['capsules-commercial', 'crew-dragon'],
  'crew-dragon-demo-2': ['capsules-commercial', 'crew-dragon'],
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7].map((n) => [`otv-${n}`, ['winged', 'x37b'] as const]),
  ),
  // An observatory left in Earth orbit (W14): the coast flies the observatory alone.
  spherex: ['observatories', 'spherex'],
  roman: ['observatories', 'roman'],
  jwst: ['observatories', 'jwst'],
  euclid: ['observatories', 'euclid'],
  gaia: ['observatories', 'gaia'],
  // ESA Earth observers and the L1 pathfinder (showcase/esa-earth-observers.ts); LISA Pathfinder
  // coasts to L1 with its propulsion module still stacked (it separated on arrival).
  'lisa-pathfinder': ['esa-earth-observers', 'buildLisaPathfinder'],
  ixv: ['esa-earth-observers', 'buildIxv'],
  aeolus: ['esa-earth-observers', 'buildAeolus'],
  'sentinel-1c': ['esa-earth-observers', 'buildSentinel1'],
  biomass: ['esa-earth-observers', 'buildBiomass'],
  'spektr-rg': ['observatories', 'spektr-rg'],
  hitomi: ['observatories', 'hitomi'],
  'xmm-newton': ['observatories', 'xmm-newton'],
  'parker-solar-probe': ['inner-solar', 'parker-solar-probe'],
  'solar-orbiter': ['inner-solar', 'solar-orbiter'],
  // The Roadster on its adapter; the second stage it stayed on is not drawn.
  'falcon-heavy-demo': ['roadster', 'tesla-roadster'],
  messenger: ['inner-solar', 'messenger'],
  magellan: ['inner-solar', 'magellan'],
  akatsuki: ['inner-solar', 'akatsuki'],
  hera: ['small-body', 'hera'],
  'near-shoemaker': ['small-body', 'near-shoemaker'],
  escapade: ['mars-orbiters', 'escapade'],
  dart: ['small-body', 'dart'],
  lucy: ['small-body', 'lucy'],
  'psyche-mission': ['small-body', 'psyche-spacecraft'],
  'europa-clipper': ['small-body', 'europa-clipper'],
  'mars-express': ['orbiters', 'mars-express'],
  maven: ['orbiters', 'maven'],
  mangalyaan: ['orbiters', 'mangalyaan'],
  'hope-probe': ['orbiters', 'hope'],
  mmx: ['mars-orbiters', 'mmx'],
  mariner4: ['orbiters', 'mariner-4'],
  mariner2: ['mars-orbiters', 'mariner-2'],
  mro: ['mars-orbiters', 'mro'],
  bepicolombo: ['mars-orbiters', 'bepicolombo'],
  // IM-1 (Nova-C Odysseus), shown upright on its legs.
  'im-1': ['landers', 'buildNovaC'],
  'im-2': ['landers', 'buildNovaC'],
  // W5 (2026-11-27): craft that flew to the Moon as they landed, and Orion.
  ...Object.fromEntries(
    [1, 2, 3, 4, 5].map((n) => [`artemis${n}`, ['capsules-commercial', 'orion'] as const]),
  ),
  ...Object.fromEntries(
    [10, 11, 12, 13, 14, 15, 16, 17].map((n) => [
      `apollo${n}`,
      ['station-freighters', 'apollo-csm-block-ii'] as const,
    ]),
  ),
  luna17: ['lunar-landers-east', 'lunokhodOnStage'],
  luna21: ['lunar-landers-east', 'lunokhodOnStage'],
  // The Mars orbiters that carried their landers, drawn with them (showcase/mars-orbiters.ts).
  viking1: ['mars-orbiters', 'viking1-orbiter'],
  viking2: ['mars-orbiters', 'viking1-orbiter'],
  mars2: ['mars-orbiters', 'mars2-orbiter'],
  mars3: ['mars-orbiters', 'mars3-orbiter'],
  tianwen1: ['mars-orbiters', 'tianwen-1'],
  // Craft whose showcase model is the landed one, in their cruise stacks (showcase/cruise-stacks.ts).
  curiosity: ['cruise-stacks', 'buildMslCruise'],
  perseverance: ['cruise-stacks', 'buildMslCruise'],
  spirit: ['cruise-stacks', 'buildMerCruise'],
  opportunity: ['cruise-stacks', 'buildMerCruise'],
  'mars-pathfinder': ['cruise-stacks', 'buildPathfinderCruise'],
  phoenix: ['cruise-stacks', 'buildPhoenixCruise'],
  insight: ['cruise-stacks', 'buildInSightCruise'],
  schiaparelli: ['cruise-stacks', 'buildExoMars2016'],
  change5: ['cruise-stacks', 'buildChange5Stack'],
  change6: ['cruise-stacks', 'buildChange5Stack'],
  chandrayaan3: ['cruise-stacks', 'buildChandrayaan3Stack'],
  luna9: ['cruise-stacks', 'buildLuna9Cruise'],
  beresheet: ['lunar-landers-west', 'beresheet'],
  'blue-moon-mk1': ['lunar-landers-west', 'blue-moon-mk1'],
  slim: ['lunar-landers-west', 'slim'],
  change3: ['lunar-landers-east', 'change-3'],
  change4: ['lunar-landers-east', 'change-4'],
  luna16: ['lunar-landers-east', 'luna-16'],
  luna24: ['lunar-landers-east', 'luna24'],
  'hakuto-r-m1': ['lunar-landers-west', 'hakuto-r'],
  'ispace-m2': ['lunar-landers-west', 'hakuto-r'],
  'blue-ghost-m1': ['lunar-landers-west', 'blue-ghost'],
  'peregrine-m1': ['lunar-landers-west', 'peregrine'],
  change2: ['lunar-orbiters', 'change-2'],
  mariner9: ['orbiters', 'mariner-9'],
  mariner10: ['orbiters', 'buildMariner10'],
  lro: ['orbiters', 'lro'],
  clementine: ['lunar-orbiters', 'clementine'],
  'smart-1': ['lunar-orbiters', 'smart-1'],
  change1: ['lunar-orbiters', 'change1'],
  chandrayaan1: ['lunar-orbiters', 'chandrayaan1'],
  chandrayaan2: ['lunar-orbiters', 'chandrayaan2'],
  kaguya: ['lunar-orbiters', 'kaguya'],
  'lunar-prospector': ['lunar-orbiters', 'lunar-prospector'],
  luna10: ['lunar-orbiters', 'luna10'],
  sputnik1: ['early-stations', 'buildSputnik1'],
  // in orbit as the first crew found it: the shield gone, one wing torn off, the other jammed
  'skylab-1': ['early-stations', 'buildSkylabAsFound'],
  // before any array extension or visitor: the station its first crew found
  'salyut-7': ['early-stations', 'buildSalyut7AtLaunch'],
  // Scale-out batch 5: the probes in cruise.
  cassini: ['probes', 'cassini'],
  // Huygens flew stacked on Cassini (its 'huygens' part) until the 2004-12-25 release.
  huygens: ['probes', 'cassini'],
  galileo: ['probes', 'galileo'],
  rosetta: ['probes', 'rosetta'],
  giotto: ['probes', 'giotto'],
  hayabusa1: ['probes', 'hayabusa'],
  hayabusa2: ['probes', 'hayabusa-2'],
  'osiris-rex': ['probes', 'osiris-rex'],
  'venera-13': ['probes', 'venera-13'],
  'vega-1': ['probes', 'vega-1'],
  'vega-2': ['probes', 'vega-2'],
  // Scale-out batch 7: the outer-planet craft.
  'voyager-1': ['outer-probes', 'voyager-1'],
  'voyager-2': ['outer-probes', 'voyager-2'],
  'pioneer-10': ['outer-probes', 'pioneer-10'],
  'pioneer-11': ['outer-probes', 'pioneer-11'],
  juno: ['outer-probes', 'juno'],
  juice: ['outer-probes', 'juice'],
  dawn: ['outer-probes', 'dawn'],
  ulysses: ['outer-probes', 'ulysses'],
  'new-horizons': ['outer-probes', 'new-horizons'],
  // Scale-out batch 3: the classic crew capsules in Earth orbit.
  'freedom-7': ['capsules-classic', 'mercury-capsule'],
  'liberty-bell-7': ['capsules-classic', 'mercury-capsule'],
  'friendship-7': ['capsules-classic', 'mercury-capsule'],
  'aurora-7': ['capsules-classic', 'mercury-capsule'],
  'sigma-7': ['capsules-classic', 'mercury-capsule'],
  'faith-7': ['capsules-classic', 'mercury-capsule'],
  gemini3: ['capsules-classic', 'gemini'],
  gemini4: ['capsules-classic', 'gemini'],
  gemini6a: ['capsules-classic', 'gemini'],
  gemini7: ['capsules-classic', 'gemini'],
  gemini8: ['capsules-classic', 'gemini'],
  gemini12: ['capsules-classic', 'gemini'],
  'vostok-1': ['capsules-classic', 'vostok'],
  'vostok-2': ['capsules-classic', 'vostok'],
  'vostok-3': ['capsules-classic', 'vostok'],
  'vostok-4': ['capsules-classic', 'vostok'],
  'vostok-5': ['capsules-classic', 'vostok'],
  'vostok-6': ['capsules-classic', 'vostok'],
  'voskhod-1': ['capsules-classic', 'voskhod'],
  'voskhod-2': ['capsules-classic', 'voskhod'],
};

/** Missions whose orbit is spent docked: the craft flies nose-down on the target's port. */
const DOCKED: Record<string, { target: readonly [string, string] }> = {
  'skylab-2': { target: ['early-stations', 'skylab'] },
  'skylab-3': { target: ['early-stations', 'skylab'] },
  'skylab-4': { target: ['early-stations', 'skylab'] },
};

/** Apollo–Soyuz spent its joint orbit as the docking scene leaves it: the CSM with its Docking
 *  Module on Soyuz 19's APAS-75 (the same builders as DeployScene's docking). */
/** Both halves of Apollo–Soyuz coast as the pair that docked. */
const ASTP: ReadonlySet<string> = new Set(['apollo-soyuz', 'soyuz-19']);
let astpBuilders: { soyuz: () => THREE.Group; chaser: () => THREE.Group } | null = null;

/** The cruise between Earth and the Moon: the CSM docked to the LM it pulled from the S-IVB (the
 *  launch and the Earth parking orbit fly the CSM alone, the LM inside the adapter). */
const CRUISE_DOCKED: Record<string, readonly [string, string]> = Object.fromEntries(
  [10, 11, 12, 13, 14, 15, 16, 17].map((n) => [
    `apollo${n}`,
    ['lunar-module', 'apollo-lm'] as const,
  ]),
);

/** What rode under the craft on the launcher and stayed on the stage when the craft left (ascent
 *  only): the ESPA ring with the four PUNCH satellites under SPHEREx (showcase/rideshare.ts). */
const ASCENT_STACK: Record<string, readonly [string, string]> = {
  spherex: ['rideshare', 'buildPunchEspaRing'],
};

/** Stacks built from a family's own builders (the name in `FLY_CRAFT` is the key here). */
const COMPOSED: Record<string, (family: Record<string, unknown>) => THREE.Group> = {
  lunokhodOnStage,
};

/** Every mission with a showcase craft (for the completeness test). */
export const FLY_CRAFT_MISSIONS = Object.keys(FLY_CRAFT);

const loaded = new Map<string, { build: () => THREE.Group; diameterM?: number }>();
const loadedTargets = new Map<string, () => THREE.Group>();
const loadedCruiseTargets = new Map<string, () => THREE.Group>();
const loadedAscentStacks = new Map<string, () => THREE.Group>();

async function loadBuilder(
  src: readonly [string, string],
): Promise<{ build: () => THREE.Group; diameterM?: number } | null> {
  const load = FAMILIES[`./showcase/${src[0]}.ts`];
  if (!load) return null;
  const mod = await load();
  const show = mod.SHOWCASE?.[src[1]];
  const compose = COMPOSED[src[1]];
  const fn =
    show?.build ??
    (compose ? () => compose(mod) : (mod[src[1]] as (() => THREE.Group) | undefined));
  // An exported builder may carry its body diameter (winged.ts buildColumbiaSts1 …).
  const diameterM = show?.diameterM ?? (fn as { diameterM?: number } | undefined)?.diameterM;
  return typeof fn === 'function' ? { build: fn, diameterM } : null;
}

/** The family module path for a mission's craft, if it has one. */
export function flyCraftSource(missionId: string): readonly [string, string] | null {
  return FLY_CRAFT[missionId] ?? null;
}

/** Load the mission's showcase family (once). Resolves false when the mission has none. */
export async function preloadFlyCraft(missionId: string): Promise<boolean> {
  if (loaded.has(missionId)) return true;
  const src = FLY_CRAFT[missionId];
  if (!src) return false;
  const dock = DOCKED[missionId];
  const cruise = CRUISE_DOCKED[missionId];
  const below = ASCENT_STACK[missionId];
  const [craft, target, cruiseTarget, ascentStack] = await Promise.all([
    loadBuilder(src),
    dock ? loadBuilder(dock.target) : Promise.resolve(null),
    cruise ? loadBuilder(cruise) : Promise.resolve(null),
    below ? loadBuilder(below) : Promise.resolve(null),
  ]);
  if (!craft) return false;
  if (ASTP.has(missionId) && !astpBuilders) {
    const [caps, astp] = await Promise.all([
      import('./showcase/capsules-classic'),
      import('./showcase/astp-docking-module'),
    ]);
    astpBuilders = { soyuz: caps.buildSoyuz19, chaser: astp.buildApolloCsmWithDm };
  }
  if (target) loadedTargets.set(missionId, target.build);
  if (cruiseTarget) loadedCruiseTargets.set(missionId, cruiseTarget.build);
  if (ascentStack) loadedAscentStacks.set(missionId, ascentStack.build);
  loaded.set(missionId, craft);
  return true;
}

/** The mission's showcase craft (metres, upright, base at y = 0), if preloaded.
 *  `userData.bodyDiameterM` is the main body's diameter (arrays and wings excluded). */
export function flyCraft(missionId: string | undefined): THREE.Group | null {
  const entry = missionId ? loaded.get(missionId) : undefined;
  if (!entry) return null;
  const g = entry.build();
  g.userData.bodyDiameterM = entry.diameterM;
  // A lander flies with its ramps, petals and lid stowed, as the descent flies it.
  const stowed = STOWED[missionId!];
  if (stowed) g.traverse((o) => void (stowed.includes(o.name) && (o.visible = false)));
  return g;
}

/** What rode under the mission's craft and stayed on the launcher's stage after separation
 *  (SPHEREx's PUNCH ring), if preloaded. Metres, base at y = 0. */
export function flyAscentStack(missionId: string | undefined): THREE.Group | null {
  const below = missionId ? loadedAscentStacks.get(missionId) : undefined;
  return below ? below() : null;
}

/** The mission's craft as it flew between Earth and the Moon: the CSM docked nose-down on the
 *  LM's tunnel for Apollo 10 to 17, else the craft alone. Metres, LM base at y = 0. */
/** The lander part of a cruise stack, found by name to drop it on the way home. */
export const CRUISE_LM = 'cruise-lm';

/** Whether the lander still rides with the CSM on the trans-Earth coast: the ascent stage was
 *  jettisoned in lunar orbit before TEI (Apollo 10 to 17), except Apollo 13's Aquarius, the
 *  lifeboat, cast off only before entry. */
export function lmFliesHome(missionId: string): boolean {
  return missionId === 'apollo13';
}

export function flyCruiseCraft(missionId: string | undefined): THREE.Group | null {
  const craft = flyCraft(missionId);
  const target = missionId ? loadedCruiseTargets.get(missionId) : undefined;
  if (!craft || !target) return craft;
  const stack = new THREE.Group();
  const lm = target();
  lm.name = CRUISE_LM;
  stack.add(lm);
  const h = new THREE.Box3().setFromObject(craft).max.y;
  craft.rotation.x = Math.PI;
  craft.position.y = new THREE.Box3().setFromObject(lm).max.y + h;
  stack.add(craft);
  stack.userData.bodyDiameterM = craft.userData.bodyDiameterM;
  return stack;
}

/** Open a craft's deployables as they stood `days` after liftoff, for a model that has them
 *  (`userData.deployAt`: JWST, folded at launch and opened on its real days). */
export function deployCraftAt(root: THREE.Object3D, days: number): void {
  let fn = root.userData.deployFn as ((d: number) => void) | null | undefined;
  if (fn === undefined) {
    fn = null;
    root.traverse((o) => {
      if (!fn && typeof o.userData.deployAt === 'function') fn = o.userData.deployAt;
    });
    root.userData.deployFn = fn;
  }
  fn?.(days);
}

/** Give a craft's metal (metalness ≥ 0.3) an environment to reflect, the craft alone. */
export function reflectCraft(root: THREE.Object3D, env: THREE.Texture, intensity = 1): void {
  root.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const std = m as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial && std.metalness >= 0.3) {
        std.envMap = env;
        std.envMapIntensity = intensity;
        std.needsUpdate = true;
      }
    }
  });
}

/** Scale a craft so its largest dimension is `size` and centre it on the origin. Its static parts
 *  are merged by material first: a showcase craft is built from hundreds of parts (Orion 818), and
 *  nothing in the cruise reaches inside it. */
export function fitCraft(g: THREE.Group, size: number): THREE.Group {
  mergeStatic(g, { intoPinned: true });
  const box = new THREE.Box3().setFromObject(g);
  const dim = box.getSize(new THREE.Vector3());
  const k = size / (Math.max(dim.x, dim.y, dim.z) || 1);
  const c = box.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  g.scale.setScalar(k);
  g.position.copy(c.multiplyScalar(-k));
  holder.add(g);
  return holder;
}

/** The mission's craft as it spent its orbit: docked nose-down on its target's axial port
 *  (Skylab, Soyuz 19 via the Docking Module), else the craft alone. Metres, target base at 0. */
export function flyCraftInOrbit(missionId: string | undefined): THREE.Group | null {
  if (missionId && ASTP.has(missionId) && astpBuilders && loaded.has(missionId))
    return astpStack(astpBuilders);
  const craft = flyCraft(missionId);
  if (craft && missionId === 'voskhod-2') addVolgaAirlock(craft);
  const target = missionId ? loadedTargets.get(missionId) : undefined;
  if (!craft || !target || !missionId) return craft;
  const stack = new THREE.Group();
  const station = target();
  stack.add(station);
  // Showcase craft stand docking end up, so the target's port is its top.
  const portY = new THREE.Box3().setFromObject(station).max.y;
  const h = new THREE.Box3().setFromObject(craft).max.y;
  craft.rotation.x = Math.PI; // nose down onto the port
  craft.position.y = portY + h;
  stack.add(craft);
  return stack;
}

/**
 * Voskhod 2's Volga airlock, inflated over the descent sphere's entry hatch for Leonov's EVA and
 * jettisoned before retrofire, so only the orbiting craft carries it. Russian Space Web
 * ("Voskhod-2 design", russianspaceweb.com/voskhod2-design.html): "2.5 meters long" fully
 * extended, "outer diameter of the airlock was 1.2 meters"; rigid rings at both ends (ESTIMATE
 * from photographs of the flight article).
 */
function addVolgaAirlock(craft: THREE.Group): void {
  const hatch = craft.getObjectByName('entry-hatch');
  if (!hatch) return;
  const fabric = new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.85 });
  const ring = new THREE.MeshStandardMaterial({ color: 0x9a9ea4, roughness: 0.45, metalness: 0.6 });
  const L = 2.5;
  const R = 0.6;
  const g = new THREE.Group();
  g.name = 'volga-airlock';
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L - 0.3, 40, 1, true), fabric);
  body.position.y = L / 2;
  g.add(body);
  for (let i = 1; i < 8; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(R + 0.01, 0.025, 6, 40), fabric);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = 0.15 + ((L - 0.3) * i) / 8;
    g.add(rib);
  }
  for (const [y0, y1] of [
    [0, 0.15],
    [L - 0.15, L],
  ]) {
    const end = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.03, R + 0.03, y1 - y0, 40), ring);
    end.position.y = (y0 + y1) / 2;
    g.add(end);
  }
  hatch.add(g);
}

/** Soyuz 19 upright, the CSM nose down on it, their APAS-75 faces meeting. Metres, base at 0. */
function astpStack(b: { soyuz: () => THREE.Group; chaser: () => THREE.Group }): THREE.Group {
  const stack = new THREE.Group();
  const soyuz = b.soyuz();
  const chaser = b.chaser();
  const portY = (g: THREE.Group): number => {
    g.updateMatrixWorld(true);
    return (g.userData.dockingPort as THREE.Object3D).getWorldPosition(new THREE.Vector3()).y;
  };
  const soyuzPort = portY(soyuz);
  const chaserPort = portY(chaser);
  chaser.rotation.x = Math.PI;
  chaser.position.y = soyuzPort + chaserPort;
  stack.add(soyuz, chaser);
  return stack;
}

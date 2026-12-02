<!--
  Dev-only model gallery — renders EVERY distinct original mesh in the
  project isolated on a dark card, so the supervising architect can scan
  all silhouettes at once and sign off as a set, and so the /colophon
  thumbnail capture (scripts/capture-colophon-thumbs.ts) has one clean
  per-model source.

  Covers every family — interplanetary craft, lunar + Martian landers,
  Earth satellites, the launch facility, and both stations. (Replaced the
  old /dev/spacecraft gallery, which only showed the 21 interplanetary
  craft.) One shared-WebGLRenderer + viewport/scissor trick dodges
  Chrome's 16-context cap — one renderer paints each card's screen rect.

  Per-card camera auto-fit: models span tiny landers to the full ~109 m
  ISS truss, so a fixed camera distance can't frame them all. Each card
  recenters its group on the origin and pulls the camera back to the
  group's bounding sphere.
-->
<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import * as THREE from 'three';
  import { buildInterplanetarySpacecraft } from '$lib/three/interplanetary-spacecraft-models';
  import { buildStarshipShip } from '$lib/three/starship-ship';
  import { buildApolloLMHotspot } from '$lib/hotspot-models/apollo-lm';
  import { buildApolloLMExtendedHotspot } from '$lib/hotspot-models/apollo-lm-extended';
  import { buildLuna9Hotspot } from '$lib/hotspot-models/luna-9-spherical';
  import { buildLunaSampleReturnHotspot } from '$lib/hotspot-models/luna-sample-return';
  import { buildLunokhodHotspot } from '$lib/hotspot-models/lunokhod-rover';
  import { buildChangeLanderHotspot } from '$lib/hotspot-models/chang-e-lander';
  import { buildChandrayaan3VikramHotspot } from '$lib/hotspot-models/chandrayaan-3-vikram';
  import { buildSLIMPrecisionLanderHotspot } from '$lib/hotspot-models/slim-precision-lander';
  import { buildBeresheetHotspot } from '$lib/hotspot-models/beresheet';
  import { buildVikramCy2CrashedHotspot } from '$lib/hotspot-models/vikram-cy2-crashed';
  import { buildHakutoRCrashedHotspot } from '$lib/hotspot-models/hakuto-r-crashed';
  import { buildNovaCLeaningHotspot, buildNovaCOnSideHotspot } from '$lib/hotspot-models/nova-c';
  import { buildBlueGhostHotspot } from '$lib/hotspot-models/blue-ghost';
  import { buildYutuRoverHotspot } from '$lib/hotspot-models/yutu-rover';
  import { buildVikingTripodHotspot } from '$lib/hotspot-models/viking-tripod';
  import { buildPathfinderSojournerHotspot } from '$lib/hotspot-models/pathfinder-sojourner';
  import { buildMERRoverHotspot } from '$lib/hotspot-models/mer-rover';
  import { buildCuriosityClassHotspot } from '$lib/hotspot-models/curiosity-class';
  import { buildPhoenixClassHotspot } from '$lib/hotspot-models/phoenix-class';
  import { buildPerseveranceRoverHotspot } from '$lib/hotspot-models/mars-perseverance-rover';
  import { buildInsightLanderHotspot } from '$lib/hotspot-models/mars-insight-lander';
  import { buildMars3PetalHotspot } from '$lib/hotspot-models/mars-3-petal';
  import { buildTianwenZhurongHotspot } from '$lib/hotspot-models/tianwen-zhurong';
  import {
    buildMercuryCapsule,
    buildGeminiCapsule,
    buildVostokSphere,
    buildVoskhodSphere,
    buildApolloCM,
    buildSoyuzDescentModule,
    buildDragonCapsule,
    buildShenzhouReentry,
  } from '$lib/three/capsule-models';
  import { buildSchiaparelliHotspot } from '$lib/hotspot-models/schiaparelli';
  import { buildBeagle2Hotspot } from '$lib/hotspot-models/beagle-2';
  import { buildSatelliteModel } from '$lib/earth-satellite-models';
  import { buildLaunchpadModel } from '$lib/earth-launchpad-models';
  import { buildIssPage } from '$lib/three/iss-station';
  import { buildTiangongPage } from '$lib/three/tiangong-station';
  import { buildMir, buildMirPage } from '$lib/three/mir-station';
  import { buildLauncherModel } from '$lib/three/launcher-models';
  import { buildDescentModel } from '$lib/three/descent-models';
  import { buildPadShowcase } from '$lib/three/launch-pads';
  import PAD_GALLERY from '$lib/launches/pad-gallery.json';
  import { VARIANT_FAMILY, type PadVariant } from '$lib/launches/pad-family';
  import { buildLanderCruiseCraft } from '$lib/three/lander-cruise-models';
  import { flyCruiseCraft, preloadFlyCraft } from '$lib/three/fly-craft';
  import { buildVenusLanderModel } from '$lib/venus-lander-models';
  import { installHeroEnvironment } from '$lib/three/hero-materials';
  import type { ShowcaseModel } from '$lib/three/showcase/types';
  import { runwayBuild } from '$lib/three/lineup/lineup-catalog';
  import { buildCartoon, type CartoonId } from '$lib/three/lineup/cartoon-figures';
  import {
    buildMariner10,
    buildClementine,
    buildSmart1,
    buildChange1,
    buildChandrayaan1,
    buildLunarProspector,
    buildLuna10,
    buildMariner2,
    buildMro,
  } from '$lib/three/showcase/orbiters';
  import { buildNovaC } from '$lib/three/showcase/landers';
  import { buildFalcon9Booster, setFalcon9BoosterPose } from '$lib/three/showcase/falcon9-booster';
  import {
    buildNewGlennBooster,
    setNewGlennBoosterPose,
  } from '$lib/three/showcase/new-glenn-booster';
  import { buildSputnik1 } from '$lib/three/showcase/early-stations';
  import { buildDroneShip, buildSeaPlane } from '$lib/three/showcase/drone-ship';
  import { buildJacklynScene } from '$lib/three/showcase/jacklyn';

  type Entry = {
    /** Stable id → capture filename `model-<family>-<id>` / `craft-<id>`. */
    id: string;
    label: string;
    family: string;
    build: () => THREE.Group | null;
    /** Tier-B PBR entries: install the IBL environment + ACES tone mapping. */
    hero?: boolean;
    /** Flat 2-D figures: faced head-on and held still (no turntable). */
    flat?: boolean;
  };

  // Showcase spacecraft (src/lib/three/showcase/*): every family file's SHOWCASE map, merged.
  const SHOWCASE_MODULES = import.meta.glob<{ SHOWCASE?: Record<string, ShowcaseModel> }>(
    ['$lib/three/showcase/*.ts', '!$lib/three/showcase/*.test.ts'],
    { eager: true },
  );
  const SHOWCASE: Record<string, ShowcaseModel> = {};
  for (const mod of Object.values(SHOWCASE_MODULES)) Object.assign(SHOWCASE, mod.SHOWCASE ?? {});

  function buildF9Stowed(): THREE.Group {
    return buildFalcon9Booster();
  }
  function buildF9Landing(): THREE.Group {
    const b = buildFalcon9Booster();
    setFalcon9BoosterPose(b, { fins: 1, legs: 1 });
    return b;
  }
  function buildNGStowed(): THREE.Group {
    return buildNewGlennBooster();
  }
  function buildNGLanding(): THREE.Group {
    const b = buildNewGlennBooster();
    setNewGlennBoosterPose(b, { fins: 1, legs: 1 });
    return b;
  }
  /** The drone ship with its sea and waterline foam, as the booster landing frames it. */
  function buildDroneShipScene(): THREE.Group {
    const g = new THREE.Group();
    g.add(buildDroneShip(), buildSeaPlane(140));
    return g;
  }

  /** The line-up's cartoon cast in one row at true scale, tight enough to read in a card. */
  function buildCastRow(): THREE.Group {
    const order: CartoonId[] = [
      'cat',
      'dog',
      'child',
      'woman',
      'man',
      'warrior',
      'panda',
      'bear',
      'elephant',
      'giraffe',
    ];
    const row = new THREE.Group();
    let x = 0;
    for (const id of order) {
      const fig = buildCartoon(id);
      fig.updateWorldMatrix(true, true);
      const w = new THREE.Box3().setFromObject(fig).getSize(new THREE.Vector3()).x;
      fig.position.x = x + w / 2;
      row.add(fig);
      x += w + 0.45;
    }
    return row;
  }

  // Agency accent colours for the hotspot/pad builders (flag trim only).
  const US = '#0B3D91';
  const SU = '#cc4444';
  const RU = '#D52B1E';
  const CN = '#DE2910';
  const IN = '#FF9933';
  const JP = '#003247';
  const EU = '#003399';
  const IL = '#0038B8';
  // Reserved for an upcoming Russian-flagged builder; void-ref keeps
  // TS happy until that builder lands (2026-06-23 release-prep
  // unblock — other agent's WIP file flagged RU unused on preflight).
  void RU;

  const ENTRIES: Entry[] = [
    // ── Interplanetary spacecraft (distinct meshes only) ──────────────
    ...[
      'cassini',
      'voyager-1',
      'galileo',
      'new-horizons',
      'pioneer-10',
      'juno',
      'bepicolombo',
      'dawn',
      'giotto',
      'hayabusa2',
      'juice',
      'rosetta',
      'ulysses',
      'vega-1',
      'venera-13',
    ].map((id) => ({
      id,
      label: id,
      family: 'craft',
      build: () => buildInterplanetarySpacecraft(id),
    })),

    // ── Earth-orbit re-entry capsules (Tier-1) ───────────────────────
    {
      id: 'starship-ship',
      label: 'Starship Ship (Block 1, Flight 5)',
      family: 'capsule',
      build: () => buildStarshipShip(),
    },
    {
      id: 'mercury-capsule',
      label: 'Mercury capsule',
      family: 'capsule',
      build: () => buildMercuryCapsule(),
    },
    {
      id: 'gemini-capsule',
      label: 'Gemini capsule',
      family: 'capsule',
      build: () => buildGeminiCapsule(),
    },
    {
      id: 'vostok-sphere',
      label: 'Vostok',
      family: 'capsule',
      build: () => buildVostokSphere(),
    },
    {
      id: 'voskhod-sphere',
      label: 'Voskhod',
      family: 'capsule',
      build: () => buildVoskhodSphere(),
    },
    { id: 'apollo-cm', label: 'Apollo CM', family: 'capsule', build: () => buildApolloCM() },
    {
      id: 'soyuz-sa',
      label: 'Soyuz descent module',
      family: 'capsule',
      build: () => buildSoyuzDescentModule(),
    },
    {
      id: 'dragon-capsule',
      label: 'Crew Dragon',
      family: 'capsule',
      build: () => buildDragonCapsule(),
    },
    {
      id: 'shenzhou-reentry',
      label: 'Shenzhou reentry module',
      family: 'capsule',
      build: () => buildShenzhouReentry(),
    },

    // ── Moon landers / rovers (Tier-1 engineering meshes) ─────────────
    { id: 'apollo-lm', label: 'Apollo LM', family: 'moon', build: () => buildApolloLMHotspot(US) },
    {
      id: 'apollo-lm-extended',
      label: 'Apollo LM (J-mission + LRV)',
      family: 'moon',
      build: () => buildApolloLMExtendedHotspot(US),
    },
    { id: 'luna-9', label: 'Luna 9', family: 'moon', build: () => buildLuna9Hotspot(SU) },
    {
      id: 'luna-sample-return',
      label: 'Luna sample-return',
      family: 'moon',
      build: () => buildLunaSampleReturnHotspot(SU),
    },
    {
      id: 'lunokhod',
      label: 'Lunokhod rover',
      family: 'moon',
      build: () => buildLunokhodHotspot(SU),
    },
    {
      id: 'chang-e-lander',
      label: "Chang'e lander",
      family: 'moon',
      build: () => buildChangeLanderHotspot(CN, { withAscentStage: true }),
    },
    { id: 'yutu', label: 'Yutu rover', family: 'moon', build: () => buildYutuRoverHotspot(CN) },
    {
      id: 'chandrayaan-3-vikram',
      label: 'Chandrayaan-3 Vikram',
      family: 'moon',
      build: () => buildChandrayaan3VikramHotspot(IN),
    },
    { id: 'slim', label: 'SLIM', family: 'moon', build: () => buildSLIMPrecisionLanderHotspot(JP) },
    { id: 'beresheet', label: 'Beresheet', family: 'moon', build: () => buildBeresheetHotspot(IL) },
    {
      id: 'vikram-cy2-crashed',
      label: 'Chandrayaan-2 Vikram (crashed)',
      family: 'moon',
      build: () => buildVikramCy2CrashedHotspot(IN),
    },
    {
      id: 'hakuto-r-crashed',
      label: 'HAKUTO-R (crashed)',
      family: 'moon',
      build: () => buildHakutoRCrashedHotspot(JP),
    },
    {
      id: 'nova-c-leaning',
      label: 'Nova-C Odysseus (leaning)',
      family: 'moon',
      build: () => buildNovaCLeaningHotspot(US),
    },
    {
      id: 'nova-c-on-side',
      label: 'Nova-C Athena (on its side)',
      family: 'moon',
      build: () => buildNovaCOnSideHotspot(US),
    },
    {
      id: 'blue-ghost',
      label: 'Blue Ghost',
      family: 'moon',
      build: () => buildBlueGhostHotspot(US),
    },

    // ── Mars landers / rovers (Tier-1 engineering meshes) ─────────────
    { id: 'viking', label: 'Viking', family: 'mars', build: () => buildVikingTripodHotspot(US) },
    {
      id: 'pathfinder-sojourner',
      label: 'Pathfinder + Sojourner',
      family: 'mars',
      build: () => buildPathfinderSojournerHotspot(US),
    },
    {
      id: 'mer',
      label: 'MER (Spirit/Opportunity)',
      family: 'mars',
      build: () => buildMERRoverHotspot(US),
    },
    {
      id: 'curiosity',
      label: 'Curiosity',
      family: 'mars',
      build: () => buildCuriosityClassHotspot(US, { withIngenuity: true }),
    },
    {
      id: 'perseverance-rover',
      label: 'Perseverance + Ingenuity',
      family: 'mars',
      build: () => buildPerseveranceRoverHotspot(US),
    },
    {
      id: 'phoenix',
      label: 'Phoenix',
      family: 'mars',
      build: () => buildPhoenixClassHotspot(US),
    },
    {
      id: 'insight-lander',
      label: 'InSight',
      family: 'mars',
      build: () => buildInsightLanderHotspot(US),
    },
    { id: 'mars-3', label: 'Mars 3', family: 'mars', build: () => buildMars3PetalHotspot(SU) },
    {
      id: 'zhurong',
      label: 'Tianwen-1 Zhurong',
      family: 'mars',
      build: () => buildTianwenZhurongHotspot(CN),
    },
    {
      id: 'schiaparelli',
      label: 'Schiaparelli',
      family: 'mars',
      build: () => buildSchiaparelliHotspot(EU),
    },
    { id: 'beagle-2', label: 'Beagle 2', family: 'mars', build: () => buildBeagle2Hotspot(EU) },

    // ── Earth satellites (distinct silhouettes) ───────────────────────
    {
      id: 'hubble',
      label: 'Hubble',
      family: 'sat',
      build: () => buildSatelliteModel('hubble', US),
    },
    { id: 'jwst', label: 'JWST', family: 'sat', build: () => buildSatelliteModel('jwst', US) },
    {
      id: 'chandra',
      label: 'Chandra',
      family: 'sat',
      build: () => buildSatelliteModel('chandra', US),
    },
    { id: 'xmm', label: 'XMM-Newton', family: 'sat', build: () => buildSatelliteModel('xmm', EU) },
    { id: 'gaia', label: 'Gaia', family: 'sat', build: () => buildSatelliteModel('gaia', EU) },
    { id: 'lro', label: 'LRO', family: 'sat', build: () => buildSatelliteModel('lro', US) },
    {
      id: 'geo-comsat',
      label: 'GEO comsat',
      family: 'sat',
      build: () => buildSatelliteModel('geo', '#888'),
    },
    {
      id: 'nav-constellation',
      label: 'Nav constellation (GPS-class)',
      family: 'sat',
      build: () => buildSatelliteModel('gps', US),
    },
    {
      id: 'generic-orbiter',
      label: 'Generic orbiter bus',
      family: 'sat',
      build: () => buildSatelliteModel('__generic__', '#9aa'),
    },

    // ── Launch facility + stations ────────────────────────────────────
    {
      id: 'launchpad',
      label: 'Launch facility',
      family: 'earth',
      build: () => buildLaunchpadModel('lc-39a', undefined, '#9aa'),
    },
    {
      id: 'venera',
      label: 'Venus surface lander',
      family: 'venus',
      build: () => buildVenusLanderModel('venera-13', 'lander', '#c9a45a', 'Roscosmos'),
    },
    { id: 'iss', label: 'ISS', family: 'station', build: () => buildIssPage() },
    {
      id: 'tiangong',
      label: 'Tiangong',
      family: 'station',
      build: () => buildTiangongPage(),
    },
    { id: 'mir', label: 'Mir (1996)', family: 'station', build: () => buildMirPage() },
    {
      id: 'mir-1995',
      label: 'Mir at STS-71 (1995-06-29)',
      family: 'station',
      build: () => buildMir({ date: '1995-06-29' }),
    },

    // ── Launch vehicles — per-vehicle ascent silhouettes (launcher-models.ts) ─
    {
      id: 'generic',
      label: 'Generic launcher (Falcon-9-like)',
      family: 'launcher',
      build: () => buildLauncherModel(undefined, 1.2, 0).root,
    },
    {
      id: 'starship',
      label: 'Starship / Super Heavy',
      family: 'launcher',
      build: () => buildLauncherModel('starship', 1.2).root,
    },
    {
      id: 'saturn-v',
      label: 'Saturn V',
      family: 'launcher',
      build: () => buildLauncherModel('saturn-v', 1.2).root,
    },
    {
      id: 'saturn-ib',
      label: 'Saturn IB',
      family: 'launcher',
      build: () => buildLauncherModel('saturn-ib', 1.2).root,
    },
    {
      id: 'vostok-k',
      label: 'Soyuz / R-7 (Korolev cross)',
      family: 'launcher',
      build: () => buildLauncherModel('vostok-k', 1.2).root,
    },
    {
      id: 'ariane-5',
      label: 'Ariane 5',
      family: 'launcher',
      build: () => buildLauncherModel('ariane-5', 1.2).root,
    },
    {
      id: 'h-iia',
      label: 'H-IIA',
      family: 'launcher',
      build: () => buildLauncherModel('h-iia', 1.2).root,
    },
    {
      id: 'space-shuttle-stack',
      label: 'Space Shuttle stack',
      family: 'launcher',
      build: () => buildLauncherModel('space-shuttle-stack', 1.2).root,
    },
    {
      id: 'falcon-9',
      label: 'Falcon 9',
      family: 'launcher',
      build: () => buildLauncherModel('falcon-9', 1.2).root,
    },
    {
      id: 'atlas-v',
      label: 'Atlas V',
      family: 'launcher',
      build: () => buildLauncherModel('atlas-v', 1.2, 2).root,
    },
    {
      id: 'proton-k',
      label: 'Proton-K',
      family: 'launcher',
      build: () => buildLauncherModel('proton-k', 1.2).root,
    },
    {
      id: 'titan-ii-glv',
      label: 'Titan II GLV',
      family: 'launcher',
      build: () => buildLauncherModel('titan-ii-glv', 1.2).root,
    },
    {
      id: 'atlas-lv-3b',
      label: 'Atlas LV-3B (Mercury)',
      family: 'launcher',
      build: () => buildLauncherModel('atlas-lv-3b', 1.2).root,
    },
    {
      id: 'mercury-redstone',
      label: 'Mercury-Redstone',
      family: 'launcher',
      build: () => buildLauncherModel('mercury-redstone', 1.2).root,
    },
    {
      id: 'long-march-2f',
      label: 'Long March 2F (Shenzhou)',
      family: 'launcher',
      build: () => buildLauncherModel('long-march-2f', 1.2).root,
    },
    {
      id: 'long-march-3b',
      label: 'Long March 3B',
      family: 'launcher',
      build: () => buildLauncherModel('long-march-3b', 1.2).root,
    },
    {
      id: 'long-march-5',
      label: 'Long March 5',
      family: 'launcher',
      build: () => buildLauncherModel('long-march-5', 1.2).root,
    },
    {
      id: 'pslv',
      label: 'PSLV',
      family: 'launcher',
      build: () => buildLauncherModel('pslv', 1.2).root,
    },
    {
      id: 'lvm3',
      label: 'LVM3 / GSLV Mk III',
      family: 'launcher',
      build: () => buildLauncherModel('lvm3', 1.2).root,
    },
    {
      id: 'm-v',
      label: 'M-V',
      family: 'launcher',
      build: () => buildLauncherModel('m-v', 1.2).root,
    },
    {
      id: 'h3',
      label: 'H3',
      family: 'launcher',
      build: () => buildLauncherModel('h3', 1.2).root,
    },
    {
      id: 'ariane-1',
      label: 'Ariane 1',
      family: 'launcher',
      build: () => buildLauncherModel('ariane-1', 1.2).root,
    },
    {
      id: 'long-march-3a',
      label: 'Long March 3A',
      family: 'launcher',
      build: () => buildLauncherModel('long-march-3a', 1.2).root,
    },
    {
      id: 'long-march-7',
      label: 'Long March 7 (Tianzhou)',
      family: 'launcher',
      build: () => buildLauncherModel('long-march-7', 1.2, 4).root,
    },
    {
      id: 'delta-ii',
      label: 'Delta II',
      family: 'launcher',
      build: () => buildLauncherModel('delta-ii', 1.2).root,
    },
    {
      id: 'atlas-centaur',
      label: 'Atlas-Centaur',
      family: 'launcher',
      build: () => buildLauncherModel('atlas-centaur', 1.2).root,
    },
    {
      id: 'atlas-agena',
      label: 'Atlas-Agena',
      family: 'launcher',
      build: () => buildLauncherModel('atlas-agena', 1.2).root,
    },
    {
      id: 'titan-ii-g',
      label: 'Titan II(23)G (Clementine)',
      family: 'launcher',
      build: () => buildLauncherModel('titan-ii-g', 1.2).root,
    },
    {
      id: 'titan-iiie-centaur',
      label: 'Titan IIIE-Centaur',
      family: 'launcher',
      build: () => buildLauncherModel('titan-iiie-centaur', 1.2).root,
    },
    {
      id: 'titan-ivb-centaur',
      label: 'Titan IVB-Centaur',
      family: 'launcher',
      build: () => buildLauncherModel('titan-ivb-centaur', 1.2).root,
    },
    {
      id: 'falcon-heavy',
      label: 'Falcon Heavy',
      family: 'launcher',
      build: () => buildLauncherModel('falcon-heavy', 1.2).root,
    },
    {
      id: 'athena-ii',
      label: 'Athena II',
      family: 'launcher',
      build: () => buildLauncherModel('athena-ii', 1.2).root,
    },
    {
      id: 'delta-iv-heavy',
      label: 'Delta IV Heavy',
      family: 'launcher',
      build: () => buildLauncherModel('delta-iv-heavy', 1.2).root,
    },
    {
      id: 'new-glenn',
      label: 'New Glenn',
      family: 'launcher',
      build: () => buildLauncherModel('new-glenn', 1.2).root,
    },
    {
      id: 'proton-m-briz-m',
      label: 'Proton-M / Briz-M',
      family: 'launcher',
      build: () => buildLauncherModel('proton-m-briz-m', 1.2).root,
    },
    {
      id: 'sls-block-1',
      label: 'SLS Block 1',
      family: 'launcher',
      build: () => buildLauncherModel('sls-block-1', 1.2).root,
    },
    {
      id: 'molniya-m',
      label: 'Molniya-M',
      family: 'launcher',
      build: () => buildLauncherModel('molniya-m', 1.2).root,
    },
    {
      id: 'soyuz-fg-fregat',
      label: 'Soyuz-FG / Fregat',
      family: 'launcher',
      build: () => buildLauncherModel('soyuz-fg-fregat', 1.2).root,
    },
    {
      id: 'sputnik-8k71ps',
      label: 'Sputnik 8K71PS',
      family: 'launcher',
      build: () => buildLauncherModel('sputnik-8k71ps', 1.2).root,
    },
    {
      id: 'soyuz-2',
      label: 'Soyuz-2',
      family: 'launcher',
      build: () => buildLauncherModel('soyuz-2', 1.2).root,
    },
    {
      id: 'antares',
      label: 'Antares 230+',
      family: 'launcher',
      build: () => buildLauncherModel('antares', 1.2).root,
    },
    {
      id: 'ariane-6',
      label: 'Ariane 6 (A64)',
      family: 'launcher',
      build: () => buildLauncherModel('ariane-6', 1.2, 4).root,
    },
    {
      id: 'vulcan',
      label: 'Vulcan Centaur',
      family: 'launcher',
      build: () => buildLauncherModel('vulcan', 1.2, 2).root,
    },
    {
      id: 'energia',
      label: 'Energia–Buran',
      family: 'launcher',
      build: () => buildLauncherModel('energia', 1.2).root,
    },
    {
      id: 'n1',
      label: 'N1',
      family: 'launcher',
      build: () => buildLauncherModel('n1', 1.2).root,
    },

    // ── EDL descent stacks — entry/descent/landing hardware (descent-models.ts) ─
    {
      id: 'lunar-powered',
      label: 'Lunar powered descent',
      family: 'descent',
      build: () => buildDescentModel('apollo11', 'moon', 1).root,
    },
    {
      id: 'mars-retro',
      label: 'Mars parachute + retro',
      family: 'descent',
      build: () => buildDescentModel('viking1-lander', 'mars', 1).root,
    },
    {
      id: 'airbag',
      label: 'Mars airbag bounce',
      family: 'descent',
      build: () => buildDescentModel('mars-pathfinder', 'mars', 1).root,
    },
    {
      id: 'skycrane',
      label: 'Mars skycrane',
      family: 'descent',
      build: () => buildDescentModel('curiosity', 'mars', 1).root,
    },
    {
      id: 'venus-aeroshell',
      label: 'Venus aeroshell',
      family: 'descent',
      build: () => buildDescentModel('venera13', 'venus', 1).root,
    },
    {
      id: 'asteroid-sampler',
      label: 'Asteroid touch-and-go',
      family: 'descent',
      build: () => buildDescentModel('hayabusa1', 'itokawa', 1).root,
    },
    {
      id: 'comet-lander',
      label: 'Comet harpoon lander',
      family: 'descent',
      build: () => buildDescentModel('philae', 'comet_67p', 1).root,
    },
    {
      id: 'jupiter-probe',
      label: 'Jupiter atmospheric probe',
      family: 'descent',
      build: () => buildDescentModel('galileo-probe', 'jupiter', 1).root,
    },
    {
      id: 'titan-parachute',
      label: 'Titan parachute descent',
      family: 'descent',
      build: () => buildDescentModel('huygens', 'titan', 1).root,
    },

    // ── Lander cruise-configuration craft (transit stack carrying the lander).
    //    One representative per DISTINCT model — missions that flew the same
    //    cruise stack (Apollo ×6, Chang'e pairs…) share a builder, so we frame
    //    the model once here rather than duplicating identical thumbnails.
    ...[
      // Mars
      'curiosity',
      'perseverance',
      'insight',
      'phoenix',
      'mars-pathfinder',
      'spirit',
      'opportunity',
      'schiaparelli',
      'viking1',
      'mars3',
      'tianwen1',
      // Moon — one representative per distinct builder (shared stacks framed once)
      'apollo11',
      'artemis3',
      'luna9',
      'luna16',
      'luna17',
      'change3',
      'change5',
      'chandrayaan3',
      'slim',
      'beresheet',
      'blue-moon-mk1',
      // Small-body + Starship
      'hayabusa1',
      'osiris-rex',
      'near-shoemaker',
      'starship-demo',
    ].map((id) => ({
      id,
      label: id,
      family: 'cruise',
      // What /fly draws in the cruise: the showcase craft or stack, else the older stand-in.
      build: () => flyCruiseCraft(id) ?? buildLanderCruiseCraft(id),
    })),

    // ── Showcase spacecraft (true-size, /fleet line-ups) + the cartoon cast ─────
    ...Object.entries(SHOWCASE).map(([id, model]) => ({
      id,
      label: id,
      family: 'showcase',
      build:
        model.pose?.kind === 'runway'
          ? () => runwayBuild(model, model.pose!.top)() as THREE.Group
          : () => model.build(),
    })),
    // Plain builders with no fleet entry of their own (the /fly craft of early Moon and planetary probes)
    ...(
      [
        ['mariner-10', 'Mariner 10', buildMariner10],
        ['clementine', 'Clementine', buildClementine],
        ['smart-1', 'SMART-1', buildSmart1],
        ['change-1', "Chang'e 1", buildChange1],
        ['chandrayaan-1', 'Chandrayaan-1', buildChandrayaan1],
        ['lunar-prospector', 'Lunar Prospector', buildLunarProspector],
        ['luna-10', 'Luna 10', buildLuna10],
        ['sputnik-1', 'Sputnik 1', buildSputnik1],
        ['mariner-2', 'Mariner 2', buildMariner2],
        ['mro', 'Mars Reconnaissance Orbiter', buildMro],
        ['nova-c', 'Nova-C (IM-1 Odysseus)', buildNovaC],
        ['falcon9-booster-stowed', 'Falcon 9 booster (stowed)', buildF9Stowed],
        ['falcon9-booster-landing', 'Falcon 9 booster (landing)', buildF9Landing],
        ['new-glenn-booster-stowed', 'New Glenn booster (stowed)', buildNGStowed],
        ['new-glenn-booster-landing', 'New Glenn booster (landing)', buildNGLanding],
        ['drone-ship', 'Drone ship JRTI', buildDroneShipScene],
        ['jacklyn', 'Jacklyn (LPV1)', () => buildJacklynScene()],
      ] as [string, string, () => THREE.Group][]
    ).map(([id, label, build]) => ({ id, label, family: 'probe', build })),
    // Launch pads (launch-pads.ts, G4): each model with a plain stand-in vehicle of its real height
    ...PAD_GALLERY.map(({ variant, label, vehM }) => ({
      id: variant,
      label,
      family: 'pad',
      build: () =>
        buildPadShowcase(
          {
            family: VARIANT_FAMILY[variant as PadVariant],
            variant: variant as PadVariant,
            siteId: 'wenchang-lc-101',
          },
          vehM,
        ),
    })),
    { id: 'cast', label: 'Cartoon cast', family: 'lineup', flat: true, build: buildCastRow },
  ];

  type Card = {
    container: HTMLDivElement;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    group: THREE.Group | null;
    flat?: boolean;
  };

  let containers: HTMLDivElement[] = [];
  let cards: Card[] = [];
  let renderer: THREE.WebGLRenderer | null = null;
  let sharedCanvas: HTMLCanvasElement | null = null;
  let raf = 0;

  const FOV = 38;

  function buildScene(entry: Entry): Omit<Card, 'container'> {
    const scene = new THREE.Scene();
    // Slate, not black: navy solar cells and dark hulls must separate from the backdrop.
    scene.background = new THREE.Color(entry.flat ? 0x2a3a58 : 0x161c28);
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.001, 10000);
    // Every model is now hero PBR, so all cards get the image-based-lighting
    // environment + a strong sun key, with the flat grey ambient dimmed right
    // down so the env's high-contrast metal highlights read.
    const key = new THREE.DirectionalLight(0xfff4d0, 2.6);
    key.position.set(3, 2, 3);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xc8d8ff, 0.8);
    fill.position.set(-3, 0.5, 2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.0);
    rim.position.set(-1, 1.5, -3);
    scene.add(rim);
    // Studio sky/ground light so the shadow side keeps its colour (the /colophon thumbs read
    // too dark with a near-black ambient).
    scene.add(new THREE.HemisphereLight(0xe2ebff, 0x3a3228, 0.9));
    if (renderer) installHeroEnvironment(renderer, scene);

    let group: THREE.Group | null = null;
    try {
      group = entry.build();
    } catch (err) {
      console.error(`[models] build failed for ${entry.id}:`, err);
    }
    if (group) {
      // Recenter the group on the origin so it spins in place, then fit
      // the camera to its bounding sphere for a consistent tight frame.
      // World matrices must be current or setFromObject sees an empty box
      // for the multi-child lander/station groups (nested local transforms).
      group.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(group);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const half = Math.tan((FOV * Math.PI) / 360);
      let dist: number;
      let dir: THREE.Vector3;
      if (entry.flat) {
        // A flat row is fitted by its box (to the thumbnail's 800 x 560), faced head-on.
        const size = box.getSize(new THREE.Vector3());
        group.position.sub(box.getCenter(new THREE.Vector3()));
        dist = Math.max(size.y / 2 / half, size.x / 2 / (half * (800 / 560))) * 1.12;
        dir = new THREE.Vector3(0, 0, 1);
        camera.near = 0.01;
        camera.far = dist * 4;
      } else {
        group.position.sub(sphere.center);
        const r = Math.max(sphere.radius, 0.001);
        dist = (r / Math.sin((FOV * Math.PI) / 360)) * 1.25;
        dir = new THREE.Vector3(1, 0.55, 1).normalize();
        camera.near = Math.max(dist - r * 2, 0.001);
        camera.far = dist + r * 3;
      }
      camera.position.copy(dir.multiplyScalar(dist));
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0, 0);
      scene.add(group);
    } else {
      console.warn(`[models] no mesh for ${entry.id}`);
    }
    return { scene, camera, group, flat: entry.flat };
  }

  function tick(): void {
    if (!renderer || !sharedCanvas) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const dpr = Math.min(window.devicePixelRatio, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (sharedCanvas.width !== W * dpr || sharedCanvas.height !== H * dpr) {
      renderer.setSize(W, H, false);
    }
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    const t = performance.now() * 0.0004;
    for (const card of cards) {
      const rect = card.container.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > H || rect.right < 0 || rect.left > W) continue;
      const w = rect.width;
      const h = rect.height;
      if (w <= 0 || h <= 0) continue;
      const x = rect.left;
      const y = H - rect.bottom;
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      card.camera.aspect = w / h;
      card.camera.updateProjectionMatrix();
      if (card.group && !card.flat) card.group.rotation.y = t;
      renderer.render(card.scene, card.camera);
    }
    raf = requestAnimationFrame(tick);
  }

  onMount(() => {
    requestAnimationFrame(async () => {
      await Promise.all(
        ENTRIES.filter((e) => e.family === 'cruise').map((e) => preloadFlyCraft(e.id)),
      );
      sharedCanvas = document.createElement('canvas');
      sharedCanvas.style.position = 'fixed';
      sharedCanvas.style.top = '0';
      sharedCanvas.style.left = '0';
      sharedCanvas.style.width = '100vw';
      sharedCanvas.style.height = '100vh';
      sharedCanvas.style.pointerEvents = 'none';
      sharedCanvas.style.zIndex = '0';
      document.body.appendChild(sharedCanvas);
      try {
        renderer = new THREE.WebGLRenderer({ canvas: sharedCanvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      } catch (err) {
        console.error('[models] WebGL renderer init failed:', err);
        sharedCanvas.remove();
        sharedCanvas = null;
        return;
      }
      for (let i = 0; i < ENTRIES.length; i++) {
        const node = containers[i];
        if (!node) continue;
        const { scene, camera, group, flat } = buildScene(ENTRIES[i]);
        cards.push({ container: node, scene, camera, group, flat });
      }
      raf = requestAnimationFrame(tick);
    });
  });

  onDestroy(() => {
    cancelAnimationFrame(raf);
    for (const card of cards) {
      if (card.group) (card.group.userData.dispose as (() => void) | undefined)?.();
    }
    cards = [];
    renderer?.dispose();
    // Release the WebGL context immediately (matches the app-wide #363
    // contract); dispose() alone leaves the context resident until lazy GC.
    renderer?.forceContextLoss();
    sharedCanvas?.remove();
    sharedCanvas = null;
    renderer = null;
  });
</script>

<svelte:head><title>Model showcase · Orrery dev</title></svelte:head>

<main class="showcase">
  <header>
    <h1>Original 3D model showcase</h1>
    <p>
      All {ENTRIES.length} distinct original meshes — interplanetary craft, lunar + Martian landers/rovers,
      Earth satellites, launch facility, and the two station proxies. One shared WebGL canvas paints each
      card; per-card camera auto-fits the model's bounding sphere.
    </p>
  </header>
  <div class="grid">
    {#each ENTRIES as entry, i (entry.family + '-' + entry.id)}
      <figure class="card" data-model-id="{entry.family}-{entry.id}">
        <div class="canvas" bind:this={containers[i]}></div>
        <figcaption>
          <span class="name">{entry.label}</span>
          <span class="id mono">{entry.family} · {entry.id}</span>
        </figcaption>
      </figure>
    {/each}
  </div>
</main>

<style>
  :global(body) {
    background: #03050b;
  }
  .showcase {
    padding: 32px 22px 60px;
    color: rgba(255, 255, 255, 0.92);
    min-height: 100vh;
    position: relative;
    z-index: 1;
  }
  header {
    max-width: 980px;
    margin: 0 auto 28px;
  }
  h1 {
    font-family: var(--font-display, 'Space Mono', monospace);
    font-size: 22px;
    letter-spacing: 4px;
    text-transform: uppercase;
    margin: 0 0 8px;
  }
  header p {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    line-height: 1.6;
    color: rgba(255, 255, 255, 0.68);
    margin: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 18px;
    max-width: 1400px;
    margin: 0 auto;
  }
  .card {
    margin: 0;
    /* Transparent: the models render on the shared canvas behind the grid, so a card
       background veils every thumbnail (they captured ~60 % dark). */
    background: transparent;
    border: 1px solid rgba(136, 159, 231, 0.18);
    border-radius: 6px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .canvas {
    width: 100%;
    aspect-ratio: 10 / 7;
    background: transparent;
  }
  figcaption {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px 12px;
    border-top: 1px solid rgba(255, 255, 255, 0.07);
    background: rgba(12, 16, 28, 0.95);
  }
  .name {
    font-family: var(--font-display, 'Space Mono', monospace);
    font-size: 13px;
    letter-spacing: 2px;
    color: #fff;
    text-transform: uppercase;
  }
  .id {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.4px;
    color: var(--color-text-label);
  }
</style>

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import type { HotspotAnnotation } from '$types/surface-site';
import { join } from 'node:path';
import {
  getMissionIndex,
  getMission,
  getMissionsForLibrary,
  filterMissions,
  planets,
  getPlanets,
  getRockets,
  getSun,
  getScenario,
  getEarthObjects,
  getMoonSites,
  getMarsSites,
  getMarsTraverse,
  getMoonTraverse,
  getPorkchopGrid,
  getPlanetGallery,
  getSunGallery,
  getEarthObjectGallery,
  getMoonSiteGallery,
  getMarsSiteGallery,
  getSmallBodyGallery,
  getSmallBodyI18n,
  getMissionGallery,
  getIssModules,
  getIssModule,
  getIssModuleGallery,
  getIssVisitors,
  getIssVisitor,
  getTiangongModules,
  getTiangongModule,
  getTiangongModuleGallery,
  getTiangongVisitors,
  getTiangongVisitor,
  getIssModulesBase,
  getIssVisitorsBase,
  getTiangongModulesBase,
  getTiangongVisitorsBase,
  getFleetIndex,
  getFleet,
  getFleetByCategory,
  getFleetGallery,
  getImageProvenanceManifest,
  getImageProvenance,
  normalizeImageKey,
  getSourceLogos,
  getTextSources,
  getScienceLanding,
  getScienceSection,
  getScienceTab,
  getScienceTabIntro,
  getProgramIndex,
  getProgram,
  getBadges,
  getBadgeProvenance,
  getSourcingGaps,
  getDataSources,
  getNamedStars,
  getNamedStarI18n,
  getConstellationLines,
  getExoplanetSystems,
  getExoplanetSystem,
  getExoplanetI18n,
  getDeepSkyObjects,
  getDeepSkyObject,
  getDeepSkyGallery,
  getMilkyWaySchematic,
  getLocalGroup,
  getBlackHoles,
  getBlackHole,
  getCultureDoors,
  getOrbitRegimes,
  getOrbitRegimesMoon,
  getOrbitRegimesMars,
  getOrbitRegimesExplore,
  marsSites,
  getVenusSites,
  getVenusSiteGallery,
  getSatellites,
  getSatelliteGallery,
  getSatelliteI18n,
  getBelts,
  getBeltGallery,
  getBeltI18n,
  getSiteStory,
  getAudioSourceProvenanceManifest,
  getAudioProvenanceManifest,
  getEpisodeSourcesManifest,
  getEssay,
  getEssayIndex,
  rockets,
  earthObjects,
  moonSites,
  SCIENCE_TABS,
  applyHotspotOverlay,
  attachAnnotationPhotos,
  __resetCache,
} from './data';
import { getEarthLaunchSites } from './earth-launch-site-adapter';

/**
 * Mock global fetch to read from static/data/ on disk. Strips the optional
 * base path prefix (e.g. "/orrery") and the leading "/data/" so we land on
 * a real file path.
 */
const originalFetch = globalThis.fetch;

beforeAll(() => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    const stripped = url.replace(/^.*?\/data\//, '');
    const path = join('static/data', stripped);
    try {
      const content = readFileSync(path, 'utf8');
      return new Response(content, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } catch {
      return new Response('not found', { status: 404 });
    }
  }) as typeof fetch;
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});

beforeEach(() => {
  __resetCache();
});

describe('getMissionIndex', () => {
  it('returns 113 missions', async () => {
    // v0.7 #107 Step 6 — index gained beresheet, change3, luna16,
    // luna21, schiaparelli (pre-existing JSONs registered).
    // #306 A.2 — index gained 6 missing iconic outer-system missions
    // (voyager-1, pioneer-10, pioneer-11, cassini, juno, messenger)
    // bringing the total from 42 → 48.
    // #306 global expansion 2026-06-07 — index gained 9 non-NASA
    // iconic missions (rosetta, vega-1, vega-2, venera-13, giotto,
    // ulysses, hayabusa2, bepicolombo, juice) bringing 48 → 57.
    // 2026-06-08 missions audit H — removed inspiration-mars (Tito
    // 2013 free-return Mars flyby concept, never funded, cancelled
    // 2015). 57 → 56.
    // 2026-06-08 #311 Tier A — backfilled 6 lunar Apollo missions
    // (8, 10, 12, 14, 15, 16) + 2 LEO Apollo missions (7, 9) using
    // the new EARTH dest. 56 → 64.
    // 2026-06-09 #311 Tier F — backfilled 4 missing /missions counterparts
    // for Tier B fleet entries (luna10, lunar-prospector, smart-1, change1).
    // 64 → 68.
    // 2026-06-09 Right Stuff cross-reference — added 6 Mercury crewed
    // flights (Freedom 7, Liberty Bell 7, Friendship 7, Aurora 7,
    // Sigma 7, Faith 7). 68 → 74.
    // 2026-06-14 GH #341 backfill — 14 notable missions across 5 batches:
    // Batch 1 Mars rover quad (Mariner 9, Spirit, Opportunity, Phoenix);
    // Batch 2 Venus (Magellan, Akatsuki); Batch 3 sample-return
    // (OSIRIS-REx, Psyche); Batch 4 Sun-skirter (Parker, Solar Orbiter);
    // Batch 5 new-body (DART, Lucy, Europa Clipper, Hayabusa 1).
    // 98 → 112.
    // 2026-06-17 — added sputnik1 (Sputnik 1, 1957-10-04, USSR/OKB-1).
    // First artificial satellite; the missing mission #1. 112 → 113.
    // 2026-07-10 — dogfood missions artemis4 (Moon) + hera (Didymos). 113 → 115.
    // 2026-07-12 — /programs Earth flights: Mercury (freedom-7…), Gemini
    // (3/4/6a/7/8/12), Soyuz 1 & 11. 115 → 123. 2026-07-18 — RFC-034 §12 Phase-2 descent missions huygens + near-shoemaker. 123 → 125. 2026-10-20 — Artemis architecture change: artemis5 added (artemis3 moved Moon → Earth). 125 → 126.
    const missions = await getMissionIndex();
    // 2026-11-15 — slice H adds kaguya + chandrayaan2 (126 → 128); content4 adds sts-1, sts-51-l,
    // sts-107 and artemis1 (128 → 132). 2026-11-15 — content7: viking2, mars2, mro (Mars), mariner2 (Venus),
    // change2, im-1 (Moon), shenzhou-5 (Earth) (132 → 139).
    // 2026-11-26 — the private Moon missions hakuto-r-m1, ispace-m2, blue-ghost-m1, im-2, peregrine-m1 (141 → 146).
    // 2026-11-26 — falcon-heavy-demo (Sun) (146 → 147).
    // 2026-11-26 — hubble, compton-gro, chandra (Earth, Shuttle-launched observatories) (147 → 150).
    // 2026-11-27 — crew-dragon-demo-2 (Earth, the first crewed Crew Dragon flight) (150 → 151).
    // 2026-11-27 — shenzhou-12 (Earth, the first crew to Tiangong) (151 → 152).
    // 2026-11-27 — soyuz-tm-31 (Earth, Expedition 1 to the ISS) (152 → 153).
    // 2026-11-27 — soyuz-t-15 (Earth, the first crew to Mir, then Salyut 7 and back) (153 → 154).
    // 2026-11-27 — sts-71 (Earth, the first Shuttle docking with Mir) (154 → 155).
    // 2026-11-28 — spherex (Earth, W14: the all-sky survey, launched with PUNCH) (155 → 156).
    // 2026-11-28 — roman (L2, W14: the first mission to the new L2 destination) (156 → 157).
    // 2026-11-28 — jwst, euclid, gaia (L2, W14: the transfer view brought to them) (157 → 160).
    // 2026-11-28 — spektr-rg (L2, W14: closing the observatory gap) (160 → 161).
    // 2026-11-28 — hitomi (Earth, W14: closing the observatory gap) (161 → 162).
    // 2026-11-28 — xmm-newton (Earth, W14: closing the observatory gap) (162 → 163).
    // 2026-11-29 — buran-1k1 (Earth, W12: the Buran landing) (163 → 164). 2026-12-01 — skylab-1 (Earth) (164 → 165); soyuz-19 (Earth) (165 → 166); salyut-7, soyuz-t-13 (Earth) (166 → 168). 2026-12-03 — the Vega payloads lisa-pathfinder, ixv, aeolus, sentinel-1c, biomass and spectrum-flight-1 (Earth) (168 → 174). 2026-12-03 — spectrum-flight-2 (Earth) (174 → 175).
    expect(missions).toHaveLength(175); // 0.9.11 F3: starship-flight-5 (Earth); escapade (Mars); falcon-heavy-demo (Sun)
  });

  it('every entry has the required language-neutral fields', async () => {
    const missions = await getMissionIndex();
    for (const m of missions) {
      expect(m.id).toBeTruthy();
      expect(m.agency).toBeTruthy();
      expect([
        'EARTH',
        'L2',
        'L1',
        'MARS',
        'MOON',
        'MERCURY',
        'VENUS',
        'JUPITER',
        'SATURN',
        'URANUS',
        'NEPTUNE',
        'PLUTO',
        'CERES',
        'COMET',
        'ASTEROID',
        'SUN',
        // GH #341 small-body destinations.
        'BENNU',
        'PSYCHE',
        'VESTA',
        'ARROKOTH',
        'ITOKAWA',
        'DIDYMOS',
        'DIMORPHOS',
        'DONALDJOHANSON',
        'EURYBATES',
        'POLYMELE',
        'LEUCUS',
        'ORUS',
        'PATROCLUS',
        'MENOETIUS',
      ]).toContain(m.dest);
      expect(['ACTIVE', 'FLOWN', 'PLANNED', 'CANCELLED']).toContain(m.status);
      expect(['gov', 'private']).toContain(m.sector);
      expect(m.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});

describe('filterMissions', () => {
  it('MARS filter returns 23', async () => {
    // GH #341 Batch 1 added 4 Mars missions (Mariner 9, Spirit,
    // Opportunity, Phoenix). 16 → 20.
    const mars = await filterMissions({ dest: 'MARS' });
    expect(mars).toHaveLength(24);
    for (const m of mars) expect(m.dest).toBe('MARS');
  });

  it('MOON filter returns 42', async () => {
    const moon = await filterMissions({ dest: 'MOON' });
    expect(moon).toHaveLength(42);
    for (const m of moon) expect(m.dest).toBe('MOON');
  });

  it('ACTIVE status filter returns only active missions', async () => {
    const active = await filterMissions({ status: 'ACTIVE' });
    expect(active.length).toBeGreaterThan(0);
    for (const m of active) expect(m.status).toBe('ACTIVE');
  });

  it('combinable filters compose correctly (Mars + ACTIVE)', async () => {
    const all = await filterMissions({ dest: 'MARS', status: 'ACTIVE' });
    for (const m of all) {
      expect(m.dest).toBe('MARS');
      expect(m.status).toBe('ACTIVE');
    }
  });

  it('outer-system dest filters return at least one mission each (ADR-028 3.0a-5)', async () => {
    // #306 A.2 — JUPITER and SATURN now host multiple missions
    // (Voyager 1/2, Pioneers 10/11, Cassini, Juno, MESSENGER).
    for (const dest of ['JUPITER', 'SATURN', 'NEPTUNE', 'PLUTO', 'CERES'] as const) {
      const rows = await filterMissions({ dest });
      expect(rows.length).toBeGreaterThanOrEqual(1);
      for (const r of rows) expect(r.dest).toBe(dest);
    }
  });

  it('NASA agency filter returns only NASA missions', async () => {
    const nasa = await filterMissions({ agency: 'NASA' });
    expect(nasa.length).toBeGreaterThan(0);
    for (const m of nasa) expect(m.agency).toBe('NASA');
  });
});

describe('getMission', () => {
  it('merges base and locale overlay (Curiosity)', async () => {
    const m = await getMission('curiosity', 'mars');
    expect(m).not.toBeNull();
    expect(m!.id).toBe('curiosity');
    expect(m!.transit_days).toBe(254); // from base record
    expect(m!.name).toBe('Curiosity'); // from overlay
    expect(m!.events).toBeDefined();
    expect(Array.isArray(m!.events)).toBe(true);
    expect(m!.events!.length).toBeGreaterThanOrEqual(2);
  });

  it('handles dest case-insensitively', async () => {
    const lower = await getMission('curiosity', 'mars');
    const upper = await getMission('curiosity', 'MARS');
    expect(lower?.id).toBe(upper?.id);
  });

  it('loads Galileo from the jupiter missions folder', async () => {
    const m = await getMission('galileo', 'jupiter');
    expect(m).not.toBeNull();
    expect(m!.dest).toBe('JUPITER');
    expect(m!.name).toBe('Galileo');
  });

  it('falls back gracefully when overlay missing for an unsupported locale', async () => {
    const m = await getMission('curiosity', 'mars', 'xx-TEST');
    expect(m).not.toBeNull();
    expect(m!.id).toBe('curiosity');
    // Base fields present even without locale overlay
    expect(m!.transit_days).toBe(254);
    // Overlay-only fields absent
    expect(m!.name).toBeUndefined();
  });

  it('puts the overlay upper-stage line under flight.launch', async () => {
    const de = await getMission('apollo11', 'moon', 'de');
    expect(de?.flight?.launch?.vehicle_stage).toBe('Saturn V S-IVB (dritte Stufe)');
    const en = await getMission('apollo11', 'moon');
    expect(en?.flight?.launch?.vehicle_stage).toBe('Saturn V S-IVB (third stage)');
  });

  it('translates the scene flight events from the overlay events, keyed by id (ADR-107)', async () => {
    const fr = await getMission('dawn', 'ceres', 'fr');
    const frMars = fr?.flight?.events?.find((e) => e.met_days === 510);
    expect(frMars?.label).toBe('Mars — assistance gravitationnelle');
    expect(frMars?.description).toMatch(/^Approche minimale de 542 km/);
    const en = await getMission('dawn', 'ceres');
    expect(en?.flight?.events?.find((e) => e.met_days === 510)?.label).toBe(
      'Mars — gravity assist',
    );
  });

  it('keeps the base English label beside a translated one (logic matches on it)', async () => {
    // /fly finds flyby bodies, DART's impact and the Moon phases from event labels; in a
    // translated locale those failed ("Mars — assistance gravitationnelle" is fine, "火星" not).
    const fr = await getMission('dawn', 'ceres', 'fr');
    const frMars = fr?.flight?.events?.find((e) => e.met_days === 510);
    expect(frMars?.label_en).toBe('Mars — gravity assist');
  });

  it('returns null for unknown mission', async () => {
    const m = await getMission('does-not-exist', 'mars');
    expect(m).toBeNull();
  });

  it('returns null for unknown destination', async () => {
    const m = await getMission('curiosity', 'venus');
    expect(m).toBeNull();
  });
});

describe('reference data', () => {
  it('planets() returns 9 planets (8 majors + Pluto) and constants', async () => {
    // Pluto was promoted from SMALL_BODIES to PLANETS in #287 Slice E
    // so the planet-relative camera + Charon satellite render
    // pick it up. Schema maxItems bumped 8 → 9 to admit it.
    const data = await planets();
    expect(data.planets).toHaveLength(9);
    expect(data.constants.mu_sun).toBeCloseTo(39.4784, 3);
  });

  it('rockets() returns 13 vehicles', async () => {
    const data = await rockets();
    expect(data).toHaveLength(13);
  });

  it('earthObjects() returns 31 objects (12 single craft + 11 constellations + 8 lunar orbiters)', async () => {
    // GH #83 added 11 constellation markers (Starlink, OneWeb, Iridium,
    // Kuiper, Planet, Sentinel, Landsat, GOES, Inmarsat, Tundra/Molniya,
    // O3b) on top of the existing 20 (4 of which were upgraded with
    // constellation metadata).
    const data = await earthObjects();
    expect(data).toHaveLength(31);
    const lunar = data.filter((o) => o.regime === 'MOON');
    expect(lunar).toHaveLength(8); // LRO + the 7 backfilled v0.4 orbiters
  });

  it('moonSites() returns 35 sites (26 surface + 9 orbiters)', async () => {
    // v0.7 added luna16, luna21, beresheet (V3a + V3c hotspot coverage
    // per PRD-014 / RFC-017 §S7). Bumps surface count 16 → 19; Chang'e 7 → 20.
    // Slice H adds the Kaguya orbiter marker (28 → 29, orbiters 8 → 9) and the Vikram crash
    // site of Chandrayaan-2 (29 → 30, surface 20 → 21). F10 adds the five private landers' sites
    // (Hakuto-R M1, ispace M2, Blue Ghost M1, IM-1, IM-2: 30 → 35, surface 21 → 26).
    const data = await moonSites();
    expect(data).toHaveLength(35);
    const surface = data.filter((s) => !s.kind || s.kind === 'surface');
    const orbiters = data.filter((s) => s.kind === 'orbiter');
    expect(surface).toHaveLength(26);
    expect(orbiters).toHaveLength(9);
  });
});

describe('getPlanets', () => {
  it('returns 9 planets merged with en-US overlay (8 majors + Pluto)', async () => {
    const list = await getPlanets();
    expect(list).toHaveLength(9);
    const earth = list.find((p) => p.id === 'earth');
    expect(earth).toBeDefined();
    expect(earth!.a).toBeCloseTo(1.0, 4); // base orbital data
    expect(earth!.type).toBe('Home · Reference orbit'); // overlay
    expect(earth!.fact).toContain('Every human');
    expect(earth!.bio).toContain('axial tilt');
  });

  it('Mars overlay marks the planet as missionable', async () => {
    const list = await getPlanets();
    const mars = list.find((p) => p.id === 'mars');
    expect(mars?.missionable).toBe(true);
  });

  it('non-mission planets do not carry the missionable flag', async () => {
    const list = await getPlanets();
    const venus = list.find((p) => p.id === 'venus');
    expect(venus?.missionable).toBeUndefined();
  });

  it('falls back to en-US when locale overlay missing', async () => {
    const list = await getPlanets('xx-TEST');
    expect(list).toHaveLength(9);
    expect(list[2].id).toBe('earth');
    expect(list[2].fact).toContain('Every human');
  });
});

describe('getRockets', () => {
  it('returns 13 rockets merged with en-US overlay (name + description)', async () => {
    const list = await getRockets();
    expect(list).toHaveLength(13);
    const falcon = list.find((r) => r.id === 'falcon-heavy');
    expect(falcon).toBeDefined();
    // Base data
    expect(falcon!.delta_v_capability_km_s).toBeCloseTo(9.4, 2);
    expect(falcon!.agency).toBe('SpaceX');
    // Overlay-merged fields
    expect(falcon!.name).toBe('Falcon Heavy');
    expect(falcon!.description).toContain('Three-core');
  });

  it('falls back to en-US when locale overlay missing', async () => {
    const list = await getRockets('xx-TEST');
    expect(list).toHaveLength(13);
    const starship = list.find((r) => r.id === 'starship');
    expect(starship?.name).toBe('Starship');
  });
});

describe('getSun', () => {
  it('returns Sun astrophysical figures + en-US overlay', async () => {
    const sun = await getSun();
    expect(sun.spectral_class).toBe('G2V');
    expect(sun.mass_fraction_pct).toBeCloseTo(99.86, 2);
    expect(sun.surface_temp_k).toBe(5778);
    expect(sun.name).toBe('The Sun');
    expect(sun.fact).toContain('99.86');
    expect(sun.bio).toContain('main-sequence');
  });

  it('falls back to en-US for missing locale', async () => {
    const sun = await getSun('xx-TEST');
    expect(sun.name).toBe('The Sun');
    expect(sun.spectral_class).toBe('G2V');
  });
});

describe('getMissionsForLibrary', () => {
  it('returns all 115 missions merged with their en-US overlays', async () => {
    const list = await getMissionsForLibrary();
    expect(list).toHaveLength(175);
    // Every mission should have its base fields…
    for (const m of list) {
      expect(m.id).toBeTruthy();
      expect([
        'EARTH',
        'L2',
        'L1',
        'MARS',
        'MOON',
        'MERCURY',
        'VENUS',
        'JUPITER',
        'SATURN',
        'URANUS',
        'NEPTUNE',
        'PLUTO',
        'CERES',
        'COMET',
        'ASTEROID',
        'SUN',
        // GH #341 small-body destinations.
        'BENNU',
        'PSYCHE',
        'VESTA',
        'ARROKOTH',
        'ITOKAWA',
        'DIDYMOS',
        'DIMORPHOS',
        'DONALDJOHANSON',
        'EURYBATES',
        'POLYMELE',
        'LEUCUS',
        'ORUS',
        'PATROCLUS',
        'MENOETIUS',
      ]).toContain(m.dest);
      expect(m.year).toBeGreaterThan(1900);
    }
    // …and a sample has the overlay fields merged in.
    const curiosity = list.find((m) => m.id === 'curiosity');
    expect(curiosity).toBeDefined();
    expect(curiosity!.name).toBe('Curiosity');
    expect(curiosity!.first).toContain('nuclear-powered');
  });

  it('falls back to en-US for missing locale', async () => {
    const list = await getMissionsForLibrary('xx-TEST');
    expect(list).toHaveLength(175);
  });

  it('count matches what filterMissions reports', async () => {
    const lib = await getMissionsForLibrary();
    const all = await filterMissions();
    expect(lib).toHaveLength(all.length);
  });

  it("carries the index-only outcome, so /missions' FAILED filter finds the failures", async () => {
    const lib = await getMissionsForLibrary();
    const failed = lib.filter((m) => m.outcome === 'failure').map((m) => m.id);
    expect(failed.sort()).toEqual([
      'apollo-1',
      'apollo13',
      'beresheet',
      'chandrayaan2',
      'hakuto-r-m1',
      'ispace-m2',
      'mars2',
      'peregrine-m1',
      'schiaparelli',
      'soyuz-1',
      'spectrum-flight-1',
      'sts-107',
      'sts-51-l',
    ]);
    expect(lib.find((m) => m.id === 'curiosity')!.outcome).toBeUndefined();
  });
});

describe('getEarthObjects', () => {
  it('returns 31 objects merged with their en-US overlay', async () => {
    const list = await getEarthObjects();
    expect(list).toHaveLength(31);
    const iss = list.find((o) => o.id === 'iss');
    expect(iss).toBeDefined();
    expect(iss!.altitude_km).toBe(408);
    expect(iss!.regime).toBe('LEO');
    // Overlay-merged fields
    expect(iss!.name).toBe('International Space Station');
    expect(iss!.short).toBe('ISS');
    expect(iss!.scale_fact).toContain('408 km');
  });

  it('falls back to en-US when locale overlay missing', async () => {
    const list = await getEarthObjects('xx-TEST');
    expect(list).toHaveLength(31);
    const iss = list.find((o) => o.id === 'iss');
    expect(iss?.short).toBe('ISS');
  });

  it('count parity with the base earthObjects() reference', async () => {
    const merged = await getEarthObjects();
    const base = await earthObjects();
    expect(merged).toHaveLength(base.length);
  });
});

describe('getMoonSites', () => {
  it('returns 35 sites merged with their en-US overlay', async () => {
    // v0.7 adds luna16 / luna21 / beresheet base entries for hotspot
    // coverage; bumps count 24 → 27; Chang'e 7 → 28; Kaguya 28 → 29; Vikram 29 → 30.
    const list = await getMoonSites();
    expect(list).toHaveLength(35);
    const apollo11 = list.find((s) => s.id === 'apollo11');
    expect(apollo11).toBeDefined();
    expect(apollo11!.year).toBe(1969);
    expect(apollo11!.lat).toBeCloseTo(0.67, 2);
    // Overlay-merged fields
    expect(apollo11!.name).toBe('Apollo 11');
    expect(apollo11!.crew).toEqual(['Neil Armstrong', 'Buzz Aldrin']);
    expect(apollo11!.left).toContain('flag');
  });

  it('every nation matches the surface-site nation enum', async () => {
    const list = await getMoonSites();
    // PRD-009 / RFC-012: backfilled lunar orbiters include SMART-1 (ESA →
    // nation 'Europe'), so the legend grows beyond the original five
    // nations. Both the original surface set and the orbiters share the
    // same nation enum from src/types/surface-site.ts.
    const allowed = new Set([
      'USA',
      'USSR',
      'Russia',
      'China',
      'India',
      'Japan',
      'Europe',
      'UAE',
      'Israel',
    ]);
    for (const s of list) {
      expect(allowed.has(s.nation)).toBe(true);
    }
  });

  it('falls back to en-US when locale overlay missing', async () => {
    const list = await getMoonSites('xx-TEST');
    expect(list).toHaveLength(35);
  });
});

describe('getScenario', () => {
  it('returns the ORRERY DEMO scenario merged with its en-US overlay', async () => {
    const s = await getScenario('orrery-1');
    expect(s).not.toBeNull();
    expect(s!.id).toBe('orrery-1');
    expect(s!.name).toBe('ORRERY DEMO');
    expect(s!.vehicle).toBe('Falcon Heavy');
    expect(s!.dep_day).toBe(333);
    expect(s!.flyby_day).toBe(592);
    expect(s!.arr_day).toBe(842);
    expect(s!.dv_total_km_s).toBeCloseTo(3.86, 2);
    expect(s!.events.length).toBeGreaterThanOrEqual(11);
    // Verifies the overlay fix from the audit — at least one
    // warning-typed event in the default scenario so the CAPCOM
    // anomaly monitor reaches CAUTION as the user scrubs forward.
    expect(s!.events.some((e) => e.type === 'warning')).toBe(true);
  });

  it('returns null for an unknown scenario id', async () => {
    const s = await getScenario('does-not-exist');
    expect(s).toBeNull();
  });

  it('falls back to en-US for missing locale', async () => {
    const s = await getScenario('orrery-1', 'xx-TEST');
    expect(s).not.toBeNull();
    expect(s!.name).toBe('ORRERY DEMO');
  });
});

describe('getPorkchopGrid (v0.1.6 / ADR-026 + ADR-028)', () => {
  it.each([
    'mercury',
    'venus',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'pluto',
    'ceres',
    'vesta',
    'psyche',
    'bennu',
  ] as const)('returns a valid grid for %s', async (id) => {
    const g = await getPorkchopGrid(id);
    expect(g).not.toBeNull();
    if (!g) return;
    expect(g.destination).toBe(id);
    expect(g.steps).toEqual([112, 100]);
    for (const k of g.mission_types) {
      expect(g.grids[k]).toHaveLength(100); // 100 rows (TOF axis)
      expect(g.grids[k]![0]).toHaveLength(112); // 112 cols (dep axis)
    }
    // Ranges declared per ADR-026 §Destination scope
    expect(g.dep_range_days).toEqual([0, 1460]);
    expect(g.tof_range_days[1]).toBeGreaterThan(g.tof_range_days[0]);
  });

  it('every destination has Orbit and Flyby; all but the gas giants have Landing (RFC-044)', async () => {
    for (const id of [
      'mercury',
      'venus',
      'mars',
      'pluto',
      'ceres',
      'vesta',
      'psyche',
      'bennu',
    ] as const) {
      const g = await getPorkchopGrid(id);
      expect(g?.mission_types).toEqual(['ORBIT', 'LANDING', 'FLYBY']);
    }
    for (const id of ['jupiter', 'saturn', 'uranus', 'neptune'] as const) {
      const g = await getPorkchopGrid(id);
      expect(g?.mission_types).toEqual(['ORBIT', 'FLYBY']);
    }
  });

  it('TOF axis: inner planets + asteroid-belt bodies in days; gas giants + Pluto in years', async () => {
    for (const id of ['mercury', 'venus', 'mars', 'ceres', 'vesta', 'psyche', 'bennu'] as const) {
      const g = await getPorkchopGrid(id);
      expect(g?.tof_axis_unit).toBe('days');
    }
    for (const id of ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const) {
      const g = await getPorkchopGrid(id);
      expect(g?.tof_axis_unit).toBe('years');
    }
  });

  it('a flyby costs least; an orbit costs more (RFC-044)', async () => {
    for (const id of ['mercury', 'mars', 'jupiter', 'ceres'] as const) {
      const g = (await getPorkchopGrid(id))!;
      expect(g.dv_color_range.ORBIT![0]).toBeGreaterThan(g.dv_color_range.FLYBY![0]);
    }
  });
});

describe('ISS modules (PRD-010)', () => {
  it('getIssModules returns 18 merged rows', async () => {
    const list = await getIssModules('en-US');
    expect(list).toHaveLength(18);
    const zarya = list.find((m) => m.id === 'zarya');
    expect(zarya?.name).toContain('Zarya');
    expect(zarya?.description.length).toBeGreaterThan(10);
  });

  it('getIssModules(es) merges Spanish overlays', async () => {
    const [en, es] = await Promise.all([getIssModules(), getIssModules('es')]);
    const zaryaEn = en.find((m) => m.id === 'zarya');
    const zarya = es.find((m) => m.id === 'zarya');
    expect(zarya?.description).not.toBe(zaryaEn?.description);
    expect(zarya?.description).toContain('se lanzó');
    expect(zarya?.description).toContain('Unity');
  });

  it('getIssModule returns one merged row', async () => {
    const m = await getIssModule('harmony', 'en-US');
    expect(m).not.toBeNull();
    expect(m!.id).toBe('harmony');
    expect(m!.name.length).toBeGreaterThan(2);
  });

  it('base loaders return overlay-free records with id + launch_date (#408 AR replay)', async () => {
    const [issMods, issVis, tgMods, tgVis] = await Promise.all([
      getIssModulesBase(),
      getIssVisitorsBase(),
      getTiangongModulesBase(),
      getTiangongVisitorsBase(),
    ]);
    expect(issMods.length).toBeGreaterThan(0);
    expect(issVis.length).toBeGreaterThan(0);
    expect(tgMods.length).toBeGreaterThan(0);
    expect(tgVis.length).toBeGreaterThan(0);
    // Each carries the fields the assembly replay needs (id + launch_date).
    const zarya = issMods.find((m) => m.id === 'zarya');
    expect(zarya?.launch_date).toBe('1998-11-20');
    const tianhe = tgMods.find((m) => m.id === 'tianhe');
    expect(tianhe?.launch_date).toBeTruthy();
  });

  it('getIssModuleGallery returns manifest-backed URLs for ISS modules', async () => {
    const urls = await getIssModuleGallery('cupola');
    expect(urls.length).toBeGreaterThan(0);
    expect(urls[0]).toMatch(/\/images\/iss-modules\/cupola\/01\.webp$/);
  });
});

describe('panel gallery loaders (v0.1.10)', () => {
  it('getPlanetGallery returns count-many URLs for Mars', async () => {
    const urls = await getPlanetGallery('mars');
    expect(urls.length).toBeGreaterThan(0);
    expect(urls[0]).toMatch(/\/images\/planets\/mars\/01\.webp$/);
    // Filenames are zero-padded to two digits.
    if (urls.length >= 2) expect(urls[1]).toMatch(/02\.webp$/);
  });

  it('getPlanetGallery returns [] for an unknown id', async () => {
    const urls = await getPlanetGallery('not-a-planet');
    expect(urls).toEqual([]);
  });

  it('getSunGallery returns count-many URLs', async () => {
    const urls = await getSunGallery();
    expect(urls.length).toBeGreaterThan(0);
    expect(urls[0]).toMatch(/\/images\/sun\/01\.webp$/);
  });

  it('getEarthObjectGallery returns URLs for a populated entity (iss)', async () => {
    const urls = await getEarthObjectGallery('iss');
    expect(urls.length).toBeGreaterThan(0);
    expect(urls[0]).toMatch(/\/images\/earth-objects\/iss\/01\.webp$/);
  });

  it('getEarthObjectGallery returns 3+ URLs for tiangong (post v0.3 top-up)', async () => {
    // tiangong's manifest count was bumped from 0 to 3 in v0.3 once
    // Wikimedia API search produced verified filenames (Chinese
    // Tiangong Space Station, Rear view, Basic experiment cabinet).
    // Updates here every time the GALLERY_MIN_TARGET changes.
    const urls = await getEarthObjectGallery('tiangong');
    expect(urls.length).toBeGreaterThanOrEqual(3);
  });

  it('getMoonSiteGallery falls through to mission-gallery for Apollo 11', async () => {
    // After the Cat 1A byte-dedup pass (2026-06-13), the per-moon-site
    // copies of mission images were dropped from disk + manifest. The
    // loader's fallback ladder now returns the canonical mission gallery
    // directly, so the same Apollo 11 photos render on /moon/?site=apollo11
    // without a second on-disk copy.
    const urls = await getMoonSiteGallery('apollo11');
    expect(urls.length).toBeGreaterThan(0);
    expect(urls[0]).toMatch(/\/images\/missions\/apollo11\/0[0-9]\.webp$/);
  });
});

describe('SCIENCE_TABS', () => {
  it('exposes the encyclopedia tab ids in canonical reading-flow order', () => {
    // 11 teaching tabs + 2 curated companion lists (reading + watch)
    // added at the bottom in v0.6.3 (issue #128 + #129).
    //
    // 2026-06-06 — reordered to a pedagogical "read it like a book"
    // flow: setup chapter (scales-time) → bodies in the system
    // (planets, PRD-024) → motion of those bodies (orbits) → how to
    // travel between them (transfers, porkchop, propulsion, mission-
    // phases) → sustained presence (space-stations, life-in-space) →
    // looking outward (observation) → what's been done (history).
    // The previous order opened with `orbits` and buried `planets` at
    // position #11, which inverted the natural onboarding sequence.
    expect(SCIENCE_TABS).toEqual([
      'scales-time',
      'planets',
      'exoplanets',
      'orbits',
      'transfers',
      'porkchop',
      'propulsion',
      'mission-phases',
      'space-stations',
      'life-in-space',
      'observation',
      'cosmology',
      'history',
      'glossary',
      'reading-list',
      'watch-list',
    ]);
  });
});

// Teaching tabs only — the curated companion lists (reading-list,
// watch-list) are standalone pages without sections / intros, so they
// don't satisfy the section-completeness or intro-presence assertions
// below. Filter them out at the test layer rather than weakening the
// invariants for tabs that DO have sections.
const TEACHING_TABS = SCIENCE_TABS.filter(
  (t) => t !== 'glossary' && t !== 'reading-list' && t !== 'watch-list',
);

describe('getScienceSection', () => {
  it('merges base + en-US overlay for a known section', async () => {
    const s = await getScienceSection('orbits', 'vis-viva');
    expect(s).not.toBeNull();
    expect(s!.id).toBe('vis-viva');
    expect(s!.tab).toBe('orbits');
    expect(s!.title).toBe('Vis-Viva Equation');
    expect(s!.formula_latex).toBeTruthy();
    expect(s!.body_paragraphs.length).toBeGreaterThan(0);
    expect(s!.narrative_101).toBeDefined();
    expect(s!.narrative_101!.length).toBeGreaterThan(0);
  });

  it('falls back to en-US when locale overlay is missing', async () => {
    const s = await getScienceSection('orbits', 'vis-viva', 'xx-TEST');
    expect(s).not.toBeNull();
    expect(s!.title).toBe('Vis-Viva Equation');
  });

  it('returns null for an unknown section id', async () => {
    const s = await getScienceSection('orbits', 'does-not-exist');
    expect(s).toBeNull();
  });

  it('every declared section in every tab resolves to a complete record', async () => {
    for (const tab of TEACHING_TABS) {
      const sections = await getScienceTab(tab);
      expect(sections.length).toBeGreaterThan(0);
      for (const s of sections) {
        expect(s.id).toBeTruthy();
        expect(s.title).toBeTruthy();
        expect(s.intro_sentence).toBeTruthy();
        expect(s.body_paragraphs.length).toBeGreaterThan(0);
        expect(s.links.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('getScienceTab', () => {
  it('returns orbits sections sorted by order', async () => {
    const sections = await getScienceTab('orbits');
    // 18 sections: the GH #83 set (sun-synchronous, special-orbits,
    // cislunar-orbits, disposal-end-of-life, space-debris) plus hill-sphere,
    // which was on disk + referenced but missing from the orbits _index,
    // plus escape-velocity + synodic-period (Physics-Lab-derived, #32).
    expect(sections.length).toBe(18);
    for (let i = 1; i < sections.length; i++) {
      expect(sections[i].order).toBeGreaterThanOrEqual(sections[i - 1].order);
    }
  });

  it('returns at least 70 sections across all tabs combined', async () => {
    // Total grows as encyclopedia expands; v0.6.x added life-in-space
    // + observation + 3 mission-phases sections + lagrange-points
    // (71 total). Lower-bound assertion keeps future expansion green.
    let total = 0;
    for (const tab of TEACHING_TABS) {
      total += (await getScienceTab(tab)).length;
    }
    expect(total).toBeGreaterThanOrEqual(70);
  });
});

describe('getScienceTabIntro', () => {
  it('returns the editorial 101 intro for each teaching tab', async () => {
    for (const tab of TEACHING_TABS) {
      const intro = await getScienceTabIntro(tab);
      expect(intro).not.toBeNull();
      expect(intro!.headline).toBeTruthy();
      expect(intro!.paragraphs.length).toBeGreaterThan(0);
    }
  });

  it('falls back to en-US for an unknown locale', async () => {
    const intro = await getScienceTabIntro('orbits', 'xx-TEST');
    expect(intro).not.toBeNull();
    expect(intro!.headline).toContain('gravity');
  });
});

// ─── G1 gap-closure: surfaces that were untested at the S1 baseline ──

describe('getMarsSites (PRD-009)', () => {
  it('returns >= 16 Mars surface + orbital sites', async () => {
    const sites = await getMarsSites();
    expect(sites.length).toBeGreaterThanOrEqual(16);
  });

  it('every site carries id + nation + status fields', async () => {
    const sites = await getMarsSites();
    for (const s of sites) {
      expect(s.id).toBeTruthy();
      expect(s.nation).toBeTruthy();
      expect(s.status).toBeTruthy();
    }
  });

  it('merges en-US overlay strings (name / mission_type / fact / capability)', async () => {
    const sites = await getMarsSites();
    const curiosity = sites.find((s) => s.id === 'curiosity');
    expect(curiosity).toBeTruthy();
    expect(curiosity!.name).toBeTruthy();
    expect(curiosity!.mission_type).toBeTruthy();
  });
});

describe('annotation photos (moon-annotation-photos.json)', () => {
  const photo = { image: '/images/a.webp', thumb: '/images/a-320.webp', nasa_id: 'as11-40-5927' };
  const site: { id: string; hotspot_annotations: HotspotAnnotation[] } = {
    id: 'apollo11',
    hotspot_annotations: [
      { id: 'lm', label: 'LM', lat_offset_m: 0, lon_offset_m: 0 },
      { id: 'pse', label: 'PSE', lat_offset_m: 1, lon_offset_m: 1 },
    ],
  };

  it('joins a photo by site id + annotation id and leaves the rest alone', () => {
    const out = attachAnnotationPhotos(site, { apollo11: { lm: photo } });
    expect(out.hotspot_annotations[0].photo).toEqual(photo);
    expect(out.hotspot_annotations[1]).toBe(site.hotspot_annotations[1]);
  });

  it('returns the site untouched when the sidecar has nothing for it (or is missing)', () => {
    expect(attachAnnotationPhotos(site, {})).toBe(site);
    expect(attachAnnotationPhotos(site, { apollo12: { lm: photo } })).toBe(site);
    expect(attachAnnotationPhotos({ id: 'x' }, { x: { lm: photo } })).toEqual({ id: 'x' });
  });
});

describe('hotspot-metadata overlay (ADR-074 §i18n)', () => {
  const site = {
    hotspot_annotations: [{ id: 'a', label: 'A', lat_offset_m: 1, lon_offset_m: 2 }],
    panorama_annotations: [
      { id: 'p', yaw_deg: 10, pitch_deg: -2, label: 'P', body: 'Body' },
      { id: 'q', yaw_deg: 20, pitch_deg: 0, label: 'Q' },
    ],
    panorama_metadata: {
      caption: 'Caption',
      compass_zero_direction: 'rover forward',
      credit_team: 'NASA',
    },
  };

  it('replaces strings by id and keeps positions and other fields', () => {
    const out = applyHotspotOverlay(site, {
      hotspot_annotations: [{ id: 'a', label: 'Ä' }],
      panorama_annotations: [{ id: 'p', label: 'Ṗ', body: 'Körper' }],
      panorama_caption: 'Bildunterschrift',
      compass_zero_direction: 'Rover-Vorderseite',
    });
    expect(out.hotspot_annotations).toEqual([
      { id: 'a', label: 'Ä', lat_offset_m: 1, lon_offset_m: 2 },
    ]);
    expect(out.panorama_annotations).toEqual([
      { id: 'p', yaw_deg: 10, pitch_deg: -2, label: 'Ṗ', body: 'Körper' },
      { id: 'q', yaw_deg: 20, pitch_deg: 0, label: 'Q' },
    ]);
    expect(out.panorama_metadata).toEqual({
      caption: 'Bildunterschrift',
      compass_zero_direction: 'Rover-Vorderseite',
      credit_team: 'NASA',
    });
  });

  it('ignores unknown ids, null overlays, and strings the sidecar does not have', () => {
    expect(applyHotspotOverlay(site, null)).toBe(site);
    const bare = { panorama_metadata: { credit_team: 'NASA' } };
    expect(
      applyHotspotOverlay(bare, { panorama_caption: 'x', compass_zero_direction: 'y' }),
    ).toEqual(bare);
    const out = applyHotspotOverlay(site, {
      hotspot_annotations: [{ id: 'zz', label: 'new' }],
      panorama_annotations: [{ id: 'zz', label: 'new' }],
    });
    expect(out.hotspot_annotations).toEqual(site.hotspot_annotations);
    expect(out.panorama_annotations).toEqual(site.panorama_annotations);
  });

  it('translates moon, mars and launch-pad panorama strings from the real de bundle', async () => {
    const [moonEn, moonDe, marsDe, padsDe] = await Promise.all([
      getMoonSites(),
      getMoonSites('de'),
      getMarsSites('de'),
      getEarthLaunchSites('de'),
    ]);
    const a11en = moonEn.find((s) => s.id === 'apollo11')!;
    const a11de = moonDe.find((s) => s.id === 'apollo11')!;
    expect(a11en.panorama_metadata?.caption).toMatch(
      /^Tranquility Base, EVA-1\. Buzz Aldrin photographed/,
    );
    expect(a11de.panorama_metadata?.caption).toMatch(
      /^Tranquility Base, EVA-1\. Buzz Aldrin fotografierte/,
    );
    expect(a11de.panorama_annotations?.find((a) => a.id === 'us-flag-pan')?.label).toBe(
      'US-Flagge',
    );
    expect(a11de.panorama_annotations?.map((a) => a.yaw_deg)).toEqual(
      a11en.panorama_annotations?.map((a) => a.yaw_deg),
    );
    expect(a11de.hotspot_annotations?.find((a) => a.id === 'lrrr')?.label).toMatch(
      /^Laser-Retroreflektor/,
    );
    const curiosity = marsDe.find((s) => s.id === 'curiosity')!;
    expect(curiosity.panorama_metadata?.compass_zero_direction).toBe('Rover-Vorderseite');
    const pad = padsDe.find((s) => s.id === 'vandenberg-slc-4e')!;
    expect(pad.panorama_metadata?.caption).toMatch(/Luftaufnahme/);
    // Every pad is marked so the panel drops the lander cells.
    expect(padsDe.every((s) => s.site_role === 'launch-pad')).toBe(true);
    expect(a11en.site_role).toBeUndefined();
  });
});

describe('getMarsTraverse', () => {
  it('returns the Curiosity traverse polyline', async () => {
    const t = await getMarsTraverse('curiosity');
    expect(t).not.toBeNull();
    expect(t!.rover_id).toBe('curiosity');
    expect(Array.isArray(t!.points)).toBe(true);
    expect(t!.points.length).toBeGreaterThan(0);
  });

  it('returns null for an unknown rover id', async () => {
    const t = await getMarsTraverse('ghost-rover');
    expect(t).toBeNull();
  });

  it('merges per-locale stop labels by id, positions unchanged', async () => {
    const [en, de, zh] = await Promise.all([
      getMarsTraverse('zhurong'),
      getMarsTraverse('zhurong', 'de'),
      getMarsTraverse('zhurong', 'zh-CN'),
    ]);
    const label = (t: typeof en, id: string) => t!.stops!.find((s) => s.id === id)?.label;
    const id = en!.stops![0].id;
    expect(label(en, id)).toBe('450 m due south');
    expect(label(de, id)).toBe('450 m genau nach Süden');
    expect(label(zh, id)).toBe('正南 450 米');
    expect(de!.stops!.map((s) => s.lat)).toEqual(en!.stops!.map((s) => s.lat));
    const moon = await getMoonTraverse('apollo15', 'ru');
    expect(moon!.stops!.find((s) => s.id === 'station-2')?.label).toBe('Станция 2 · St. George');
  });
});

describe('Tiangong modules + visitors (PRD-011)', () => {
  it('getTiangongModules returns the 3 station modules (tianhe + wentian + mengtian)', async () => {
    const mods = await getTiangongModules();
    expect(mods.length).toBeGreaterThanOrEqual(3);
    const ids = mods.map((m) => m.id);
    expect(ids).toContain('tianhe');
    expect(ids).toContain('wentian');
    expect(ids).toContain('mengtian');
  });

  it('getTiangongModule returns a known module merged with en-US overlay', async () => {
    const tianhe = await getTiangongModule('tianhe');
    expect(tianhe).not.toBeNull();
    expect(tianhe!.id).toBe('tianhe');
    expect(tianhe!.name).toBeTruthy();
  });

  it('getTiangongModule returns null for an unknown id', async () => {
    const ghost = await getTiangongModule('not-a-module');
    expect(ghost).toBeNull();
  });

  it('getTiangongVisitors returns Shenzhou + Tianzhou', async () => {
    const visitors = await getTiangongVisitors();
    expect(visitors.length).toBeGreaterThanOrEqual(2);
    const ids = visitors.map((v) => v.id);
    expect(ids).toContain('shenzhou');
    expect(ids).toContain('tianzhou');
  });

  it('getTiangongVisitor returns null for an unknown id', async () => {
    const ghost = await getTiangongVisitor('not-a-ship');
    expect(ghost).toBeNull();
  });

  it('getTiangongModuleGallery returns an array (possibly empty)', async () => {
    const urls = await getTiangongModuleGallery('tianhe');
    expect(Array.isArray(urls)).toBe(true);
  });
});

describe('ISS visitors', () => {
  it('getIssVisitors returns the visiting spacecraft catalogue', async () => {
    const visitors = await getIssVisitors();
    expect(visitors.length).toBeGreaterThanOrEqual(1);
    for (const v of visitors) {
      expect(v.id).toBeTruthy();
      expect(v.name).toBeTruthy();
    }
  });

  it('getIssVisitor returns null for an unknown id', async () => {
    const ghost = await getIssVisitor('not-a-visitor');
    expect(ghost).toBeNull();
  });
});

describe('Fleet (PRD-012 / RFC-016 / ADR-052)', () => {
  it('getFleetIndex returns >=130 entries', async () => {
    const entries = await getFleetIndex();
    expect(entries.length).toBeGreaterThanOrEqual(130);
  });

  it('every fleet-index entry has id + category + agency', async () => {
    const entries = await getFleetIndex();
    for (const e of entries) {
      expect(e.id).toBeTruthy();
      expect(e.category).toBeTruthy();
      expect(e.agency).toBeTruthy();
    }
  });

  it('getFleet returns a full entry merged with en-US overlay', async () => {
    // Signature is getFleet(id, category, locale=en-US).
    const saturn = await getFleet('saturn-v', 'launcher');
    expect(saturn).not.toBeNull();
    expect(saturn!.id).toBe('saturn-v');
    expect(saturn!.name).toBeTruthy();
    expect(Array.isArray(saturn!.links)).toBe(true);
  });

  it('getFleet returns null for an unknown id', async () => {
    const ghost = await getFleet('not-a-rocket', 'launcher');
    expect(ghost).toBeNull();
  });

  it('getFleetByCategory returns only entries of the requested category', async () => {
    const launchers = await getFleetByCategory('launcher');
    expect(launchers.length).toBeGreaterThan(0);
    for (const l of launchers) {
      expect(l.category).toBe('launcher');
    }
  });

  it('getFleetGallery returns an array (possibly empty) for an unknown id', async () => {
    const urls = await getFleetGallery('ghost-vehicle');
    expect(Array.isArray(urls)).toBe(true);
  });
});

describe('Image provenance manifest (ADR-047)', () => {
  it('loads the manifest with the documented top-level shape', async () => {
    const m = await getImageProvenanceManifest();
    expect(m).not.toBeNull();
    expect(typeof m!.schema_version).toBe('number');
    expect(Array.isArray(m!.entries)).toBe(true);
    expect(m!.entries.length).toBeGreaterThan(0);
  });

  it('every entry carries path + license_short + agency + author', async () => {
    const m = await getImageProvenanceManifest();
    if (!m) throw new Error('manifest missing');
    for (const e of m.entries.slice(0, 50)) {
      expect(e.path).toBeTruthy();
      expect(e.license_short).toBeTruthy();
      // ADR-047 Milestone C: every row credits agency + author so the
      // /credits page renders source-of-truth attribution.
      expect(e).toHaveProperty('agency');
      expect(e).toHaveProperty('author');
    }
  });
});

describe('getImageProvenance (per-image lookup)', () => {
  it('returns a provenance entry for a path that exists in the manifest', async () => {
    const m = await getImageProvenanceManifest();
    if (!m || m.entries.length === 0) throw new Error('manifest empty');
    const knownPath = m.entries[0].path;
    const entry = await getImageProvenance(knownPath);
    expect(entry).not.toBeNull();
    expect(entry!.path).toBe(knownPath);
  });

  it('returns null for a path not in the manifest', async () => {
    const entry = await getImageProvenance('/images/missions/ghost-mission/01.webp');
    expect(entry).toBeNull();
  });

  it('handles paths with query strings + hash fragments (strips them)', async () => {
    const m = await getImageProvenanceManifest();
    if (!m || m.entries.length === 0) throw new Error('manifest empty');
    const knownPath = m.entries[0].path;
    const entry = await getImageProvenance(`${knownPath}?v=2#foo`);
    expect(entry).not.toBeNull();
    expect(entry!.path).toBe(knownPath);
  });

  it('resolves a mobile stream-origin CDN URL to the same manifest entry as the web path', async () => {
    const m = await getImageProvenanceManifest();
    if (!m || m.entries.length === 0) throw new Error('manifest empty');
    const knownPath = m.entries[0].path; // e.g. /images/missions/curiosity/01.webp
    // On mobile `assetOrigin` is the full CDN URL, so the served <img src> is
    // `https://<host>${base}${knownPath}`. Under test `base` is empty, so exercise
    // the origin (scheme + host) strip; base-prefix stripping is covered by the
    // pure normalizeImageKey tests below.
    const entry = await getImageProvenance(`https://cdn.example.test${knownPath}`);
    expect(entry).not.toBeNull();
    expect(entry!.path).toBe(knownPath);
  });
});

describe('normalizeImageKey (provenance-key normalisation — RFC-030)', () => {
  it('returns an already-normalised /images path unchanged', () => {
    expect(normalizeImageKey('/images/missions/curiosity/01.webp')).toBe(
      '/images/missions/curiosity/01.webp',
    );
  });

  it('strips a mobile stream origin (scheme + host), keeping the path', () => {
    expect(normalizeImageKey('https://cdn.example.test/images/missions/curiosity/01.webp')).toBe(
      '/images/missions/curiosity/01.webp',
    );
    // http origin + a port are stripped too.
    expect(normalizeImageKey('http://localhost:4173/images/fleet/aces/02.webp')).toBe(
      '/images/fleet/aces/02.webp',
    );
  });

  it('strips a configured base-path prefix after the origin', () => {
    // Mobile: origin then `${base}` — both must come off.
    expect(normalizeImageKey('https://cdn.example.test/orrery/images/x/01.webp', '/orrery')).toBe(
      '/images/x/01.webp',
    );
    // Web with a base path.
    expect(normalizeImageKey('/orrery/images/x/01.webp', '/orrery')).toBe('/images/x/01.webp');
  });

  it('strips query + hash and repairs a missing leading slash', () => {
    expect(normalizeImageKey('/images/x/01.webp?v=2#frag')).toBe('/images/x/01.webp');
    expect(normalizeImageKey('images/x/01.webp')).toBe('/images/x/01.webp');
  });
});

describe('Source-logos + text-sources manifests (ADR-046 Milestone D)', () => {
  it('getSourceLogos returns >=20 entries', async () => {
    const m = await getSourceLogos();
    expect(m).not.toBeNull();
    expect(m.sources.length).toBeGreaterThanOrEqual(20);
  });

  it('every source has id + name + license_summary', async () => {
    const m = await getSourceLogos();
    for (const s of m.sources) {
      expect(s.id).toBeTruthy();
      expect(s.name).toBeTruthy();
      expect(s.license_summary).toBeTruthy();
    }
  });

  it('getTextSources returns the editorial bill of materials', async () => {
    const m = await getTextSources();
    expect(m).not.toBeNull();
    expect(Array.isArray(m.entries)).toBe(true);
  });
});

describe('getScienceLanding (editorial Space-101 landing)', () => {
  it('returns the en-US landing record', async () => {
    const landing = await getScienceLanding();
    expect(landing).not.toBeNull();
    expect(landing!.intro_heading).toBeTruthy();
  });

  it('falls back to en-US when a non-existent locale is requested', async () => {
    const landing = await getScienceLanding('xx-TEST');
    // en-US fallback path keeps the route renderable in an unknown locale.
    expect(landing).not.toBeNull();
    expect(landing!.intro_heading).toBeTruthy();
  });
});

describe('Mars + Small-body + Mission galleries', () => {
  it('getMarsSiteGallery returns an array for a known site id', async () => {
    const urls = await getMarsSiteGallery('curiosity');
    expect(Array.isArray(urls)).toBe(true);
  });

  it('getMarsSiteGallery returns [] for an unknown site id', async () => {
    const urls = await getMarsSiteGallery('ghost-rover-99');
    expect(urls).toEqual([]);
  });

  it('getSmallBodyGallery returns an array for a known body id', async () => {
    const urls = await getSmallBodyGallery('pluto');
    expect(Array.isArray(urls)).toBe(true);
  });

  it('getMissionGallery returns an array for a known mission id', async () => {
    const urls = await getMissionGallery('apollo11');
    expect(Array.isArray(urls)).toBe(true);
  });
});

describe('cache behaviour', () => {
  it('cache is hit on second call (no extra fetch)', async () => {
    let calls = 0;
    const fetchSpy = globalThis.fetch;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      calls++;
      return fetchSpy(...args);
    }) as typeof fetch;

    __resetCache();
    await getMissionIndex();
    const afterFirst = calls;
    await getMissionIndex();
    expect(calls).toBe(afterFirst);

    globalThis.fetch = fetchSpy;
  });
});

describe('programs / badges / sourcing loaders (PRD-029)', () => {
  it('getProgramIndex returns the full index (en-US base)', async () => {
    const idx = await getProgramIndex();
    expect(idx.length).toBeGreaterThanOrEqual(33);
    const apollo = idx.find((p) => p.id === 'apollo');
    expect(apollo).toBeDefined();
    expect(apollo!.name).toBeTruthy();
    expect(apollo!.agencies).toContain('NASA');
  });

  it('getProgramIndex localizes name + tagline for a non-en locale', async () => {
    const de = await getProgramIndex('de');
    const tiangong = de.find((p) => p.id === 'tiangong');
    expect(tiangong).toBeDefined();
    // name + tagline resolve to strings (from the de overlay, with en-US fallback)
    expect(typeof tiangong!.name).toBe('string');
    expect(typeof tiangong!.tagline).toBe('string');
    expect(tiangong!.tagline.length).toBeGreaterThan(0);
  });

  it('getProgram merges base record + editorial overlay', async () => {
    const p = await getProgram('apollo');
    expect(p).not.toBeNull();
    expect(p!.id).toBe('apollo');
    expect(p!.name).toBeTruthy();
    expect(Array.isArray(p!.the_land)).toBe(true);
    expect(Array.isArray(p!.roster)).toBe(true);
  });

  it('getProgram falls back to en-US for a missing locale, and returns null for unknown ids', async () => {
    const de = await getProgram('apollo', 'de');
    expect(de).not.toBeNull();
    expect(await getProgram('not-a-real-program')).toBeNull();
  });

  it('getProgram takes link text from the overlay, keeping the base links', async () => {
    const de = await getProgram('apollo', 'de');
    const en = await getProgram('apollo');
    const free = (p: typeof de) =>
      p?.see_also?.find((s) => s.href === '/science/transfers/free-return');
    expect(free(de)?.label).toBe('Free-Return-Bahn');
    expect(free(en)?.label).toBe('Free-return trajectory');
    expect(de?.see_also?.map((s) => s.href)).toEqual(en?.see_also?.map((s) => s.href));
    expect(de?.surface_sites?.[0]?.label).toBe('Apollo 15 — Hadley–Apennin');
  });

  it('getProgram lays the locale roster text over the base rows and keeps the rest English', async () => {
    const note = (p: Awaited<ReturnType<typeof getProgram>>, id: string) =>
      p?.roster.find((r) => r.linked_id === id)?.note;
    const en = await getProgram('space-shuttle');
    const de = await getProgram('space-shuttle', 'de');
    expect(note(en, 'galileo')).toBe(
      "deployed from Atlantis's payload bay on STS-34 in October 1989, then sent to Jupiter on an upper stage",
    );
    expect(note(de, 'galileo')).toContain('STS-34 im Oktober 1989');
    expect(de?.roster.length).toBe(en?.roster.length);
    const sts1 = (p: typeof de) => p?.roster.find((r) => r.linked_id === 'sts-1')?.note;
    expect(sts1(de)).toContain('erste Orbitalflug');
    // a locale with no overlay at all: its rows stay the English base
    const xx = await getProgram('space-shuttle', 'xx');
    expect(sts1(xx)).toBe(sts1(en));
  });

  it('getBadges returns the insignia map', async () => {
    const badges = await getBadges();
    expect(badges['program:apollo']).toMatch(/badges\/programs\/apollo/);
  });

  it('getBadgeProvenance returns credited rows for the served badges', async () => {
    const prov = await getBadgeProvenance();
    expect(prov.length).toBeGreaterThan(0);
    expect(prov[0]).toHaveProperty('license_short');
    expect(prov[0]).toHaveProperty('path');
  });

  it('getSourcingGaps returns the ledger (en-US + locale fallback)', async () => {
    const en = await getSourcingGaps();
    expect(en?.gaps.length).toBeGreaterThan(0);
    expect(en?.gaps[0]).toHaveProperty('status');
    const de = await getSourcingGaps('de');
    expect(de?.gaps.length).toBeGreaterThan(0);
  });
});

// /explore v2 "Known Universe" data loaders (RFC-032, S1–S8). These are fetch +
// parse + cache loaders exercised in-app; cover their happy/lookup paths here so
// the function-coverage gate reflects them.
describe('/explore v2 data loaders', () => {
  it('getNamedStars returns the neighbourhood named stars', async () => {
    const stars = await getNamedStars();
    expect(stars.length).toBeGreaterThan(0);
    expect(stars[0]).toHaveProperty('proper');
  });

  it('getConstellationLines resolves to an array', async () => {
    const lines = await getConstellationLines();
    expect(Array.isArray(lines)).toBe(true);
  });

  it('getNamedStarI18n resolves (overlay or null)', async () => {
    const overlay = await getNamedStarI18n('en-US', 'vega');
    expect(overlay === null || typeof overlay === 'object').toBe(true);
  });

  it('getExoplanetSystems + getExoplanetSystem (hit + miss)', async () => {
    const systems = await getExoplanetSystems();
    expect(systems.length).toBeGreaterThan(0);
    const one = await getExoplanetSystem('proxima-centauri');
    expect(one?.hostId).toBe('proxima-centauri');
    const missing = await getExoplanetSystem('does-not-exist');
    expect(missing).toBeNull();
  });

  it('getExoplanetI18n resolves (overlay or null)', async () => {
    const overlay = await getExoplanetI18n('en-US', 'proxima-cen-b');
    expect(overlay === null || typeof overlay === 'object').toBe(true);
  });

  it('getDeepSkyObjects + getDeepSkyObject + getDeepSkyGallery', async () => {
    const objs = await getDeepSkyObjects();
    expect(objs.length).toBeGreaterThan(0);
    const one = await getDeepSkyObject('30-doradus');
    expect(one?.id).toBe('30-doradus');
    const gallery = await getDeepSkyGallery();
    expect(gallery.length).toBeGreaterThan(0);
  });

  it('getMilkyWaySchematic returns the schematic', async () => {
    const mw = await getMilkyWaySchematic();
    expect(mw?.objects.length).toBeGreaterThan(0);
  });

  it('getLocalGroup returns the member galaxies', async () => {
    const lg = await getLocalGroup();
    expect(lg?.members.length).toBeGreaterThan(0);
    expect(lg?.members.some((m) => m.id === 'milky-way')).toBe(true);
  });

  it('getBlackHoles + getBlackHole', async () => {
    const holes = await getBlackHoles();
    expect(holes.length).toBeGreaterThan(0);
    const sgra = await getBlackHole('sagittarius-a-star');
    expect(sgra?.id).toBe('sagittarius-a-star');
  });

  it('getCultureDoors resolves to an array', async () => {
    const doors = await getCultureDoors('vega');
    expect(Array.isArray(doors)).toBe(true);
  });

  it('getDataSources returns the catalogue bill of materials', async () => {
    const src = await getDataSources();
    expect(src?.entries.length).toBeGreaterThan(0);
  });
});

// ─── Gap-closure: orbit regimes ──────────────────────────────────────────────

describe('orbit regime loaders', () => {
  it('getOrbitRegimes returns Earth orbit regimes merged with en-US overlay', async () => {
    const regimes = await getOrbitRegimes();
    expect(regimes.length).toBeGreaterThanOrEqual(5);
    const leo = regimes.find((r) => r.id === 'LEO');
    expect(leo).toBeDefined();
    expect(leo!.altitude_km).toBeDefined();
  });

  it('getOrbitRegimes falls back to en-US for missing locale', async () => {
    const regimes = await getOrbitRegimes('xx-TEST');
    expect(regimes.length).toBeGreaterThanOrEqual(5);
    const leo = regimes.find((r) => r.id === 'LEO');
    expect(leo).toBeDefined();
  });

  it('getOrbitRegimesMoon returns Moon orbit regimes', async () => {
    const regimes = await getOrbitRegimesMoon();
    expect(regimes.length).toBeGreaterThanOrEqual(1);
    const llo = regimes.find((r) => r.id === 'LLO');
    expect(llo).toBeDefined();
  });

  it('getOrbitRegimesMars returns Mars orbit regimes', async () => {
    const regimes = await getOrbitRegimesMars();
    expect(regimes.length).toBeGreaterThanOrEqual(1);
    const lmo = regimes.find((r) => r.id === 'LMO');
    expect(lmo).toBeDefined();
  });

  it('getOrbitRegimesExplore returns heliocentric zone regimes', async () => {
    const regimes = await getOrbitRegimesExplore();
    expect(regimes.length).toBeGreaterThanOrEqual(1);
  });
});

// ─── Gap-closure: Mars + Venus base loaders ──────────────────────────────────

describe('marsSites base loader', () => {
  it('returns the raw Mars catalogue without locale overlay', async () => {
    const sites = await marsSites();
    expect(sites.length).toBeGreaterThanOrEqual(16);
    expect(sites[0]).toHaveProperty('id');
    expect(sites[0]).toHaveProperty('nation');
  });
});

describe('Venus sites', () => {
  it('getVenusSites returns the three Venera/Vega landers', async () => {
    const sites = await getVenusSites();
    expect(sites.length).toBeGreaterThanOrEqual(3);
    const venera = sites.find((s) => s.id === 'venera-13');
    expect(venera).toBeDefined();
  });

  it('getVenusSites: English names everywhere, native names in ru (origin locale)', async () => {
    const [en, de, ru] = await Promise.all([
      getVenusSites('en-US'),
      getVenusSites('de'),
      getVenusSites('ru'),
    ]);
    expect(en.map((s) => s.name)).toEqual(['Venera 13', 'Vega 1', 'Vega 2']);
    expect(de.map((s) => s.name)).toEqual(['Venera 13', 'Vega 1', 'Vega 2']);
    expect(ru.map((s) => s.name)).toEqual(['Венера-13', 'Вега-1', 'Вега-2']);
    expect(ru.map((s) => s.lat)).toEqual(en.map((s) => s.lat));
  });

  it('getVenusSiteGallery returns the mission gallery of each Venus site (VE1)', async () => {
    // The hero order needs the browser-side override cache: see data/galleries.test.ts.
    const counts = { 'venera-13': 3, 'vega-1': 4, 'vega-2': 3 };
    for (const [id, n] of Object.entries(counts)) {
      const urls = await getVenusSiteGallery(id);
      expect(urls.length, id).toBe(n);
      for (const u of urls)
        expect(u, id).toMatch(new RegExp(`/images/missions/${id}/0\\d\\.webp$`));
    }
    expect(await getVenusSiteGallery('no-such-site')).toEqual([]);
  });
});

// ─── Gap-closure: Moon traverse ──────────────────────────────────────────────

describe('getMoonTraverse', () => {
  it('returns a valid traverse for a known rover id', async () => {
    const t = await getMoonTraverse('apollo17');
    expect(t).not.toBeNull();
    expect(t!.rover_id).toBe('apollo17');
    expect(Array.isArray(t!.points)).toBe(true);
    expect(t!.points.length).toBeGreaterThan(0);
  });

  it('returns null for an unknown rover id', async () => {
    const t = await getMoonTraverse('ghost-moon-rover');
    expect(t).toBeNull();
  });
});

// ─── Gap-closure: small-body i18n ────────────────────────────────────────────

describe('getSmallBodyI18n', () => {
  it('returns null for a body not in the bundle', async () => {
    const overlay = await getSmallBodyI18n('en-US', 'does-not-exist');
    expect(overlay).toBeNull();
  });

  it('resolves to an object or null for a real body id', async () => {
    const overlay = await getSmallBodyI18n('en-US', 'pluto');
    expect(overlay === null || typeof overlay === 'object').toBe(true);
  });
});

// ─── Gap-closure: satellites ─────────────────────────────────────────────────

describe('satellites', () => {
  it('getSatellites returns the curated satellite catalogue', async () => {
    const sats = await getSatellites();
    expect(sats.length).toBeGreaterThan(0);
    const moon = sats.find((s) => s.id === 'moon');
    expect(moon).toBeDefined();
    expect(moon!.parent_planet_id).toBe('earth');
  });

  it('getSatelliteGallery returns an array for moon (possibly empty)', async () => {
    const urls = await getSatelliteGallery('moon');
    expect(Array.isArray(urls)).toBe(true);
  });

  it('getSatelliteGallery returns [] for an unknown satellite', async () => {
    const urls = await getSatelliteGallery('ghost-moon-9999');
    expect(urls).toEqual([]);
  });

  it('getSatelliteI18n resolves to an object for a satellite with an overlay', async () => {
    const overlay = await getSatelliteI18n('en-US', 'moon');
    expect(overlay === null || typeof overlay === 'object').toBe(true);
    if (overlay) {
      expect(overlay).toHaveProperty('description');
    }
  });

  it('getSatelliteI18n returns null for a non-existent satellite', async () => {
    const overlay = await getSatelliteI18n('en-US', 'ghost-moon-9999');
    expect(overlay).toBeNull();
  });
});

// ─── Gap-closure: belts ──────────────────────────────────────────────────────

describe('belts', () => {
  it('getBelts returns the belt catalogue (asteroid + kuiper)', async () => {
    const belts = await getBelts();
    expect(belts.length).toBeGreaterThanOrEqual(2);
    const asteroid = belts.find((b) => b.id === 'asteroid');
    expect(asteroid).toBeDefined();
    expect(asteroid!.inner_au).toBeGreaterThan(0);
  });

  it('getBeltGallery returns an array for asteroid belt (possibly empty)', async () => {
    const urls = await getBeltGallery('asteroid');
    expect(Array.isArray(urls)).toBe(true);
  });

  it('getBeltGallery returns [] for an unknown belt id', async () => {
    const urls = await getBeltGallery('ghost-belt');
    expect(urls).toEqual([]);
  });

  it('getBeltI18n returns an object or null for a known belt', async () => {
    const overlay = await getBeltI18n('en-US', 'asteroid');
    expect(overlay === null || typeof overlay === 'object').toBe(true);
  });

  it('getBeltI18n returns null for a non-existent belt', async () => {
    const overlay = await getBeltI18n('en-US', 'ghost-belt');
    expect(overlay).toBeNull();
  });
});

// ─── Gap-closure: site stories ───────────────────────────────────────────────

describe('getSiteStory', () => {
  it('returns a site story for a site in the index (apollo11)', async () => {
    const story = await getSiteStory('apollo11');
    expect(story).not.toBeNull();
    expect(story!.site).toBe('apollo11');
    expect(story!.intro.length).toBeGreaterThan(0);
    expect(story!.chapters.length).toBeGreaterThan(0);
  });

  it('returns null for a site not in the story index', async () => {
    const story = await getSiteStory('ghost-site-9999');
    expect(story).toBeNull();
  });

  it('returns the en-US base when locale has no overlay', async () => {
    const story = await getSiteStory('apollo11', 'de');
    expect(story).not.toBeNull();
    expect(story!.site).toBe('apollo11');
    expect(story!.chapters.length).toBeGreaterThan(0);
  });
});

// ─── Gap-closure: audio provenance manifests ─────────────────────────────────

describe('getAudioSourceProvenanceManifest', () => {
  it('returns the atmospheric audio provenance manifest', async () => {
    const m = await getAudioSourceProvenanceManifest();
    expect(m).not.toBeNull();
    expect(typeof m!.schema_version).toBe('number');
    expect(Array.isArray(m!.entries)).toBe(true);
  });

  it('second call returns the cached manifest (no extra fetch)', async () => {
    const a = await getAudioSourceProvenanceManifest();
    const b = await getAudioSourceProvenanceManifest();
    expect(a).toBe(b);
  });
});

describe('getAudioProvenanceManifest', () => {
  it('returns the TTS audio provenance manifest', async () => {
    const m = await getAudioProvenanceManifest();
    expect(m).not.toBeNull();
    expect(Array.isArray(m!.entries)).toBe(true);
    expect(m!.entries.length).toBeGreaterThan(0);
    expect(m!.entries[0]).toHaveProperty('episode_id');
    expect(m!.entries[0]).toHaveProperty('path_mp3');
  });

  it('second call returns the same cached object', async () => {
    const a = await getAudioProvenanceManifest();
    const b = await getAudioProvenanceManifest();
    expect(a).toBe(b);
  });
});

describe('getEpisodeSourcesManifest', () => {
  it('returns a manifest with the expected shape (episodes array)', async () => {
    const m = await getEpisodeSourcesManifest();
    expect(m).not.toBeNull();
    expect(typeof m.schema_version).toBe('number');
    expect(Array.isArray(m.episodes)).toBe(true);
  });
});

// ─── Gap-closure: essays ─────────────────────────────────────────────────────

describe('essays (The Long View)', () => {
  it('getEssayIndex returns the full essay list', async () => {
    const idx = await getEssayIndex();
    expect(idx.length).toBeGreaterThanOrEqual(9);
    const nav = idx.find((e) => e.slug === 'navigation');
    expect(nav).toBeDefined();
    expect(nav!.slug).toBe('navigation');
  });

  it('getEssayIndex localizes title+dek for en-US', async () => {
    const idx = await getEssayIndex('en-US');
    const nav = idx.find((e) => e.slug === 'navigation');
    expect(nav).toBeDefined();
    expect(nav!.title).toBe('Finding Mars in the Dark');
  });

  it('getEssayIndex falls back gracefully for an unknown locale', async () => {
    const idx = await getEssayIndex('xx-TEST');
    expect(idx.length).toBeGreaterThanOrEqual(9);
  });

  it('getEssay merges base + en-US overlay for a known slug', async () => {
    const essay = await getEssay('navigation');
    expect(essay).not.toBeNull();
    expect(essay!.slug).toBe('navigation');
    expect(essay!.title).toBe('Finding Mars in the Dark');
    // body is an array of content blocks (prose/image/etc.)
    expect(Array.isArray(essay!.body)).toBe(true);
    expect((essay!.body as unknown[]).length).toBeGreaterThan(0);
  });

  it('getEssay returns null for an unknown slug', async () => {
    const essay = await getEssay('not-a-real-essay');
    expect(essay).toBeNull();
  });

  it('getEssay falls back to en-US for a missing locale', async () => {
    const essay = await getEssay('navigation', 'xx-TEST');
    expect(essay).not.toBeNull();
    expect(essay!.title).toBe('Finding Mars in the Dark');
  });
});

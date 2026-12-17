/**
 * Validates all data files under static/data/ against their JSON schemas (ADR-019).
 *
 * Run via: npm run validate-data
 * CI: blocks PR on any validation failure.
 */

import Ajv, { type AnySchema, type ErrorObject, type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import { execSync } from 'node:child_process';
import {
  readFileSync,
  readdirSync,
  existsSync,
  statSync,
  openSync,
  readSync,
  closeSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { isAllowedLicense } from './license-allowlist.js';
// Plain .mjs shared enumerator (scripts/site-routes.mjs pattern; JSDoc-typed).
import { canonicalCardTargets, aliasStubTargets } from './card-targets.mjs';
import { DEEP_SKY_ALIAS } from './site-routes.mjs';
import { isAllowedChannel } from './video-channel-allowlist.js';
import { isJpegBytes } from './lib/image-bytes.ts';
import { isNonDescriptiveAlt } from './lib/alt-text.ts';
import {
  findBidirectionalFleetMissionDrift,
  findBidirectionalFleetSiteDrift,
  findProvenanceFailures,
  findLaunchesMissingPrimaryProvenance,
  findLaunchesMissingCitations,
  findLaunchesOrphanLauncherRefs,
  findLaunchesOrphanRocketMappingTargets,
  scienceReviewHash,
  findHotspotAnnotationProblems,
  findCatalogueProblems,
  type CatalogueRow,
  type HotspotEntryForAnnotations,
  type FleetRef,
  type LicenseWaiver,
  type SiteType,
  type ProvenanceRow,
  type LaunchEntryMinimal,
} from './validate-data-helpers.js';
import { TRANSLATED_LOCALES } from './lib/locales.mjs';
import { eventHash } from './lib/event-source.mjs';
import {
  buildEntityThumbs,
  serialize,
  MANIFEST_PATH as ENTITY_THUMBS_PATH,
} from './build-entity-thumbs.ts';
import {
  buildLabLinks,
  buildLabTitles,
  serializeLabLinks,
  LAB_LINKS_PATH,
  LAB_TITLE_LOCALES,
  labTitlesPath,
} from './build-lab-science-links.ts';

const DATA_ROOT = 'static/data';

// i18n is core content (2026-07): every en-US overlay under i18n-src/ must have
// a non-empty sibling in all 13 other locales. Returns one problem string per
// missing/empty locale file. Parity with the hero-image zero-gap policy.
const I18N_LOCALES_13 = TRANSLATED_LOCALES;
function overlayFileLocaleGaps(rel: string): string[] {
  const gaps: string[] = [];
  for (const loc of I18N_LOCALES_13) {
    const dst = join('i18n-src', loc, rel);
    const raw = existsSync(dst) ? readFileSync(dst, 'utf-8').trim() : '';
    if (raw.length <= 2) {
      gaps.push(
        `i18n overlay ${rel} missing/empty for locale ${loc} — localization is core content; run scripts/translate-i18n-gaps.mjs`,
      );
    }
  }
  return gaps;
}
// English-first editorial subtrees (PRD-029): these ship en-US first and are
// translated when their locale tier ships (see program-addition-runbook.md §11).
// Skipped by the all-locale gap check until translation lands — logged, never
// silent, so the exemption stays visible. Remove a prefix once its subtree is
// translated to re-enable the zero-gap enforcement for it.
//
// Empty: every subtree is translated in all locales, so full zero-gap coverage is
// enforced everywhere. The last exemption, the Long View essays, was removed on
// 2026-10-21 once all 13 essays were checked complete in every locale (#608).
const I18N_ENGLISH_FIRST_PREFIXES: string[] = [];

function allLocaleOverlayGaps(): string[] {
  const gaps: string[] = [];
  let exemptFiles = 0;
  const enRoot = join('i18n-src', 'en-US');
  const walk = (relDir: string): void => {
    const abs = relDir ? join(enRoot, relDir) : enRoot;
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(rel);
      else if (entry.name.endsWith('.json')) {
        if (I18N_ENGLISH_FIRST_PREFIXES.some((p) => rel.startsWith(p))) {
          exemptFiles++;
          continue;
        }
        gaps.push(...overlayFileLocaleGaps(rel));
      }
    }
  };
  walk('');
  if (exemptFiles > 0) {
    console.log(
      `  ⏭ ${exemptFiles} English-first overlay(s) exempt from all-locale check ` +
        `(${I18N_ENGLISH_FIRST_PREFIXES.join(', ')} — translate at tier, see program-addition-runbook.md)`,
    );
  }
  return gaps;
}
// i18n overlay SOURCE lives outside the served tree (ADR-079 D2 / #377).
const I18N_SRC = 'i18n-src';
// strictRequired:false allows the surface-site schema's if/then conditional
// required (lat/lon for surface; altitude_km/inclination_deg for orbiter)
// to reference properties declared on the parent rather than re-declaring
// them inside each branch. Other strict checks remain enabled.
const ajv = new Ajv({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);

function loadSchema(name: string): AnySchema {
  return JSON.parse(readFileSync(join(DATA_ROOT, 'schemas', name), 'utf8'));
}

const missionSchema = loadSchema('mission.schema.json');
const missionIndexSchema = loadSchema('mission-index.schema.json');
const missionOverlaySchema = loadSchema('mission-overlay.schema.json');
const planetsSchema = loadSchema('planets.schema.json');
const rocketSchema = loadSchema('rocket.schema.json');
const rocketOverlaySchema = loadSchema('rocket-overlay.schema.json');
const earthObjectSchema = loadSchema('earth-object.schema.json');
const earthObjectOverlaySchema = loadSchema('earth-object-overlay.schema.json');
// Generic surface-site schema (PRD-009 / RFC-012). Replaces the body-specific
// moon-site / mars-site schemas — both bodies share the same site shape with
// a `kind: 'surface' | 'orbiter'` discriminator.
const surfaceSiteSchema = loadSchema('surface-site.schema.json');
const surfaceSiteOverlaySchema = loadSchema('surface-site-overlay.schema.json');
const planetOverlaySchema = loadSchema('planet-overlay.schema.json');
const sunSchema = loadSchema('sun.schema.json');
const sunOverlaySchema = loadSchema('sun-overlay.schema.json');
const scenarioSchema = loadSchema('scenario.schema.json');
const scenarioOverlaySchema = loadSchema('scenario-overlay.schema.json');
const porkchopSchema = loadSchema('porkchop.schema.json');
const issModuleSchema = loadSchema('iss-module.schema.json');
const issModuleOverlaySchema = loadSchema('iss-module-overlay.schema.json');
const issVisitorSchema = loadSchema('iss-visitor.schema.json');
// PRD-011 / ADR-049 — Tiangong Explorer.
const tiangongModuleSchema = loadSchema('tiangong-module.schema.json');
const tiangongModuleOverlaySchema = loadSchema('tiangong-module-overlay.schema.json');
const tiangongVisitorSchema = loadSchema('tiangong-visitor.schema.json');
const mirModuleSchema = loadSchema('mir-module.schema.json');
const mirModuleOverlaySchema = loadSchema('mir-module-overlay.schema.json');
const mirVisitorSchema = loadSchema('mir-visitor.schema.json');
const skylabModuleSchema = loadSchema('skylab-module.schema.json');
const skylabModuleOverlaySchema = loadSchema('skylab-module-overlay.schema.json');
const skylabVisitorSchema = loadSchema('skylab-visitor.schema.json');
const salyut7ModuleSchema = loadSchema('salyut-7-module.schema.json');
const salyut7ModuleOverlaySchema = loadSchema('salyut-7-module-overlay.schema.json');
const salyut7VisitorSchema = loadSchema('salyut-7-visitor.schema.json');
// PRD-008 / ADR-034 — /science encyclopedia.
const scienceSectionSchema = loadSchema('science-section.schema.json');
const scienceSectionOverlaySchema = loadSchema('science-section-overlay.schema.json');
const scienceTabIntroSchema = loadSchema('science-tab-intro.schema.json');
const scienceLandingSchema = loadSchema('science-landing.schema.json');
// ADR-046 Milestone C — image provenance + license stewardship.
const imageProvenanceSchema = loadSchema('image-provenance.schema.json');
const licenseWaiversSchema = loadSchema('license-waivers.schema.json');
// ADR-046 Milestone D — public credits page manifests.
const sourceLogosSchema = loadSchema('source-logos.schema.json');
const textSourcesSchema = loadSchema('text-sources.schema.json');
// PRD-030 / RFC-032 — public "Data & catalogues" credit section.
const dataSourcesSchema = loadSchema('data-sources.schema.json');
// ADR-051 Milestone L-B — outbound LEARN-link provenance.
const linkProvenanceSchema = loadSchema('link-provenance.schema.json');
// PRD-031 / RFC-033 S0 — linked-not-hosted video provenance.
const videoProvenanceSchema = loadSchema('video-provenance.schema.json');
// PRD-012 v0.2 / RFC-016 v0.2 — Spaceflight Fleet (/fleet).
const fleetEntrySchema = loadSchema('fleet-entry.schema.json');
const fleetIndexSchema = loadSchema('fleet-index.schema.json');
const fleetOverlaySchema = loadSchema('fleet-overlay.schema.json');
// PRD-020 / RFC-023 — Launches Calendar (multi-source agency-first pipeline).
const launchSchema = loadSchema('launch.schema.json');
const launchesCurationSchema = loadSchema('launches-curation.schema.json');
const launchesRocketMappingSchema = loadSchema('launches-rocket-mapping.schema.json');
// PRD-016 / RFC-019 — Audio narration episode system (S1 foundation, epic #146).
const voicesSchema = loadSchema('voices.schema.json');
const costLedgerSchema = loadSchema('cost-ledger.schema.json');
const audioProvenanceSchema = loadSchema('audio-provenance.schema.json');
const audioSourceProvenanceSchema = loadSchema('audio-source-provenance.schema.json');

const validateMission = ajv.compile(missionSchema);
const validateMissionIndex = ajv.compile(missionIndexSchema);
const validateMissionOverlay = ajv.compile(missionOverlaySchema);
const validatePlanets = ajv.compile(planetsSchema);
const validateRockets = ajv.compile(rocketSchema);
const validateRocketOverlay = ajv.compile(rocketOverlaySchema);
const validateEarthObjects = ajv.compile(earthObjectSchema);
const validateEarthObjectOverlay = ajv.compile(earthObjectOverlaySchema);
const validateSurfaceSites = ajv.compile(surfaceSiteSchema);
const validateSurfaceSiteOverlay = ajv.compile(surfaceSiteOverlaySchema);
const validatePlanetOverlay = ajv.compile(planetOverlaySchema);
const validateSun = ajv.compile(sunSchema);
const validateSunOverlay = ajv.compile(sunOverlaySchema);
const validateScenario = ajv.compile(scenarioSchema);
const validateScenarioOverlay = ajv.compile(scenarioOverlaySchema);
const validatePorkchop = ajv.compile(porkchopSchema);
const validateIssModules = ajv.compile(issModuleSchema);
const validateIssModuleOverlay = ajv.compile(issModuleOverlaySchema);
const validateIssVisitors = ajv.compile(issVisitorSchema);
const validateTiangongModules = ajv.compile(tiangongModuleSchema);
const validateTiangongModuleOverlay = ajv.compile(tiangongModuleOverlaySchema);
const validateTiangongVisitors = ajv.compile(tiangongVisitorSchema);
const validateMirModules = ajv.compile(mirModuleSchema);
const validateMirModuleOverlay = ajv.compile(mirModuleOverlaySchema);
const validateMirVisitors = ajv.compile(mirVisitorSchema);
const validateSkylabModules = ajv.compile(skylabModuleSchema);
const validateSkylabModuleOverlay = ajv.compile(skylabModuleOverlaySchema);
const validateSkylabVisitors = ajv.compile(skylabVisitorSchema);
const validateSalyut7Modules = ajv.compile(salyut7ModuleSchema);
const validateSalyut7ModuleOverlay = ajv.compile(salyut7ModuleOverlaySchema);
const validateSalyut7Visitors = ajv.compile(salyut7VisitorSchema);
const validateScienceSection = ajv.compile(scienceSectionSchema);
const validateScienceSectionOverlay = ajv.compile(scienceSectionOverlaySchema);
const validateScienceTabIntro = ajv.compile(scienceTabIntroSchema);
const validateScienceLanding = ajv.compile(scienceLandingSchema);
const validateImageProvenance = ajv.compile(imageProvenanceSchema);
const validateLicenseWaivers = ajv.compile(licenseWaiversSchema);
const validateSourceLogos = ajv.compile(sourceLogosSchema);
const validateTextSources = ajv.compile(textSourcesSchema);
const validateDataSources = ajv.compile(dataSourcesSchema);
const validateCultureDoors = ajv.compile(loadSchema('culture-door.schema.json'));
const validateMuseums = ajv.compile(loadSchema('museum.schema.json'));
const validateMuseumOverlay = ajv.compile(loadSchema('museum-overlay.schema.json'));
const validateObservatories = ajv.compile(loadSchema('observatory.schema.json'));
const validateObservatoryOverlay = ajv.compile(loadSchema('observatory-overlay.schema.json'));
const validateDeepSkyObjects = ajv.compile(loadSchema('deep-sky-object.schema.json'));
const validateMilkyWay = ajv.compile(loadSchema('milky-way.schema.json'));
const validateBlackHoles = ajv.compile(loadSchema('black-hole.schema.json'));
const validateLinkProvenance = ajv.compile(linkProvenanceSchema);
const validateVideoProvenance = ajv.compile(videoProvenanceSchema);
const validateFleetEntry = ajv.compile(fleetEntrySchema);
const validateFleetIndex = ajv.compile(fleetIndexSchema);
const validateFleetOverlay = ajv.compile(fleetOverlaySchema);
const validateLaunches = ajv.compile(launchSchema);
const validateLaunchesCuration = ajv.compile(launchesCurationSchema);
const validateLaunchesRocketMapping = ajv.compile(launchesRocketMappingSchema);
const validateVoices = ajv.compile(voicesSchema);
const validateCostLedger = ajv.compile(costLedgerSchema);
const validateAudioProvenance = ajv.compile(audioProvenanceSchema);
const validateAudioSourceProvenance = ajv.compile(audioSourceProvenanceSchema);

// User-facing manifests that predate schema coverage (galleries, hero overrides,
// image-source ledgers, orbit regimes, traverses, site stories, …).
const validateGalleryCounts = ajv.compile(loadSchema('gallery-counts.schema.json'));
const validateSunGallery = ajv.compile(loadSchema('sun-gallery.schema.json'));
const validateHeroOverrides = ajv.compile(loadSchema('hero-overrides.schema.json'));
const validateImageSources = ajv.compile(loadSchema('image-sources.schema.json'));
const validateDeepSkyImageSources = ajv.compile(loadSchema('deep-sky-image-sources.schema.json'));
const validateBadgeSources = ajv.compile(loadSchema('badge-sources.schema.json'));
const validateBadgeProvenance = ajv.compile(loadSchema('badge-provenance.schema.json'));
const validateOrbitRegimes = ajv.compile(loadSchema('orbit-regimes.schema.json'));
const validateOrbitRegimesExplore = ajv.compile(loadSchema('orbit-regimes-explore.schema.json'));
const validateLocalGroupGalaxies = ajv.compile(loadSchema('local-group-galaxies.schema.json'));
const validatePanelHeroes = ajv.compile(loadSchema('panel-heroes.schema.json'));
const validateStarGallery = ajv.compile(loadSchema('star-gallery.schema.json'));
const validateExploreOrbiters = ajv.compile(loadSchema('explore-orbiters.schema.json'));
const validateStationTles = ajv.compile(loadSchema('station-tles.schema.json'));
const validateLabIllustrations = ajv.compile(loadSchema('lab-illustrations.schema.json'));
const validateLabIllustrationProvenance = ajv.compile(
  loadSchema('lab-illustration-provenance.schema.json'),
);
const validateOriginalWork = ajv.compile(loadSchema('original-work.schema.json'));
const validateSiteIllustrations = ajv.compile(loadSchema('site-illustrations.schema.json'));
const validateAgencyArchives = ajv.compile(loadSchema('agency-archives.schema.json'));
const validateSourceFetchProvenance = ajv.compile(
  loadSchema('source-fetch-provenance.schema.json'),
);
const validateCislunarPhaseScienceMap = ajv.compile(
  loadSchema('cislunar-phase-science-map.schema.json'),
);
const validateTraverse = ajv.compile(loadSchema('traverse.schema.json'));
const validateTraverseRoutePatches = ajv.compile(loadSchema('traverse-route-patches.schema.json'));
const validateTraverseRoutePhotos = ajv.compile(loadSchema('traverse-route-photos.schema.json'));
const validateMoonAnnotationPhotos = ajv.compile(loadSchema('moon-annotation-photos.schema.json'));
const validateSiteStory = ajv.compile(loadSchema('site-story.schema.json'));
const validateSiteStoriesIndex = ajv.compile(loadSchema('site-stories-index.schema.json'));

let failed = 0;
let passed = 0;

function report(file: string, errors: ErrorObject[] | null | undefined) {
  if (!errors || errors.length === 0) return;
  console.error(`\n  ✗ ${file}`);
  for (const err of errors) {
    console.error(`      ${err.instancePath || '/'} ${err.message ?? 'error'}`);
    if (err.params && Object.keys(err.params).length > 0) {
      console.error(`        params: ${JSON.stringify(err.params)}`);
    }
  }
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function validateFile(path: string, validator: ValidateFunction): void {
  if (!existsSync(path)) return;
  const ok = validator(readJson(path));
  if (ok) {
    passed++;
  } else {
    failed++;
    report(path, validator.errors);
  }
}

// ADR-058 / GH #107 — Tier 2 cislunar trajectory consistency checks.
// JSON Schema catches shape (array-of-4-tuple-of-number). The shape
// alone permits malformed sequences (unsorted, missing launch anchor,
// last-point past round-trip duration). These three invariants are
// what the renderer's buildFromWaypoints assumes — violating any of
// them produces a silently-wrong trajectory rather than a crash.
//
// Skipped when waypoints_km absent (Tier 1 analytic missions are
// parametric, no waypoint array). When waypoints_km IS present, the
// invariants apply regardless of source_tier (tier_1_5_hybrid +
// tier_2_published both populate waypoints_km).
function checkCislunarWaypoints(file: string): void {
  const m = readJson(file) as {
    id?: string;
    transit_days?: number; // top-level per mission schema
    flight?: {
      events?: Array<{ met_days?: number; type?: string }>;
      arrival?: { type?: string };
      cislunar_profile?: {
        source_tier?: string;
        return?: { type?: string };
        waypoints_km?: Array<[number, number, number, number]>;
      };
    };
  };
  const profile = m.flight?.cislunar_profile;
  if (!profile?.waypoints_km) return;
  const wp = profile.waypoints_km;
  if (wp.length < 2) {
    failed++;
    console.error(`\n  ✗ ${file}`);
    console.error(`      /flight/cislunar_profile waypoints_km requires ≥2 entries when present`);
    return;
  }
  const violations: string[] = [];
  // Sort: strictly increasing met_days.
  for (let i = 1; i < wp.length; i++) {
    if (wp[i][0] <= wp[i - 1][0]) {
      violations.push(
        `waypoints_km[${i}].met_days (${wp[i][0]}) must be > waypoints_km[${i - 1}].met_days (${wp[i - 1][0]})`,
      );
      break; // one error per file is enough; the operator can re-sort
    }
  }
  // Endpoint 1: launch anchor at MET 0.
  if (wp[0][0] !== 0) {
    violations.push(`waypoints_km[0].met_days must be 0 (launch), got ${wp[0][0]}`);
  }
  // Endpoint 2: last sample within mission window.
  // Round-trip missions (return.type=tei_*) cap at 2× transit_days; one-way at 1×.
  // transit_days is the outbound-only duration in the mission schema and
  // lives at the top of the mission JSON (not under flight).
  // Some published timelines extend beyond transit × multiplier (Apollo 13
  // free-return swing; Apollo 17 surface stay; etc.). The generator extends
  // the window to cover the latest event MET — the validator allows the
  // same: cap = max(transit × multiplier × 1.05, latest_event_met × 1.1).
  const transit = m.transit_days;
  if (typeof transit === 'number' && transit > 0) {
    const isRoundTrip =
      m.flight?.arrival?.type === 'landing' ||
      (m.flight?.cislunar_profile?.return?.type &&
        m.flight.cislunar_profile.return.type !== 'none');
    const transitCap = (isRoundTrip ? transit * 2 : transit) * 1.05;
    const latestEventMet = (m.flight?.events ?? [])
      .map((e) => e.met_days)
      .filter((v): v is number => typeof v === 'number')
      .reduce((max, v) => (v > max ? v : max), 0);
    const eventCap = latestEventMet * 1.1;
    const cap = Math.max(transitCap, eventCap);
    const lastMet = wp[wp.length - 1][0];
    if (lastMet > cap) {
      violations.push(
        `waypoints_km[last].met_days (${lastMet}) exceeds mission window cap (${cap.toFixed(2)} = max(transit×${isRoundTrip ? 2 : 1}×1.05, latest_event_met×1.1))`,
      );
    }
  }
  // Budget: GH #107 specifies ~50-100 waypoints. Hard cap at 200 to
  // catch accidental over-sampling (memory + render cost).
  if (wp.length > 200) {
    violations.push(`waypoints_km has ${wp.length} entries; cap is 200`);
  }
  if (violations.length > 0) {
    failed++;
    console.error(`\n  ✗ ${file}`);
    for (const v of violations) console.error(`      ${v}`);
  } else {
    passed++;
  }
}

// #107 Step 6d — interplanetary waypoint invariants. Parallels
// checkCislunarWaypoints but for flight.interplanetary_profile
// .waypoints_helio_au (Mars + outer-system missions). Same gating
// pattern: skipped when waypoints_helio_au absent.
function checkInterplanetaryWaypoints(file: string): void {
  const m = readJson(file) as {
    id?: string;
    transit_days?: number;
    flight?: {
      events?: Array<{ met_days?: number; type?: string }>;
      interplanetary_profile?: {
        source_tier?: string;
        waypoints_helio_au?: Array<[number, number, number, number]>;
      };
    };
  };
  const profile = m.flight?.interplanetary_profile;
  if (!profile?.waypoints_helio_au) return;
  const wp = profile.waypoints_helio_au;
  if (wp.length < 2) {
    failed++;
    console.error(`\n  ✗ ${file}`);
    console.error(
      `      /flight/interplanetary_profile waypoints_helio_au requires ≥2 entries when present`,
    );
    return;
  }
  const violations: string[] = [];
  // Strictly-increasing MET.
  for (let i = 1; i < wp.length; i++) {
    if (wp[i][0] <= wp[i - 1][0]) {
      violations.push(
        `waypoints_helio_au[${i}].met_days (${wp[i][0]}) must be > waypoints_helio_au[${i - 1}].met_days (${wp[i - 1][0]})`,
      );
      break;
    }
  }
  // Launch anchor at MET 0.
  if (wp[0][0] !== 0) {
    violations.push(`waypoints_helio_au[0].met_days must be 0 (launch), got ${wp[0][0]}`);
  }
  // Mission window: max(transit_days × 1, latest_event_met × 1.1).
  // No round-trip multiplier — Mars/outer-system are one-way today
  // (Step 6h opens that door when sample-return missions land).
  const transit = m.transit_days;
  if (typeof transit === 'number' && transit > 0) {
    const latestEventMet = (m.flight?.events ?? [])
      .map((e) => e.met_days)
      .filter((v): v is number => typeof v === 'number')
      .reduce((max, v) => (v > max ? v : max), 0);
    const cap = Math.max(transit * 1.05, latestEventMet * 1.1);
    const lastMet = wp[wp.length - 1][0];
    if (lastMet > cap) {
      violations.push(
        `waypoints_helio_au[last].met_days (${lastMet}) exceeds mission window cap (${cap.toFixed(2)} = max(transit_days × 1.05, latest_event_met × 1.1))`,
      );
    }
  }
  // Coordinate sanity: heliocentric AU magnitudes should be < 50 (Pluto ~40 AU).
  // Lower bound 0.04 AU (= ~8.6 R☉) covers Sun-grazing trajectories like
  // Parker Solar Probe's 9.86 R☉ perihelion.
  for (let i = 0; i < wp.length; i++) {
    const r = Math.hypot(wp[i][1], wp[i][2], wp[i][3]);
    if (!Number.isFinite(r) || r > 50 || r < 0.04) {
      violations.push(
        `waypoints_helio_au[${i}] heliocentric radius ${r.toFixed(3)} AU is outside [0.04, 50] AU`,
      );
      break;
    }
  }
  if (wp.length > 200) {
    violations.push(`waypoints_helio_au has ${wp.length} entries; cap is 200`);
  }
  if (violations.length > 0) {
    failed++;
    console.error(`\n  ✗ ${file}`);
    for (const v of violations) console.error(`      ${v}`);
  } else {
    passed++;
  }
}

/** Every subdirectory of `missions/` (excludes loose files like index.json). */
function listMissionDataDirs(): string[] {
  const root = join(DATA_ROOT, 'missions');
  return readdirSync(root).filter((name) => {
    if (name === 'index.json') return false;
    try {
      return statSync(join(root, name)).isDirectory();
    } catch {
      return false;
    }
  });
}

function listJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => join(dir, f));
}

console.log('Validating data...');

// 0. Reference data
validateFile(join(DATA_ROOT, 'planets.json'), validatePlanets);
validateFile(join(DATA_ROOT, 'rockets.json'), validateRockets);
validateFile(join(DATA_ROOT, 'earth-objects.json'), validateEarthObjects);
validateFile(join(DATA_ROOT, 'moon-sites.json'), validateSurfaceSites);
validateFile(join(DATA_ROOT, 'mars-sites.json'), validateSurfaceSites);
// venus-sites.json shares the SurfaceSite shape (loaded raw by getVenusSites —
// no i18n overlay layer exists for Venus yet, so only the schema is gated).
validateFile(join(DATA_ROOT, 'venus-sites.json'), validateSurfaceSites);
validateFile(join(DATA_ROOT, 'sun.json'), validateSun);
validateFile(join(DATA_ROOT, 'iss-modules.json'), validateIssModules);
validateFile(join(DATA_ROOT, 'culture-doors.json'), validateCultureDoors);
validateFile(join(DATA_ROOT, 'museums.json'), validateMuseums);
validateFile(join(DATA_ROOT, 'observatories.json'), validateObservatories);
validateFile(join(DATA_ROOT, 'universe', 'deep-sky-objects.json'), validateDeepSkyObjects);
// Catalogue layer (#658): every catalogue-derived value carries source + record_url, the sourced
// number equals the displayed one, and magnitudes are single-band V. Shared by the deep-sky,
// black-hole and Local Group files below.
function checkCatalogue(
  file: string,
  rows: CatalogueRow[],
  scalarOf: Record<string, (row: CatalogueRow) => unknown>,
  required: (row: CatalogueRow) => string[],
) {
  const problems = findCatalogueProblems(rows, scalarOf, required);
  if (problems.length === 0) {
    passed++;
    return;
  }
  failed += problems.length;
  console.error(`\n  ✗ ${file}`);
  for (const p of problems) console.error(`      ${p}`);
}
{
  const dsoPath = join(DATA_ROOT, 'universe', 'deep-sky-objects.json');
  if (existsSync(dsoPath)) {
    const dso = readJson(dsoPath) as { objects: CatalogueRow[] };
    checkCatalogue(
      'universe/deep-sky-objects.json',
      dso.objects,
      {
        mag: (r) => r.mag,
        dist_ly: (r) => r.dist_ly,
        size_arcmin: (r) => r.size_arcmin,
        position: (r) => [r.ra, r.dec],
      },
      (r) => (r.mag != null ? ['mag'] : []),
    );
  }
}
// /explore v2 Slice 4 — every deep-sky photoKey must resolve to a real curated
// gallery entry (the sky↔gallery join is load-bearing for the immersion panel).
{
  const dsoPath = join(DATA_ROOT, 'universe', 'deep-sky-objects.json');
  const galleryPath = join(DATA_ROOT, 'deep-sky.json');
  if (existsSync(dsoPath) && existsSync(galleryPath)) {
    const dso = readJson(dsoPath) as {
      objects: Array<{ id: string; photoKey: string | null; gatewaySystem: string | null }>;
    };
    const galleryRaw = readJson(galleryPath) as unknown;
    const galleryRows = (
      Array.isArray(galleryRaw)
        ? galleryRaw
        : ((galleryRaw as { images?: unknown[] }).images ??
          Object.values(galleryRaw as Record<string, unknown>).find(Array.isArray) ??
          [])
    ) as Array<{ key: string }>;
    const keys = new Set(galleryRows.map((r) => r.key));
    for (const o of dso.objects) {
      if (o.photoKey && !keys.has(o.photoKey)) {
        failed++;
        console.error('\n  ✗ universe/deep-sky-objects.json');
        console.error(
          `      photoKey '${o.photoKey}' (object '${o.id}') not found in deep-sky.json`,
        );
      } else {
        passed++;
      }
    }
    // An entity with reviewed text has a page (/explore/deep-sky|galaxies|structures/<id>, listed from
    // the en-US overlay files): the overlay then exists in all 14 locales, each with a fact, a bio and
    // one or two links. The overlay must belong to an entity, or no page and no panel would ever show it.
    const members = (file: string): string[] => {
      const p = join(DATA_ROOT, 'universe', file);
      return existsSync(p)
        ? (readJson(p) as { members: Array<{ id: string }> }).members.map((m) => m.id)
        : [];
    };
    const dsIds = new Set(dso.objects.map((o) => o.id));
    const overlaySets: Array<{ dir: string; ids: Set<string>; what: string }> = [
      { dir: 'deep-sky', ids: dsIds, what: 'an object of deep-sky-objects.json' },
      {
        dir: 'galaxies',
        // The four twins (andromeda, triangulum, m32, m110) keep their deep-sky page.
        ids: new Set(
          members('local-group.json').filter(
            (id) => !Object.hasOwn(DEEP_SKY_ALIAS, id) && !dsIds.has(id),
          ),
        ),
        what: 'a Local Group member without a deep-sky page (local-group.json)',
      },
      {
        dir: 'structures',
        ids: new Set(
          ['local-sheet', 'virgo-cluster', 'laniakea', 'cosmic-web'].flatMap((n) =>
            members(`${n}.json`),
          ),
        ),
        what: 'a member of local-sheet, virgo-cluster, laniakea or cosmic-web .json',
      },
    ];
    for (const { dir, ids, what } of overlaySets) {
      const overlayDir = (loc: string) => join(I18N_SRC, loc, 'universe', dir);
      const withText = existsSync(overlayDir('en-US'))
        ? readdirSync(overlayDir('en-US'))
            .filter((n) => n.endsWith('.json'))
            .map((n) => n.slice(0, -5))
        : [];
      for (const id of withText) {
        const problems: string[] = [];
        if (!ids.has(id)) problems.push(`not ${what}`);
        for (const loc of ['en-US', ...TRANSLATED_LOCALES]) {
          const p = join(overlayDir(loc), `${id}.json`);
          if (!existsSync(p)) {
            problems.push(`${loc}: missing`);
            continue;
          }
          const ov = readJson(p) as { fact?: unknown; bio?: unknown; links?: unknown };
          for (const k of ['fact', 'bio'] as const)
            if (typeof ov[k] !== 'string' || !ov[k].trim()) problems.push(`${loc}: empty ${k}`);
          const n = Array.isArray(ov.links) ? ov.links.length : 0;
          if (n < 1 || n > 2) problems.push(`${loc}: ${n} links (want 1-2)`);
        }
        if (problems.length) {
          failed++;
          console.error(`\n  ✗ i18n-src/*/universe/${dir}/${id}.json`);
          for (const p of problems) console.error(`      ${p}`);
        } else {
          passed++;
        }
      }
    }
    // Every gatewaySystem must resolve to a real exoplanet host id.
    const exoPath = join(DATA_ROOT, 'universe', 'exoplanet-systems.json');
    if (existsSync(exoPath)) {
      const exo = readJson(exoPath) as { systems: Array<{ hostId: string }> };
      const hosts = new Set(exo.systems.map((s) => s.hostId));
      for (const o of dso.objects) {
        if (o.gatewaySystem && !hosts.has(o.gatewaySystem)) {
          failed++;
          console.error('\n  ✗ universe/deep-sky-objects.json');
          console.error(
            `      gatewaySystem '${o.gatewaySystem}' (object '${o.id}') not a known exoplanet host`,
          );
        }
      }
    }
  }
}
// /explore v2 Slice 5 — Milky Way schematic; every object's science_section must
// resolve to a real /science/observation article (the pin panels deep-link there).
validateFile(join(DATA_ROOT, 'universe', 'milky-way-schematic.json'), validateMilkyWay);
{
  const mwPath = join(DATA_ROOT, 'universe', 'milky-way-schematic.json');
  const obsIndexPath = join(DATA_ROOT, 'science', 'observation', '_index.json');
  if (existsSync(mwPath) && existsSync(obsIndexPath)) {
    const mw = readJson(mwPath) as { objects: Array<{ id: string; science_section: string }> };
    const obs = readJson(obsIndexPath) as { ids: string[] };
    const ids = new Set(obs.ids);
    for (const o of mw.objects) {
      if (!ids.has(o.science_section)) {
        failed++;
        console.error('\n  ✗ universe/milky-way-schematic.json');
        console.error(
          `      science_section '${o.science_section}' (object '${o.id}') not a /science/observation article`,
        );
      } else {
        passed++;
      }
    }
  }
}
// /explore v2 Slice 6 — black holes; science_section must resolve to a real
// /science/observation article, and any culture_door must exist in culture-doors.json.
validateFile(join(DATA_ROOT, 'universe', 'black-holes.json'), validateBlackHoles);
{
  const bhPath = join(DATA_ROOT, 'universe', 'black-holes.json');
  if (existsSync(bhPath)) {
    const bh = readJson(bhPath) as { objects: Array<CatalogueRow & { kind: string }> };
    // The three real holes' mass and distance are published values; fiction carries none.
    checkCatalogue(
      'universe/black-holes.json',
      bh.objects,
      { mass_solar: (r) => r.mass_solar, dist_ly: (r) => r.dist_ly },
      (r) => (r.kind === 'fictional' ? [] : ['mass_solar', 'dist_ly']),
    );
    for (const o of bh.objects) {
      if (o.kind === 'fictional' && Object.keys(o.catalogue ?? {}).length > 0) {
        failed++;
        console.error(
          `\n  ✗ universe/black-holes.json\n      ${o.id}: fiction must carry no catalogue entries`,
        );
      }
    }
  }
}
{
  const bhPath = join(DATA_ROOT, 'universe', 'black-holes.json');
  const obsIndexPath = join(DATA_ROOT, 'science', 'observation', '_index.json');
  const doorsPath = join(DATA_ROOT, 'culture-doors.json');
  if (existsSync(bhPath) && existsSync(obsIndexPath)) {
    const bh = readJson(bhPath) as {
      objects: Array<{ id: string; science_section: string; culture_door: string | null }>;
    };
    const obs = readJson(obsIndexPath) as { ids: string[] };
    const ids = new Set(obs.ids);
    const doorsRaw = existsSync(doorsPath) ? (readJson(doorsPath) as unknown) : null;
    const doorRows = (
      Array.isArray(doorsRaw)
        ? doorsRaw
        : doorsRaw && typeof doorsRaw === 'object'
          ? (Object.values(doorsRaw as Record<string, unknown>).find(Array.isArray) ?? [])
          : []
    ) as Array<{ id: string }>;
    const doorIds = new Set(doorRows.map((d) => d.id));
    for (const o of bh.objects) {
      if (!ids.has(o.science_section)) {
        failed++;
        console.error('\n  ✗ universe/black-holes.json');
        console.error(
          `      science_section '${o.science_section}' (object '${o.id}') not a /science/observation article`,
        );
      } else {
        passed++;
      }
      if (o.culture_door && !doorIds.has(o.culture_door)) {
        failed++;
        console.error('\n  ✗ universe/black-holes.json');
        console.error(
          `      culture_door '${o.culture_door}' (object '${o.id}') not found in culture-doors.json`,
        );
      }
    }
  }
}
validateFile(join(DATA_ROOT, 'iss-visitors.json'), validateIssVisitors);
validateFile(join(DATA_ROOT, 'tiangong-modules.json'), validateTiangongModules);
validateFile(join(DATA_ROOT, 'tiangong-visitors.json'), validateTiangongVisitors);
validateFile(join(DATA_ROOT, 'mir-modules.json'), validateMirModules);
validateFile(join(DATA_ROOT, 'mir-visitors.json'), validateMirVisitors);
validateFile(join(DATA_ROOT, 'skylab-modules.json'), validateSkylabModules);
validateFile(join(DATA_ROOT, 'skylab-visitors.json'), validateSkylabVisitors);
validateFile(join(DATA_ROOT, 'salyut-7-modules.json'), validateSalyut7Modules);
validateFile(join(DATA_ROOT, 'salyut-7-visitors.json'), validateSalyut7Visitors);
// ADR-046 Milestone C: image provenance + license waivers.
validateFile(join(DATA_ROOT, 'image-provenance.json'), validateImageProvenance);
validateFile(join(DATA_ROOT, 'license-waivers.json'), validateLicenseWaivers);
// ADR-046 Milestone D: public /credits manifests.
validateFile(join(DATA_ROOT, 'source-logos.json'), validateSourceLogos);
validateFile(join(DATA_ROOT, 'text-sources.json'), validateTextSources);
// PRD-030 / RFC-032: public "Data & catalogues" manifest. Schema + fail-closed
// license allowlist + unique-id checks, mirroring text-sources integrity.
validateFile(join(DATA_ROOT, 'data-sources.json'), validateDataSources);
{
  const dataSrcPath = join(DATA_ROOT, 'data-sources.json');
  if (existsSync(dataSrcPath)) {
    const manifest = readJson(dataSrcPath) as {
      entries: Array<{ id: string; license_short: string }>;
    };
    const seen = new Set<string>();
    for (const e of manifest.entries) {
      if (seen.has(e.id)) {
        failed++;
        console.error(`\n  ✗ data-sources.json: duplicate id "${e.id}"`);
      }
      seen.add(e.id);
      if (!isAllowedLicense(e.license_short)) {
        failed++;
        console.error(
          `\n  ✗ data-sources.json: license '${e.license_short}' for "${e.id}" not in allowlist`,
        );
      }
    }
  }
}
// ADR-051 Milestone L-B: outbound LEARN-link provenance manifest.
validateFile(join(DATA_ROOT, 'link-provenance.json'), validateLinkProvenance);
// PRD-031 / RFC-033 S0: linked-not-hosted video provenance manifest.
validateFile(join(DATA_ROOT, 'video-provenance.json'), validateVideoProvenance);
// PRD-020 / RFC-023: launches manifest + curation override + rocket mapping.
validateFile(join(DATA_ROOT, 'launches.json'), validateLaunches);
validateFile(join(DATA_ROOT, 'launches-curation.json'), validateLaunchesCuration);
validateFile(join(DATA_ROOT, 'launches-rocket-mapping.json'), validateLaunchesRocketMapping);
// PRD-016 / RFC-019 (S1): audio voices registry + cost ledger + audio provenance manifest.
validateFile(join(DATA_ROOT, 'audio', 'voices.json'), validateVoices);
validateFile(join(DATA_ROOT, 'audio', 'cost-ledger.json'), validateCostLedger);
validateFile(join(DATA_ROOT, 'audio', 'audio-provenance.json'), validateAudioProvenance);
// #385: external audio-source provenance (the "atmosphere's voice" clips)
// — schema check + a fail-closed on-disk check that every referenced mp3
// actually ships (parallel to the image-provenance integrity pass).
validateFile(join(DATA_ROOT, 'audio-source-provenance.json'), validateAudioSourceProvenance);
{
  const audioSrcPath = join(DATA_ROOT, 'audio-source-provenance.json');
  if (existsSync(audioSrcPath)) {
    const manifest = readJson(audioSrcPath) as { entries: Array<{ id: string; path: string }> };
    const staticRoot = join(DATA_ROOT, '..');
    for (const e of manifest.entries) {
      if (existsSync(join(staticRoot, e.path))) {
        passed++;
      } else {
        failed++;
        console.error('\n  ✗ audio-source-provenance.json');
        console.error(`      audio asset missing on disk for '${e.id}': ${e.path}`);
      }
    }
  }
}

// Previously-unvalidated user-facing manifests. Gallery slot counts: one shared shape.
for (const f of [
  'belt-galleries',
  'earth-object-galleries',
  'iss-galleries',
  'mars-site-galleries',
  'moon-site-galleries',
  'planet-galleries',
  'small-body-galleries',
  'tiangong-galleries',
  'mir-galleries',
  'skylab-galleries',
  'salyut-7-galleries',
]) {
  validateFile(join(DATA_ROOT, `${f}.json`), validateGalleryCounts);
}
validateFile(join(DATA_ROOT, 'sun-gallery.json'), validateSunGallery);
for (const f of [
  'belts',
  'earth-objects',
  'fleet',
  'iss-modules',
  'mars-sites',
  'missions',
  'moon-sites',
  'planets',
  'satellites',
  'small-bodies',
  'stars',
  'black-holes',
  'tiangong-modules',
  'mir-modules',
  'skylab-modules',
  'salyut-7-modules',
]) {
  validateFile(join(DATA_ROOT, `${f}-hero-overrides.json`), validateHeroOverrides);
}
for (const f of ['fleet', 'mission', 'panel']) {
  validateFile(join(DATA_ROOT, `${f}-image-sources.json`), validateImageSources);
}
validateFile(join(DATA_ROOT, 'deep-sky-image-sources.json'), validateDeepSkyImageSources);
validateFile(join(DATA_ROOT, 'badge-sources.json'), validateBadgeSources);
validateFile(join(DATA_ROOT, 'badge-provenance.json'), validateBadgeProvenance);
for (const f of ['orbit-regimes', 'orbit-regimes-mars', 'orbit-regimes-moon']) {
  validateFile(join(DATA_ROOT, `${f}.json`), validateOrbitRegimes);
}
validateFile(join(DATA_ROOT, 'orbit-regimes-explore.json'), validateOrbitRegimesExplore);
validateFile(join(DATA_ROOT, 'local-group-galaxies.json'), validateLocalGroupGalaxies);
{
  // #658: Local Group distances are McConnachie 2012; a member without a catalogue entry is a
  // distance with no source.
  const sprites = join(DATA_ROOT, 'local-group-galaxies.json');
  if (existsSync(sprites)) {
    const doc = readJson(sprites) as { entries: CatalogueRow[] };
    checkCatalogue(
      'local-group-galaxies.json',
      doc.entries,
      { distance_kpc: (r) => r.distance_kpc },
      () => ['distance_kpc'],
    );
  }
  const schematic = join(DATA_ROOT, 'universe', 'local-group.json');
  if (existsSync(schematic)) {
    const doc = readJson(schematic) as { members: CatalogueRow[] };
    checkCatalogue(
      'universe/local-group.json',
      doc.members,
      { dist_mly: (r) => r.dist_mly },
      (r) => (r.id === 'milky-way' ? [] : ['dist_mly']),
    );
  }
}
// Structure distances: an entry is optional (an anchor, or no paper states the value), but one that
// exists must be sourced and equal the displayed distance.
for (const f of ['local-sheet', 'virgo-cluster', 'laniakea', 'cosmic-web']) {
  const path = join(DATA_ROOT, 'universe', `${f}.json`);
  if (!existsSync(path)) continue;
  const doc = readJson(path) as { members: CatalogueRow[] };
  checkCatalogue(`universe/${f}.json`, doc.members, { dist_mpc: (r) => r.dist_mpc }, () => []);
}
// B3 (UXD-023): the heroes of the outer-scale and black-hole panels and the stars' extra images.
// Every key names a file that exists and a provenance row, so /credits lists what a panel shows.
{
  const heroes = join(DATA_ROOT, 'universe', 'panel-heroes.json');
  const gallery = join(DATA_ROOT, 'universe', 'star-gallery.json');
  validateFile(heroes, validatePanelHeroes);
  validateFile(gallery, validateStarGallery);
  const provPaths = new Set(
    (
      readJson(join(DATA_ROOT, 'image-provenance.json')) as { entries: { path: string }[] }
    ).entries.map((e) => e.path),
  );
  const need = (where: string, served: string, credited: string) => {
    const problems: string[] = [];
    if (!existsSync(join('static', served))) problems.push(`${served} is not on disk`);
    if (!provPaths.has(credited)) problems.push(`no provenance row for ${credited}`);
    if (problems.length) {
      failed++;
      console.error(`\n  ✗ ${where}`);
      for (const pr of problems) console.error(`      ${pr}`);
    }
  };
  if (existsSync(heroes)) {
    const doc = readJson(heroes) as {
      heroes: Record<string, { photoKey?: string; src?: string }>;
    };
    const keys = new Set(
      (readJson(join(DATA_ROOT, 'deep-sky.json')) as { key: string }[]).map((i) => i.key),
    );
    for (const [k, h] of Object.entries(doc.heroes)) {
      if (h.photoKey) {
        if (!keys.has(h.photoKey)) {
          failed++;
          console.error(
            `\n  ✗ universe/panel-heroes.json ${k}: ${h.photoKey} is not a deep-sky.json key`,
          );
          continue;
        }
        need(
          `universe/panel-heroes.json ${k}`,
          `images/deep-sky/${h.photoKey}.thumb.jpg`,
          `/images/deep-sky/${h.photoKey}.jpg`,
        );
      } else if (h.src) need(`universe/panel-heroes.json ${k}`, h.src.slice(1), h.src);
    }
  }
  if (existsSync(gallery)) {
    const doc = readJson(gallery) as { stars: Record<string, { src: string }[]> };
    const ids = new Set(
      (
        readJson(join(DATA_ROOT, 'universe', 'named-stars.json')) as { stars: { id: string }[] }
      ).stars.map((s) => s.id),
    );
    for (const [id, imgs] of Object.entries(doc.stars)) {
      if (!ids.has(id)) {
        failed++;
        console.error(`\n  ✗ universe/star-gallery.json: ${id} is not a named star`);
      }
      for (const im of imgs) need(`universe/star-gallery.json ${id}`, im.src.slice(1), im.src);
    }
  }
}
validateFile(join(DATA_ROOT, 'explore-orbiters.json'), validateExploreOrbiters);
validateFile(join(DATA_ROOT, 'station-tles.json'), validateStationTles);
validateFile(join(DATA_ROOT, 'lab-illustrations.json'), validateLabIllustrations);
validateFile(
  join(DATA_ROOT, 'lab-illustration-provenance.json'),
  validateLabIllustrationProvenance,
);
validateFile(join(DATA_ROOT, 'original-work.json'), validateOriginalWork);
validateFile(join(DATA_ROOT, 'site-illustrations.json'), validateSiteIllustrations);
// Every illustrated site map must ship its base file, its ladder entry, the rungs the
// ladder names and a caption message (the alt is a schema-required field + a locale overlay).
{
  const p = join(DATA_ROOT, 'site-illustrations.json');
  if (existsSync(p)) {
    const rows = (
      readJson(p) as { illustrations: { siteId: string; body: string; file: string }[] }
    ).illustrations;
    const ladder = readJson(join(DATA_ROOT, 'image-ladder.json')) as Record<string, number[]>;
    const en = readJson('messages/en-US.json') as Record<string, string>;
    for (const r of rows) {
      const stem = '/' + r.file.replace(/\.webp$/, '');
      const widths = ladder[stem] ?? [];
      const need = [
        r.file,
        ...widths.slice(0, -1).map((w) => r.file.replace(/\.webp$/, `-${w}.webp`)),
      ];
      const missing = need.filter((f) => !existsSync(join('static', f)));
      const keys = [`site_illustration_caption_${r.body}`];
      const noMsg = keys.filter((k) => !en[k]);
      if (!widths.length || missing.length || noMsg.length) {
        failed++;
        console.error(
          `\n  ✗ site-illustrations.json: ${r.siteId}: ` +
            [
              widths.length ? '' : `no ladder entry for ${stem}`,
              missing.length ? `missing ${missing.join(', ')}` : '',
              noMsg.length ? `missing messages ${noMsg.join(', ')}` : '',
            ]
              .filter(Boolean)
              .join('; '),
        );
      } else passed++;
    }
  }
}
validateFile(join(DATA_ROOT, 'agency-archives.json'), validateAgencyArchives);
validateFile(join(DATA_ROOT, 'source-fetch-provenance.json'), validateSourceFetchProvenance);
validateFile(join(DATA_ROOT, 'cislunar-phase-science-map.json'), validateCislunarPhaseScienceMap);
// Rover traverses: <rover>.json polylines, <rover>.route-patches.json imagery patches.
for (const dir of ['mars-traverses', 'moon-traverses']) {
  for (const file of listJson(join(DATA_ROOT, dir))) {
    validateFile(
      file,
      file.endsWith('.route-patches.json')
        ? validateTraverseRoutePatches
        : file.endsWith('.route-photos.json')
          ? validateTraverseRoutePhotos
          : validateTraverse,
    );
  }
}
// Apollo ring photos: site → annotation id → served image + card thumb, all on disk.
{
  const annPath = join(DATA_ROOT, 'moon-annotation-photos.json');
  validateFile(annPath, validateMoonAnnotationPhotos);
  if (existsSync(annPath)) {
    const sites = readJson(annPath) as Record<
      string,
      Record<string, { image: string; thumb: string }>
    >;
    for (const [site, rings] of Object.entries(sites)) {
      for (const [ring, p] of Object.entries(rings)) {
        for (const rel of [p.image, p.thumb]) {
          if (existsSync(join(DATA_ROOT, '..', rel))) {
            passed++;
          } else {
            failed++;
            console.error('\n  ✗ moon-annotation-photos.json');
            console.error(`      ${site}/${ring}: file missing on disk: ${rel}`);
          }
        }
      }
    }
  }
}
// launches-historic/<decade>.json share the launches.json manifest shape.
for (const file of listJson(join(DATA_ROOT, 'launches-historic'))) {
  validateFile(file, validateLaunches);
}
// site-stories/<site>.json (null = deliberate stub) + the id index.
for (const file of listJson(join(DATA_ROOT, 'site-stories'))) {
  validateFile(file, file.endsWith('/index.json') ? validateSiteStoriesIndex : validateSiteStory);
}

// Scenario base records
for (const file of listJson(join(DATA_ROOT, 'scenarios'))) {
  validateFile(file, validateScenario);
}

// /science encyclopedia (PRD-008 / ADR-034) — base sections under
// science/[tab]/[id].json. Skip _index.json files which have a
// different shape.
const SCIENCE_TABS_DIR = join(DATA_ROOT, 'science');
if (existsSync(SCIENCE_TABS_DIR)) {
  for (const tab of readdirSync(SCIENCE_TABS_DIR)) {
    const tabDir = join(SCIENCE_TABS_DIR, tab);
    if (!statSync(tabDir).isDirectory()) continue;
    for (const file of listJson(tabDir)) {
      if (file.endsWith('_index.json')) continue;
      validateFile(file, validateScienceSection);
    }
  }
}

// ────────────────────────────────────────────────────────────────────
// Science editorial review-freshness gate (soft). Each science section
// MAY carry `reviewed_at` + `review_hash` (stamped by
// scripts/stamp-science-review.ts after the section passes the
// science-reviewer). validate-data recomputes the en-US editorial hash
// and warns when a STAMPED section's content has drifted since review —
// the exact drift the 2026-07-14 fact-check sweep had to catch by hand.
// Unstamped sections are counted in one quiet info line, so the gate is
// silent until adoption rather than screaming on every build. The rule
// lives outside ajv because it compares base metadata to overlay prose.
// ────────────────────────────────────────────────────────────────────
if (existsSync(SCIENCE_TABS_DIR)) {
  let stampedFresh = 0;
  let unstamped = 0;
  const drifted: string[] = [];
  const missingOverlay: string[] = [];
  for (const tab of readdirSync(SCIENCE_TABS_DIR)) {
    const tabDir = join(SCIENCE_TABS_DIR, tab);
    if (!statSync(tabDir).isDirectory()) continue;
    for (const file of listJson(tabDir)) {
      if (file.endsWith('_index.json')) continue;
      let base: { id?: string; reviewed_at?: string; review_hash?: string };
      try {
        base = readJson(file) as typeof base;
      } catch {
        continue; // schema pass already reported the parse error
      }
      const id = base.id ?? file;
      if (!base.review_hash) {
        unstamped += 1;
        continue;
      }
      const overlayPath = join(I18N_SRC, 'en-US', 'science', tab, `${id}.json`);
      if (!existsSync(overlayPath)) {
        missingOverlay.push(id);
        continue;
      }
      const overlay = readJson(overlayPath) as Parameters<typeof scienceReviewHash>[0];
      if (scienceReviewHash(overlay) === base.review_hash) {
        stampedFresh += 1;
      } else {
        drifted.push(id);
      }
    }
  }
  if (drifted.length > 0) {
    console.warn(
      `  ⚠ ${drifted.length} science section(s) changed since last review — ` +
        `re-review + re-stamp (\`npm run stamp-science-review -- <id>\`): ${drifted.join(', ')}`,
    );
  }
  if (missingOverlay.length > 0) {
    console.warn(
      `  ⚠ ${missingOverlay.length} stamped section(s) with no en-US overlay: ${missingOverlay.join(', ')}`,
    );
  }
  if (drifted.length === 0 && missingOverlay.length === 0) {
    console.log(
      `  ✓ science review-freshness: ${stampedFresh} stamped section(s) current` +
        (unstamped > 0 ? ` (${unstamped} not yet review-stamped)` : ''),
    );
  }
}

// Pre-computed porkchop grids (v0.1.6 / ADR-026). Generated by
// scripts/precompute-porkchops.ts; consumed by /plan via getPorkchopGrid.
for (const file of listJson(join(DATA_ROOT, 'porkchop'))) {
  validateFile(file, validatePorkchop);
}

// PRD-012 v0.2 — Spaceflight Fleet index + per-entry detail files.
// Index lives at static/data/fleet/index.json; per-entry files under
// static/data/fleet/{category}/{id}.json. Categories follow the
// fleet-entry schema's enum (launcher / crewed-spacecraft / etc).
const FLEET_DIR = join(DATA_ROOT, 'fleet');
const FLEET_INDEX_PATH = join(FLEET_DIR, 'index.json');
validateFile(FLEET_INDEX_PATH, validateFleetIndex);

const FLEET_CATEGORIES = [
  'launcher',
  'crewed-spacecraft',
  'cargo-spacecraft',
  'station',
  'rover',
  'lander',
  'orbiter',
  'observatory',
  'space-suit',
  'constellation',
  'launch-site',
  'engine',
];

type FleetLinkedSite = { type: 'moon' | 'mars' | 'earth-object'; site_id: string };
const fleetEntries: Array<{
  id: string;
  category: string;
  linked_missions?: string[];
  linked_sites?: FleetLinkedSite[];
}> = [];
for (const category of FLEET_CATEGORIES) {
  for (const file of listJson(join(FLEET_DIR, category))) {
    validateFile(file, validateFleetEntry);
    try {
      const entry = readJson(file) as {
        id: string;
        category: string;
        linked_missions?: string[];
        linked_sites?: FleetLinkedSite[];
      };
      fleetEntries.push(entry);
    } catch {
      // schema validation already reported the parse error
    }
  }
}

// Fleet integrity: index records and per-entry files must match 1:1 by id.
if (existsSync(FLEET_INDEX_PATH)) {
  try {
    const indexRecords = readJson(FLEET_INDEX_PATH) as Array<{ id: string; category: string }>;
    const indexIds = new Set(indexRecords.map((r) => r.id));
    const entryIds = new Set(fleetEntries.map((e) => e.id));
    const missingDetail = [...indexIds].filter((id) => !entryIds.has(id));
    const orphanDetail = [...entryIds].filter((id) => !indexIds.has(id));
    if (missingDetail.length > 0) {
      console.error(
        `\n  ✗ fleet/index.json: ${missingDetail.length} index entries lack a detail file`,
      );
      console.error(`      missing: ${missingDetail.join(', ')}`);
      failed += 1;
    }
    if (orphanDetail.length > 0) {
      console.error(`\n  ✗ fleet detail files: ${orphanDetail.length} entries not in index.json`);
      console.error(`      orphans: ${orphanDetail.join(', ')}`);
      failed += 1;
    }
    // Category mismatch: index says "launcher" but file lives under "rover/".
    const indexById = new Map(indexRecords.map((r) => [r.id, r.category]));
    for (const entry of fleetEntries) {
      const idxCat = indexById.get(entry.id);
      if (idxCat && idxCat !== entry.category) {
        console.error(`\n  ✗ fleet/${entry.category}/${entry.id}.json: category mismatch`);
        console.error(`      index says "${idxCat}", entry says "${entry.category}"`);
        failed += 1;
      }
    }
  } catch {
    // index parse error already reported by validateFile above
  }
}

// 1. Mission index
validateFile(join(DATA_ROOT, 'missions/index.json'), validateMissionIndex);

// 2. Mission base files (per destination)
const missionDataDirs = listMissionDataDirs();
const missionIds = new Set<string>();
const missionFleetRefs = new Map<string, FleetRef[]>();
const missionFileFacts = new Map<string, { file: string; status?: string; year?: number }>();
for (const dest of missionDataDirs) {
  for (const file of listJson(join(DATA_ROOT, 'missions', dest))) {
    validateFile(file, validateMission);
    checkCislunarWaypoints(file);
    checkInterplanetaryWaypoints(file);
    try {
      const mission = readJson(file) as {
        id: string;
        status?: string;
        year?: number;
        fleet_refs?: FleetRef[];
      };
      missionIds.add(mission.id);
      missionFileFacts.set(mission.id, { file, status: mission.status, year: mission.year });
      if (mission.fleet_refs && mission.fleet_refs.length > 0) {
        missionFleetRefs.set(mission.id, mission.fleet_refs);
      }
    } catch {
      // schema validation already reported the parse error
    }
  }
}

// Mission index ↔ mission file: the catalogue cards read status and year from
// index.json, the mission panel from the mission file. They drifted unseen
// (akatsuki ACTIVE vs FLOWN, blue-moon-mk1 2025 vs 2027), so they must agree.
try {
  const index = readJson(join(DATA_ROOT, 'missions/index.json')) as Array<{
    id: string;
    status?: string;
    year?: number;
  }>;
  for (const entry of index) {
    const facts = missionFileFacts.get(entry.id);
    if (!facts) continue; // a missing mission file is reported by its own check
    const diffs: string[] = [];
    if (facts.status !== undefined && entry.status !== facts.status)
      diffs.push(`status ${entry.status} in index.json, ${facts.status} in the mission file`);
    if (facts.year !== undefined && entry.year !== facts.year)
      diffs.push(`year ${entry.year} in index.json, ${facts.year} in the mission file`);
    if (diffs.length) {
      failed++;
      console.error(`\n  ✗ missions/index.json — ${entry.id}`);
      for (const d of diffs) console.error(`      ${d} (${facts.file})`);
    }
  }
} catch {
  // index parse error already reported by validateFile above
}

// PRD-012 v0.2 / RFC-016 v0.2 OQ-2 — fleet ↔ missions BIDIRECTIONAL
// cross-reference integrity (pure detector in `validate-data-helpers.ts`,
// console templating below). Four checks:
//
//   1. Every fleet_entry.linked_missions[*] resolves to a real mission.
//   2. Every mission.fleet_refs[*].id resolves to a real fleet entry.
//   3. SYMMETRY: if mission M references fleet F via fleet_refs, then
//      F's linked_missions MUST include M.
//   4. The converse: if F lists M, M's fleet_refs references F.
const missionDrift = findBidirectionalFleetMissionDrift({
  missionIds,
  missionFleetRefs,
  fleetEntries,
});
// Aggregate Check-1 errors per fleet entry so the existing
// "X unresolved IDs · dangling: a, b, c" message shape is preserved.
const linkedMissionFailsByFleetId = new Map<string, { category: string; missing: string[] }>();
for (const err of missionDrift) {
  if (err.kind === 'fleet-linked-mission-unresolved') {
    const existing = linkedMissionFailsByFleetId.get(err.fleet_id);
    if (existing) {
      existing.missing.push(err.missing_mission_id);
    } else {
      linkedMissionFailsByFleetId.set(err.fleet_id, {
        category: err.fleet_category,
        missing: [err.missing_mission_id],
      });
    }
  }
}
for (const [fleetId, { category, missing }] of linkedMissionFailsByFleetId) {
  console.error(
    `\n  ✗ fleet/${category}/${fleetId}.json: linked_missions has ${missing.length} unresolved IDs`,
  );
  console.error(`      dangling: ${missing.join(', ')}`);
  failed += 1;
}
for (const err of missionDrift) {
  if (err.kind === 'mission-fleet-ref-unresolved') {
    console.error(
      `\n  ✗ mission ${err.mission_id}: fleet_refs id "${err.fleet_id}" (role ${err.role}) does not resolve to fleet/index.json`,
    );
    failed += 1;
  } else if (err.kind === 'bidirectional-drift-mission') {
    console.error(
      `\n  ✗ bidirectional drift: mission ${err.mission_id} references fleet ${err.fleet_id} (${err.role}), but ${err.fleet_id}.linked_missions does not include ${err.mission_id}`,
    );
    console.error(
      `      fix: re-run \`npx tsx scripts/migrate-fleet-linked-missions.ts\` to derive linked_missions from fleet_refs`,
    );
    failed += 1;
  } else if (err.kind === 'bidirectional-drift-fleet') {
    console.error(
      `\n  ✗ bidirectional drift: fleet/${err.fleet_category}/${err.fleet_id}.json lists mission ${err.mission_id}, but ${err.mission_id}.fleet_refs does not reference ${err.fleet_id}`,
    );
    console.error(
      `      fix: add the ref to the mission's fleet_refs (linked_missions is derived from them)`,
    );
    failed += 1;
  }
}

// PRD-012 v0.2 / RFC-016 v0.2 OQ-16 — fleet ↔ surface markers / orbital
// objects BIDIRECTIONAL cross-reference integrity (Phase K). Pure detector
// in `validate-data-helpers.ts`; this block loads the data + formats the
// console output.
type SiteSource = { type: SiteType; path: string };
const SITE_SOURCES: SiteSource[] = [
  { type: 'moon', path: join(DATA_ROOT, 'moon-sites.json') },
  { type: 'mars', path: join(DATA_ROOT, 'mars-sites.json') },
  { type: 'earth-object', path: join(DATA_ROOT, 'earth-objects.json') },
];

const siteFleetRefs = new Map<string, Array<{ type: SiteType; refs: FleetRef[] }>>();
const siteIdsByType = new Map<SiteType, Set<string>>();
for (const src of SITE_SOURCES) {
  if (!existsSync(src.path)) continue;
  const records = readJson(src.path) as Array<{ id: string; fleet_refs?: FleetRef[] }>;
  const ids = new Set<string>();
  for (const rec of records) {
    ids.add(rec.id);
    if (!rec.fleet_refs || rec.fleet_refs.length === 0) continue;
    const existing = siteFleetRefs.get(rec.id) ?? [];
    existing.push({ type: src.type, refs: rec.fleet_refs });
    siteFleetRefs.set(rec.id, existing);
  }
  siteIdsByType.set(src.type, ids);
}

const siteDrift = findBidirectionalFleetSiteDrift({
  siteIdsByType,
  siteFleetRefs,
  fleetEntries,
});
for (const err of siteDrift) {
  if (err.kind === 'fleet-linked-site-unresolved') {
    console.error(
      `\n  ✗ fleet/${err.fleet_category}/${err.fleet_id}.json: linked_sites entry ${err.site_type}::${err.site_id} does not resolve`,
    );
    failed += 1;
  } else if (err.kind === 'site-fleet-ref-unresolved') {
    console.error(
      `\n  ✗ ${err.site_type} site ${err.site_id}: fleet_refs id "${err.fleet_id}" (role ${err.role}) does not resolve to fleet/index.json`,
    );
    failed += 1;
  } else if (err.kind === 'bidirectional-drift-site') {
    console.error(
      `\n  ✗ bidirectional drift: ${err.site_type} site ${err.site_id} references fleet ${err.fleet_id} (${err.role}), but ${err.fleet_id}.linked_sites does not include {type:"${err.site_type}", site_id:"${err.site_id}"}`,
    );
    console.error(
      `      fix: re-run \`npx tsx scripts/migrate-fleet-linked-sites.ts\` to derive linked_sites from fleet_refs`,
    );
    failed += 1;
  }
}

// PRD-027 — museums. Every holding points at a real fleet entry or
// /science/history page, appears once per museum, and every locale that
// has an overlay for a museum carries a line for each of its holdings
// (en-US must exist for every museum).
{
  const museumsPath = join(DATA_ROOT, 'museums.json');
  if (existsSync(museumsPath)) {
    const museums = readJson(museumsPath) as Array<{
      id: string;
      holds: Array<{ ref: string }>;
    }>;
    const fleetIds = new Set(
      (readJson(FLEET_INDEX_PATH) as Array<{ id: string }>).map((f) => f.id),
    );
    const seenMuseums = new Set<string>();
    const problems: string[] = [];
    for (const mu of museums) {
      if (seenMuseums.has(mu.id)) problems.push(`duplicate museum id '${mu.id}'`);
      seenMuseums.add(mu.id);
      const refs = new Set<string>();
      for (const h of mu.holds) {
        if (refs.has(h.ref)) problems.push(`${mu.id}: holding '${h.ref}' listed twice`);
        refs.add(h.ref);
        const resolves = h.ref.startsWith('/science/history/')
          ? existsSync(join(DATA_ROOT, `${h.ref.slice(1)}.json`))
          : fleetIds.has(h.ref);
        if (!resolves)
          problems.push(`${mu.id}: holding '${h.ref}' is not a fleet entry or history page`);
      }
      for (const locale of existsSync(I18N_SRC) ? readdirSync(I18N_SRC) : []) {
        const ov = join(I18N_SRC, locale, 'museums', `${mu.id}.json`);
        if (!existsSync(ov)) {
          if (locale === 'en-US')
            problems.push(
              `${mu.id}: missing en-US overlay at i18n-src/en-US/museums/${mu.id}.json`,
            );
          continue;
        }
        const items = (readJson(ov) as { items?: Record<string, string> }).items ?? {};
        for (const r of refs)
          if (!items[r]) problems.push(`${locale}/museums/${mu.id}.json: no item line for '${r}'`);
        for (const k of Object.keys(items))
          if (!refs.has(k))
            problems.push(`${locale}/museums/${mu.id}.json: item line '${k}' is not a holding`);
      }
    }
    if (problems.length > 0) {
      failed += problems.length;
      console.error('\n  ✗ museums.json (PRD-027)');
      for (const p of problems) console.error(`      ${p}`);
    } else {
      passed++;
    }
  }
}

// PRD-028 — observatories. Every science link resolves to an article, ids
// are unique, and every locale that has an overlay for an observatory has
// as many highlights as en-US and a film line exactly when the base lists
// films (en-US must exist for every observatory).
{
  const obsPath = join(DATA_ROOT, 'observatories.json');
  if (existsSync(obsPath)) {
    const list = readJson(obsPath) as Array<{ id: string; science: string[]; films?: string[] }>;
    const problems: string[] = [];
    const seen = new Set<string>();
    const enHighlights = new Map<string, number>();
    for (const o of list) {
      if (seen.has(o.id)) problems.push(`duplicate observatory id '${o.id}'`);
      seen.add(o.id);
      for (const p of o.science) {
        if (!existsSync(join(DATA_ROOT, `${p.slice(1)}.json`)))
          problems.push(`${o.id}: science link '${p}' is not an article`);
      }
      const en = join(I18N_SRC, 'en-US', 'observatories', `${o.id}.json`);
      if (!existsSync(en)) {
        problems.push(
          `${o.id}: missing en-US overlay at i18n-src/en-US/observatories/${o.id}.json`,
        );
        continue;
      }
      enHighlights.set(o.id, ((readJson(en) as { highlights?: string[] }).highlights ?? []).length);
      for (const locale of readdirSync(I18N_SRC)) {
        const ov = join(I18N_SRC, locale, 'observatories', `${o.id}.json`);
        if (!existsSync(ov)) continue;
        const t = readJson(ov) as { highlights?: string[]; film?: string };
        if ((t.highlights ?? []).length !== enHighlights.get(o.id))
          problems.push(
            `${locale}/observatories/${o.id}.json: ${(t.highlights ?? []).length} highlights, en-US has ${enHighlights.get(o.id)}`,
          );
        const wantsFilm = (o.films ?? []).length > 0;
        if (wantsFilm !== Boolean(t.film))
          problems.push(
            `${locale}/observatories/${o.id}.json: film line ${wantsFilm ? 'missing' : 'present but the base lists no film'}`,
          );
      }
    }
    if (problems.length > 0) {
      failed += problems.length;
      console.error('\n  ✗ observatories.json (PRD-028)');
      for (const p of problems) console.error(`      ${p}`);
    } else {
      passed++;
    }
  }
}

// 3. Locale overlays
const i18nDir = I18N_SRC;
if (existsSync(i18nDir)) {
  for (const locale of readdirSync(i18nDir)) {
    // Mission overlays
    for (const dest of missionDataDirs) {
      for (const file of listJson(join(i18nDir, locale, 'missions', dest))) {
        validateFile(file, validateMissionOverlay);
        // The overlay localizes the record's crew by position and its payload only where it has
        // one: a payload line the record dropped (people are crew) would come back translated.
        const basePath = join(DATA_ROOT, 'missions', dest, basename(file));
        if (!existsSync(basePath)) continue;
        const base = readJson(basePath) as { payload?: unknown; crew?: unknown[] };
        const ov = readJson(file) as { payload?: unknown; crew?: unknown[] };
        const bad: string[] = [];
        if (ov.payload !== undefined && base.payload === undefined)
          bad.push('payload in the overlay, none in the record');
        if (ov.crew !== undefined && ov.crew.length !== (base.crew?.length ?? 0))
          bad.push(`crew: ${ov.crew.length} names for ${base.crew?.length ?? 0} in the record`);
        if (base.crew && locale !== 'en-US' && ov.crew === undefined)
          bad.push('crew in the record, no localized names');
        if (bad.length) {
          failed += bad.length;
          console.error(`\n  ✗ ${file}`);
          for (const p of bad) console.error(`      ${p}`);
        }
      }
    }
    // Rocket overlays
    for (const file of listJson(join(i18nDir, locale, 'rockets'))) {
      validateFile(file, validateRocketOverlay);
    }
    // Earth-object overlays
    for (const file of listJson(join(i18nDir, locale, 'earth-objects'))) {
      validateFile(file, validateEarthObjectOverlay);
    }
    // Museum overlays (PRD-027)
    for (const file of listJson(join(i18nDir, locale, 'museums'))) {
      validateFile(file, validateMuseumOverlay);
    }
    // Observatory overlays (PRD-028)
    for (const file of listJson(join(i18nDir, locale, 'observatories'))) {
      validateFile(file, validateObservatoryOverlay);
    }
    // Moon-site + Mars-site overlays — both bodies share the surface-site overlay schema.
    for (const file of listJson(join(i18nDir, locale, 'moon-sites'))) {
      validateFile(file, validateSurfaceSiteOverlay);
    }
    for (const file of listJson(join(i18nDir, locale, 'mars-sites'))) {
      validateFile(file, validateSurfaceSiteOverlay);
    }
    // Planet overlays
    for (const file of listJson(join(i18nDir, locale, 'planets'))) {
      validateFile(file, validatePlanetOverlay);
    }
    // Sun overlay
    validateFile(join(i18nDir, locale, 'sun.json'), validateSunOverlay);
    // Scenario overlays
    for (const file of listJson(join(i18nDir, locale, 'scenarios'))) {
      validateFile(file, validateScenarioOverlay);
    }
    // ISS module overlays (PRD-010 / ADR-017)
    const issOvDir = join(i18nDir, locale, 'iss-modules');
    if (existsSync(issOvDir)) {
      for (const file of listJson(issOvDir)) {
        validateFile(file, validateIssModuleOverlay);
      }
    }
    // ISS visitor overlays (same overlay shape as modules)
    const issVisitorOvDir = join(i18nDir, locale, 'iss-visitors');
    if (existsSync(issVisitorOvDir)) {
      for (const file of listJson(issVisitorOvDir)) {
        validateFile(file, validateIssModuleOverlay);
      }
    }
    // Tiangong module overlays (PRD-011 / ADR-049)
    const tiangongOvDir = join(i18nDir, locale, 'tiangong-modules');
    if (existsSync(tiangongOvDir)) {
      for (const file of listJson(tiangongOvDir)) {
        validateFile(file, validateTiangongModuleOverlay);
      }
    }
    // Tiangong visitor overlays (same overlay shape as modules)
    const tiangongVisitorOvDir = join(i18nDir, locale, 'tiangong-visitors');
    if (existsSync(tiangongVisitorOvDir)) {
      for (const file of listJson(tiangongVisitorOvDir)) {
        validateFile(file, validateTiangongModuleOverlay);
      }
    }
    // Mir module and visitor overlays (the /mir page; same shape as Tiangong's)
    for (const sub of ['mir-modules', 'mir-visitors']) {
      const dir = join(i18nDir, locale, sub);
      if (existsSync(dir))
        for (const file of listJson(dir)) validateFile(file, validateMirModuleOverlay);
    }
    // Skylab module and visitor overlays (the /skylab page; the same shape)
    for (const sub of ['skylab-modules', 'skylab-visitors']) {
      const dir = join(i18nDir, locale, sub);
      if (existsSync(dir))
        for (const file of listJson(dir)) validateFile(file, validateSkylabModuleOverlay);
    }
    // Salyut 7 module and visitor overlays (the /salyut-7 page; the same shape)
    for (const sub of ['salyut-7-modules', 'salyut-7-visitors']) {
      const dir = join(i18nDir, locale, sub);
      if (existsSync(dir))
        for (const file of listJson(dir)) validateFile(file, validateSalyut7ModuleOverlay);
    }
    // Fleet overlays per locale (PRD-012 v0.2 Phase G). Nested by
    // category subdirectory matching static/data/fleet/{category}/{id}.json.
    const fleetOvDir = join(i18nDir, locale, 'fleet');
    if (existsSync(fleetOvDir)) {
      for (const cat of readdirSync(fleetOvDir)) {
        const catDir = join(fleetOvDir, cat);
        if (!statSync(catDir).isDirectory()) continue;
        for (const file of listJson(catDir)) {
          validateFile(file, validateFleetOverlay);
        }
      }
    }
    // /science overlays per locale (PRD-008 / ADR-017): nested by tab.
    // _intro.json holds the tab-level 101 lead-in and validates against a
    // separate schema; everything else in the tab dir is a section overlay.
    // _landing.json (at the top of /science/) is the editorial Space-101
    // narrative and validates against its own schema.
    const scienceOvDir = join(i18nDir, locale, 'science');
    if (existsSync(scienceOvDir)) {
      // Top-level loose files (currently just _landing.json).
      for (const file of listJson(scienceOvDir)) {
        if (file.endsWith('/_landing.json')) {
          validateFile(file, validateScienceLanding);
        }
      }
      for (const tab of readdirSync(scienceOvDir)) {
        const tabOvDir = join(scienceOvDir, tab);
        if (!statSync(tabOvDir).isDirectory()) continue;
        for (const file of listJson(tabOvDir)) {
          if (file.endsWith('/_intro.json')) {
            validateFile(file, validateScienceTabIntro);
          } else {
            validateFile(file, validateScienceSectionOverlay);
          }
        }
      }
    }
  }
}

console.log(`\n${passed} files passed, ${failed} failed.`);

// ──────────────────────────────────────────────────────────────────────
// ──────────────────────────────────────────────────────────────────────
// Collectible-card corpus parity (#547 / Pipeline 13).
//
// The committed JPEG corpus + its manifest must track the canonical-card
// target set: an orphaned manifest key means a published card whose entity
// lost (or changed) its canonical owner — a silently rotting share URL —
// and a canonical target without a JPEG means broken og:image unfurls for
// a newly added entity. Both are fixed by `npm run build-cards` (+ pruning
// a genuinely removed entity's JPEG by hand).
// ──────────────────────────────────────────────────────────────────────
let cardParityFailed = 0;
try {
  const cardManifestPath = join('static', 'images', 'cards', 'cards-manifest.json');
  if (existsSync(cardManifestPath)) {
    const targets = canonicalCardTargets() as Array<{ kind: string; id: string }>;
    const targetKeys = new Set(targets.map((t) => `${t.kind}/${t.id}`));
    const manifestKeys = Object.keys(
      (JSON.parse(readFileSync(cardManifestPath, 'utf8')) as { entries: Record<string, string> })
        .entries,
    );
    for (const key of manifestKeys) {
      if (!targetKeys.has(key)) {
        console.error(`  card corpus: orphaned entry '${key}' — no longer a canonical card target`);
        cardParityFailed++;
      }
    }
    for (const key of targetKeys) {
      if (!existsSync(join('static', 'images', 'cards', `${key}.jpg`))) {
        console.error(`  card corpus: missing JPEG for '${key}' — run npm run build-cards`);
        cardParityFailed++;
      }
    }
    // Disk orphans: a JPEG with no manifest entry is a removed entity's
    // card still being published — prune it alongside the data removal.
    for (const kindDir of readdirSync(join('static', 'images', 'cards'))) {
      const dirPath = join('static', 'images', 'cards', kindDir);
      if (!statSync(dirPath).isDirectory()) continue;
      for (const f of readdirSync(dirPath)) {
        if (!f.endsWith('.jpg')) continue;
        const key = `${kindDir}/${f.replace(/\.jpg$/, '')}`;
        if (!targetKeys.has(key)) {
          console.error(
            `  card corpus: disk-orphan JPEG '${key}' — prune it (entity removed or re-aliased)`,
          );
          cardParityFailed++;
        }
      }
    }
    // Alias stubs unfurl the canonical mission's JPEG — it must exist too.
    for (const a of aliasStubTargets() as Array<{ canonicalMission: string }>) {
      if (!existsSync(join('static', 'images', 'cards', 'mission', `${a.canonicalMission}.jpg`))) {
        console.error(`  card corpus: alias stub needs missing mission/${a.canonicalMission}.jpg`);
        cardParityFailed++;
      }
    }
    if (cardParityFailed === 0) {
      console.log(`  ✓ card corpus parity — ${manifestKeys.length} cards track the target set`);
    }
  }
} catch (err) {
  console.error(`  card corpus parity check error: ${(err as Error).message}`);
  cardParityFailed++;
}
if (cardParityFailed > 0) failed += cardParityFailed;

// Doc-system gating-sentence checks (Slice 6 / RFC-005 closure).
//
// PRDs must answer "Why this is a PRD"; RFCs must answer "Why this is
// an RFC"; ADRs must carry a "Status" field. These are scriptable
// versions of the doc-discipline rules — a PR that strips them fails
// CI here instead of in human review.
// ──────────────────────────────────────────────────────────────────────

let docFailed = 0;

// Files git is actually tracking under each docs subdir. Built once
// and cached so repeated calls don't fork `git ls-files` per check.
// Scoping to tracked files (issue #136) means untracked drafts a
// parallel agent left in your worktree don't block your push — the
// pre-push hook only refuses checked-in files that miss the gating
// sentence. Staged-but-uncommitted files are still tracked (they
// appear in `git ls-files`), so a contributor staging a non-conformant
// PRD still gets blocked.
let trackedDocFilesCache: Set<string> | null = null;
function trackedDocFiles(): Set<string> {
  if (trackedDocFilesCache) return trackedDocFilesCache;
  try {
    const out = execSync('git ls-files docs/prd docs/rfc docs/adr', {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    trackedDocFilesCache = new Set(
      out
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    );
  } catch {
    // Not in a git checkout (e.g. CI shallow clone failure) — fall
    // back to the filesystem walk so the check still catches gating-
    // sentence regressions. The untracked-drafts escape hatch is a
    // nice-to-have, gating-sentence enforcement is mandatory.
    trackedDocFilesCache = null;
  }
  return trackedDocFilesCache ?? new Set();
}

function checkDocsHaveText(
  globDir: string,
  mustInclude: string,
  label: string,
  options: { skipClosedDecided?: boolean; excludeFiles?: string[] } = {},
) {
  if (!existsSync(globDir)) return;
  const exclude = new Set(['index.md', ...(options.excludeFiles ?? [])]);
  const tracked = trackedDocFiles();
  // When git ls-files succeeded, scope to the intersection of (tracked
  // files) and (files on disk under globDir). When it failed (no git
  // metadata), fall back to the filesystem-only walk.
  const onDisk = readdirSync(globDir).filter((f) => f.endsWith('.md') && !exclude.has(f));
  const files = tracked.size > 0 ? onDisk.filter((f) => tracked.has(`${globDir}/${f}`)) : onDisk;
  for (const f of files) {
    const path = join(globDir, f);
    const content = readFileSync(path, 'utf8');
    // Some early RFCs predate the gating-sentence template and are
    // already Closed / Decided / Superseded — they shouldn't be
    // re-templated retroactively. Skip them when the option is set.
    if (options.skipClosedDecided && /Status\s*·\s*(Closed|Decided|Superseded)/i.test(content)) {
      continue;
    }
    if (!content.includes(mustInclude)) {
      console.error(`\n  ✗ ${path}\n      missing required ${label}: "${mustInclude}"`);
      docFailed++;
    }
  }
}

console.log('\nValidating doc-system gating sentences...');
checkDocsHaveText('docs/prd', 'Why this is a PRD', 'PRD gating sentence', {
  // PA.md is the Product Authority reference (mirrors TA.md), not a PRD.
  excludeFiles: ['PA.md'],
});
checkDocsHaveText('docs/rfc', 'Why this is an RFC', 'RFC gating sentence', {
  skipClosedDecided: true,
});
// ADRs must carry a `> Status ·` line at the top per the project's
// ADR template. TA.md isn't an ADR — it's the Technical Authority
// reference doc that lives in the same folder.
checkDocsHaveText('docs/adr', '> Status ·', 'ADR Status field', {
  excludeFiles: ['TA.md'],
});

if (docFailed > 0) {
  console.error(`\n${docFailed} doc-system check(s) failed.`);
}

// ─── Mission flight-data consistency (v0.1.10 / issue #31) ─────────
// For each mission with a populated `flight.cruise.tcm_count`, the
// number of `events[].type === 'tcm'` must match. Catches drift when
// one side is updated without the other.
let missionDriftFailed = 0;
// ADR-107: an event without a `source` is allowed only as it was migrated (the baseline, which
// only shrinks): an edited or new event needs one.
const sourceBaseline = JSON.parse(
  readFileSync('scripts/data/event-source-baseline.json', 'utf8'),
) as Record<string, Record<string, string>>;
const baselineUsed = new Set<string>();
console.log('\nValidating mission flight-data consistency (v0.1.10)...');
for (const dest of missionDataDirs) {
  const dir = join(DATA_ROOT, 'missions', dest);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(join(dir, file), 'utf8')) as {
      flight?: {
        cruise?: { tcm_count?: number };
        events?: Array<{ id: string; kind: string; met_days: number; source?: string }>;
      };
    };
    const events = m.flight?.events ?? [];
    const missionKey = `${dest}/${file.replace(/\.json$/, '')}`;
    for (const e of events) {
      if (e.source) continue;
      const want = sourceBaseline[missionKey]?.[e.id];
      if (want) baselineUsed.add(`${missionKey}|${e.id}`);
      if (want && want === eventHash(e)) continue;
      console.error(
        `  ✗ ${missionKey}: event ${e.id} has no source${want ? ' (changed since the migration baseline)' : ''}`,
      );
      missionDriftFailed++;
    }
    // Events run in flight order: /fly numbers them and finds NEXT by position. Equal METs keep
    // file order (compton-gro, hubble). Voyager 2's Neptune sat after Triton until 2026-12-15.
    for (let i = 1; i < events.length; i++) {
      if (events[i].met_days < events[i - 1].met_days) {
        console.error(
          `  ✗ ${dest}/${file}: events[${i}] met_days ${events[i].met_days} is before events[${i - 1}] ${events[i - 1].met_days}`,
        );
        missionDriftFailed++;
      }
    }
    // None at 0.0001 or 0.001 d: those were placeholders (9 s and 86 s after launch) standing in
    // for orbit insertions 5-10 minutes up (event audit, 2026-12-15).
    for (const e of events)
      if (e.met_days === 0.0001 || e.met_days === 0.001) {
        console.error(
          `  ✗ ${dest}/${file}: event ${e.id} met_days ${e.met_days} is a placeholder, not a sourced time`,
        );
        missionDriftFailed++;
      }
    // ADR-107: ids are unique; every event has English text in the en-US overlay, and no locale
    // keeps text for an id the list does not have (it would never be shown).
    const ids = new Set<string>();
    for (const e of events) {
      if (ids.has(e.id)) {
        console.error(`  ✗ ${dest}/${file}: event id ${e.id} is used twice`);
        missionDriftFailed++;
      }
      ids.add(e.id);
    }
    for (const loc of readdirSync('i18n-src')) {
      const overlayPath = join('i18n-src', loc, 'missions', dest, file);
      if (!existsSync(overlayPath)) continue;
      const text =
        (JSON.parse(readFileSync(overlayPath, 'utf8')) as { events?: Record<string, unknown> })
          .events ?? {};
      for (const id of Object.keys(text))
        if (!ids.has(id)) {
          console.error(
            `  ✗ ${overlayPath}: text for event ${id}, which ${dest}/${file} does not have`,
          );
          missionDriftFailed++;
        }
      if (loc === 'en-US')
        for (const id of ids)
          if (!(id in text)) {
            console.error(`  ✗ ${overlayPath}: no text for event ${id}`);
            missionDriftFailed++;
          }
      // The chip and the plan row fit an English label of 80 characters (the cap the base
      // record's label had before ADR-107); a translation may run longer.
      if (loc === 'en-US')
        for (const [id, t] of Object.entries(
          text as Record<string, { label?: string; title?: string }>,
        ))
          for (const k of ['label', 'title'] as const)
            if ((t[k]?.length ?? 0) > 80) {
              console.error(`  ✗ ${overlayPath}: event ${id} ${k} is over 80 characters`);
              missionDriftFailed++;
            }
    }
    const target = m.flight?.cruise?.tcm_count;
    if (target == null) continue;
    const actual = events.filter((e) => e.kind === 'tcm').length;
    if (actual !== target) {
      console.error(`  ✗ ${dest}/${file}: tcm_count=${target} but events.tcm.length=${actual}`);
      missionDriftFailed++;
    }
  }
}
for (const [mk, evs] of Object.entries(sourceBaseline))
  for (const id of Object.keys(evs))
    if (!baselineUsed.has(`${mk}|${id}`)) {
      console.error(
        `  ✗ scripts/data/event-source-baseline.json: ${mk} ${id} is stale (the event is gone or has a source); remove it`,
      );
      missionDriftFailed++;
    }
if (missionDriftFailed === 0) {
  console.log('  ✓ All flight-data tcm-counts consistent, events in MET order');
}

// ─── Mission trajectory-thumbnail coverage (#390) ─────────────────
// "Trajectory thumbnail should not be optional." Every mission has one: scripts/render-mission-thumbnails.ts draws /fly's own trajectory (heliocentric,
// cislunar, Earth orbit) and a labelled placeholder where there is no orbit data. Fail-closed,
// parity with the hero zero-gap + i18n gates. Fix: `npx tsx scripts/render-mission-thumbnails.ts`.
let missionThumbFailed = 0;
console.log('\nValidating mission trajectory-thumbnail coverage (#390)...');
for (const dest of missionDataDirs) {
  const dir = join(DATA_ROOT, 'missions', dest);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(join(dir, file), 'utf8')) as { id: string };
    const thumb = join('static/images/missions/thumbnails', `${m.id}.webp`);
    if (!existsSync(thumb)) {
      console.error(
        `  ✗ ${dest}/${file}: no trajectory thumbnail ` +
          `(images/missions/thumbnails/${m.id}.webp) — run scripts/render-mission-thumbnails.ts`,
      );
      missionThumbFailed++;
    }
  }
}
if (missionThumbFailed === 0) {
  console.log('  ✓ Every mission has a trajectory thumbnail');
}

// ──────────────────────────────────────────────────────────────────────
// ADR-046 Milestone C — image provenance integrity
//
// On top of the JSON-schema check, enforce three runtime invariants:
//   1. Every license_short is in scripts/license-allowlist.ts OR
//      covered by a waiver in static/data/license-waivers.json.
//   2. Every entry.path resolves to a real file under static/.
//   3. No duplicate entry.path values.
// Any failure exits non-zero so CI / pre-build hooks fail closed.
// ──────────────────────────────────────────────────────────────────────

let provenanceFailed = 0;

const PROVENANCE_PATH = join(DATA_ROOT, 'image-provenance.json');
if (existsSync(PROVENANCE_PATH)) {
  console.log('\nValidating image-provenance integrity (ADR-046 Milestone C)...');

  const waiversRaw: LicenseWaiver[] = existsSync(join(DATA_ROOT, 'license-waivers.json'))
    ? ((
        JSON.parse(readFileSync(join(DATA_ROOT, 'license-waivers.json'), 'utf8')) as {
          waivers?: LicenseWaiver[];
        }
      ).waivers ?? [])
    : [];
  const manifest = JSON.parse(readFileSync(PROVENANCE_PATH, 'utf8')) as {
    entries: ProvenanceRow[];
  };

  const provenanceFailures = findProvenanceFailures({
    entries: manifest.entries,
    waivers: waiversRaw,
    isAllowed: isAllowedLicense,
    existsOnDisk: existsSync,
  });
  let duplicates = 0;
  let licenseFails = 0;
  let missingFiles = 0;
  for (const f of provenanceFailures) {
    if (f.kind === 'duplicate-path') {
      duplicates++;
      console.error(`  ✗ duplicate manifest entry: ${f.path}`);
    } else if (f.kind === 'license-not-allowed') {
      licenseFails++;
      console.error(`  ✗ ${f.path}: license '${f.license_short}' not in allowlist and not waived`);
    } else if (f.kind === 'missing-file') {
      missingFiles++;
      console.error(`  ✗ ${f.path}: manifest entry references missing file ${f.on_disk_path}`);
    }
  }
  provenanceFailed = duplicates + licenseFails + missingFiles;
  if (provenanceFailed === 0) {
    console.log(
      `  ✓ ${manifest.entries.length} provenance entries — licenses allowed, files on disk, no duplicates`,
    );
  } else {
    console.error(
      `  ${provenanceFailed} provenance integrity failure(s) (${duplicates} duplicate, ${licenseFails} license, ${missingFiles} missing-file)`,
    );
  }
}

// ──────────────────────────────────────────────────────────────────────
// PRD-031 / RFC-033 S0 — video-provenance integrity (fail-closed sourcing).
//
// We LINK video, never host it — so there is no on-disk file to check.
// Instead the gate is: (1) every `channel` resolves in the video-channel
// allowlist (the video analog of the license allowlist), and (2) every id
// is unique. Schema shape is already checked by validateVideoProvenance.
// ──────────────────────────────────────────────────────────────────────

let videoProvenanceFailed: number;
const VIDEO_PROVENANCE_PATH = join(DATA_ROOT, 'video-provenance.json');
if (!existsSync(VIDEO_PROVENANCE_PATH)) {
  // Fail-closed: the manifest is committed + built; a missing one is a real
  // setup regression, not a skip (review M1).
  console.error(
    '\n  ✗ static/data/video-provenance.json is missing — run `npm run build-video-provenance`.',
  );
  videoProvenanceFailed = 1;
} else {
  console.log('\nValidating video-provenance integrity (PRD-031 / RFC-033 S0)...');
  type VideoRow = { id: string; channel: string; entity_id: string; entity_kind: string };
  const vManifest = JSON.parse(readFileSync(VIDEO_PROVENANCE_PATH, 'utf8')) as {
    entries: VideoRow[];
  };
  const seen = new Set<string>();
  const kindById = new Map<string, string>(); // entity_id → entity_kind (first seen)
  let badChannels = 0;
  let dupIds = 0;
  let kindCollisions = 0;
  for (const e of vManifest.entries) {
    if (!isAllowedChannel(e.channel)) {
      badChannels++;
      console.error(
        `  ✗ ${e.id}: channel '${e.channel}' not in the video-channel allowlist (scripts/video-channel-allowlist.ts)`,
      );
    }
    if (seen.has(e.id)) {
      dupIds++;
      console.error(`  ✗ duplicate video id: ${e.id}`);
    }
    seen.add(e.id);
    // review L1 — getVideosForEntity keys on entity_id alone, so the same
    // entity_id under two kinds would cross-leak clips. Forbid it.
    const priorKind = kindById.get(e.entity_id);
    if (priorKind && priorKind !== e.entity_kind) {
      kindCollisions++;
      console.error(
        `  ✗ entity_id '${e.entity_id}' used by both '${priorKind}' and '${e.entity_kind}' — ids must be unique across kinds`,
      );
    } else if (!priorKind) {
      kindById.set(e.entity_id, e.entity_kind);
    }
  }

  // review H1 (RFC-033 §3.1) — every entity `videos:[{id}]` ref must resolve
  // in the manifest. Walk the object-file families + the site array files.
  let danglingRefs = 0;
  const checkRef = (id: unknown, where: string) => {
    if (typeof id !== 'string') return;
    if (!seen.has(id)) {
      danglingRefs++;
      console.error(`  ✗ ${where}: videos[].id '${id}' does not resolve in the manifest`);
    }
  };
  for (const dir of ['missions', 'fleet']) {
    const root = join(DATA_ROOT, dir);
    if (!existsSync(root)) continue;
    for (const rel of readdirSync(root, { recursive: true })) {
      const rels = String(rel);
      if (!rels.endsWith('.json') || rels.includes('i18n')) continue;
      try {
        const j = JSON.parse(readFileSync(join(root, rels), 'utf8')) as {
          videos?: { id?: unknown }[];
        };
        if (Array.isArray(j.videos)) for (const v of j.videos) checkRef(v?.id, `${dir}/${rels}`);
      } catch {
        /* non-object / parse error — other gates catch shape */
      }
    }
  }
  for (const f of ['moon-sites.json', 'mars-sites.json', 'venus-sites.json']) {
    const p = join(DATA_ROOT, f);
    if (!existsSync(p)) continue;
    try {
      const arr = JSON.parse(readFileSync(p, 'utf8')) as {
        id?: string;
        videos?: { id?: unknown }[];
      }[];
      if (Array.isArray(arr))
        for (const s of arr)
          if (Array.isArray(s?.videos)) for (const v of s.videos) checkRef(v?.id, `${f}#${s.id}`);
    } catch {
      /* handled elsewhere */
    }
  }

  videoProvenanceFailed = badChannels + dupIds + kindCollisions + danglingRefs;
  if (videoProvenanceFailed === 0) {
    console.log(
      `  ✓ ${vManifest.entries.length} video entries — channels allowlisted, ids unique, entity refs resolve`,
    );
  } else {
    console.error(
      `  ${videoProvenanceFailed} video-provenance failure(s) (${badChannels} channel, ${dupIds} dup-id, ${kindCollisions} kind-collision, ${danglingRefs} dangling-ref)`,
    );
  }
}

// ──────────────────────────────────────────────────────────────────────
// ADR-046 Milestone D — text-sources + source-logos integrity
//
// Same fail-closed model as image-provenance:
//   1. Every text-sources license_short must be in the allowlist or
//      have a matching license-waivers row (or be Orrery-Original).
//   2. Every source-logos `id` must be unique.
// ──────────────────────────────────────────────────────────────────────

let credBomFailed = 0;
const TEXT_SOURCES_PATH = join(DATA_ROOT, 'text-sources.json');
if (existsSync(TEXT_SOURCES_PATH)) {
  console.log('\nValidating text-sources integrity (ADR-046 Milestone D)...');
  type TextRow = { id: string; license_short: string };
  const textSources = JSON.parse(readFileSync(TEXT_SOURCES_PATH, 'utf8')) as {
    entries: TextRow[];
  };
  const seenIds = new Set<string>();
  let dupes = 0;
  let licenseFails = 0;
  for (const e of textSources.entries) {
    if (seenIds.has(e.id)) {
      dupes++;
      console.error(`  ✗ duplicate text-source id: ${e.id}`);
    } else {
      seenIds.add(e.id);
    }
    if (!isAllowedLicense(e.license_short)) {
      licenseFails++;
      console.error(`  ✗ ${e.id}: license '${e.license_short}' not in allowlist`);
    }
  }
  credBomFailed += dupes + licenseFails;
  if (dupes + licenseFails === 0) {
    console.log(
      `  ✓ ${textSources.entries.length} text-source entries — licenses allowed, no duplicates`,
    );
  }
}

const SOURCE_LOGOS_PATH = join(DATA_ROOT, 'source-logos.json');
if (existsSync(SOURCE_LOGOS_PATH)) {
  console.log('\nValidating source-logos integrity (ADR-046 Milestone D)...');
  type LogoRow = { id: string };
  const data = JSON.parse(readFileSync(SOURCE_LOGOS_PATH, 'utf8')) as { sources: LogoRow[] };
  const seen = new Set<string>();
  let dupes = 0;
  for (const s of data.sources) {
    if (seen.has(s.id)) {
      dupes++;
      console.error(`  ✗ duplicate source-logo id: ${s.id}`);
    } else {
      seen.add(s.id);
    }
  }
  credBomFailed += dupes;
  if (dupes === 0) {
    console.log(`  ✓ ${data.sources.length} source-logo entries — ids unique`);
  }
}

// ──────────────────────────────────────────────────────────────────────
// ADR-051 Milestone L-B — outbound LEARN-link provenance integrity
//
// On top of the JSON-schema check, enforce four runtime invariants:
//   1. Every entry.source_id resolves in source-logos.json.
//   2. Every entry.url has been canonicalised — no surviving tracker
//      params (utm_*, fbclid, etc.) and no AMP suffix.
//   3. No duplicate (entity_id, url) pairs.
//   4. Every entry.language is BCP-47 (or '*' for multi-lingual).
// L-E adds (below): a soft freshness audit — every intro/core entry
// should have last_verified within FRESHNESS_DAYS, and the link-check
// report should exist. Reported as a warning, not a hard fail, so a
// stale CI doesn't break PR builds; the npm fetch chain re-runs the
// checker which refreshes the field.
// ──────────────────────────────────────────────────────────────────────

let linkProvenanceFailed = 0;
const LINK_PROVENANCE_PATH = join(DATA_ROOT, 'link-provenance.json');
if (existsSync(LINK_PROVENANCE_PATH)) {
  console.log('\nValidating link-provenance integrity (ADR-051 Milestone L-B)...');

  type LinkRow = {
    id: string;
    entity_id: string;
    url: string;
    source_id: string;
    language: string;
  };

  const SOURCE_LOGOS_PATH_LOCAL = join(DATA_ROOT, 'source-logos.json');
  const knownSources: Set<string> = (() => {
    if (!existsSync(SOURCE_LOGOS_PATH_LOCAL)) return new Set();
    const j = JSON.parse(readFileSync(SOURCE_LOGOS_PATH_LOCAL, 'utf8')) as {
      sources: { id: string }[];
    };
    return new Set(j.sources.map((s) => s.id));
  })();

  const manifest = JSON.parse(readFileSync(LINK_PROVENANCE_PATH, 'utf8')) as {
    entries: LinkRow[];
  };

  const seenKeys = new Set<string>();
  let unknownSources = 0;
  let trackerSurvivors = 0;
  let duplicates = 0;
  let badLanguages = 0;
  // BCP-47 tag pattern (loose): primary subtag 2-3 letters, optional region/variant.
  const bcp47 = /^([a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2}|[0-9]{3})?(-[A-Za-z0-9]{5,8})*|\*)$/;
  const tracker = /[?&](utm_[a-z]+|fbclid|gclid|mc_[ce]id|_ga)=/i;

  for (const e of manifest.entries) {
    const key = `${e.entity_id}__${e.url}`;
    if (seenKeys.has(key)) {
      duplicates++;
      console.error(`  ✗ duplicate (entity_id, url): ${key}`);
    } else {
      seenKeys.add(key);
    }
    if (!knownSources.has(e.source_id)) {
      unknownSources++;
      console.error(`  ✗ ${e.id}: source_id '${e.source_id}' not in source-logos.json`);
    }
    if (tracker.test(e.url) || /\/amp\/?($|\?)/i.test(e.url)) {
      trackerSurvivors++;
      console.error(`  ✗ ${e.id}: url '${e.url}' carries tracker params or /amp suffix`);
    }
    if (!bcp47.test(e.language)) {
      badLanguages++;
      console.error(`  ✗ ${e.id}: language '${e.language}' is not BCP-47 (or '*')`);
    }
  }
  linkProvenanceFailed = unknownSources + trackerSurvivors + duplicates + badLanguages;
  if (linkProvenanceFailed === 0) {
    console.log(
      `  ✓ ${manifest.entries.length} link-provenance entries — sources resolved, URLs canonical, no duplicates, languages BCP-47`,
    );
  } else {
    console.error(
      `  ${linkProvenanceFailed} link-provenance integrity failure(s) (${duplicates} dupes, ${unknownSources} unknown source, ${trackerSurvivors} tracker survivors, ${badLanguages} bad language)`,
    );
  }

  // ────────────────────────────────────────────────────────────────────
  // L-E freshness audit (soft) — every intro/core entry should have
  // last_verified within the policy window. Logged as a warning so a
  // stale `last-link-check.md` doesn't block PR builds; the CI nightly
  // job (`npm run fetch`) regenerates the field. The hard rule lives
  // outside ajv because it's a temporal property, not a schema one.
  // ────────────────────────────────────────────────────────────────────
  const FRESHNESS_DAYS = 180;
  const FRESHNESS_REPORT = join('docs/provenance', 'last-link-check.md');
  type LinkRowFresh = LinkRow & {
    tier: 'intro' | 'core' | 'deep';
    last_verified: string;
  };
  const fullManifest = manifest as { entries: LinkRowFresh[] };
  const cutoff = new Date(Date.now() - FRESHNESS_DAYS * 24 * 60 * 60 * 1000);
  const stale = fullManifest.entries.filter((e) => {
    if (e.tier === 'deep') return false;
    const t = new Date(e.last_verified);
    return Number.isFinite(t.getTime()) && t < cutoff;
  });
  if (stale.length > 0) {
    console.warn(
      `  ⚠ ${stale.length} intro/core entry/-ies with last_verified older than ${FRESHNESS_DAYS} days — run \`npm run check-learn-links -- --update\` (warning only).`,
    );
  } else {
    console.log(`  ✓ all intro/core entries verified within ${FRESHNESS_DAYS} days`);
  }
  if (!existsSync(FRESHNESS_REPORT)) {
    console.warn(
      `  ⚠ ${FRESHNESS_REPORT} missing — link checker has never run. Run \`npm run check-learn-links\` (warning only).`,
    );
  }
}

// ──────────────────────────────────────────────────────────────────────
// PRD-020 / RFC-023 — Launches manifest integrity (S1 gates)
//
// Schema validation already happens in the top reference-data block.
// These runtime gates layer on the constraints schema can't easily
// express:
//   1. Every launch entry's provenance_chain must contain ≥ 1 entry
//      with role ∈ { 'primary', 'fallback-primary' }. Catches the
//      future bug where a provider strips the role.
//   2. CC-BY compliance: every distinct `source` value referenced by
//      any entry must have a corresponding text-sources.json entry
//      keyed as `launches.source.<source-name>`. This is the McDowell-
//      citation ship-gate from PRD-020 M14.
//   3. Every non-null orrery_launcher_ref must resolve to a real
//      fleet launcher file (catches mapping bugs early).
//   4. Every launches-rocket-mapping target id must exist as a
//      fleet launcher file.
//   5. Curation file: every override launch_id is a syntactically
//      valid stable id (covered by schema); referenced ids that
//      don't yet exist in the manifest are a WARN, not a fail
//      (a curated upcoming launch can slip to historic between
//      fetches — RFC-023 §13).
// ──────────────────────────────────────────────────────────────────────

let launchesFailed = 0;
const LAUNCHES_PATH = join(DATA_ROOT, 'launches.json');
const LAUNCHES_CURATION_PATH = join(DATA_ROOT, 'launches-curation.json');
const LAUNCHES_ROCKET_MAPPING_PATH = join(DATA_ROOT, 'launches-rocket-mapping.json');
const TEXT_SOURCES_PATH_FOR_LAUNCHES = join(DATA_ROOT, 'text-sources.json');

function fleetLauncherExists(launcherId: string): boolean {
  // Most launcher fleet entries live in fleet/launcher/. Vehicles that
  // double as a crewed capsule (currently: Blue Origin's New Shepard,
  // where the booster + crew capsule are sold as one product) are
  // catalogued under crewed-spacecraft/. The validator accepts either
  // location so launches.json's `orrery_launcher_ref` can resolve
  // without forcing a duplicate fleet entry.
  return (
    existsSync(join(DATA_ROOT, 'fleet', 'launcher', `${launcherId}.json`)) ||
    existsSync(join(DATA_ROOT, 'fleet', 'crewed-spacecraft', `${launcherId}.json`))
  );
}

if (existsSync(LAUNCHES_PATH)) {
  console.log('\nValidating launches integrity (PRD-020 / RFC-023)...');

  const launches = readJson(LAUNCHES_PATH) as {
    entries: Record<string, LaunchEntryMinimal>;
  };
  const entries = Object.values(launches.entries);

  const knownTextSourceIds: Set<string> = existsSync(TEXT_SOURCES_PATH_FOR_LAUNCHES)
    ? new Set(
        (
          readJson(TEXT_SOURCES_PATH_FOR_LAUNCHES) as {
            entries: Array<{ id: string }>;
          }
        ).entries.map((e) => e.id),
      )
    : new Set();

  const failures = [
    ...findLaunchesMissingPrimaryProvenance(entries),
    ...findLaunchesMissingCitations(entries, knownTextSourceIds),
    ...findLaunchesOrphanLauncherRefs(entries, fleetLauncherExists),
  ];
  let missingPrimary = 0;
  let missingCitations = 0;
  let orphanLauncherRefs = 0;
  for (const f of failures) {
    if (f.kind === 'missing-primary-provenance') {
      missingPrimary++;
      console.error(
        `  ✗ launches[${f.launch_id}]: provenance_chain has no entry with role 'primary' or 'fallback-primary'`,
      );
    } else if (f.kind === 'missing-citation') {
      missingCitations++;
      console.error(
        `  ✗ launches: source '${f.source}' missing citation — text-sources.json needs entry id '${f.expected_text_source_id}'`,
      );
    } else if (f.kind === 'orphan-launcher-ref') {
      orphanLauncherRefs++;
      console.error(
        `  ✗ launches[${f.launch_id}]: orrery_launcher_ref '${f.orrery_launcher_ref}' does not resolve to a fleet launcher`,
      );
    }
  }

  launchesFailed = missingPrimary + missingCitations + orphanLauncherRefs;
  if (launchesFailed === 0) {
    console.log(
      `  ✓ ${entries.length} launch entries — primary provenance present, citations registered, launcher refs resolve`,
    );
  } else {
    console.error(
      `  ${launchesFailed} launches integrity failure(s) (${missingPrimary} missing primary, ${missingCitations} missing citation, ${orphanLauncherRefs} orphan launcher ref)`,
    );
  }
}

// Gate 4: rocket-mapping targets must exist as fleet launcher files.
if (existsSync(LAUNCHES_ROCKET_MAPPING_PATH)) {
  const mapping = readJson(LAUNCHES_ROCKET_MAPPING_PATH) as {
    families: Record<string, string>;
    config_exceptions?: Record<string, string>;
  };
  const orphanTargets = findLaunchesOrphanRocketMappingTargets(mapping, fleetLauncherExists);
  for (const f of orphanTargets) {
    if (f.kind === 'orphan-rocket-mapping-target') {
      console.error(
        `  ✗ launches-rocket-mapping.json[${f.mapping_key}] = '${f.launcher_id}' does not resolve to a fleet launcher`,
      );
    }
  }
  launchesFailed += orphanTargets.length;
  const targetCount =
    Object.keys(mapping.families).length + Object.keys(mapping.config_exceptions ?? {}).length;
  if (orphanTargets.length === 0 && targetCount > 0) {
    console.log(`  ✓ ${targetCount} rocket-mapping target(s) resolve to fleet launchers`);
  }
}

// Gate 5: curation overrides reference known launches (WARN only).
if (existsSync(LAUNCHES_CURATION_PATH) && existsSync(LAUNCHES_PATH)) {
  const curation = readJson(LAUNCHES_CURATION_PATH) as {
    featured: Array<{ launch_id: string }>;
    demoted: Array<{ launch_id: string }>;
    first_flight_configs?: Array<{ rocket_config_id: string }>;
  };
  const launches = readJson(LAUNCHES_PATH) as {
    entries: Record<string, { rocket_config_id?: string }>;
  };
  const knownLaunchIds = new Set(Object.keys(launches.entries));
  const knownConfigIds = new Set(Object.values(launches.entries).map((e) => e.rocket_config_id));
  for (const c of curation.first_flight_configs ?? []) {
    if (!knownConfigIds.has(c.rocket_config_id)) {
      console.warn(
        `  ⚠ launches-curation.json[first_flight_configs]: rocket_config_id '${c.rocket_config_id}' has no launch in the current manifest`,
      );
    }
  }
  for (const [list, name] of [
    [curation.featured, 'featured'],
    [curation.demoted, 'demoted'],
  ] as const) {
    for (const ov of list) {
      if (!knownLaunchIds.has(ov.launch_id)) {
        console.warn(
          `  ⚠ launches-curation.json[${name}]: launch_id '${ov.launch_id}' not in current manifest (override re-applies once launch reappears)`,
        );
      }
    }
  }
  // mission_refs (F9 / L56): the launch must be a historic entry (warn: a renamed source launch)
  // and the mission must exist (error: a typo would silently link nothing).
  const missionRefs =
    (curation as { mission_refs?: Array<{ launch_id: string; orrery_mission_ref: string }> })
      .mission_refs ?? [];
  if (missionRefs.length > 0) {
    const historicDir = join(DATA_ROOT, 'launches-historic');
    const historicIds = new Set<string>();
    for (const f of readdirSync(historicDir).filter((x) => x.endsWith('.json'))) {
      const j = readJson(join(historicDir, f)) as { entries?: Record<string, unknown> };
      for (const id of Object.keys(j.entries ?? {})) historicIds.add(id);
    }
    const missionIds = new Set(
      (readJson(join(DATA_ROOT, 'missions', 'index.json')) as Array<{ id: string }>).map(
        (m) => m.id,
      ),
    );
    for (const r of missionRefs) {
      if (!historicIds.has(r.launch_id)) {
        console.warn(
          `  ⚠ launches-curation.json[mission_refs]: launch_id '${r.launch_id}' not in launches-historic`,
        );
      }
      if (!missionIds.has(r.orrery_mission_ref)) {
        failed++;
        console.error(
          `\n  ✗ launches-curation.json[mission_refs]: orrery_mission_ref '${r.orrery_mission_ref}' is not a mission`,
        );
      }
    }
  }
}

// ──────────────────────────────────────────────────────────────────────
// Asset-size guard — fail any image under static/images/ that exceeds
// the workbox precache cap configured in vite.config.ts. Without this
// the build silently fails late, after lint + tests + most of vite's
// own work has already happened. Catching it here gives a clear error
// at the validate-data step.
//
// The cap below MUST stay in sync with `maximumFileSizeToCacheInBytes`
// in vite.config.ts. Bump both together when adding hi-res hero
// imagery that exceeds the current ceiling.
// ──────────────────────────────────────────────────────────────────────

const WORKBOX_CACHE_LIMIT_BYTES = 8 * 1024 * 1024;
// Soft warn band: images 5–8 MiB are heavy for mobile delivery (even when
// lazy-loaded on detail pages) and creep toward the hard cap. Warn (don't
// fail) so the worst offenders stay visible and can be re-encoded.
const IMAGE_WARN_BYTES = 5 * 1024 * 1024;
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);
const IMAGE_ROOT = 'static/images';

function* walkImages(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walkImages(full);
    } else if (entry.isFile()) {
      const lower = entry.name.toLowerCase();
      const ext = lower.slice(lower.lastIndexOf('.'));
      if (IMAGE_EXTS.has(ext)) yield full;
    }
  }
}

let assetSizeFailed = 0;
console.log('\nValidating image asset sizes (workbox precache cap)...');
const oversized: { path: string; bytes: number }[] = [];
const heavy: { path: string; bytes: number }[] = [];
for (const file of walkImages(IMAGE_ROOT)) {
  const sz = statSync(file).size;
  if (sz > WORKBOX_CACHE_LIMIT_BYTES) {
    oversized.push({ path: file, bytes: sz });
  } else if (sz > IMAGE_WARN_BYTES) {
    heavy.push({ path: file, bytes: sz });
  }
}
// Non-failing warn band — surface 5–8 MiB images without blocking the build.
if (heavy.length > 0) {
  heavy.sort((a, b) => b.bytes - a.bytes);
  console.warn(
    `  ⚠ ${heavy.length} image(s) in the 5–8 MiB warn band (heavy for mobile; consider re-encoding):`,
  );
  for (const { path, bytes } of heavy.slice(0, 10)) {
    console.warn(`      ${(bytes / 1024 / 1024).toFixed(2)} MB  ${path}`);
  }
  if (heavy.length > 10) console.warn(`      … and ${heavy.length - 10} more`);
}
if (oversized.length === 0) {
  console.log(`  ✓ all images under ${WORKBOX_CACHE_LIMIT_BYTES / 1024 / 1024} MiB cap`);
} else {
  assetSizeFailed = oversized.length;
  for (const { path, bytes } of oversized) {
    console.error(
      `  ✗ ${path}: ${(bytes / 1024 / 1024).toFixed(2)} MB exceeds ${WORKBOX_CACHE_LIMIT_BYTES / 1024 / 1024} MiB workbox cap`,
    );
  }
  console.error(
    `  ${assetSizeFailed} oversized image(s) — either resize OR bump maximumFileSizeToCacheInBytes in vite.config.ts (and this script) together`,
  );
}

// ──────────────────────────────────────────────────────────────────────
// Image mime/extension match (GH #251). Walks .jpg files only and
// confirms each starts with the JPEG SOI marker (ff d8 ff). Anthropic's
// vision API strict-checks declared mime; mismatched files (PNG bytes
// with .jpg extension etc.) silently break vision scoring. Browsers +
// sharp sniff and render anyway, so the mismatch is otherwise invisible.
// Repair: `npx tsx scripts/audit-image-mime.ts --repair`.
// ──────────────────────────────────────────────────────────────────────

let imageMimeFailed = 0;
console.log('\nValidating image mime/extension match (.jpg files start with JPEG SOI)...');
const mimeMismatched: string[] = [];
for (const file of walkImages(IMAGE_ROOT)) {
  const lower = file.toLowerCase();
  if (!(lower.endsWith('.jpg') || lower.endsWith('.jpeg'))) continue;
  const fd = openSync(file, 'r');
  try {
    const buf = Buffer.alloc(3);
    readSync(fd, buf, 0, 3, 0);
    if (!isJpegBytes(buf)) mimeMismatched.push(file);
  } finally {
    closeSync(fd);
  }
}
if (mimeMismatched.length === 0) {
  console.log(`  ✓ all .jpg files have valid JPEG magic bytes`);
} else {
  imageMimeFailed = mimeMismatched.length;
  for (const path of mimeMismatched) {
    console.error(`  ✗ ${path}: .jpg extension but non-JPEG bytes`);
  }
  console.error(
    `  ${imageMimeFailed} mime/extension mismatch(es) — fix: npx tsx scripts/audit-image-mime.ts --repair`,
  );
}

// Image Pipeline v2 — schema sanity for image-vision.json + image-curation.json
// (PRD-018 M8, RFC-022 §6). Lightweight structural checks; full JSON-Schema
// validation can be added later if drift becomes a problem.
let imagePipelineFailed = 0;
console.log('\nValidating image-pipeline v2 manifests (image-vision + image-curation)...');
{
  const visionPath = join(DATA_ROOT, 'image-vision.json');
  const curationPath = join(DATA_ROOT, 'image-curation.json');
  const problems: string[] = [];
  try {
    const raw = readFileSync(visionPath, 'utf-8');
    const m = JSON.parse(raw) as {
      version?: string;
      entries?: Record<string, { score: number; subject: string; category: string }>;
    };
    if (!m.version) problems.push('image-vision.json: missing top-level "version"');
    if (!m.entries || typeof m.entries !== 'object') {
      problems.push('image-vision.json: missing "entries" object');
    } else {
      let bad = 0;
      for (const [p, e] of Object.entries(m.entries)) {
        if (typeof e.score !== 'number' || e.score < 0 || e.score > 10) bad++;
        // Any leading `/` path is fine — corpus includes /images/, /textures/
        if (!p.startsWith('/')) bad++;
      }
      if (bad > 0) problems.push(`image-vision.json: ${bad} malformed entries`);
    }
  } catch (err) {
    problems.push(`image-vision.json: ${(err as Error).message}`);
  }
  try {
    const raw = readFileSync(curationPath, 'utf-8');
    const c = JSON.parse(raw) as {
      version?: string;
      entries?: Array<{ path: string; reason: string; flaggedAt: string }>;
    };
    if (!c.version) problems.push('image-curation.json: missing top-level "version"');
    if (!Array.isArray(c.entries)) {
      problems.push('image-curation.json: "entries" must be an array');
    } else {
      let bad = 0;
      for (const e of c.entries) {
        if (!e.path?.startsWith('/images/')) bad++;
        if (!e.reason || typeof e.reason !== 'string') bad++;
        if (!e.flaggedAt || isNaN(Date.parse(e.flaggedAt))) bad++;
      }
      if (bad > 0) problems.push(`image-curation.json: ${bad} malformed entries`);
    }
  } catch (err) {
    problems.push(`image-curation.json: ${(err as Error).message}`);
  }
  if (problems.length === 0) {
    console.log('  ✓ image-vision + image-curation manifests structurally valid');
  } else {
    for (const p of problems) console.log(`  ✗ ${p}`);
    imagePipelineFailed = problems.length;
  }
}

// ─────────────────────────────────────────────────────────────────────
// Surface-hotspot Tier-2 consumed-variant resolution (image-work, 2026-06-26).
//
// The /moon + /mars deep-zoom DETAIL + REGIONAL patches resolve their texture
// via image-vision's `variants['1x1']` (pickVariant 'thumbnail'), falling back
// to the raw source only when that variant is empty/absent. When a hotspot base
// image is RE-FETCHED without regenerating its variants, the manifest keeps
// pointing at a now-deleted `*.1x1.jpg` → the loader 404s → the patch renders an
// EMPTY placeholder tile at deepest zoom (hit 2026-06-26 on 6 re-pointed moon
// sites: change3/4, luna16/17/21/24). This guard mirrors the runtime resolve for
// every surface-hotspots.json Tier-2 source and fails if the consumed file is
// missing on disk — so a half-baked re-fetch can never reach origin.
//
// MANDATORY after any hotspot base re-fetch (fetch-moon-featured-images.ts,
// fetch-moon-kaguya-regional.ts, fetch-mars-*.ts, …):
//   node scripts/hotspots/regenerate-tier3-variants.mjs <changed base>.jpg ...
// See AGENTS.md §"Image pipeline — gotchas" + scripts/IMAGE-PIPELINE.md.
console.log('\nValidating surface-hotspot Tier-2 consumed variants resolve on disk...');
let surfaceHotspotVariantFailed = 0;
{
  const problems: string[] = [];
  try {
    const sidecar = JSON.parse(readFileSync(join(DATA_ROOT, 'surface-hotspots.json'), 'utf-8')) as {
      entries?: Record<string, Record<string, unknown>>;
    };
    const vision = JSON.parse(readFileSync(join(DATA_ROOT, 'image-vision.json'), 'utf-8')) as {
      entries?: Record<string, { variants?: Record<string, string> }>;
    };
    const visionEntries = vision.entries ?? {};
    // Mirror src/lib/image-vision.ts pickVariant(entry, 'thumbnail'): the 1x1
    // variant when truthy, else the raw source path (the `?? source` fallback).
    const resolveConsumed = (source: string): string => {
      const v = visionEntries[source]?.variants?.['1x1'];
      return v && v.length > 0 ? v : source;
    };
    const entries = sidecar.entries ?? {};
    problems.push(
      ...findHotspotAnnotationProblems(entries as Record<string, HotspotEntryForAnnotations>),
    );
    for (const [siteId, e] of Object.entries(entries)) {
      for (const field of ['hotspot_tier2_source', 'hotspot_tier2_regional_source'] as const) {
        const source = e[field];
        if (typeof source !== 'string' || !source.startsWith('/images/')) continue;
        const consumed = resolveConsumed(source);
        if (!existsSync(join('static', consumed.replace(/^\//, '')))) {
          problems.push(
            `surface-hotspots "${siteId}" ${field}: consumed variant ${consumed} missing on disk ` +
              `— re-run: node scripts/hotspots/regenerate-tier3-variants.mjs ${join('static', source.replace(/^\//, ''))}`,
          );
        }
      }
    }
  } catch (err) {
    problems.push(`surface-hotspot variant check error: ${(err as Error).message}`);
  }
  if (problems.length === 0) {
    console.log(
      '  ✓ every surface-hotspot Tier-2 source resolves on disk; annotations have ids, in-image offsets and sources',
    );
  } else {
    for (const p of problems) console.log(`  ✗ ${p}`);
    surfaceHotspotVariantFailed = problems.length;
  }
}

// ─────────────────────────────────────────────────────────────────────
// Round list thumbnails (L45, UXD-025). static/data/entity-thumbs.json says which 192 px WebP is
// each gallery entity's thumb (its blessed hero slot). It must be what scripts/build-entity-thumbs.ts
// writes from the files on disk, every listed file must exist, and an entity whose blessed slot has
// a 1x1 crop or a master must not be left without a thumb (a row would show the dot for a picture
// that exists). Entities with no image at all are listed in the manifest's `none` and are fine.
console.log('\nValidating the list-thumbnail manifest (entity-thumbs.json)...');
let entityThumbsFailed = 0;
{
  const problems: string[] = [];
  try {
    const { manifest, missing } = buildEntityThumbs();
    if (
      !existsSync(ENTITY_THUMBS_PATH) ||
      readFileSync(ENTITY_THUMBS_PATH, 'utf-8') !== serialize(manifest)
    ) {
      problems.push(
        `${ENTITY_THUMBS_PATH} is stale — re-run: npx tsx scripts/build-entity-thumbs.ts`,
      );
    }
    for (const s of Object.values(manifest.surfaces)) {
      for (const [id, slot] of Object.entries(s.slots)) {
        const rel = `${s.dir}${s.flat ? '' : `/${id}`}/${slot}.1x1.webp`;
        if (!existsSync(join('static/credit-thumbs/images', rel))) {
          problems.push(`entity-thumbs ${rel}: listed but not on disk`);
        }
      }
    }
    for (const [body, s] of Object.entries(manifest.sites)) {
      for (const [id, frag] of Object.entries(s.slots)) {
        if (!existsSync(join('static/credit-thumbs/images', `${frag}.1x1.webp`))) {
          problems.push(`entity-thumbs sites.${body}.${id} ${frag}: listed but not on disk`);
        }
      }
    }
    if (missing.need1x1.length > 0) {
      problems.push(
        `${missing.need1x1.length} blessed slot(s) have a master but no 1x1 crop — re-run: ` +
          `npx tsx scripts/hotspots/regenerate-tier3-variants.mjs --slots ${missing.need1x1.join(' ')}`,
      );
    }
    if (missing.needThumb.length > 0) {
      problems.push(
        `${missing.needThumb.length} blessed slot(s) have a 1x1 crop but no 192 px thumb ` +
          `(${missing.needThumb.slice(0, 3).join(', ')}${missing.needThumb.length > 3 ? ', …' : ''}) — re-run: ` +
          `npx tsx scripts/build-entity-thumbs.ts --missing /tmp/entity-thumbs-missing.json && ` +
          `node scripts/vision/build-credit-thumbs.mjs --paths /tmp/entity-thumbs-missing.json && ` +
          `npx tsx scripts/build-entity-thumbs.ts`,
      );
    }
  } catch (err) {
    problems.push(`entity-thumbs check error: ${(err as Error).message}`);
  }
  if (problems.length === 0) {
    console.log('  ✓ entity-thumbs.json is current, every thumb is on disk, none is left unbuilt');
  } else {
    for (const p of problems) console.log(`  ✗ ${p}`);
    entityThumbsFailed = problems.length;
  }
}

// ─────────────────────────────────────────────────────────────────────
// Science <-> Lab links. static/data/science/_lab-links.json (read by /science/[tab]/[section]) is
// generated from the Lab registry's citationKey / alsoScience by scripts/build-lab-science-links.ts;
// a stale file would show the wrong cards on a section page.
console.log('\nValidating the science <-> Lab link index (_lab-links.json)...');
let labLinksFailed = 0;
{
  try {
    const links = buildLabLinks();
    if (
      !existsSync(LAB_LINKS_PATH) ||
      readFileSync(LAB_LINKS_PATH, 'utf-8') !== serializeLabLinks(links)
    ) {
      console.log(`  ✗ ${LAB_LINKS_PATH} is stale — re-run: npm run build-lab-science-links`);
      labLinksFailed = 1;
    } else {
      console.log(`  ✓ _lab-links.json is current (${Object.keys(links).length} sections)`);
    }
    for (const locale of LAB_TITLE_LOCALES) {
      const path = labTitlesPath(locale);
      const want = JSON.stringify(buildLabTitles(links, locale), null, 2) + '\n';
      if (!existsSync(path) || readFileSync(path, 'utf-8') !== want) {
        console.log(`  ✗ ${path} is stale — re-run: npm run build-lab-science-links`);
        labLinksFailed = 1;
      }
    }
  } catch (err) {
    console.log(`  ✗ lab-links check error: ${(err as Error).message}`);
    labLinksFailed = 1;
  }
}

// ─────────────────────────────────────────────────────────────────────
// Overlay-completeness check (AGENTS.md non-negotiable, GH #83 follow-up).
//
// History: GH #83 added 11 constellation entries to earth-objects.json but
// missed the corresponding en-US overlay files. CI e2e caught the runtime
// 404s — preflight did NOT. This check closes that gap so a missing
// overlay fails validate-data (and therefore preflight + pre-push) BEFORE
// the push lands on origin.
//
// Other locales fall back to en-US per the existing i18n loader, so we
// only verify en-US presence here. Translation completeness is handled
// by the separate i18n pipeline.
console.log('\nValidating overlay-completeness (AGENTS.md non-negotiable)...');
let overlayFailed = 0;
{
  const I18N_EN = join(I18N_SRC, 'en-US');
  const problems: string[] = [];

  // (a) earth-objects.json (flat array, id field) → i18n/en-US/earth-objects/{id}.json
  try {
    const raw = readFileSync(join(DATA_ROOT, 'earth-objects.json'), 'utf-8');
    const items = JSON.parse(raw) as Array<{ id: string }>;
    for (const o of items) {
      const overlayPath = join(I18N_EN, 'earth-objects', `${o.id}.json`);
      if (!existsSync(overlayPath)) {
        problems.push(
          `earth-objects "${o.id}" missing en-US overlay at i18n/en-US/earth-objects/${o.id}.json`,
        );
      }
    }
  } catch (err) {
    problems.push(`earth-objects.json read error: ${(err as Error).message}`);
  }

  // (b) fleet/index.json (flat array, id+category) → i18n/en-US/fleet/{category}/{id}.json
  try {
    const raw = readFileSync(FLEET_INDEX_PATH, 'utf-8');
    const items = JSON.parse(raw) as Array<{
      id: string;
      category: string;
      name?: string;
      tagline?: string;
    }>;
    for (const f of items) {
      const overlayPath = join(I18N_EN, 'fleet', f.category, `${f.id}.json`);
      if (!existsSync(overlayPath)) {
        problems.push(
          `fleet "${f.id}" (${f.category}) missing en-US overlay at i18n/en-US/fleet/${f.category}/${f.id}.json`,
        );
        continue;
      }
      // en-US cards read name + tagline straight from the index (getFleetIndex skips the
      // overlay for en-US), so the index copy must equal the overlay or English cards go stale.
      const overlay = JSON.parse(readFileSync(overlayPath, 'utf-8')) as {
        name?: string;
        tagline?: string;
      };
      for (const key of ['name', 'tagline'] as const) {
        if (overlay[key] && overlay[key] !== f[key]) {
          problems.push(
            `fleet "${f.id}" (${f.category}): index.json ${key} differs from the en-US overlay — copy the overlay's ${key} into fleet/index.json`,
          );
        }
      }
    }
  } catch (err) {
    problems.push(`fleet/index.json read error: ${(err as Error).message}`);
  }

  // (c) moon-sites.json (flat array, id) → i18n/en-US/moon-sites/{id}.json
  try {
    const raw = readFileSync(join(DATA_ROOT, 'moon-sites.json'), 'utf-8');
    const items = JSON.parse(raw) as Array<{ id: string }>;
    for (const s of items) {
      const overlayPath = join(I18N_EN, 'moon-sites', `${s.id}.json`);
      if (!existsSync(overlayPath)) {
        problems.push(
          `moon-sites "${s.id}" missing en-US overlay at i18n/en-US/moon-sites/${s.id}.json`,
        );
      }
    }
  } catch (err) {
    problems.push(`moon-sites.json read error: ${(err as Error).message}`);
  }

  // (d) mars-sites.json (flat array, id) → i18n/en-US/mars-sites/{id}.json
  try {
    const raw = readFileSync(join(DATA_ROOT, 'mars-sites.json'), 'utf-8');
    const items = JSON.parse(raw) as Array<{ id: string }>;
    for (const s of items) {
      const overlayPath = join(I18N_EN, 'mars-sites', `${s.id}.json`);
      if (!existsSync(overlayPath)) {
        problems.push(
          `mars-sites "${s.id}" missing en-US overlay at i18n/en-US/mars-sites/${s.id}.json`,
        );
      }
    }
  } catch (err) {
    problems.push(`mars-sites.json read error: ${(err as Error).message}`);
  }

  // (e) science/{tab}/_index.json (object with `ids` array) → both the base
  // per-id file AND the i18n/en-US/science/{tab}/{id}.json overlay.
  const scienceDir = join(DATA_ROOT, 'science');
  if (existsSync(scienceDir)) {
    for (const tab of readdirSync(scienceDir)) {
      const indexFile = join(scienceDir, tab, '_index.json');
      if (!existsSync(indexFile)) continue;
      try {
        const raw = readFileSync(indexFile, 'utf-8');
        const index = JSON.parse(raw) as { ids?: string[] };
        for (const id of index.ids ?? []) {
          const baseFile = join(scienceDir, tab, `${id}.json`);
          if (!existsSync(baseFile)) {
            problems.push(`science/${tab} "${id}" missing base file at science/${tab}/${id}.json`);
          }
          const overlayFile = join(I18N_EN, 'science', tab, `${id}.json`);
          if (!existsSync(overlayFile)) {
            problems.push(
              `science/${tab} "${id}" missing en-US overlay at i18n/en-US/science/${tab}/${id}.json`,
            );
          }
        }
      } catch (err) {
        problems.push(`science/${tab}/_index.json read error: ${(err as Error).message}`);
      }
    }
  }

  // (f) fleet-galleries.json — every fleet/index.json id must have either
  // a fleet-galleries.json entry (count ≥1 + matching /01.jpg on disk) or
  // be explicitly opt-out via count 0. GH #83 follow-up: 15 constellation
  // fleet entries shipped without any gallery, causing fleet:40 + fleet:110
  // e2e 404s on /images/fleet-galleries/<id>/01.jpg.
  try {
    const fleetIndexRaw = readFileSync(FLEET_INDEX_PATH, 'utf-8');
    const fleetEntries = JSON.parse(fleetIndexRaw) as Array<{ id: string; category: string }>;
    const galleriesPath = join(DATA_ROOT, 'fleet-galleries.json');
    let galleries: Record<string, number> = {};
    try {
      galleries = JSON.parse(readFileSync(galleriesPath, 'utf-8')) as Record<string, number>;
    } catch {
      problems.push('fleet-galleries.json missing or unparseable');
    }
    for (const f of fleetEntries) {
      const count = galleries[f.id];
      if (count === undefined) {
        problems.push(
          `fleet "${f.id}" (${f.category}) missing gallery entry in fleet-galleries.json (set 0 to opt out, ≥1 to declare)`,
        );
        continue;
      }
      if (count >= 1) {
        // Display images ship as WebP only (RFC-030 / ADR-080).
        const heroPath = join(DATA_ROOT, '..', 'images', 'fleet-galleries', f.id, '01.webp');
        if (!existsSync(heroPath)) {
          problems.push(
            `fleet "${f.id}" declares count ${count} but /images/fleet-galleries/${f.id}/01.webp missing on disk`,
          );
        }
      }
    }
  } catch (err) {
    problems.push(`fleet-galleries cross-check error: ${(err as Error).message}`);
  }

  // (g) All-locale overlay completeness — i18n is CORE content, not a quality
  // step (parity with the hero-image zero-gap policy, 2026-07). Every en-US
  // overlay under i18n-src/ must have a non-empty sibling in all 13 locales.
  problems.push(...allLocaleOverlayGaps());

  if (problems.length === 0) {
    console.log('  ✓ every registry ID has its overlay in all 14 locales');
  } else {
    for (const p of problems) console.log(`  ✗ ${p}`);
    overlayFailed = problems.length;
  }
}

// ─── Audio asset cross-check (PRD-016 / RFC-019 §5.4 — S13 release gate) ────
// Every content/episodes/en-US/*.md script must have at least one matching
// audio-provenance entry; every audio-provenance entry must have a matching
// script + the .mp3/.vtt/.txt files on disk. This is the fail-closed gate
// that prevents the runtime AudioOverlay from advertising an episode whose
// audio is missing, or shipping an MP3 whose source script was deleted.
console.log('\nValidating audio asset cross-references (PRD-016 / RFC-019 §5.4)...');
let audioFailed = 0;
const AUDIO_PROVENANCE_PATH = join(DATA_ROOT, 'audio', 'audio-provenance.json');
const EPISODES_DIR = join('content', 'episodes', 'en-US');
if (existsSync(EPISODES_DIR) && existsSync(AUDIO_PROVENANCE_PATH)) {
  const audioProblems: string[] = [];
  let audioManifest: {
    entries: Array<{
      episode_id: string;
      locale: string;
      path_mp3: string;
      path_vtt: string;
      path_txt: string;
    }>;
  } | null = null;
  try {
    audioManifest = JSON.parse(readFileSync(AUDIO_PROVENANCE_PATH, 'utf-8'));
  } catch (err) {
    audioProblems.push(`audio-provenance.json parse error: ${(err as Error).message}`);
  }

  if (audioManifest) {
    // Build script id set from disk.
    const scriptIds = new Set<string>();
    for (const file of readdirSync(EPISODES_DIR)) {
      if (!file.endsWith('.md') || file.startsWith('.') || file === 'README.md') continue;
      scriptIds.add(file.replace(/\.md$/, ''));
    }

    // Build provenance id × locale → entries map.
    const provBy: Map<string, typeof audioManifest.entries> = new Map();
    for (const e of audioManifest.entries) {
      const key = `${e.episode_id}|${e.locale}`;
      const arr = provBy.get(key) ?? [];
      arr.push(e);
      provBy.set(key, arr);
    }

    // (a) every script has at least one en-US provenance entry
    for (const id of scriptIds) {
      const key = `${id}|en-US`;
      if (!provBy.has(key)) {
        audioProblems.push(
          `script "${id}.md" has no en-US audio-provenance entry — run \`npm run audio:generate -- --episode ${id}\``,
        );
      }
    }

    // (b) every provenance entry's .mp3/.vtt/.txt exists on disk
    for (const e of audioManifest.entries) {
      for (const p of [e.path_mp3, e.path_vtt, e.path_txt]) {
        // path_* fields are public URLs (/audio/…); map to static/audio/…
        const onDisk = join('static', p.replace(/^\//, ''));
        if (!existsSync(onDisk)) {
          audioProblems.push(
            `provenance "${e.episode_id}/${e.locale}" references missing file: ${p}`,
          );
        }
      }
    }

    // (c) every provenance entry has a matching script
    for (const [key] of provBy) {
      const [id, locale] = key.split('|');
      if (locale === 'en-US' && !scriptIds.has(id)) {
        audioProblems.push(
          `audio-provenance entry "${id}/${locale}" has no script at content/episodes/${locale}/${id}.md`,
        );
      }
    }
  }

  if (audioProblems.length === 0) {
    const total = audioManifest?.entries.length ?? 0;
    console.log(`  ✓ ${total} audio-provenance entries cross-check against scripts + disk`);
  } else {
    for (const p of audioProblems) console.log(`  ✗ ${p}`);
    audioFailed = audioProblems.length;
  }
}

// PRD-016 §S10 / RFC-019 §11.4 — episode-sources sidecar consistency.
// Sources sidecar is optional (starts empty; editorial fill is per-
// episode follow-up work). When present, every episode_id must exist
// in audio-provenance.json and every source_id must exist in
// source-logos.json. Missing per-episode sources WARN — fail-closed
// only on dangling references that would render brokenly.
console.log('\nValidating episode-sources sidecar (PRD-016 §S10)...');
let episodeSourcesFailed = 0;
const EPISODE_SOURCES_PATH = join(DATA_ROOT, 'audio', 'episode-sources.json');
const SOURCE_LOGOS_PATH_FOR_EPS = join(DATA_ROOT, 'source-logos.json');
if (existsSync(EPISODE_SOURCES_PATH) && existsSync(AUDIO_PROVENANCE_PATH)) {
  const epSrcProblems: string[] = [];
  try {
    const sidecar = JSON.parse(readFileSync(EPISODE_SOURCES_PATH, 'utf-8')) as {
      episodes: Array<{ episode_id: string; sources: Array<{ source_id: string; label: string }> }>;
    };
    const audioManifest = JSON.parse(readFileSync(AUDIO_PROVENANCE_PATH, 'utf-8')) as {
      entries: Array<{ episode_id: string }>;
    };
    const knownEpisodeIds = new Set(audioManifest.entries.map((e) => e.episode_id));
    const knownSourceIds = existsSync(SOURCE_LOGOS_PATH_FOR_EPS)
      ? new Set(
          (
            JSON.parse(readFileSync(SOURCE_LOGOS_PATH_FOR_EPS, 'utf-8')) as {
              sources: Array<{ id: string }>;
            }
          ).sources.map((s) => s.id),
        )
      : null;

    for (const ep of sidecar.episodes) {
      if (!knownEpisodeIds.has(ep.episode_id)) {
        epSrcProblems.push(
          `episode-sources references unknown episode_id "${ep.episode_id}" — no matching audio-provenance entry`,
        );
      }
      if (knownSourceIds) {
        for (const s of ep.sources) {
          if (!knownSourceIds.has(s.source_id)) {
            epSrcProblems.push(
              `episode-sources for "${ep.episode_id}" cites unknown source_id "${s.source_id}" — add to source-logos.json or fix the reference`,
            );
          }
        }
      }
    }
    if (epSrcProblems.length === 0) {
      console.log(
        `  ✓ ${sidecar.episodes.length} episode-sources entries cross-check against provenance + logos`,
      );
    } else {
      for (const p of epSrcProblems) console.log(`  ✗ ${p}`);
      episodeSourcesFailed = epSrcProblems.length;
    }
  } catch (err) {
    console.log(`  ✗ episode-sources.json parse error: ${(err as Error).message}`);
    episodeSourcesFailed = 1;
  }
}

// ──────────────────────────────────────────────────────────────────────
// Alt-text quality (#389): en-US alt text must describe the picture, not name
// the file — no `File:… .jpg` and no provenance bookkeeping titles
// (`NASA Images search result — …`). Regenerate with
// `npx tsx scripts/build-image-alt-baseline.ts`, which substitutes the
// image-vision subject for those.
// ──────────────────────────────────────────────────────────────────────
let altTextFailed = 0;
{
  const altPath = join(DATA_ROOT, 'image-alt-text', 'en-US.json');
  if (existsSync(altPath)) {
    const alt = readJson(altPath) as Record<string, string>;
    const bad = Object.entries(alt).filter(([, v]) => isNonDescriptiveAlt(v));
    if (bad.length === 0) {
      console.log(
        `  ✓ image alt text: ${Object.keys(alt).length} entries, none name the file instead of the picture`,
      );
    } else {
      for (const [k, v] of bad.slice(0, 10))
        console.log(`  ✗ alt text names the file: ${k} → "${v}"`);
      if (bad.length > 10) console.log(`  ✗ … and ${bad.length - 10} more`);
      altTextFailed = bad.length;
    }
    // A cut-off description ("…and a…") reads badly to a screen reader and is copied
    // into every locale; 833 had built up by 2026-10-20 from a length-capped generator.
    const cut = Object.entries(alt).filter(([, v]) => /(…|\.\.\.)\s*$/.test(v));
    if (cut.length === 0) {
      console.log(`  ✓ image alt text: none cut off mid-sentence`);
    } else {
      for (const [k, v] of cut.slice(0, 10))
        console.log(`  ✗ alt text cut off mid-sentence: ${k} → "…${v.slice(-60)}"`);
      if (cut.length > 10) console.log(`  ✗ … and ${cut.length - 10} more`);
      altTextFailed += cut.length;
    }
    // Every credited picture has a description: a .1x1 crop counts through its parent, and the
    // hotspot tiles and context crops are 3D textures, never an <img>. Four fleet-gallery heroes
    // shipped without one (found 2026-11-19).
    const prov = readJson(join(DATA_ROOT, 'image-provenance.json')) as {
      entries: { path: string }[];
    };
    const forms = (p: string) =>
      [p, p.replace(/\.1x1\./, '.')].flatMap((x) => [
        x,
        x.replace(/\.(jpe?g|png)$/i, '.webp'),
        x.replace(/\.webp$/i, '.jpg'),
      ]);
    const undescribed = prov.entries
      .map((e) => e.path)
      .filter((p) => p.startsWith('/images/') && !p.startsWith('/images/hotspots/'))
      .filter((p) => !forms(p).some((k) => alt[k]));
    if (undescribed.length === 0) {
      console.log(`  ✓ image alt text: every credited picture has one`);
    } else {
      for (const p of undescribed.slice(0, 10))
        console.log(`  ✗ credited picture without alt text: ${p}`);
      altTextFailed += undescribed.length;
    }
  }
}

if (
  failed +
    docFailed +
    missionDriftFailed +
    missionThumbFailed +
    provenanceFailed +
    videoProvenanceFailed +
    credBomFailed +
    linkProvenanceFailed +
    launchesFailed +
    assetSizeFailed +
    imageMimeFailed +
    imagePipelineFailed +
    surfaceHotspotVariantFailed +
    entityThumbsFailed +
    labLinksFailed +
    overlayFailed +
    audioFailed +
    episodeSourcesFailed +
    altTextFailed >
  0
)
  process.exit(1);

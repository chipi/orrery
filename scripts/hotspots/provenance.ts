import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { getAllowlistEntry } from '../license-allowlist';

/**
 * Append Surface Hotspots Tier 2 patches to image-provenance.json
 * (PRD-014 / RFC-017 §S2 + ADR-046 / ADR-047).
 *
 * The Tier B fetch pipeline produces JPEGs at deterministic paths
 * (e.g. /images/hotspots/mars/curiosity/tier2-hirise.jpg). Each one
 * needs an entry in image-provenance.json so the fail-closed
 * validate-data gate accepts it.
 *
 * For HiRISE (Mars): NASA / JPL-Caltech / UAHiRISE attribution,
 * PD-NASA license, source URL = the published UAHiRISE PDS JP2 the
 * patch was cropped from.
 *
 * For LROC NAC (Moon, future): NASA / GSFC / ASU LROC team
 * attribution, PD-NASA license, source URL = LROC PDS path.
 *
 * Idempotent: re-running with the same input updates the existing
 * entry (matched by path); doesn't duplicate.
 */

export interface ProvenanceEntry {
  id: string;
  path: string;
  source_type: string;
  title: string;
  author: string;
  agency: string;
  source_url: string;
  image_url: string | null;
  license_short: string;
  license_url: string;
  license_rationale: string;
  modifications: string[];
  revid: number | null;
  pageid: number | null;
  nasa_id: string | null;
  fetched_at: string;
  // Capturing spacecraft + instrument (#360 / credits) — links the image to
  // the actual satellite on /credits. HiRISE + CTX → Mars Reconnaissance
  // Orbiter; LROC → Lunar Reconnaissance Orbiter; etc.
  spacecraft_id?: string;
  spacecraft_name?: string;
  instrument?: string;
}

interface ProvenanceFile {
  entries: Record<string, ProvenanceEntry> | ProvenanceEntry[];
}

const PROVENANCE_PATH = path.join('static', 'data', 'image-provenance.json');

/**
 * Build an image-provenance entry for a HiRISE-derived Mars hotspot
 * patch. Caller passes the local file path (e.g.
 * static/images/hotspots/mars/curiosity/tier2-hirise.jpg), the
 * HiRISE source URL, the product ID, and the published lat/lon.
 */
export function buildHiriseProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  productId: string;
  siteId: string;
  centerLat: number;
  centerLon: number;
}): ProvenanceEntry {
  // image-provenance.json paths use /images/... (with leading slash);
  // convert from static/images/... → /images/...
  const provenancePath = input.outputPath.replace(/^static/, '');
  // Use first 16 chars of sha256(path) as the id — matches existing
  // pattern in image-provenance.json.
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `HiRISE ${input.productId} — patch centred at ${input.centerLat.toFixed(3)}°N ${input.centerLon.toFixed(3)}°E`,
    author: 'NASA / JPL-Caltech / University of Arizona',
    agency: 'NASA',
    source_url: input.sourceUrl,
    image_url: input.sourceUrl,
    license_short: 'PD-NASA',
    license_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    license_rationale:
      'HiRISE imagery is produced by NASA/JPL/University of Arizona; not subject to U.S. copyright per 17 U.S.C. §105. Use is permitted; provide source attribution.',
    modifications: ['cropped-2048x2048-around-site-coords', 'reencoded-jpeg-q88'],
    revid: null,
    pageid: null,
    nasa_id: input.productId,
    fetched_at: new Date().toISOString(),
    spacecraft_id: 'mro',
    spacecraft_name: 'Mars Reconnaissance Orbiter',
    instrument: 'HiRISE',
  };
}

/**
 * Build an image-provenance entry for a Murray Lab Global CTX
 * Mosaic-derived Mars hotspot regional patch (the Tier 2a layer
 * showing the lander's geological context, ~10 km × 10 km). The
 * source mosaic blends thousands of CTX images so the attribution
 * chain is layered: NASA / JPL / MSSS for the original CTX
 * acquisition, Caltech Murray Lab for the blended mosaic, with
 * the Dickson et al. 2024 paper cited per the Murray Lab
 * publication requirement.
 */
export function buildCtxMosaicProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  tileName: string;
  siteId: string;
  centerLat: number;
  centerLon: number;
  /** 'traverse-midpoint': rover crops are centred on the arc-length midpoint of the traverse (#360), not the site. */
  centreOn?: 'traverse-midpoint';
  /** The window is cut this far north / east of the nominal centre so it registers with the HiRISE patch. */
  ctxShiftM?: { north: number; east: number };
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  const midpoint = input.centreOn === 'traverse-midpoint';
  const shifted = input.ctxShiftM
    ? `, cut ${input.ctxShiftM.north} m north and ${input.ctxShiftM.east} m east of the site so it registers with the HiRISE detail patch`
    : '';
  const where = `${input.centerLat.toFixed(3)}°N ${input.centerLon.toFixed(3)}°E`;
  return {
    id,
    path: provenancePath,
    source_type: 'derived-mosaic',
    title: `Murray Lab Global CTX Mosaic V01 tile ${input.tileName} — regional patch centred ${midpoint ? `on the traverse midpoint (${where})` : `at ${where}`}${shifted}`,
    author:
      'Caltech Murray Lab (J. Dickson et al. 2024) · derived from NASA / JPL-Caltech / MSSS CTX',
    agency: 'NASA',
    source_url: input.sourceUrl,
    image_url: input.sourceUrl,
    license_short: 'CC-BY-Murray-Lab',
    license_url: 'https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2024EA003555',
    license_rationale:
      'Murray Lab CTX Mosaic V01 (Dickson et al. 2024, doi:10.1029/2024EA003555). Underlying CTX imagery from NASA/JPL-Caltech/MSSS is U.S. Government work (17 U.S.C. §105). Use of the mosaic requires citation of the Dickson 2024 paper.',
    modifications: [
      midpoint ? 'cropped-around-traverse-midpoint' : 'cropped-2048x2048-around-site-coords',
      'extracted-from-murray-lab-tile-zip',
      'resampled-east-west-to-square-5m-pixels',
      'reencoded-jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: input.tileName,
    fetched_at: new Date().toISOString(),
    spacecraft_id: 'mro',
    spacecraft_name: 'Mars Reconnaissance Orbiter',
    instrument: 'CTX',
  };
}

/**
 * Build an image-provenance entry for a Kaguya (SELENE) Terrain Camera
 * regional patch (#361) — the Moon's CTX-equivalent Tier 2a context
 * layer. Source is the USGS Astrogeology ARD cloud-optimized GeoTIFF
 * of an individual JAXA/SELENE TC monoscopic observation (~6 m/px),
 * window-cropped to a ~16 km regional patch. JAXA imagery surfaced via
 * the ISAS-DATA licence (ISAS Data Policy); the credits page groups these into a
 * dedicated "JAXA · Kaguya TC" section via the `instrument` field.
 *
 * `spacecraft_id: 'kaguya'` deep-links the 📡 credit chip to the Kaguya
 * orbiter site on /moon.
 */
export function buildKaguyaTcProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  productId: string;
  siteId: string;
  centerLat: number;
  centerLon: number;
  cropSize: number;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `Kaguya (SELENE) Terrain Camera ${input.productId} — regional patch centred at ${input.centerLat.toFixed(3)}°N ${input.centerLon.toFixed(3)}°E`,
    author: 'JAXA / SELENE (Kaguya) Terrain Camera · USGS Astrogeology ARD',
    agency: 'JAXA',
    source_url: input.sourceUrl,
    image_url: input.sourceUrl,
    license_short: 'ISAS-DATA',
    license_url: 'https://www.isas.jaxa.jp/en/researchers/data-policy/',
    license_rationale:
      'Kaguya (SELENE) science data are ISAS/JAXA open data: free of charge for commercial or non-commercial use, and may be copied, forwarded or modified, provided the origin is credited as "ISAS/JAXA" and any modification is stated (ISAS Data Policy). Redistributed here as crops of the USGS Astrogeology Analysis Ready Data.',
    modifications: [
      `cropped-${input.cropSize}x${input.cropSize}-around-site-coords`,
      'p2-p98-linear-stretch-to-8bit',
      'reencoded-jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: input.productId,
    fetched_at: new Date().toISOString(),
    spacecraft_name: 'Kaguya (SELENE)',
    spacecraft_id: 'kaguya',
    instrument: 'Kaguya TC',
  };
}

/**
 * Build an image-provenance entry for a USGS NAIP aerial detail patch of an
 * Earth launch pad (#546). NAIP is USDA/USGS federal aerial imagery — U.S.
 * Government work, public domain (PD-USGov allowlist entry). Served through
 * the USGS National Map ImageServer (exportImage), which composites the most
 * recent state NAIP acquisition — the exact acquisition date is not exposed
 * per-export, so the title carries the retrieval date honestly.
 */
export function buildNaipProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  siteId: string;
  siteName: string;
  centerLat: number;
  centerLon: number;
  windowM: number;
  sizePx: number;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `USGS NAIP aerial imagery — ${input.siteName}, ${input.windowM} m window centred at ${input.centerLat.toFixed(4)}°N ${input.centerLon.toFixed(4)}°E (service composite, retrieved ${new Date().toISOString().slice(0, 10)})`,
    author: 'USDA / USGS National Agriculture Imagery Program (NAIP)',
    agency: 'USGS',
    source_url: 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer',
    image_url: input.sourceUrl,
    license_short: 'PD-USGov',
    license_url: 'https://www.usa.gov/government-works',
    license_rationale:
      'NAIP aerial imagery is produced by the U.S. federal government (USDA FSA, served by USGS) — a U.S. Government work not subject to copyright (17 U.S.C. §105).',
    modifications: [`exported-${input.sizePx}x${input.sizePx}-bbox-${input.windowM}m`, 'jpeg'],
    revid: null,
    pageid: null,
    nasa_id: null,
    fetched_at: new Date().toISOString(),
    instrument: 'NAIP',
  };
}

/**
 * Build an image-provenance entry for an IGN BD ORTHO detail patch of a
 * Kourou pad (#546 phase 2). IGN's orthophotography is open data under the
 * French Licence Ouverte (Etalab) 2.0 — free reuse with attribution —
 * served through the Géoplateforme WMS.
 */
export function buildIgnProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  siteId: string;
  siteName: string;
  centerLat: number;
  centerLon: number;
  windowM: number;
  sizePx: number;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `IGN BD ORTHO — ${input.siteName}, ${input.windowM} m window centred at ${input.centerLat.toFixed(4)}°N ${input.centerLon.toFixed(4)}°E (Géoplateforme WMS, retrieved ${new Date().toISOString().slice(0, 10)})`,
    author: 'IGN — Institut national de l’information géographique et forestière',
    agency: 'IGN',
    source_url: 'https://geoservices.ign.fr/bdortho',
    image_url: input.sourceUrl,
    license_short: 'LO-2.0',
    license_url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/',
    license_rationale:
      'IGN BD ORTHO aerial orthophotography has been open data under the French Licence Ouverte (Etalab) 2.0 since 2021 — free reuse including commercial, with attribution "IGN". French Guiana (Kourou) is covered as an overseas département.',
    modifications: [`wms-getmap-${input.sizePx}x${input.sizePx}-bbox-${input.windowM}m`, 'jpeg'],
    revid: null,
    pageid: null,
    nasa_id: null,
    fetched_at: new Date().toISOString(),
    instrument: 'IGN ortho',
  };
}

/**
 * Build an image-provenance entry for a GSI Japan seamlessphoto detail patch
 * of Tanegashima (#546 phase 2). GSI tiles are free to reuse with source
 * attribution under the GSI website terms (compatible with CC BY 4.0).
 */
export function buildGsiProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  siteId: string;
  siteName: string;
  centerLat: number;
  centerLon: number;
  windowM: number;
  zoom: number;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `GSI seamlessphoto — ${input.siteName}, ${input.windowM} m window centred at ${input.centerLat.toFixed(4)}°N ${input.centerLon.toFixed(4)}°E (z${input.zoom} tiles, retrieved ${new Date().toISOString().slice(0, 10)})`,
    author: 'Geospatial Information Authority of Japan (国土地理院)',
    agency: 'GSI',
    source_url: 'https://maps.gsi.go.jp/development/ichiran.html#seamlessphoto',
    image_url: input.sourceUrl,
    license_short: 'GSI-JP',
    license_url: 'https://www.gsi.go.jp/ENGLISH/page_e30286.html',
    license_rationale:
      'GSI map/photo tiles may be freely reused with source attribution ("GSI Japan" / 地理院タイル) under the GSI website terms of use, which GSI states are compatible with CC BY 4.0.',
    modifications: [
      `stitched-z${input.zoom}-tiles-${input.windowM}m-window`,
      'cropped-to-bbox',
      'resized-1024',
      'jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: null,
    fetched_at: new Date().toISOString(),
    instrument: 'GSI seamlessphoto',
  };
}

/**
 * Build an image-provenance entry for a Copernicus Sentinel-2 regional patch
 * of an Earth launch pad (#546). Free use with mandatory source attribution
 * per the Copernicus data licence — the COPERNICUS-S2 allowlist entry.
 */
export function buildSentinel2ProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  productId: string;
  siteId: string;
  siteName: string;
  centerLat: number;
  centerLon: number;
  cropSize: number;
  sceneDate: string;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `Copernicus Sentinel-2 ${input.productId} (${input.sceneDate.slice(0, 10)}) — regional patch over ${input.siteName}`,
    author: `Contains modified Copernicus Sentinel data ${input.sceneDate.slice(0, 4)}`,
    agency: 'ESA',
    source_url: input.sourceUrl,
    image_url: input.sourceUrl,
    license_short: 'COPERNICUS-S2',
    license_url:
      'https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice',
    license_rationale:
      'Copernicus Sentinel data are free for any use (reproduction, distribution, adaptation) under the Copernicus Sentinel Data Terms, provided the source is acknowledged: "Contains modified Copernicus Sentinel data". Retrieved as cloud-optimized GeoTIFF from the AWS Sentinel-2 COG public dataset.',
    modifications: [
      `cropped-${input.cropSize}x${input.cropSize}-around-site-coords`,
      'reencoded-jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: input.productId,
    fetched_at: new Date().toISOString(),
    spacecraft_name: 'Sentinel-2',
    instrument: 'Sentinel-2 MSI',
  };
}

/**
 * EOX Sentinel-2 cloudless mosaic crop (EOxCloudless, CC BY-NC-SA 4.0; Orrery is
 * non-commercial). Used for the /earth pad regional + fallback-detail tiers and
 * the Earth context layer. The attribution string is EOX's required wording.
 */
export function buildEoxCloudlessProvenanceEntry(input: {
  outputPath: string;
  /** The exact WMS GetMap request. */
  sourceUrl: string;
  year: number;
  siteName: string;
  centerLat: number;
  centerLon: number;
  windowM: number;
  sizePx: number;
  layer: string;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'derived-mosaic',
    title: `EOxCloudless Sentinel-2 cloudless ${input.year} — ${input.layer} over ${input.siteName} (${input.centerLat.toFixed(4)}°, ${input.centerLon.toFixed(4)}°)`,
    author: `EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data ${input.year})`,
    agency: 'ESA',
    source_url: 'https://cloudless.eox.at/',
    image_url: input.sourceUrl,
    license_short: 'CC-BY-NC-SA-4.0',
    license_url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    license_rationale:
      'EOX Sentinel-2 cloudless mosaic, CC BY-NC-SA 4.0 for non-commercial use; Orrery is non-commercial. This crop is a derivative and is shared under the same licence. Underlying data: Copernicus Sentinel-2 (ESA).',
    modifications: [
      `wms-crop-${input.windowM}m-to-${input.sizePx}px-around-site-coords`,
      'reencoded-jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: null,
    fetched_at: new Date().toISOString(),
    spacecraft_name: 'Sentinel-2',
    instrument: 'Sentinel-2 MSI',
  };
}

/** LINZ New Zealand aerial imagery crop (CC BY 4.0, LINZ Data Service). */
export function buildLinzProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  survey: string;
  siteName: string;
  centerLat: number;
  centerLon: number;
  windowM: number;
  sizePx: number;
  /** The survey's licensor + producer (STAC providers), e.g. a regional council. */
  credit: string;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `LINZ aerial imagery ${input.survey} — ${input.windowM} m over ${input.siteName}`,
    author: `${input.credit} · sourced from the LINZ Data Service and licensed for reuse under CC BY 4.0`,
    agency: 'Toitū Te Whenua Land Information New Zealand',
    source_url: 'https://data.linz.govt.nz/',
    image_url: input.sourceUrl,
    license_short: 'CC-BY-4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    license_rationale:
      'LINZ aerial imagery is published as open data under CC BY 4.0; attribution "Sourced from the LINZ Data Service and licensed for reuse under CC BY 4.0". Read as cloud-optimized GeoTIFF from the public nz-imagery bucket.',
    modifications: [
      `reprojected-nztm-to-${input.windowM}m-window`,
      `resampled-to-${input.sizePx}px`,
      'reencoded-jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: null,
    fetched_at: new Date().toISOString(),
    instrument: 'aerial survey',
  };
}

export const LROC_TERMS_URL = 'https://lroc.im-ldi.com/about/terms';
export const LROC_WEBSITE_RATIONALE =
  'Image from the LROC website (Featured Image / Featured Site), not the public-domain PDS archive: copyrighted, but the LROC terms (lroc.im-ldi.com/about/terms, verified 2026-11-09) permit educational use by schools, museums and other organisations without prior permission when credited “NASA/GSFC/Arizona State University”. Orrery is a non-commercial educational site; commercial reuse needs LROC permission.';

/** PDS-archive products (pds.lroc.*) are public domain; everything else on the LROC site is copyrighted. */
export function isLrocPdsUrl(sourceUrl: string): boolean {
  try {
    return new URL(sourceUrl).hostname.startsWith('pds.');
  } catch {
    return false;
  }
}

/**
 * Build an image-provenance entry for an LROC-derived Moon hotspot
 * patch. Same shape as HiRISE; different attribution + URLs.
 * PDS products are PD-NASA; LROC-website products (Featured Images
 * etc.) are LROC-EDU — copyrighted, educational use with credit.
 */
export function buildLrocProvenanceEntry(input: {
  outputPath: string;
  sourceUrl: string;
  productId: string;
  siteId: string;
  centerLat: number;
  centerLon: number;
}): ProvenanceEntry {
  const provenancePath = input.outputPath.replace(/^static/, '');
  const id = createHash('sha256').update(provenancePath).digest('hex').slice(0, 16);
  const pds = isLrocPdsUrl(input.sourceUrl);
  return {
    id,
    path: provenancePath,
    source_type: 'direct-agency',
    title: `LROC NAC ${input.productId} — patch centred at ${input.centerLat.toFixed(3)}°N ${input.centerLon.toFixed(3)}°E`,
    author: pds ? 'NASA / GSFC / Arizona State University' : 'NASA/GSFC/Arizona State University',
    agency: 'NASA',
    source_url: input.sourceUrl,
    image_url: input.sourceUrl,
    license_short: pds ? 'PD-NASA' : 'LROC-EDU',
    license_url: pds ? 'https://www.nasa.gov/nasa-brand-center/images-and-media/' : LROC_TERMS_URL,
    license_rationale: pds
      ? 'LROC NAC imagery is produced by NASA/GSFC/Arizona State University; not subject to U.S. copyright per 17 U.S.C. §105. Use is permitted; provide source attribution.'
      : LROC_WEBSITE_RATIONALE,
    modifications: [
      'cropped-around-site-coords',
      'band1-reflectance-contrast-stretch-to-8bit',
      'downsampled-768x768',
      'reencoded-jpeg-q85',
    ],
    revid: null,
    pageid: null,
    nasa_id: input.productId,
    fetched_at: new Date().toISOString(),
    // No spacecraft_id (mirrors the Kaguya TC entry): there is no LRO orbiter
    // site to deep-link the 📡 chip to, so the credits page groups by
    // instrument via the field below but the per-row satellite chip stays off.
    spacecraft_name: 'Lunar Reconnaissance Orbiter',
    instrument: 'LROC NAC',
  };
}

/**
 * Build an image-provenance entry for a Mars Tier 3 ground-view
 * panorama. Per-mission credit chain — for NASA missions the
 * attribution string already encodes the full chain ("NASA /
 * JPL-Caltech / MSSS" for Curiosity, "NASA / JPL-Caltech / Cornell"
 * for MER, etc.); for CNSA (Zhurong) the attribution is "CNSA / PEC"
 * with the CNSA-EDU license-allowlist tag covering the fair-use
 * rationale.
 *
 * Source media is the agency-published panorama (cylindrical or
 * partial-360); we pad it to equirectangular 4096×2048 for the
 * skybox renderer — recorded in `modifications`.
 */
/** Who published a Tier-3 panorama, by its licence (Soviet missions are "Roscosmos", as in the mission data). */
const PANORAMA_AGENCY: Record<PanoramaLicense, { agency: string; fromAllowlist: boolean }> = {
  'PD-NASA': { agency: 'NASA', fromAllowlist: false },
  'CC-BY-4.0': { agency: 'CNSA', fromAllowlist: false },
  'CNSA-EDU': { agency: 'CNSA', fromAllowlist: false },
  'fair-use-agency': { agency: 'CNSA', fromAllowlist: true },
  'ISRO-EDU': { agency: 'ISRO', fromAllowlist: true },
  'GODL-India': { agency: 'ISRO', fromAllowlist: true },
  'JAXA-OPEN': { agency: 'JAXA', fromAllowlist: true },
  'PD-Russia': { agency: 'Roscosmos', fromAllowlist: true },
  'SpaceIL-EDU': { agency: 'SpaceIL', fromAllowlist: true },
};

type PanoramaLicense =
  | 'PD-NASA'
  | 'CNSA-EDU'
  | 'fair-use-agency'
  | 'CC-BY-4.0'
  | 'ISRO-EDU'
  | 'GODL-India'
  | 'JAXA-OPEN'
  | 'PD-Russia'
  | 'SpaceIL-EDU';

export function buildPanoramaProvenanceEntry(input: {
  siteId: string;
  publicPath: string;
  sourceLabel: string;
  sourceUrl: string;
  attribution: string;
  license: PanoramaLicense;
  caption: string;
  /** Output equirectangular dimensions (PRD-022 / ADR-074, #286 Phase
   *  1A). Defaults to 4096×2048 — marquee showcase sites pass 8192×4096
   *  for the higher-resolution master. Recorded in `modifications` so
   *  the provenance manifest stays accurate. */
  outWidth?: number;
  outHeight?: number;
  /** Brightness multiplier applied to the source (see MarsPanoramaConfig.gain). */
  gain?: number;
  /** Publisher, when the licence alone does not say (fair-use-agency covers CNSA and Soviet frames). */
  agency?: string;
}): ProvenanceEntry {
  const id = createHash('sha256').update(input.publicPath).digest('hex').slice(0, 16);
  // ISRO / JAXA / Soviet / SpaceIL sources take their licence URL and rationale
  // from the allowlist — every non-NASA licence used to get CNSA's, and the
  // agency below read "CNSA" for Chandrayaan-3, SLIM and Luna 17 (0.9.8).
  const allow = PANORAMA_AGENCY[input.license].fromAllowlist
    ? getAllowlistEntry(input.license)
    : undefined;
  const licenseUrl =
    input.license === 'PD-NASA'
      ? 'https://www.nasa.gov/nasa-brand-center/images-and-media/'
      : input.license === 'CC-BY-4.0'
        ? 'https://creativecommons.org/licenses/by/4.0/'
        : (allow?.url ?? 'https://www.cnsa.gov.cn/english/');
  const licenseRationale =
    input.license === 'PD-NASA'
      ? 'Surface panorama produced by NASA / JPL or partner institution; not subject to U.S. copyright per 17 U.S.C. §105. Use is permitted with source attribution.'
      : input.license === 'CC-BY-4.0'
        ? 'Creative Commons Attribution 4.0 International. Source: academic publication / Wikimedia Commons. Permitted with attribution to the original authors.'
        : (allow?.rationale ??
          'China National Space Administration publishes Tianwen-1 / Zhurong imagery without a formal Creative Commons license; embedded here under educational fair-use with full attribution per CNSA release page (cnsa.gov.cn). See license-allowlist.ts CNSA-EDU entry for the full rationale.');
  // Map source URL → schema-valid source_type.
  // Wikimedia URLs → wikimedia-commons; PD-NASA → direct-agency;
  // anything else (e.g. CNSA direct from cnsa.gov.cn) → direct-other.
  let sourceHost = '';
  try {
    sourceHost = new URL(input.sourceUrl).hostname;
  } catch {
    // not a URL: not Wikimedia
  }
  const sourceType = /(^|\.)(wikimedia|wikipedia)\.org$/.test(sourceHost)
    ? 'wikimedia-commons'
    : input.license === 'PD-NASA'
      ? 'direct-agency'
      : 'direct-other';
  return {
    id,
    path: input.publicPath,
    source_type: sourceType,
    title: input.caption,
    author: input.attribution,
    agency: input.agency ?? PANORAMA_AGENCY[input.license].agency,
    // For CC-BY-4.0 entries (e.g. Zhurong via Wikimedia Commons),
    // agency stays "CNSA" since that's who operated the rover; the
    // license tag carries the redistribution path. Identical to how
    // Murray Lab's CTX tag inherits NASA imagery via Caltech.
    source_url: input.sourceUrl,
    image_url: input.sourceUrl,
    license_short: input.license,
    license_url: licenseUrl,
    license_rationale: licenseRationale,
    modifications: [
      `padded-to-${input.outWidth ?? 4096}x${input.outHeight ?? 2048}-equirectangular`,
      ...(input.gain && input.gain !== 1 ? [`brightened-x${input.gain}`] : []),
      'reencoded-jpeg-q88',
    ],
    revid: null,
    pageid: null,
    nasa_id: input.license === 'PD-NASA' ? input.sourceLabel : null,
    fetched_at: new Date().toISOString(),
  };
}

/**
 * Read image-provenance.json, upsert the given entries (matched by
 * `path`), write back. Preserves entry order — new entries appended
 * to the end of an array OR added as keys for object-style manifests.
 */
export async function upsertProvenanceEntries(entries: ProvenanceEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const raw = await fs.readFile(PROVENANCE_PATH, 'utf-8');
  const data = JSON.parse(raw) as ProvenanceFile;
  if (Array.isArray(data.entries)) {
    const byPath = new Map(data.entries.map((e, i) => [e.path, i]));
    for (const entry of entries) {
      const existingIdx = byPath.get(entry.path);
      if (existingIdx !== undefined) {
        data.entries[existingIdx] = entry;
      } else {
        data.entries.push(entry);
      }
    }
  } else {
    for (const entry of entries) {
      data.entries[entry.path] = entry;
    }
  }
  // Keep the file's own indent (the manifest is 1-space): a fixed 2 rewrote
  // all ~86k lines on every hotspot fetch.
  const indent = raw.match(/^\{\n( +)"/)?.[1].length ?? 1;
  await fs.writeFile(PROVENANCE_PATH, JSON.stringify(data, null, indent) + '\n', 'utf-8');
}

/**
 * Remove provenance entries whose `path` starts with `prefix` and is NOT in
 * `keep`. Prunes deduped-away / no-longer-produced crops so the manifest never
 * points at a deleted file (ADR-046 orphan guard) after a re-fetch drops or
 * reduces a site's patch set.
 */
export async function pruneProvenanceUnder(prefix: string, keep: string[]): Promise<void> {
  const raw = await fs.readFile(PROVENANCE_PATH, 'utf-8');
  const data = JSON.parse(raw) as ProvenanceFile;
  const keepSet = new Set(keep);
  let changed = false;
  if (Array.isArray(data.entries)) {
    const before = data.entries.length;
    data.entries = data.entries.filter((e) => !e.path.startsWith(prefix) || keepSet.has(e.path));
    changed = data.entries.length !== before;
  } else {
    for (const p of Object.keys(data.entries)) {
      if (p.startsWith(prefix) && !keepSet.has(p)) {
        delete data.entries[p];
        changed = true;
      }
    }
  }
  if (changed) await fs.writeFile(PROVENANCE_PATH, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

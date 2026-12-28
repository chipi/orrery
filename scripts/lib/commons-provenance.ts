/**
 * The Commons half of the image provenance manifest (ADR-046): one image's licence, author and
 * revision from Commons' imageinfo, failing closed when Commons misses and no verified earlier
 * row exists. Split out of scripts/build-image-provenance.ts so its tests load this, not the
 * curated query maps of fetch-assets.ts.
 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { stripTracking } from './strip-tracking.ts';
import { plainText } from './commons-text.ts';
import {
  getAllowlistEntry,
  isAllowedLicense,
  normaliseLicenseShortName,
} from '../license-allowlist.ts';

export const PROVENANCE_OUT = 'static/data/image-provenance.json';
const OFFLINE = process.argv.slice(2).includes('--offline');

export const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
export const COMMONS_FILEPATH_BASE = 'https://commons.wikimedia.org/wiki/Special:FilePath';
export const COMMONS_DELAY_MS = 1100;
export const COMMONS_UA = 'OrreryBuildBot/0.1 (https://github.com/chipi/orrery)';

export type SourceType = 'wikimedia-commons' | 'nasa-images-api' | 'direct-agency' | 'direct-other';

export interface ProvenanceEntry {
  id: string;
  path: string;
  source_type: SourceType;
  title: string;
  author: string | null;
  agency: string;
  source_url: string;
  image_url: string | null;
  license_short: string;
  license_url: string | null;
  license_rationale: string;
  modifications: string[];
  revid: number | null;
  pageid: number | null;
  nasa_id: string | null;
  fetched_at: string;
}

export interface ProvenanceManifest {
  schema_version: number;
  generated_at: string;
  script_version: string;
  commit_sha: string | null;
  entries: ProvenanceEntry[];
}

export interface CommonsImageInfo {
  title: string;
  pageid: number | null;
  revid: number | null;
  descriptionurl: string;
  url: string;
  artist: string | null;
  licenseShort: string | null;
  /** Commons' licence template id (`pd-usgov-nasa`, `pd-old-70`, `cc-by-sa-4.0`…). */
  licenseTemplate: string | null;
  /** Names of the PD-* templates on the file page (`PD-RU-exempt`, `PD-USGov-NASA`…). */
  pdTemplates: string[];
  licenseUrl: string | null;
  usageTerms: string | null;
  imageDescription: string | null;
  credit: string | null;
}

const commonsCache = new Map<string, CommonsImageInfo | null>();

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

export async function fetchCommonsImageInfo(filename: string): Promise<CommonsImageInfo | null> {
  if (commonsCache.has(filename)) return commonsCache.get(filename)!;
  if (OFFLINE) {
    commonsCache.set(filename, null);
    return null;
  }
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    titles: `File:${filename}`,
    prop: 'imageinfo|templates',
    tlnamespace: '10',
    tllimit: 'max',
    iiprop: 'url|extmetadata',
    iiextmetadatafilter:
      'Artist|LicenseShortName|License|LicenseUrl|UsageTerms|ImageDescription|Credit',
  });
  let info: CommonsImageInfo | null = null;
  try {
    const res = await fetch(`${COMMONS_API}?${params}`, {
      headers: { 'User-Agent': COMMONS_UA, Accept: 'application/json' },
    });
    if (res.ok) {
      const json = (await res.json()) as Record<string, unknown>;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pages = (json?.query as any)?.pages ?? {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const page = Object.values(pages)[0] as any;
      if (page && !page.missing && page.imageinfo?.[0]) {
        const ii = page.imageinfo[0];
        const meta = ii.extmetadata ?? {};
        info = {
          title: page.title,
          pageid: typeof page.pageid === 'number' ? page.pageid : null,
          revid: typeof page.lastrevid === 'number' ? page.lastrevid : null,
          descriptionurl: stripTracking(ii.descriptionurl),
          url: stripTracking(ii.url),
          artist: plainText(meta.Artist?.value),
          licenseShort: plainText(meta.LicenseShortName?.value),
          licenseTemplate: plainText(meta.License?.value),
          pdTemplates: ((page.templates ?? []) as Array<{ title?: string }>)
            .map((t) => String(t.title ?? '').replace(/^Template:/, ''))
            .filter((t) => /^PD-/i.test(t) && !t.includes('/')),
          licenseUrl: plainText(meta.LicenseUrl?.value),
          usageTerms: plainText(meta.UsageTerms?.value),
          imageDescription: plainText(meta.ImageDescription?.value),
          credit: plainText(meta.Credit?.value),
        };
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`    ⚠ Commons API error for ${filename}: ${msg}`);
  }
  commonsCache.set(filename, info);
  await sleep(COMMONS_DELAY_MS);
  return info;
}

// A licence nobody verified. It is not on the allowlist, so validate() refuses the manifest
// until the row is resolved: a missed Commons lookup is never filled with a guess.
export const UNVERIFIED_LICENSE = 'UNVERIFIED';

export type VerifiedRow = Pick<
  ProvenanceEntry,
  | 'path'
  | 'title'
  | 'author'
  | 'license_short'
  | 'license_url'
  | 'license_rationale'
  | 'pageid'
  | 'revid'
>;
let previousEntries: Map<string, VerifiedRow> | null = null;

export function setPreviousManifestEntries(rows: VerifiedRow[]) {
  previousEntries = new Map(rows.map((r) => [r.path, r]));
}

export async function previousVerifiedRow(
  path: string,
  filename: string,
): Promise<VerifiedRow | null> {
  if (!previousEntries) {
    const prev = await loadPreviousManifest();
    setPreviousManifestEntries(prev?.entries ?? []);
  }
  const row = previousEntries!.get(path);
  if (!row || row.pageid == null || !isAllowedLicense(row.license_short)) return null;
  const sameFile =
    row.title.replace(/^File:/, '').replace(/_/g, ' ') === filename.replace(/_/g, ' ');
  return sameFile ? row : null;
}

// Commons reports every public-domain template as "Public domain"; the template says why.
export function publicDomainLicense(info: CommonsImageInfo): string {
  const t = [info.licenseTemplate ?? '', ...info.pdTemplates].join(' ').toLowerCase();
  if (/pd-usgov-nasa|pd-nasa/.test(t)) return 'PD-NASA';
  if (/pd-usgov/.test(t)) return 'PD-USGov';
  if (/pd-ru-exempt|pd-russia|pd-soviet|pd-ussr/.test(t)) return 'PD-Russia';
  if (/pd-self|pd-author|pd-user/.test(t)) return 'PD-self';
  if (/pd-textlogo|pd-shape|pd-simple|pd-trivial/.test(t)) return 'PD-trivial';
  if (/\bNASA\b|nasa\.gov/.test(`${info.credit ?? ''} ${info.artist ?? ''}`)) return 'PD-NASA';
  return 'PD-Old';
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function staticToServed(p: string): string {
  // Maps a `static/...` filesystem path to the served URL path
  // ("/images/missions/..."). Uses POSIX so Windows builds still emit
  // forward-slash URLs in the manifest.
  return '/' + posix.relative('static', p.split('\\').join('/'));
}

export function entryId(localPath: string): string {
  return createHash('sha256').update(localPath).digest('hex').slice(0, 16);
}

export async function buildWikimediaEntry(opts: {
  localPath: string;
  filename: string;
  fallbackAuthor: string;
  fallbackAgency: string;
  fallbackLicense: string;
  fallbackLicenseUrl: string | null;
  fallbackLicenseRationale: string;
  fallbackTitle?: string;
  modifications: string[];
}): Promise<ProvenanceEntry> {
  // Source-type gate: a gallery slot must never be credited to a document or
  // vector (a rendered PDF page / SVG line-drawing is not a photo). If the
  // curated map or sidecar points a slot at one, emit a generic agency credit
  // instead of the bogus File:*.pdf/.svg title. (Raster .tif and video .webm
  // frames are real images and are left alone.)
  if (/\.(pdf|svg|djvu)$/i.test(opts.filename)) {
    return {
      id: entryId(staticToServed(opts.localPath)),
      path: staticToServed(opts.localPath),
      source_type: 'direct-other',
      title: opts.fallbackTitle ?? `${opts.fallbackAgency} imagery`,
      author: opts.fallbackAuthor,
      agency: opts.fallbackAgency,
      source_url: 'https://commons.wikimedia.org/',
      image_url: null,
      license_short: opts.fallbackLicense,
      license_url: opts.fallbackLicenseUrl ?? getAllowlistEntry(opts.fallbackLicense)?.url ?? null,
      license_rationale: opts.fallbackLicenseRationale,
      modifications: [...opts.modifications, 'non-image-source-skipped'],
      revid: null,
      pageid: null,
      nasa_id: null,
      fetched_at: new Date().toISOString(),
    };
  }
  const info = await fetchCommonsImageInfo(opts.filename);
  if (!info) {
    const prev = await previousVerifiedRow(staticToServed(opts.localPath), opts.filename);
    return {
      id: entryId(staticToServed(opts.localPath)),
      path: staticToServed(opts.localPath),
      source_type: 'wikimedia-commons',
      title: prev?.title ?? opts.fallbackTitle ?? `File:${opts.filename}`,
      author: prev?.author ?? opts.fallbackAuthor,
      agency: opts.fallbackAgency,
      source_url: `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${opts.filename}`)}`,
      image_url: `${COMMONS_FILEPATH_BASE}/${encodeURIComponent(opts.filename)}`,
      license_short: prev?.license_short ?? UNVERIFIED_LICENSE,
      license_url: prev?.license_url ?? null,
      license_rationale:
        prev?.license_rationale ??
        'Commons lookup missed and no verified earlier record exists; resolve before shipping.',
      modifications: opts.modifications,
      revid: prev?.revid ?? null,
      pageid: prev?.pageid ?? null,
      nasa_id: null,
      fetched_at: new Date().toISOString(),
    };
  }
  const title = info.title;
  const author = info.artist ?? info.credit ?? opts.fallbackAuthor;
  const sourceUrl = info.descriptionurl;
  const imageUrl = info.url ?? `${COMMONS_FILEPATH_BASE}/${encodeURIComponent(opts.filename)}`;
  let licenseShort = info.licenseShort
    ? normaliseLicenseShortName(info.licenseShort)
    : UNVERIFIED_LICENSE;
  if (licenseShort === 'PD-Old') licenseShort = publicDomainLicense(info);
  // A licence Commons states but the allowlist lacks (GFDL, "Attribution"…) fails closed.
  if (!isAllowedLicense(licenseShort)) licenseShort = UNVERIFIED_LICENSE;
  const licenseUrl = info.licenseUrl ?? getAllowlistEntry(licenseShort)?.url ?? null;
  const licenseRationale =
    info.usageTerms ??
    getAllowlistEntry(licenseShort)?.rationale ??
    `Commons states "${info.licenseShort ?? 'no licence'}", which the allowlist does not cover.`;
  return {
    id: entryId(staticToServed(opts.localPath)),
    path: staticToServed(opts.localPath),
    source_type: 'wikimedia-commons',
    title,
    author,
    agency: opts.fallbackAgency,
    source_url: sourceUrl,
    image_url: imageUrl,
    license_short: licenseShort,
    license_url: licenseUrl,
    license_rationale: licenseRationale,
    modifications: opts.modifications,
    revid: info.revid ?? null,
    pageid: info.pageid ?? null,
    nasa_id: null,
    fetched_at: new Date().toISOString(),
  };
}

export function inferLicenseFromCuratedString(raw: string): string {
  // Curated license strings in fetch-assets.ts are free-text; map to
  // the closest allowlist entry. Anything we can't map fails closed
  // through validate().
  const s = raw.toLowerCase();
  if (s.includes('cc by-sa 4')) return 'CC-BY-SA-4.0';
  if (s.includes('cc by-sa 3')) return 'CC-BY-SA-3.0';
  if (s.includes('cc by-sa 2.5')) return 'CC-BY-SA-2.5';
  if (s.includes('cc by-sa 2')) return 'CC-BY-SA-2.0';
  if (s.includes('cc by 4')) return 'CC-BY-4.0';
  if (s.includes('cc by 3')) return 'CC-BY-3.0';
  if (s.includes('cc by 2.5')) return 'CC-BY-2.5';
  if (s.includes('cc by 2')) return 'CC-BY-2.0';
  if (s.includes('cc-by-sa')) return 'CC-BY-SA-4.0';
  if (s.includes('cc-by') || s.includes('cc by')) return 'CC-BY-4.0';
  if (s.includes('cc0') || s.includes('public domain dedication')) return 'CC0';
  if (s.includes('pd-trivial') || s.includes('trivial')) return 'PD-trivial';
  if (s.includes('us government') || s.includes('u.s. government') || s.includes('nasa'))
    return 'PD-NASA';
  if (s.includes('government open data license') || s.includes('godl')) return 'GODL-India';
  if (s.includes('public domain')) return 'PD-Old';
  // No licence can be read from the string: an agency name is not a licence.
  return UNVERIFIED_LICENSE;
}

export function inferAgencyFromCuratedString(raw: string, fallback: string): string {
  const s = raw.toLowerCase();
  if (s.includes('nasa')) return 'NASA';
  if (s.includes('esa')) return 'ESA';
  if (s.includes('jaxa')) return 'JAXA';
  if (s.includes('isro')) return 'ISRO';
  if (s.includes('cnsa')) return 'CNSA';
  if (s.includes('roscosmos')) return 'Roscosmos';
  if (s.includes('uae') || s.includes('mbrsc')) return 'MBRSC (UAE Space Agency)';
  if (s.includes('spacex')) return 'SpaceX';
  if (s.includes('blue origin')) return 'Blue Origin';
  return fallback;
}

export async function loadPreviousManifest(): Promise<ProvenanceManifest | null> {
  try {
    const raw = await readFile(PROVENANCE_OUT, 'utf8');
    return JSON.parse(raw) as ProvenanceManifest;
  } catch {
    return null;
  }
}

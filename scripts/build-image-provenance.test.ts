import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildWikimediaEntry,
  inferLicenseFromCuratedString,
  setPreviousManifestEntries,
  UNVERIFIED_LICENSE,
} from './build-image-provenance.ts';
import { isAllowedLicense } from './license-allowlist.ts';

// The Glonass K1 photo is CC BY-SA 2.0 by a Flickr user; the agency-name guess
// shipped it as PD-Russia credited "Roscosmos" (rights pass, 2026-12-26).
const GLONASS = {
  localPath: 'static/images/earth-objects/glonass/01.jpg',
  filename: 'Russian Navigation Spacecraft Glonass K1 at CeBIT.jpg',
  fallbackAuthor: 'Roscosmos',
  fallbackAgency: 'Roscosmos',
  fallbackLicense: 'PD-Russia',
  fallbackLicenseUrl: null,
  fallbackLicenseRationale: 'guess',
  modifications: ['reencoded-jpeg'],
};

function commonsReturns(page: Record<string, unknown> | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: page !== null,
      json: async () => ({ query: { pages: page ? { '1': page } : {} } }),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  setPreviousManifestEntries([]);
});

describe('buildWikimediaEntry never guesses a licence', () => {
  it('marks a Commons miss with no verified earlier row as unverified, which the allowlist refuses', async () => {
    commonsReturns(null);
    const e = await buildWikimediaEntry({ ...GLONASS, filename: `miss-${Date.now()}-a.jpg` });
    expect(e.license_short).toBe(UNVERIFIED_LICENSE);
    expect(isAllowedLicense(e.license_short)).toBe(false);
  });

  it('carries a verified earlier row forward when Commons misses', async () => {
    commonsReturns(null);
    const filename = `miss-${Date.now()}-b.jpg`;
    setPreviousManifestEntries([
      {
        path: '/images/earth-objects/glonass/01.jpg',
        title: `File:${filename}`,
        author: 'Jürgen Treutler',
        license_short: 'CC-BY-SA-2.0',
        license_url: 'https://creativecommons.org/licenses/by-sa/2.0',
        license_rationale: 'CC BY-SA 2.0',
        pageid: 13600000,
        revid: 1,
      },
    ]);
    const e = await buildWikimediaEntry({ ...GLONASS, filename });
    expect(e.license_short).toBe('CC-BY-SA-2.0');
    expect(e.author).toBe('Jürgen Treutler');
    expect(e.pageid).toBe(13600000);
  });

  it('does not carry forward an earlier row that was itself never verified', async () => {
    commonsReturns(null);
    const filename = `miss-${Date.now()}-c.jpg`;
    setPreviousManifestEntries([
      {
        path: '/images/earth-objects/glonass/01.jpg',
        title: `File:${filename}`,
        author: 'Roscosmos',
        license_short: 'PD-Russia',
        license_url: null,
        license_rationale: 'guess',
        pageid: null,
        revid: null,
      },
    ]);
    const e = await buildWikimediaEntry({ ...GLONASS, filename });
    expect(e.license_short).toBe(UNVERIFIED_LICENSE);
  });

  it('marks a Commons licence outside the allowlist as unverified, not as the agency guess', async () => {
    commonsReturns({
      pageid: 5,
      lastrevid: 6,
      title: 'File:x.jpg',
      imageinfo: [{ extmetadata: { LicenseShortName: { value: 'Attribution' } } }],
    });
    const e = await buildWikimediaEntry({ ...GLONASS, filename: `attribution-${Date.now()}.jpg` });
    expect(e.license_short).toBe(UNVERIFIED_LICENSE);
  });

  it('reads a PD-RU-exempt template as PD-Russia, not as an expired-term PD-Old', async () => {
    commonsReturns({
      pageid: 7,
      lastrevid: 8,
      title: 'File:y.jpg',
      imageinfo: [
        {
          extmetadata: {
            LicenseShortName: { value: 'Public domain' },
            License: { value: 'pd-ru-exempt' },
          },
        },
      ],
    });
    const e = await buildWikimediaEntry({ ...GLONASS, filename: `pdru-${Date.now()}.jpg` });
    expect(e.license_short).toBe('PD-Russia');
  });
});

describe('inferLicenseFromCuratedString', () => {
  it('returns unverified for a string it cannot read, instead of PD-Old', () => {
    expect(inferLicenseFromCuratedString('some licence nobody wrote down')).toBe(
      UNVERIFIED_LICENSE,
    );
  });

  it('still reads a plain public-domain string as PD-Old', () => {
    expect(inferLicenseFromCuratedString('Public domain')).toBe('PD-Old');
  });
});

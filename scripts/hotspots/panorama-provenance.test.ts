import { describe, it, expect } from 'vitest';
import { buildPanoramaProvenanceEntry } from './provenance';

const entry = (license: Parameters<typeof buildPanoramaProvenanceEntry>[0]['license']) =>
  buildPanoramaProvenanceEntry({
    siteId: 'x',
    publicPath: '/images/hotspots/moon/x/tier3-pan.jpg',
    sourceLabel: 'label',
    sourceUrl: 'https://example.org/x.jpg',
    attribution: 'someone',
    license,
    caption: 'caption',
  });

describe('buildPanoramaProvenanceEntry agency + licence (0.9.8)', () => {
  it('credits each licence to its own agency, not CNSA', () => {
    expect(entry('ISRO-EDU').agency).toBe('ISRO');
    expect(entry('JAXA-OPEN').agency).toBe('JAXA');
    expect(entry('PD-Russia').agency).toBe('Roscosmos');
    expect(entry('SpaceIL-EDU').agency).toBe('SpaceIL');
    expect(entry('PD-NASA').agency).toBe('NASA');
    expect(entry('CNSA-EDU').agency).toBe('CNSA');
  });

  it('takes ISRO / JAXA / Soviet licence URL and rationale from the allowlist', () => {
    expect(entry('ISRO-EDU').license_url).toContain('isro.gov.in');
    expect(entry('JAXA-OPEN').license_url).toContain('jaxa.jp');
    expect(entry('PD-Russia').license_rationale).not.toContain('China National Space');
  });

  it('credits a fair-use panorama to the agency the config names', () => {
    const luna = buildPanoramaProvenanceEntry({
      siteId: 'luna17',
      publicPath: '/images/hotspots/moon/luna17/tier3-pan.jpg',
      sourceLabel: 'label',
      sourceUrl: 'https://upload.wikimedia.org/wikipedia/en/8/86/Lk101.jpg',
      attribution: 'someone',
      license: 'fair-use-agency',
      agency: 'Roscosmos',
      caption: 'caption',
    });
    expect(luna.agency).toBe('Roscosmos');
    expect(luna.license_short).toBe('fair-use-agency');
    expect(luna.license_url).toContain('copyright.gov');
  });

  it('keeps CNSA and NASA wording unchanged', () => {
    expect(entry('CNSA-EDU').license_url).toBe('https://www.cnsa.gov.cn/english/');
    expect(entry('PD-NASA').license_rationale).toContain('17 U.S.C. §105');
  });
});

import { describe, expect, it } from 'vitest';
import { plainText } from './commons-text.ts';

describe('plainText (Commons extmetadata → credit text)', () => {
  it('drops hidden elements, so the "Unknown author" template is not read twice', () => {
    expect(plainText('Unknown author<span style="display: none;">Unknown author</span>')).toBe(
      'Unknown author',
    );
  });

  it('keeps visible markup text and collapses whitespace', () => {
    expect(plainText('<a href="x">NASA</a> /\n <b>JPL</b>')).toBe('NASA / JPL');
  });

  it('leaves no tag behind when stripping one reveals another', () => {
    expect(plainText('<<b>script>alert(1)')).toBe('scriptalert(1)');
    expect(plainText('<scr<b>ipt>x')).toBe('iptx');
    expect(
      plainText('<s<i style="display:none">a</i>pan style="display:none">b</s') ?? '',
    ).not.toMatch(/[<>]/);
  });

  it('decodes character references, since the credit is rendered as text, not HTML', () => {
    expect(plainText('Charles &amp; Maggie Boyer')).toBe('Charles & Maggie Boyer');
    expect(plainText('Texas A&amp;M &#8211; &quot;x&quot; &#x27;y&#39;&nbsp;z')).toBe(
      'Texas A&M – "x" \'y\' z',
    );
    expect(plainText('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;');
    expect(plainText('&lt;script&gt;x') ?? '').not.toMatch(/[<>]/);
  });

  it('returns null for empty input', () => {
    expect(plainText('')).toBeNull();
    expect(plainText('<span style="display:none">x</span>')).toBeNull();
  });
});

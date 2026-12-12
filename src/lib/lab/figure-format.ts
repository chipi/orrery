/**
 * Locale-aware number text for figures (DOM readouts, canvas labels, alt text). Pure: callers
 * pass `getLocale()`, so tests pin a locale. Never `toFixed`/`String(n)`: a German reader sees
 * `1,5`, an Arabic reader sees their digits (the same `Intl.NumberFormat` the rest of the app uses).
 */

const cache = new Map<string, Intl.NumberFormat>();

function nf(locale: string, maxFrac: number): Intl.NumberFormat {
  const key = `${locale}|${maxFrac}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { maximumFractionDigits: maxFrac });
    cache.set(key, f);
  }
  return f;
}

/** About three significant digits: 1234 -> "1,234", 12.34 -> "12.3", 1.234 -> "1.23". */
export function fmtNumber(v: number, locale: string): string {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  const frac = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a === 0 ? 0 : a >= 0.01 ? 3 : 4;
  return nf(locale, frac).format(v);
}

/** Exactly `digits` decimals (a figure's fixed-precision readout): 1.5 -> "1.50" at 2. */
export function fmtFixed(v: number, digits: number, locale: string): string {
  if (!Number.isFinite(v)) return '—';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
}

const SI = ['', 'k', 'M', 'G', 'T'];

/**
 * A quantity with an SI prefix on the unit where it reads better: 12 000 000 N -> "12 MN",
 * 9.81 m/s2 -> "9.81 m/s²". `prefix: false` keeps the unit bare (kg, m/s²).
 */
export function fmtQuantity(
  v: number,
  unit: string,
  locale: string,
  opts: { prefix?: boolean } = {},
): string {
  const pretty = prettyUnit(unit);
  if (!opts.prefix || !Number.isFinite(v) || v === 0) {
    return `${fmtNumber(v, locale)} ${pretty}`.trim();
  }
  const a = Math.abs(v);
  const tier = Math.min(SI.length - 1, Math.max(0, Math.floor(Math.log10(a) / 3)));
  return `${fmtNumber(v / 10 ** (tier * 3), locale)} ${SI[tier]}${pretty}`.trim();
}

/**
 * Isolate a number-with-unit as an LTR run (U+2066 ... U+2069) for DOM text that can sit in an RTL
 * paragraph: bare, "100 kg" reorders to "kg 100" in Arabic. DOM readouts only; canvas text is LTR
 * already and alt text stays plain.
 */
export const ltr = (s: string): string => `⁦${s}⁩`;

/**
 * Isolate every number with its unit inside a finished sentence, for canvas text that a figure
 * draws in the page's direction: in Arabic, "Venus 10°" and "Entry, 5.55 d" otherwise reorder to
 * "°10" and "d 5.55" (the unit often comes from the message template, not the parameter).
 */
const NUMBER_WITH_UNIT = new RegExp(
  '[-\\u2212]?\\d(?:[\\d.,\\u00a0\\u202f]*\\d)?(?:[ \\u00a0]?(?:°|km/s|km|min|d|g)(?!\\p{L}))?',
  'gu',
);
export const ltrNumbers = (s: string): string => s.replace(NUMBER_WITH_UNIT, ltr);

/** The kernel's ASCII unit as a reader sees it: m/s2 -> m/s², km2/s2 -> km²/s². */
export const prettyUnit = (unit: string): string =>
  unit.replace('km2/s2', 'km²/s²').replace('m/s2', 'm/s²');

/**
 * The flight-map filmstrip's craft silhouettes (operator 2026-12-16, round 6): filled hulls with
 * a cylinder shade, gold Kapton on the LM descent stage and the probe bus, the Saturn V's roll
 * pattern, flames and plasma in gold. One SVG per IconKind, viewBox 60 x 72, drawn onto the
 * canvas as an image (FlightMapCanvas); proportions follow the real craft where it shows (the CM
 * 3.9 m across, the SM 7.4 m long), widths exaggerated where a 36 px cell needs it.
 */
import type { IconKind } from './flight-maps';

const INK = '136,159,231';
const GOLD = '255,200,80';
const DARK = '#0b0f1c';
const BELL = '#151c33';
const OL = `stroke="rgba(${INK},0.95)" stroke-width=".7" stroke-linejoin="round"`;

const DEFS = `<defs>
<linearGradient id="h" x1="0" x2="1"><stop offset="0" stop-color="rgba(${INK},0.55)"/><stop offset="0.5" stop-color="rgba(${INK},0.24)"/><stop offset="1" stop-color="${DARK}"/></linearGradient>
<linearGradient id="hv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(${INK},0.55)"/><stop offset="0.5" stop-color="rgba(${INK},0.24)"/><stop offset="1" stop-color="${DARK}"/></linearGradient>
<linearGradient id="cm" x1="0" x2="1"><stop offset="0" stop-color="rgba(${INK},0.7)"/><stop offset="0.5" stop-color="rgba(${INK},0.32)"/><stop offset="1" stop-color="${DARK}"/></linearGradient>
<linearGradient id="foil" x1="0" x2="1"><stop offset="0" stop-color="rgba(${GOLD},0.75)"/><stop offset="0.5" stop-color="rgba(${GOLD},0.38)"/><stop offset="1" stop-color="#2a2110"/></linearGradient>
<linearGradient id="asc" x1="0" x2="1"><stop offset="0" stop-color="rgba(${INK},0.5)"/><stop offset="0.6" stop-color="rgba(${INK},0.2)"/><stop offset="1" stop-color="${DARK}"/></linearGradient>
<linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset="0.3" stop-color="rgba(${GOLD},0.95)"/><stop offset="1" stop-color="rgba(${GOLD},0)"/></linearGradient>
<linearGradient id="flL" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff3cf"/><stop offset="0.3" stop-color="rgba(${GOLD},0.95)"/><stop offset="1" stop-color="rgba(${GOLD},0)"/></linearGradient>
<linearGradient id="pl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="rgba(${GOLD},0.7)"/><stop offset="1" stop-color="rgba(${GOLD},0)"/></linearGradient>
<radialGradient id="sh" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#fff3cf"/><stop offset=".5" stop-color="rgba(${GOLD},0.9)"/><stop offset="1" stop-color="rgba(${GOLD},0.2)"/></radialGradient>
<linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(${INK},0.28)"/><stop offset="1" stop-color="rgba(${INK},0)"/></linearGradient>
</defs>`;

/** A vertical CSM, CM apex at `y`, scale `k`; `bell` false hides the SM's engine bell (in the SLA). */
function csmV(cx: number, y: number, k: number, bell = true): string {
  const w = 3.9 * k;
  const cm = 3.4 * k;
  const sm = 7.4 * k;
  let o = `<path d="M${cx} ${y} L${cx + w / 2} ${y + cm} L${cx - w / 2} ${y + cm}Z" fill="url(#cm)" ${OL}/>
<rect x="${cx - w / 2}" y="${y + cm}" width="${w}" height="${sm}" fill="url(#h)" ${OL}/>
<rect x="${cx - w / 2}" y="${y + cm + sm * 0.35}" width="${w}" height="${sm * 0.12}" fill="rgba(${INK},0.55)" opacity=".7"/>`;
  if (bell)
    o += `<path d="M${cx - w * 0.2} ${y + cm + sm} L${cx + w * 0.2} ${y + cm + sm} L${cx + w * 0.3} ${y + cm + sm + 2.4 * k} L${cx - w * 0.3} ${y + cm + sm + 2.4 * k}Z" fill="${BELL}" ${OL}/>`;
  return o;
}

/** A horizontal CSM pointing right, the bell at `x`. */
function csmH(x: number, cy: number, k: number): string {
  const w = 3.9 * k;
  const cm = 3.4 * k;
  const sm = 7.4 * k;
  const s = x + 2.4 * k;
  return `<path d="M${x} ${cy - w * 0.3} L${s} ${cy - w * 0.2} L${s} ${cy + w * 0.2} L${x} ${cy + w * 0.3}Z" fill="${BELL}" ${OL}/>
<rect x="${s}" y="${cy - w / 2}" width="${sm}" height="${w}" fill="url(#hv)" ${OL}/>
<rect x="${s + sm * 0.35}" y="${cy - w / 2}" width="${sm * 0.12}" height="${w}" fill="rgba(${INK},0.55)" opacity=".7"/>
<path d="M${s + sm} ${cy - w / 2} L${s + sm + cm} ${cy} L${s + sm} ${cy + w / 2}Z" fill="url(#cm)" ${OL}/>`;
}

/** An upright LM: the descent stage's top at `y` (gold octagonal box), the ascent stage above,
 *  legs down to `foot` when given. */
function lm(
  cx: number,
  y: number,
  k: number,
  { ascent = true, descent = true, foot = null as number | null } = {},
): string {
  let o = '';
  const dw = 9.4 * k;
  const dh = 3.2 * k;
  if (descent) {
    if (foot != null)
      for (const s of [-1, 1])
        o += `<path d="M${cx + s * dw * 0.42} ${y + dh * 0.4} L${cx + s * dw * 0.72} ${foot - 0.6} M${cx + s * dw * 0.48} ${y + dh} L${cx + s * dw * 0.68} ${foot - 3}" stroke="rgba(${INK},0.85)" stroke-width="${0.55 * k}" fill="none"/>
<ellipse cx="${cx + s * dw * 0.74}" cy="${foot - 0.4}" rx="${0.9 * k}" ry="${0.35 * k}" fill="rgba(${INK},0.85)"/>`;
    o += `<path d="M${cx - dw / 2 + 1.2 * k} ${y} H${cx + dw / 2 - 1.2 * k} L${cx + dw / 2} ${y + k} V${y + dh} H${cx - dw / 2} V${y + k}Z" fill="url(#foil)" ${OL}/>
<path d="M${cx - dw * 0.18} ${y + dh * 0.15} V${y + dh * 0.95} M${cx + dw * 0.18} ${y + dh * 0.15} V${y + dh * 0.95}" stroke="rgba(${GOLD},0.35)" stroke-width=".4" opacity=".6"/>`;
  }
  if (ascent) {
    const aw = 4.3 * k;
    const ah = 3.8 * k;
    o += `<path d="M${cx - aw / 2} ${y} L${cx - aw / 2 - 0.5 * k} ${y - ah * 0.55} L${cx - aw * 0.25} ${y - ah} H${cx + aw * 0.3} L${cx + aw / 2 + 0.6 * k} ${y - ah * 0.5} L${cx + aw / 2} ${y}Z" fill="url(#asc)" ${OL}/>
<path d="M${cx - aw * 0.32} ${y - ah * 0.62} l${aw * 0.18} ${-ah * 0.12} v${ah * 0.24}z" fill="${DARK}"/>
<rect x="${cx - 0.4 * k}" y="${y - ah - 0.9 * k}" width="${0.8 * k}" height="${0.9 * k}" fill="rgba(${INK},0.85)"/>
<rect x="${cx - aw / 2 - 0.9 * k}" y="${y - ah * 0.45}" width="${0.5 * k}" height="${0.9 * k}" fill="${BELL}"/><rect x="${cx + aw / 2 + 0.5 * k}" y="${y - ah * 0.45}" width="${0.5 * k}" height="${0.9 * k}" fill="${BELL}"/>`;
  }
  return o;
}

const flameDown = (cx: number, y: number, w: number, h: number) =>
  `<path d="M${cx - w / 2} ${y} Q${cx} ${y + h * 0.25} ${cx + w / 2} ${y} L${cx + w * 0.12} ${y + h} L${cx - w * 0.12} ${y + h}Z" fill="url(#fl)"/>`;
const flameLeft = (x: number, cy: number, w: number, h: number) =>
  `<path d="M${x} ${cy - h / 2} Q${x - w * 0.25} ${cy} ${x} ${cy + h / 2} L${x - w} ${cy + h * 0.12} L${x - w} ${cy - h * 0.12}Z" fill="url(#flL)"/>`;

function saturnV(): string {
  const cx = 30;
  const half = (m: number) => (m * 0.87) / 2;
  let o = '';
  for (const s of [-1, 1])
    o += `<path d="M${cx + s * half(10)} 61 L${cx + s * (half(10) + 2.6)} 66.5 L${cx + s * half(10)} 66.5Z" fill="rgba(${INK},0.35)" ${OL}/>`;
  o += `<path d="M${cx - 3.2} 66.5 h6.4 l.8 2.6 h-8z" fill="${BELL}" ${OL}/>`;
  o += `<rect x="${cx - half(10)}" y="46" width="${half(10) * 2}" height="20.5" fill="url(#h)" ${OL}/>`;
  o += `<rect x="${cx - half(10)}" y="54" width="${half(10)}" height="7" fill="${DARK}"/><rect x="${cx}" y="61" width="${half(10)}" height="5.5" fill="${DARK}" opacity=".85"/>`;
  o += `<rect x="${cx - half(10)}" y="46" width="${half(10) * 2}" height="1.6" fill="${DARK}"/>`;
  o += `<rect x="${cx - half(10)}" y="31" width="${half(10) * 2}" height="15" fill="url(#h)" ${OL}/>`;
  o += `<rect x="${cx - half(10)}" y="31" width="${half(10) * 2}" height="1.4" fill="${DARK}"/>`;
  o += `<path d="M${cx - half(6.6)} 28.5 H${cx + half(6.6)} L${cx + half(10)} 31 H${cx - half(10)}Z" fill="rgba(${INK},0.3)" ${OL}/>`;
  o += `<rect x="${cx - half(6.6)}" y="18" width="${half(6.6) * 2}" height="10.5" fill="url(#h)" ${OL}/>`;
  o += `<rect x="${cx - half(6.6)}" y="24.5" width="${half(6.6)}" height="4" fill="${DARK}"/>`;
  o += `<rect x="${cx - half(6.6)}" y="17.2" width="${half(6.6) * 2}" height=".9" fill="${DARK}" opacity=".8"/>`;
  o += `<path d="M${cx - half(3.9)} 12.5 H${cx + half(3.9)} L${cx + half(6.6)} 17.2 H${cx - half(6.6)}Z" fill="url(#h)" ${OL}/>`;
  o += `<rect x="${cx - half(3.9)}" y="10" width="${half(3.9) * 2}" height="2.5" fill="url(#h)" ${OL}/>`;
  o += `<path d="M${cx} 6.6 L${cx + half(3.9)} 10 H${cx - half(3.9)}Z" fill="url(#cm)" ${OL}/>`;
  o += `<path d="M${cx} 1.5 V6.6" stroke="rgba(${INK},0.9)" stroke-width=".9"/><rect x="${cx - 0.75}" y="2.6" width="1.5" height="2.6" rx=".4" fill="rgba(${INK},0.4)" ${OL}/>`;
  return o;
}

/** The S-IVB with the CSM in the SLA on top; `flame` under its J-2. */
function sivbStack(cx: number, top: number, flame: boolean): string {
  const k = 1.6;
  const w = 6.6 * k;
  let o = csmV(cx, top, k, false);
  const smEnd = top + 3.4 * k + 7.4 * k;
  o += `<path d="M${cx - 1.95 * k} ${smEnd} H${cx + 1.95 * k} L${cx + w / 2} ${smEnd + 6} H${cx - w / 2}Z" fill="url(#h)" ${OL}/>`;
  const sb = smEnd + 6;
  o += `<rect x="${cx - w / 2}" y="${sb}" width="${w}" height="20" fill="url(#h)" ${OL}/>`;
  o += `<rect x="${cx - w / 2}" y="${sb + 13}" width="${w / 2}" height="7" fill="${DARK}"/><rect x="${cx - w / 2}" y="${sb}" width="${w}" height="1.2" fill="${DARK}" opacity=".8"/>`;
  o += `<path d="M${cx - 1.8} ${sb + 20} h3.6 l1.2 3.2 h-6z" fill="${BELL}" ${OL}/>`;
  if (flame) o = flameDown(cx, sb + 23.2, 6.5, 70 - sb - 23) + o;
  return o;
}

/** The LM rotated onto the docked CSM's nose. */
const dockedLm = `<g transform="translate(47.3 36) rotate(-90) translate(-30 -26)">${lm(30, 28, 1.9)}</g>`;

/** A deep-space probe side-on: bus with a gold blanket, high-gain dish on top, two solar wings,
 *  engine bell below. */
function probe(cy = 34): string {
  let o = '';
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? 3 : 41;
    const w = 16;
    o += `<path d="M${s < 0 ? 19 : 41} ${cy + 1} H${s < 0 ? 22 : 38}" stroke="rgba(${INK},0.85)" stroke-width=".8"/>`;
    o += `<rect x="${x0}" y="${cy - 3.5}" width="${w}" height="9" fill="url(#hv)" ${OL}/>`;
    o += `<path d="M${x0 + w / 3} ${cy - 3.5} V${cy + 5.5} M${x0 + (2 * w) / 3} ${cy - 3.5} V${cy + 5.5} M${x0} ${cy + 1} H${x0 + w}" stroke="rgba(${INK},0.55)" stroke-width=".4"/>`;
  }
  o += `<rect x="22" y="${cy - 6}" width="16" height="14" fill="url(#h)" ${OL}/>`;
  o += `<rect x="22" y="${cy - 6}" width="16" height="4" fill="url(#foil)" opacity=".9"/>`;
  o += `<path d="M30 ${cy - 6} V${cy - 10}" stroke="rgba(${INK},0.9)" stroke-width=".8"/>`;
  o += `<path d="M19 ${cy - 10} Q30 ${cy - 19} 41 ${cy - 10} Z" fill="url(#cm)" ${OL}/>`;
  o += `<path d="M30 ${cy - 10} L30 ${cy - 16.5}" stroke="rgba(${INK},0.9)" stroke-width=".6"/>`;
  o += `<path d="M27.5 ${cy + 8} h5 l1.2 3.4 h-7.4z" fill="${BELL}" ${OL}/>`;
  return o;
}

const SHAPES: Record<IconKind, string> = {
  'stack-full': saturnV(),
  'stack-upper': sivbStack(30, 10, false),
  'burn-stage': sivbStack(30, 6, true),
  docked: csmH(6, 36, 2.6) + dockedLm,
  'docked-burn': flameLeft(8, 36, 8, 5.5) + csmH(8, 36, 2.45) + dockedLm,
  'lm-descend':
    flameDown(30, 46, 7, 22) +
    lm(30, 34, 2.6, { foot: 52 }) +
    `<path d="M28 43.2 h4 l1 3 h-6z" fill="${BELL}"/>`,
  'lm-surface':
    `<path d="M0 58 Q15 56.5 30 57.6 T60 57 V72 H0Z" fill="url(#rg)"/><ellipse cx="12" cy="63" rx="4" ry=".9" fill="rgba(${INK},0.35)" opacity=".7"/>` +
    lm(27, 44, 2.6, { foot: 58.6 }) +
    `<path d="M51 58 V40" stroke="rgba(${INK},0.85)" stroke-width=".8"/><rect x="51" y="40.5" width="7" height="4.6" fill="rgba(${INK},0.25)"/><rect x="51" y="40.5" width="3" height="2.4" fill="rgba(${INK},0.6)"/><path d="M54 41.3 h4 M54 42.5 h4 M51 43.7 h7" stroke="rgba(${INK},0.8)" stroke-width=".5"/>`,
  'lm-ascend':
    `<path d="M0 62 Q20 60.5 34 61.6 T60 61 V72 H0Z" fill="url(#rg)"/>` +
    lm(30, 50, 2.3, { ascent: false, foot: 62.4 }) +
    flameDown(30, 33, 5, 17) +
    lm(30, 33, 2.3, { descent: false }),
  'csm-burn': flameDown(30, 50, 7, 20) + csmV(30, 10, 3.2),
  'capsule-entry':
    `<path d="M20 44 L14 6 M30 46 L30 4 M40 44 L46 6" stroke="url(#pl)" stroke-width="5" stroke-linecap="round" opacity=".8"/>` +
    `<path d="M30 24 L44 46 Q30 52 16 46Z" fill="url(#cm)" ${OL}/>` +
    `<path d="M16 46 Q30 52 44 46 Q30 56 16 46Z" fill="url(#sh)"/><path d="M14 47 Q30 60 46 47" fill="none" stroke="rgba(${GOLD},0.8)" stroke-width="1.4" opacity=".6"/>`,
  'capsule-chutes':
    [-14, 0, 14]
      .map((dx) => {
        const x = 30 + dx;
        const y = dx ? 15 : 11;
        return `<path d="M${x - 8} ${y} Q${x} ${y - 13} ${x + 8} ${y} Z" fill="rgba(${INK},0.3)" ${OL}/><path d="M${x - 8} ${y} Q${x - 4} ${y - 10} ${x} ${y - 9.6} L${x} ${y} Z" fill="rgba(${GOLD},0.75)" opacity=".85"/><path d="M${x - 8} ${y} L30 45 M${x + 8} ${y} L30 45" stroke="rgba(${INK},0.6)" stroke-width=".35"/>`;
      })
      .join('') +
    `<path d="M30 42 L35 50 Q30 52 25 50Z" fill="url(#cm)" ${OL}/>` +
    `<path d="M0 60 Q8 58.5 15 60 T30 60 T45 60 T60 60 V72 H0Z" fill="url(#rg)"/><path d="M22 59.6 q8 -2 16 0" stroke="rgba(${INK},0.8)" stroke-width=".6" fill="none" opacity=".7"/>`,
  probe: probe(),
  'probe-burn': flameDown(30, 45.4, 6, 24) + probe(),
  aeroshell:
    `<path d="M18 44 L12 6 M30 46 L30 4 M42 44 L48 6" stroke="url(#pl)" stroke-width="5" stroke-linecap="round" opacity=".8"/>` +
    `<path d="M22 30 H38 L46 44 H14Z" fill="url(#cm)" ${OL}/>` +
    `<rect x="25" y="26.5" width="10" height="3.5" fill="url(#h)" ${OL}/>` +
    `<path d="M12 44 Q30 53 48 44 Q30 49 12 44Z" fill="url(#sh)"/>` +
    `<path d="M10 45 Q30 58 50 45" fill="none" stroke="rgba(${GOLD},0.8)" stroke-width="1.4" opacity=".6"/>`,
};

/** The silhouette's drawing box, in its own units. */
export const ICON_VIEW = { w: 60, h: 72 } as const;

/** A standalone SVG document for one kind, ready for an <img> or a canvas drawImage. Its
 *  intrinsic size is 4x the view box, so a 2x canvas never scales a raster up. */
export function filmstripIconSvg(kind: IconKind): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ICON_VIEW.w} ${ICON_VIEW.h}" width="${ICON_VIEW.w * 4}" height="${ICON_VIEW.h * 4}">${DEFS}${SHAPES[kind]}</svg>`;
}

/** Every kind the filmstrip can show. */
export const FILMSTRIP_ICON_KINDS = Object.keys(SHAPES) as IconKind[];

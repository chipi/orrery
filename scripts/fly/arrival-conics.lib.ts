/**
 * The arrival conics of a catalog mission (RFC-044 step 6e, decision 13), read from JPL Horizons'
 * planet-centred osculating elements around the insertion: the incoming hyperbola where it is
 * clean (inside a quarter of the sphere of influence, so the Sun no longer shapes it) and the first
 * orbit half a period after periapsis (at most a day: near periapsis the planet's oblateness swings
 * the osculating elements, Juno's semi-major axis by 4 %).
 */

/** One Horizons ELEMENTS row: JDTDB, EC, QR (km), IN (deg), A (km, negative: hyperbola), AD (km),
 *  PR (s), TA (deg). */
export interface ElementsRow {
  jd: number;
  ec: number;
  qr: number;
  inc: number;
  a: number;
  ad: number;
  pr: number;
  ta: number;
}

export interface ArrivalConics {
  /** The craft's closest approach in the window (JD TDB). */
  periapsisJd: number;
  hyperbola: { jd: number; vInfKms: number; rpKm: number; incDeg: number };
  orbit: { jd: number; rpKm: number; raKm: number; periodS: number; incDeg: number };
}

export function parseElements(text: string): ElementsRow[] {
  const body = text.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!body) throw new Error('no $$SOE block in the Horizons reply');
  // JDTDB, Calendar, EC, QR, IN, OM, W, Tp, N, MA, TA, A, AD, PR
  return body
    .trim()
    .split('\n')
    .map((l) => l.split(',').map((s) => s.trim()))
    .map((r) => ({
      jd: +r[0],
      ec: +r[2],
      qr: +r[3],
      inc: +r[4],
      ta: +r[10],
      a: +r[11],
      ad: +r[12],
      pr: +r[13],
    }));
}

const radius = (r: ElementsRow) =>
  (r.a * (1 - r.ec * r.ec)) / (1 + r.ec * Math.cos((r.ta * Math.PI) / 180));

export function fitArrivalConics(rows: ElementsRow[], mu: number, soiKm: number): ArrivalConics {
  // The insertion is the periapsis where the hyperbola closes: the closest approach next to the
  // first bound row. A short first orbit (MESSENGER's 12 h) passes periapsis again in the window,
  // lower or not.
  const bound = rows.findIndex((r) => r.ec < 1 && rows[0].ec > 1);
  if (bound < 1) throw new Error('the window does not hold the capture (hyperbola, then orbit)');
  // Three hours either side: within the burn's reach, short of MESSENGER's next periapsis (12 h).
  const near = (r: ElementsRow) => Math.abs(r.jd - rows[bound].jd) <= 0.125;
  let peri = rows.findIndex(near);
  for (let i = peri; i < rows.length && near(rows[i]); i++)
    if (radius(rows[i]) < radius(rows[peri])) peri = i;
  const periapsisJd = rows[peri].jd;
  const inbound = rows.slice(0, peri).filter((r) => r.ec > 1 && radius(r) < soiKm / 4);
  const h = inbound[0];
  if (!h) throw new Error('no hyperbola inside a quarter of the sphere of influence');
  const after = rows.slice(peri).filter((r) => r.ec < 1);
  const settle = (r: ElementsRow) => Math.min(r.pr / 2, 86_400) / 86_400;
  const o = after.find((r) => r.jd - periapsisJd >= settle(r));
  if (!o) throw new Error('no closed orbit after periapsis in the window');
  return {
    periapsisJd,
    hyperbola: { jd: h.jd, vInfKms: Math.sqrt(-mu / h.a), rpKm: h.qr, incDeg: h.inc },
    orbit: { jd: o.jd, rpKm: o.qr, raKm: o.ad, periodS: o.pr, incDeg: o.inc },
  };
}

/** The hyperbola after a moon's pass that reshaped it (Galileo past Io, four hours before JOI):
 *  read an hour after the pass, still before periapsis. */
export function hyperbolaAfter(
  rows: ElementsRow[],
  mu: number,
  passJd: number,
  periapsisJd: number,
): { jd: number; vInfKms: number; rpKm: number } {
  const r = rows.find((x) => x.jd >= passJd + 1 / 24 && x.jd < periapsisJd && x.ec > 1);
  if (!r) throw new Error('no hyperbola between the pass and periapsis');
  return { jd: r.jd, vInfKms: Math.sqrt(-mu / r.a), rpKm: r.qr };
}

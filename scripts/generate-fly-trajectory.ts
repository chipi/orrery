/**
 * generate-fly-trajectory.ts — a /fly trajectory for a mission whose flybys have no /explore
 * trajectory file (static/data/trajectories/), built from the mission's own flight events.
 *
 * Without one, /fly draws a single Earth→destination ellipse and the ship is never at its flyby
 * planets (MESSENGER flew past nothing). With one, /fly's spline path runs through every flyby
 * body at its event date (fly-mission-apply remaps each labelled waypoint onto the body's
 * position). This writes:
 * - a labelled waypoint per launch, flyby of a body /fly knows (labelToPlanetId) and arrival;
 * - unlabelled cruise points between them, going round the Sun prograde: radius interpolated,
 *   angle advanced by the whole turns a coasting craft at that radius would make in the time
 *   (so Mercury-resonant legs loop, short legs do not);
 * - when the film runs on past the last flyby (flyPathDays: a beat's slow passage), the coast on
 *   from it, to the minute the film ends.
 * Output: static/data/fly-trajectories/<id>.json — /fly only; /explore's roster is unchanged.
 *
 *   npx tsx scripts/generate-fly-trajectory.ts <id>…
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { earthPos, destinationPos } from '../src/lib/physics/transfer/mission-arc';
import { flyPathDays, labelToPlanetId } from '../src/lib/fly-mission-apply';
import type { FlightTimelineEvent } from '../src/types/mission';
import { readMissionEvents } from './lib/mission-events-file';
import { dateToSimDay } from '../src/lib/sim-day';
import { lambert, propagateConic } from '../src/lib/physics/transfer/lambert';
import { MU_SUN_AU3_D2 } from '../src/lib/physics/util/constants';
import type { DestinationId } from '../src/lib/physics/transfer/lambert-grid.constants';
import { loadHorizonsOrbitsFromDisk } from '../src/lib/physics/ephemeris/horizons-orbits-disk';
import { loadMoonFromDisk } from '../src/lib/physics/ephemeris/moon-horizons-disk';

loadHorizonsOrbitsFromDisk();
loadMoonFromDisk();

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'static/data/fly-trajectories');
mkdirSync(OUT, { recursive: true });

interface MissionFile {
  departure_date: string;
  id: string;
  transit_days: number;
  flight?: { events?: FlightTimelineEvent[] };
}
const findMission = (id: string): MissionFile => {
  for (const d of readdirSync(resolve(ROOT, 'static/data/missions'), { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    try {
      const path = resolve(ROOT, 'static/data/missions', d.name, `${id}.json`);
      const raw = JSON.parse(readFileSync(path, 'utf8')) as MissionFile;
      return { ...raw, flight: { ...raw.flight, events: readMissionEvents(path).flight } };
    } catch {
      /* not in this folder */
    }
  }
  throw new Error(`no mission ${id}`);
};
/** First perihelion (AU) of the missions whose /fly window ends there, not at a body.
 *  Parker: P1 2018-11-06 at 24.8 million km (NASA). Solar Orbiter: P1 2020-06-15 at
 *  77 million km (ESA). */
const SUN_PERIHELION_AU: Record<string, number> = {
  'parker-solar-probe': 0.166,
  'solar-orbiter': 0.515,
};

/** Flybys of a body /fly has no ephemeris for, placed by where the craft was: heliocentric
 *  distance (AU) and the angle ahead of Earth, prograde. Giotto at Grigg-Skjellerup,
 *  1992-07-10: 215 million km (1.44 AU) from Earth (ESA, "Giotto's second comet encounter"),
 *  at the comet's 1992 perihelion distance, ~0.99 AU; the law of cosines then puts it ~91°
 *  from Earth, ahead, since Giotto's 0.73–1.04 AU orbit after the 1990 Earth flyby ran faster
 *  than Earth's (the side is inferred from that, not read). */
const ENCOUNTER_FIX: Record<string, { label: RegExp; r: number; aheadDeg: number }[]> = {
  giotto: [{ label: /grigg[-\s]skjellerup/i, r: 0.99, aheadDeg: 91 }],
};

/** The real path on from the last encounter for a mission that flies on past it
 *  (scripts/data/horizons/<id>.json, JPL Horizons, ecliptic J2000), or null. Voyager 1's film ends
 *  at one light-day from Earth in 2026, 46 years after Saturn. */
function horizonsTail(id: string): [string, number, number, number][] | null {
  try {
    return JSON.parse(readFileSync(resolve(ROOT, 'scripts/data/horizons', `${id}.json`), 'utf8'))
      .points;
  } catch {
    return null;
  }
}

/** The prograde conic from (r1, θ1) at MET t1 down to perihelion rp at MET tp: the
 *  eccentricity is the one whose inbound fall from r1 takes tp − t1 days. Returns the
 *  position at any MET in [t1, tp]. */
function perihelionLeg(r1: number, th1: number, t1: number, rp: number, tp: number) {
  const fall = (e: number) => {
    const a = rp / (1 - e);
    const cosNu = Math.min(1, Math.max(-1, ((rp * (1 + e)) / r1 - 1) / e));
    const nu = Math.acos(cosNu);
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2));
    const M = E - e * Math.sin(E);
    const n = (2 * Math.PI) / (365.25 * a ** 1.5);
    return { a, nu, n, days: M / n };
  };
  // From r1 = aphelion (the slowest fall, half a period) toward a near-parabola (faster).
  let lo = Math.max(1e-4, (r1 - rp) / (r1 + rp));
  let hi = 0.99;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (fall(mid).days > tp - t1) lo = mid;
    else hi = mid;
  }
  const e = (lo + hi) / 2;
  const { a, nu: nu1, n } = fall(e);
  const thP = th1 + nu1;
  return (met: number) => {
    const M = -n * (tp - met);
    let E = M;
    for (let i = 0; i < 50; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const nu = 2 * Math.atan(Math.sqrt((1 + e) / (1 - e)) * Math.tan(E / 2));
    const r = a * (1 - e * Math.cos(E));
    return { x: r * Math.cos(thP + nu), z: r * Math.sin(thP + nu) };
  };
}

const iso = (dep: string, met: number): string =>
  new Date(Date.parse(`${dep}T00:00:00Z`) + Math.round(met) * 86400000).toISOString().slice(0, 10);
/** An encounter at its UTC hour when its event gives one (Voyager 1 passed Saturn at 23:46 UT,
 *  MET 1164.99): the day alone put the flyby 23 hours early. */
const isoAt = (dep: string, met: number): string =>
  Number.isInteger(met)
    ? iso(dep, met)
    : new Date(Date.parse(`${dep}T00:00:00Z`) + Math.round(met * 1440) * 60000)
        .toISOString()
        .slice(0, 16) + 'Z';

for (const id of process.argv.slice(2)) {
  const m = findMission(id);
  const dep = m.departure_date as string;
  const depDay = dateToSimDay(dep) as number;
  const events: FlightTimelineEvent[] = m.flight?.events ?? [];
  const arrMet = flyPathDays(m);
  const anchors: {
    met: number;
    label: string;
    body: string;
    stays: boolean;
    x: number;
    z: number;
    /** Height above the ecliptic, AU (the body's, from JPL). */
    y: number;
  }[] = [];
  const pos = (body: DestinationId, met: number) => {
    const p =
      body === ('earth' as DestinationId)
        ? earthPos(depDay + met)
        : destinationPos(depDay + met, body);
    return { x: p.x, z: p.z, y: p.y ?? 0 };
  };
  anchors.push({
    met: 0,
    label: 'Launch',
    body: 'earth',
    stays: false,
    ...pos('earth' as DestinationId, 0),
  });
  for (const e of events) {
    if (e.met_days <= 0 || e.met_days > arrMet + 1) continue;
    if (e.type !== 'flyby' && e.type !== 'edl_or_oi' && e.type !== 'arrival') continue;
    const body = labelToPlanetId(e.label ?? '');
    const fix = ENCOUNTER_FIX[id]?.find((f) => f.label.test(e.label ?? ''));
    if (!body && fix && e.type === 'flyby') {
      const a = earthPos(depDay + e.met_days);
      const b = earthPos(depDay + e.met_days + 1);
      const th0 = Math.atan2(a.z, a.x);
      const prograde = Math.sign(Math.sin(Math.atan2(b.z, b.x) - th0)) || 1;
      const th = th0 + prograde * ((fix.aheadDeg * Math.PI) / 180);
      anchors.push({
        met: e.met_days,
        // unlabelled: /fly snaps a labelled waypoint onto its body, and there is none here
        label: '',
        body: 'encounter',
        stays: false,
        x: fix.r * Math.cos(th),
        z: fix.r * Math.sin(th),
        y: 0,
      });
      continue;
    }
    if (!body) continue;
    if (anchors.some((a) => Math.abs(a.met - e.met_days) < 1)) continue;
    anchors.push({
      met: e.met_days,
      label: e.label ?? body,
      body,
      stays: e.type !== 'flyby',
      ...pos(body, e.met_days),
    });
  }
  anchors.sort((a, b) => a.met - b.met);
  // Only when the path ends at the arrival body (else the spline would stop short of it:
  // NEAR's Eros is not a /fly body). Launch + arrival alone is fine for a target the transfer
  // ellipse can't reach (Giotto's Halley, e = 0.97).
  const rp = SUN_PERIHELION_AU[id];
  const tail = horizonsTail(id);
  // A path whose film runs on past its last flyby (a beat's slow passage, flight-beats.ts) coasts
  // on from it: Giotto past Grigg-Skjellerup, Vega 1 past Halley.
  const lastAnchor = anchors[anchors.length - 1];
  const runOn =
    !rp && !tail && anchors.length >= 2 && !lastAnchor.stays && arrMet - lastAnchor.met <= 30
      ? arrMet - lastAnchor.met
      : 0;
  if (
    !rp &&
    !tail &&
    !runOn &&
    (anchors.length < 2 || anchors[anchors.length - 1].met < arrMet - 2)
  ) {
    console.log(`${id}: skipped (${anchors.length} anchors, last at MET ${anchors.at(-1)?.met})`);
    continue;
  }
  type Waypoint = { date: string; label?: string; x: number; y: number; z: number };
  type Anchor = (typeof anchors)[number];
  let solved = 0;
  let estimated = 0;
  /** The path through `list`: each anchor, then the leg to the next — with the body while
   *  captured, on the coasting conic within one revolution, else the estimate. */
  const fill = (list: Anchor[], out: Waypoint[]) => {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      out.push({
        date: a.label ? isoAt(dep, a.met) : iso(dep, a.met),
        ...(a.label ? { label: a.label } : {}),
        x: +a.x.toFixed(4),
        y: +a.y.toFixed(4),
        z: +a.z.toFixed(4),
      });
      const b = list[i + 1];
      if (!b) break;
      const dt = b.met - a.met;
      const r0 = Math.hypot(a.x, a.z);
      const r1 = Math.hypot(b.x, b.z);
      const t0 = Math.atan2(a.z, a.x);
      const base = (((Math.atan2(b.z, b.x) - t0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const rAvg = (r0 + r1) / 2;
      const expected = ((2 * Math.PI) / (365.25 * rAvg ** 1.5)) * dt;
      const k = Math.max(0, Math.round((expected - base) / (2 * Math.PI)));
      const dTheta = base + 2 * Math.PI * k;
      // A point per ~15 days, and at least one per 8° of arc: a fixed step left Mercury-resonant
      // loops (88-day laps) as polygons with 70–85° corners on /fly.
      const n = Math.min(
        240,
        Math.max(2, Math.round(dt / 15), Math.ceil(dTheta / (Math.PI / 22.5))),
      );
      const push = (met: number, p: { x: number; z: number; y?: number }) =>
        out.push({
          date: iso(dep, met),
          x: +p.x.toFixed(4),
          y: +(p.y ?? 0).toFixed(4),
          z: +p.z.toFixed(4),
        });
      if (a.stays && a.body === b.body) {
        // Captured at a body (orbit insertion, then landing): the craft stays with it. Not
        // after a flyby — Rosetta's Earth passes were years apart.
        for (let j = 1; j < n; j++) {
          const met = a.met + (dt * j) / n;
          push(met, pos(a.body as DestinationId, met));
        }
        continue;
      }
      // Within one revolution, the real conic between the two encounters (Lambert, in 3D: the
      // plane through the Sun and both bodies' true positions). Resonant legs that loop the Sun
      // more than once keep the estimate.
      const legFrom = { x: a.x, y: a.z, z: a.y };
      const sol = k === 0 ? lambert(legFrom, { x: b.x, y: b.z, z: b.y }, dt, MU_SUN_AU3_D2) : null;
      const conic = sol ? propagateConic(legFrom, sol.v1, MU_SUN_AU3_D2) : null;
      if (conic) {
        solved += 1;
        for (let j = 1; j < n; j++) {
          const q = conic((dt * j) / n);
          push(a.met + (dt * j) / n, { x: q.x, z: q.y, y: q.z });
        }
        continue;
      }
      estimated += 1;
      for (let j = 1; j < n; j++) {
        const f = j / n;
        // A coasting craft dips toward perihelion between two encounters at similar radius.
        const r =
          r0 + (r1 - r0) * f - 0.12 * rAvg * Math.sin(Math.PI * f) * Math.min(1, dTheta / Math.PI);
        const th = t0 + dTheta * f;
        push(a.met + dt * f, {
          x: r * Math.cos(th),
          z: r * Math.sin(th),
          y: a.y + (b.y - a.y) * f,
        });
      }
    }
  };
  const waypoints: Waypoint[] = [];
  fill(anchors, waypoints);
  if (rp) {
    // The window ends at the first perihelion: a real conic down from the last anchor.
    const last = anchors[anchors.length - 1];
    const leg = perihelionLeg(
      Math.hypot(last.x, last.z),
      Math.atan2(last.z, last.x),
      last.met,
      rp,
      arrMet,
    );
    const n = Math.max(8, Math.round((arrMet - last.met) / 3));
    for (let j = 1; j <= n; j++) {
      const met = last.met + ((arrMet - last.met) * j) / n;
      const p = leg(met);
      waypoints.push({ date: iso(dep, met), x: +p.x.toFixed(4), y: 0, z: +p.z.toFixed(4) });
    }
  }
  if (runOn > 1) {
    // Coast on from the path's end on a two-body orbit about the Sun: the velocity from the last
    // two samples, leapfrog in quarter days. A comet's pull does not bend the path.
    const metOf = (w: Waypoint) =>
      (Date.parse(w.date.length > 10 ? w.date : `${w.date}T00:00:00Z`) -
        Date.parse(`${dep}T00:00:00Z`)) /
      86400000;
    const [a, b] = waypoints.slice(-2);
    const h = metOf(b) - metOf(a);
    const p = { x: b.x, y: b.z, z: b.y };
    const v = { x: (b.x - a.x) / h, y: (b.z - a.z) / h, z: (b.y - a.y) / h };
    const GM = 2.9591220828559115e-4; // AU^3/day^2, the Sun (IAU 2015 nominal)
    const acc = () => {
      const r = Math.hypot(p.x, p.y, p.z);
      const k = -GM / r ** 3;
      return { x: k * p.x, y: k * p.y, z: k * p.z };
    };
    // The path's last point is the film's end to the minute: /fly runs the samples over exactly
    // flyPathDays, and a day-rounded end shifted every encounter.
    const start = metOf(b);
    let g = acc();
    for (let met = start, next = start + 2; met < arrMet - 1e-9;) {
      const dt = Math.min(0.25, arrMet - met);
      v.x += (g.x * dt) / 2;
      v.y += (g.y * dt) / 2;
      v.z += (g.z * dt) / 2;
      p.x += v.x * dt;
      p.y += v.y * dt;
      p.z += v.z * dt;
      g = acc();
      v.x += (g.x * dt) / 2;
      v.y += (g.y * dt) / 2;
      v.z += (g.z * dt) / 2;
      met += dt;
      const last = met >= arrMet - 1e-9;
      if ((met >= next - 1e-9 && met <= arrMet - 1) || last) {
        waypoints.push({
          date: last ? isoAt(dep, arrMet) : iso(dep, Math.round(met)),
          x: +p.x.toFixed(4),
          y: +p.z.toFixed(4),
          z: +p.y.toFixed(4),
        });
        next += 2;
      }
    }
  }
  if (tail) {
    // The ephemeris joins the path at the last encounter. The scene draws the planets in the
    // ecliptic from their own elements, so the gap between the two at the join (Saturn: 0.05 AU
    // in the plane, Saturn's own 0.38 AU north of it) is closed over the first year. Z goes to
    // the scene's y: north of the ecliptic is up, as the flyby offsets above assume.
    const last = anchors[anchors.length - 1];
    const metOf = (date: string) =>
      (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${dep}T00:00:00Z`)) / 86400000;
    const join = tail.find((r) => Math.abs(metOf(r[0]) - last.met) < 1);
    if (!join) throw new Error(`${id}: no Horizons point at the last encounter (MET ${last.met})`);
    for (const [date, x, y, z] of tail) {
      const met = metOf(date);
      if (met <= last.met + 1) continue;
      const w = Math.max(0, 1 - (met - last.met) / 365);
      waypoints.push({
        date,
        x: +(x + w * (last.x - join[1])).toFixed(4),
        y: +(z - w * join[3]).toFixed(4),
        z: +(y + w * (last.z - join[2])).toFixed(4),
      });
    }
  }
  const file = {
    id,
    ...(rp ? { ends_at_perihelion_au: rp } : {}),
    _doc: 'Generated by scripts/generate-fly-trajectory.ts from the mission flight events (labelled waypoints are moved onto the body by /fly). Cruise points lie on the coasting conic between encounters (Lambert, in the ecliptic; no deep-space burns), or on an estimate for legs longer than one revolution.',
    waypoints,
  };
  writeFileSync(resolve(OUT, `${id}.json`), JSON.stringify(file, null, 1) + '\n');
  console.log(
    `${id}: ${anchors.length} anchors (${anchors.map((a) => a.label.split(' ')[0] || a.body).join(', ')}), ${waypoints.length} waypoints, ${solved} conic legs, ${estimated} estimated`,
  );
}

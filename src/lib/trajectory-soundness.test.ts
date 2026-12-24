/**
 * Trajectory soundness — Layer 1 of the /fly rendering validation
 * strategy (post-v0.2.0).
 *
 * For every mission under each `static/data/missions/<dest>/` folder this test builds the
 * outbound arc the same way `applyMissionAsLoaded` does
 * (mission-arc.transferEllipse for heliocentric bodies; fly-physics
 * moonOutboundArc for Moon) and asserts the soundness invariants.
 *
 * Run alone:
 *   npx vitest run src/lib/trajectory-soundness.test.ts --reporter=verbose
 *
 * Pass means: every mission's arc has the right shape, lands at the
 * right place, finite throughout, and matches what `spacecraftPos`
 * returns at depDay / midDay / arrDay. The /fly visualisation uses
 * exactly these arrays so this is the math-side guarantee that
 * nothing's broken before any pixel hits the screen.
 */

import { describe, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  earthPos,
  destinationPos,
  marsPos,
  returnArc,
  spacecraftPos,
  transferEllipse,
} from '$lib/physics/transfer/mission-arc';
import { missionDestToHeliocentricDestinationId } from './mission-dest';
import type { DestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import { moonOutboundArc, moonReturnArc } from './orbital/fly-physics';
import { MOON_VISUAL_DISTANCE } from '$lib/fly-physics-constants';

// The arcs' geometry does not depend on where the Moon stands: a fixed point at the visual
// distance (the schematic-phase moonPositionAtMet was retired, audit K11).
const moonAt = (): { x: number; z: number } => ({ x: MOON_VISUAL_DISTANCE, z: 0 });
import { dateToSimDay } from './sim-day';
import { expectCloseTo } from './test-helpers/expect-close';
import type { Mission } from '$types/mission';

// SCALE_3D matches src/routes/fly/+page.svelte's heliocentric scale.
// Moon-mode arcs are computed in scene units then divided by SCALE_3D
// to land in AU-space (the rest of the rendering pipeline expects AU).
const SCALE_3D = 80;
const ARC_STEPS = 200;

interface MissionFile {
  destDir: string;
  id: string;
  json: Mission;
  overlay: { type?: string };
}

function listMissionDataDirs(): string[] {
  const root = 'static/data/missions';
  return readdirSync(root).filter((name) => {
    if (name === 'index.json') return false;
    try {
      return statSync(join(root, name)).isDirectory();
    } catch {
      return false;
    }
  });
}

function loadAllMissions(): MissionFile[] {
  const out: MissionFile[] = [];
  for (const destDir of listMissionDataDirs()) {
    const dir = `static/data/missions/${destDir}`;
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const json = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Mission;
      // Editorial overlay carries `type` (e.g. "ROVER · ACTIVE",
      // "CREWED — SAMPLE RETURN") which /fly uses to detect round-trip.
      let overlay: { type?: string } = {};
      try {
        overlay = JSON.parse(readFileSync(`i18n-src/en-US/missions/${destDir}/${file}`, 'utf8'));
      } catch {
        // Some missions may not have an overlay yet — treat as one-way.
      }
      out.push({ destDir, id: json.id, json, overlay });
    }
  }
  return out;
}

const ALL_MISSIONS = loadAllMissions();
// /fly only renders heliocentric porkchop missions (Mars + Moon + the
// gas giants + Pluto / Ceres + Venus / Mercury). The 2026-06-07 #306
// global expansion added 9 missions whose targets — comets, asteroids,
// Sun polar orbits — have no porkchop arc on /fly; their trajectories
// are surfaced only on the /explore PATHS layer. Skip them here, and the
// L2 and L1 flights (W14, LISA Pathfinder), which fly their own Earth-centred transfer view.
const MISSIONS = ALL_MISSIONS.filter(
  (m) => !['comet', 'asteroid', 'sun', 'l2', 'l1'].includes(m.destDir),
);

/** Mirrors /fly's `applyMissionAsLoaded` flight-arc construction. */
function buildMissionArcs(m: MissionFile): {
  out: { x: number; z: number }[];
  ret: { x: number; z: number }[];
  timeline: { dep_day: number; flyby_day: number; arr_day: number };
  isMoon: boolean;
  isReturnTrip: boolean;
  heliDestinationId: DestinationId | null;
} {
  const { json, overlay } = m;
  const totalT = json.transit_days || 250;
  const depDay = dateToSimDay(json.departure_date) ?? 0;
  const missionType = (overlay.type ?? '').toUpperCase();
  const isReturnTrip = missionType.includes('SAMPLE RETURN') || missionType.includes('CREWED');
  const flybyOffset = totalT;
  const arrOffset = isReturnTrip ? totalT * 2 : totalT;
  const timeline = {
    dep_day: depDay,
    flyby_day: depDay + flybyOffset,
    arr_day: depDay + arrOffset,
  };
  // EARTH-orbit missions (Apollo 7/9, Mercury/Gemini/Skylab, Shuttle
  // LEO, ISS) use the cislunar branch — same as MOON — since there is
  // no heliocentric trajectory to draw for an Earth-orbit flight.
  const isMoon = json.dest === 'MOON' || json.dest === 'EARTH';

  if (isMoon) {
    // Moon-mode: scene-unit coords divided by SCALE_3D to land in AU.
    const moonPos = moonAt();
    const out = moonOutboundArc(moonPos, ARC_STEPS).map((p) => ({
      x: p.x / SCALE_3D,
      z: p.z / SCALE_3D,
    }));
    const ret = isReturnTrip
      ? moonReturnArc(moonPos, ARC_STEPS).map((p) => ({
          x: p.x / SCALE_3D,
          z: p.z / SCALE_3D,
        }))
      : [];
    return { out, ret, timeline, isMoon: true, isReturnTrip, heliDestinationId: null };
  }

  const heliDestinationId = missionDestToHeliocentricDestinationId(json.dest);
  if (!heliDestinationId) {
    throw new Error(`${json.id}: non-Moon mission missing heliocentric dest mapping`);
  }
  const earthDep = earthPos(timeline.dep_day);
  const destEnd =
    heliDestinationId === 'mars'
      ? marsPos(timeline.flyby_day)
      : destinationPos(timeline.flyby_day, heliDestinationId);
  const vInf = json.flight?.arrival?.v_infinity_km_s;
  const out = transferEllipse(earthDep, destEnd, ARC_STEPS, vInf);
  const ret = isReturnTrip
    ? returnArc(out[out.length - 1], earthPos(timeline.arr_day + (totalT - flybyOffset)), ARC_STEPS)
    : [];
  return { out, ret, timeline, isMoon: false, isReturnTrip, heliDestinationId };
}

describe('Trajectory soundness — every mission renders a valid arc', () => {
  it(`fixture loads expected counts (24 Mars + 42 Moon + 68 Earth + 12 outer + 9 inner)`, () => {
    const mars = MISSIONS.filter((m) => m.destDir === 'mars');
    const moon = MISSIONS.filter((m) => m.destDir === 'moon');
    const earth = MISSIONS.filter((m) => m.destDir === 'earth');
    const outer = MISSIONS.filter((m) =>
      ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'ceres'].includes(m.destDir),
    );
    const inner = MISSIONS.filter((m) => ['mercury', 'venus'].includes(m.destDir));
    // 2026-06-14 GH #341 — added 4 Mars (Mariner 9, Spirit, Opportunity,
    // Phoenix), 1 outer (Europa Clipper Jupiter-bound), 2 inner (Venus
    // pair Magellan + Akatsuki).
    // 2026-06-17 — added Sputnik 1 (Earth). 31 → 32.
    // 2026-07-10 — added Artemis 4 (Moon dogfood). 31 → 32 Moon.
    // 2026-07-12 — /programs Earth flights (Mercury freedom-7…, Gemini
    // 3/4/6a/7/8/12, Soyuz 1 & 11). 32 → 40 Earth.
    // 2026-10-20 — Artemis III became an Earth-orbit test (Moon → Earth); Artemis V added (Moon). 40 → 41 Earth, Moon unchanged.
    // 2026-11-15 — slice H added Kaguya and Chandrayaan-2 (Moon). 32 → 34 Moon.
    // 2026-11-15 — content4 added Artemis I (Moon) and STS-1, STS-51-L, STS-107 (Earth). 34 → 35 Moon, 41 → 44 Earth.
    // 2026-11-15 — content7 added Viking 2, Mars 2, MRO (Mars), Chang'e 2, IM-1 (Moon), Shenzhou 5 (Earth), Mariner 2 (Venus).
    // 2026-11-26 — the private Moon missions: Hakuto-R M1, ispace M2, Blue Ghost M1, IM-2, Peregrine M1. 37 → 42 Moon.
    // 2026-11-26 — the Shuttle-launched observatories: Hubble, Compton GRO, Chandra. 46 → 49 Earth.
    // 2026-11-27 — Crew Dragon Demo-2. 49 → 50 Earth.
    // 2026-11-27 — Shenzhou 12. 50 → 51 Earth.
    // 2026-11-27 — Soyuz TM-31. 51 → 52 Earth.
    // 2026-11-27 — Soyuz T-15. 52 → 54 Earth.
    // 2026-11-27 — STS-71. 53 → 54 Earth.
    // 2026-11-28 — SPHEREx. 54 → 55 Earth.
    // 2026-11-28 — Hitomi. 55 → 56 Earth.
    // 2026-11-28 — XMM-Newton. 56 → 57 Earth.
    // 2026-11-29 — Buran 1K1. 57 → 58 Earth. 2026-12-01 — Skylab 1. 58 → 59 Earth. Soyuz 19. 59 → 60 Earth. Salyut 7, Soyuz T-13. 60 → 62 Earth. 2026-12-03 — the six Vega payloads. 62 → 68 Earth.
    if (
      mars.length !== 24 ||
      moon.length !== 42 ||
      earth.length !== 68 ||
      outer.length !== 12 ||
      inner.length !== 9
    ) {
      throw new Error(
        `Expected 24 Mars + 42 Moon + 68 Earth + 12 outer + 9 inner; got ${mars.length} + ${moon.length} + ${earth.length} + ${outer.length} + ${inner.length}`,
      );
    }
  });

  for (const m of MISSIONS) {
    describe(`${m.destDir}/${m.id}`, () => {
      const arcs = buildMissionArcs(m);

      // ─── (a) Arc has 201 points (200 steps + 1) ──────────────────
      it('outbound arc has exactly 201 points', () => {
        if (arcs.out.length !== ARC_STEPS + 1) {
          throw new Error(`out.length = ${arcs.out.length}, expected ${ARC_STEPS + 1}`);
        }
      });

      // ─── (b) Every point is finite ────────────────────────────────
      it('every outbound point is finite (no NaN, no ±∞)', () => {
        for (let i = 0; i < arcs.out.length; i++) {
          const p = arcs.out[i];
          if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) {
            throw new Error(`out[${i}] not finite: (${p.x}, ${p.z})`);
          }
        }
      });

      // ─── (c) First point near launch position ─────────────────────
      it('outbound starts near Earth launch position (within V∞-shape envelope)', () => {
        const first = arcs.out[0];
        if (arcs.isMoon) {
          expectCloseTo(first.x, 0, 5 / SCALE_3D, `${m.id} Moon-mode first.x`);
          expectCloseTo(first.z, 0, 5 / SCALE_3D, `${m.id} Moon-mode first.z`);
        } else {
          // V∞ shaping (ADR-030) bends eccentricity without re-deriving
          // semi-major axis, so the first arc point sits up to ~0.1 AU
          // off Earth's exact position for missions with extreme V∞
          // (e.g. Mariner 4 flyby V∞ = 5.0 km/s vs 2.94 Hohmann baseline).
          // Tolerance reflects the documented model approximation envelope.
          const expected = earthPos(arcs.timeline.dep_day);
          const dist = Math.hypot(first.x - expected.x, first.z - expected.z);
          if (dist > 0.15) {
            throw new Error(
              `${m.id} outbound start ${dist.toFixed(3)} AU from Earth — exceeds V∞-shape envelope`,
            );
          }
        }
      });

      // ─── (d) Last point near destination ──────────────────────────
      it('outbound ends near destination', () => {
        const last = arcs.out[arcs.out.length - 1];
        if (arcs.isMoon) {
          const expected = moonAt();
          // Moon-mode arc terminates at moonPos / SCALE_3D.
          expectCloseTo(last.x, expected.x / SCALE_3D, 5 / SCALE_3D, `${m.id} Moon-mode last.x`);
          expectCloseTo(last.z, expected.z / SCALE_3D, 5 / SCALE_3D, `${m.id} Moon-mode last.z`);
        } else {
          const hid = arcs.heliDestinationId;
          // The outbound arc ends at the destination on flyby_day (fly-moon-arc buildArcs);
          // arr_day is the Earth return on a round trip.
          if (!hid) throw new Error(`${m.id}: missing heliDestinationId`);
          const expected =
            hid === 'mars'
              ? marsPos(arcs.timeline.flyby_day)
              : destinationPos(arcs.timeline.flyby_day, hid);
          const tol = hid === 'mars' ? 0.1 : 0.25;
          expectCloseTo(
            Math.hypot(last.x, last.z),
            Math.hypot(expected.x, expected.z),
            tol,
            `${m.id} heliocentric last point near destination`,
          );
        }
      });

      // ─── (e), (f), (g) spacecraftPos sanity ───────────────────────
      it('spacecraftPos(depDay) returns the start of the arc', () => {
        const sc = spacecraftPos(arcs.timeline.dep_day, arcs.timeline, arcs.out, arcs.ret);
        // Pre-launch returns out[0] with phase 'pre-launch' or 'outbound'
        // depending on === vs <=. Either way the position is the start.
        expectCloseTo(sc.pos.x, arcs.out[0].x, 1e-9, `${m.id} sc(depDay).pos.x`);
        expectCloseTo(sc.pos.z, arcs.out[0].z, 1e-9, `${m.id} sc(depDay).pos.z`);
      });

      it('spacecraftPos(flybyDay) sits at progress ≈ 0.5 (end of outbound arc)', () => {
        // The arc-progress halfway point is flyby_day, not (dep+arr)/2 —
        // /fly's flyby_day sits at 95% of transit time so the simulated
        // "midpoint by sim-day" doesn't match arc progress. Sampling at
        // flyby_day yields progress 0.5 for both one-way (end of outbound)
        // and round-trip (transition outbound→return) missions.
        const sc = spacecraftPos(arcs.timeline.flyby_day, arcs.timeline, arcs.out, arcs.ret);
        expectCloseTo(sc.progress, 0.5, 0.001, `${m.id} sc(flybyDay).progress`);
        // Position at flyby_day should be the last outbound vertex.
        const lastOut = arcs.out[arcs.out.length - 1];
        expectCloseTo(sc.pos.x, lastOut.x, 1e-9, `${m.id} sc(flybyDay).pos.x`);
        expectCloseTo(sc.pos.z, lastOut.z, 1e-9, `${m.id} sc(flybyDay).pos.z`);
      });

      it('spacecraftPos at arrival returns the end of the actual flown arc', () => {
        // One-way missions don't define `ret[]`, and spacecraftPos past
        // flyby_day for a one-way mission is undefined (no return arc).
        // The /fly visualisation stops the spacecraft at flyby_day for
        // one-way missions; round-trip missions extend through arr_day.
        if (arcs.isReturnTrip) {
          const sc = spacecraftPos(arcs.timeline.arr_day, arcs.timeline, arcs.out, arcs.ret);
          const lastRet = arcs.ret[arcs.ret.length - 1];
          expectCloseTo(sc.pos.x, lastRet.x, 1e-9, `${m.id} sc(arrDay).pos.x`);
          expectCloseTo(sc.pos.z, lastRet.z, 1e-9, `${m.id} sc(arrDay).pos.z`);
          expectCloseTo(sc.progress, 1, 1e-9, `${m.id} sc(arrDay).progress`);
        } else {
          // One-way: the flown arc terminates at flyby_day. Past that
          // point the spacecraft is "arrived" and stays at the last
          // outbound vertex.
          const sc = spacecraftPos(arcs.timeline.flyby_day, arcs.timeline, arcs.out, arcs.ret);
          const lastOut = arcs.out[arcs.out.length - 1];
          expectCloseTo(sc.pos.x, lastOut.x, 1e-9, `${m.id} sc(flybyDay).pos.x`);
          expectCloseTo(sc.pos.z, lastOut.z, 1e-9, `${m.id} sc(flybyDay).pos.z`);
        }
      });

      // ─── (h) Round-trip checks ────────────────────────────────────
      it('round-trip: retPts is non-empty AND midpoint differs from outbound midpoint', () => {
        if (!arcs.isReturnTrip) return; // one-way mission — skip
        if (arcs.ret.length !== ARC_STEPS + 1) {
          throw new Error(`${m.id} ret.length = ${arcs.ret.length}, expected ${ARC_STEPS + 1}`);
        }
        const outMid = arcs.out[Math.floor(arcs.out.length / 2)];
        const retMid = arcs.ret[Math.floor(arcs.ret.length / 2)];
        const dist = Math.hypot(outMid.x - retMid.x, outMid.z - retMid.z);
        if (dist < 0.02) {
          throw new Error(
            `${m.id} round-trip: outbound + return midpoints overlap (dist=${dist.toFixed(4)} AU)`,
          );
        }
      });

      // ─── Bonus: V∞ shaping unchanged when mission has flight data ─
      it('V∞ shaping (when present) keeps arc finite + bounded', () => {
        if (arcs.isMoon) return; // Moon-mode doesn't use V∞ shaping
        const vInf = m.json.flight?.arrival?.v_infinity_km_s;
        if (vInf == null) return; // no flight data — skip
        if (arcs.heliDestinationId !== 'mars') return; // bound is Mars-Hohmann-specific
        const maxR = arcs.out.reduce((acc, p) => Math.max(acc, Math.hypot(p.x, p.z)), 0);
        if (maxR > 3.0) {
          throw new Error(
            `${m.id} arc max radius ${maxR.toFixed(3)} AU exceeds Mars-Hohmann sanity bound (3.0)`,
          );
        }
      });
    });
  }
});

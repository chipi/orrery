import * as m from '$lib/paraglide/messages';
import { A_MOON_KM, moonEciPos, moonSceneReady } from '$lib/orbital/cislunar/cislunar-geometry';
import {
  destinationPos,
  earthPos,
  earthOrbitPath,
  orbitPath,
  spacecraftHeading,
  spacecraftPos,
} from '$lib/physics/transfer/mission-arc';
import type { MissionTimeline, Vec2 } from '$lib/physics/transfer/mission-arc';
import { moonHelioPos } from '$lib/fly-moon-arc';
import { DESTINATION_LABEL_COLORS } from '$lib/fly-scene-constants';
import { destinationLabel } from '$lib/destination-label';
import {
  FLY_2D_STYLE,
  hexToRgb,
  rgba,
  starAlpha,
  type Line2d,
  type Rgb,
} from '$lib/fly/fly-2d-style';
import {
  destinationExtentAu,
  easeScale2d,
  pointsExtentAu,
  project2d,
  radial2d,
  radialPx,
  referenceRings2d,
  ringLabelAngle,
  ringLabelBox,
  wallExtentAu,
  type Box2d,
  type Radial2d,
} from '$lib/fly/fly-2d-scale';
import { moonPeriodDays, select2dTargets } from '$lib/fly/fly-2d-targets';
import { DEST_STYLE } from '$lib/fly-dest-style';
import type { DestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import type { CislunarTrajectory } from '$lib/orbital/cislunar/cislunar-geometry';
import type { LoadedMission } from '$lib/fly-mission-apply';
import { flybyBodyIds } from '$lib/fly-mission-apply';
import { drawMarks, type MapMark, type PlacedMark } from '$lib/fly/capcom-map';

/**
 * The /fly 2D plan view, drawn onto any canvas context from plain data: the runner's `draw2d`
 * and the flight-map panel share it, so both show the same arcs, bodies and scale. Nothing here
 * touches the DOM or the runner's bridge; per-canvas state is `Plan2dState`, and the clock is
 * `input.nowMs`.
 */

/** Distance of the 2D scale readout's bar from the canvas bottom: above the scrubber on a
 *  desktop, above the MISSION / EVENTS tabs and the scrubber on a phone. */
const SCALE_READOUT_BOTTOM_PX = 104;
const SCALE_READOUT_BOTTOM_TOUCH_PX = 160;
/** Earth's eccentric orbit for the 2D reference ring. */
const EARTH_ORBIT_PATH = earthOrbitPath(180);
/** Each destination's eccentric orbit for the 2D ring (the body sits on it every day), built on
 *  first use. */
const DEST_ORBIT_PATHS = new Map<DestinationId, Vec2[]>();
function destOrbitPath(id: DestinationId): Vec2[] {
  let p = DEST_ORBIT_PATHS.get(id);
  if (!p) {
    p = orbitPath(id, 180);
    DEST_ORBIT_PATHS.set(id, p);
  }
  return p;
}
const DEST_EXTENT_AU = new Map<DestinationId, number>();
function destExtentAu(id: DestinationId): number {
  let e = DEST_EXTENT_AU.get(id);
  if (e === undefined) {
    e = destinationExtentAu(id);
    DEST_EXTENT_AU.set(id, e);
  }
  return e;
}

const CIS2D_WIDE_SCALE = 1;
const CIS2D_CLOSEUP_SCALE = 8;

/** The mutable state one canvas keeps between frames; the caller owns it and passes it in. */
export interface Plan2dState {
  /** Helio 2D fit extent (AU), eased toward the destination / trajectory extent; the radial
   *  scale (true, or compressed beyond 6 AU) is built from it each frame. */
  fitExtent: number;
  fitLastMs: number;
  /** The bodies the path flies past, worked out once per mission. */
  flybysFor: LoadedMission | null;
  flybys: DestinationId[];
  /** Each reference ring's label angle, kept while clear (reset with the mission). */
  ringLabelAngles: Map<number, number>;
  /** 2D cislunar auto-zoom, mirroring the 3D autoZoom* logic. When the active phase is lunar
   *  (orbit, spiral_lunar, descent, ...) the canvas zooms in on the Moon's current position; on
   *  Earth-side phases it zooms back to the wide Earth-Moon view. Lerped each frame toward the
   *  target so the transition reads as a camera move. */
  cisScale: number;
  cisTargetScale: number;
  cisCenterX: number;
  cisCenterZ: number;
  cisTargetCenterX: number;
  cisTargetCenterZ: number;
}

export function createPlan2dState(): Plan2dState {
  return {
    fitExtent: 0,
    fitLastMs: 0,
    flybysFor: null,
    flybys: [],
    ringLabelAngles: new Map(),
    cisScale: 1,
    cisTargetScale: 1,
    cisCenterX: 0,
    cisCenterZ: 0,
    cisTargetCenterX: 0,
    cisTargetCenterZ: 0,
  };
}

/** What the plan view reads of the flight, as plain data. */
export interface Plan2dInput {
  mission: LoadedMission;
  activeDestination: DestinationId;
  isMoonMission: boolean;
  simDay: number;
  arcTimeline: MissionTimeline;
  outPts: Vec2[];
  retPts: Vec2[];
  cislunarTrajectory: CislunarTrajectory | null;
  reducedMotion: boolean;
  /** The caller's clock (ms): the fit extent eases by the time between frames. */
  nowMs: number;
  /** The CAPCOM wall's numbered events, each at its sim day on the drawn path. */
  marks?: readonly (MapMark & { simDay: number })[];
  /** A small canvas (the wall's map): no scale readout. */
  compact?: boolean;
}

/** What the canvas drew, as strings for `c2.dataset` (the e2e reads them; the canvas has no DOM
 *  text). */
export interface Plan2dDataset {
  body2d: string;
  moon2d: string;
  flyby2d: string;
  scale2d: string;
  exponent2d: string;
  extent2d: string;
  /** The event marks drawn, "1,2,3,5–6" (only when `marks` was given). */
  marks2d?: string;
}

/** What the caller still needs after the draw. */
export interface Plan2dResult {
  dataset: Plan2dDataset;
  /** px per AU at the fit extent (the heliocentric view's; the Moon view's before its 6x). */
  baseScale2dPerAu: number;
  /** The heliocentric view's radial scale; null for a Moon mission. */
  radial: Radial2d | null;
  /** The cislunar-trajectory view drew: no phase-marker overlay follows it. */
  cislunar: boolean;
  flybyIds: DestinationId[];
}

function strokeLine2d(ctx: CanvasRenderingContext2D, l: Line2d, rgb: Rgb = l.rgb) {
  ctx.strokeStyle = rgba(rgb, l.alpha);
  ctx.lineWidth = l.width;
  ctx.stroke();
}

export function drawPlanView(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: Plan2dInput,
  state: Plan2dState,
): Plan2dResult {
  ctx.fillStyle = '#04040c';
  ctx.fillRect(0, 0, W, H);

  // The wall's small map draws no names: they pile up at its size, and the numbered marks and
  // the plan beside them carry the events.
  const label = (s: string, x: number, y: number) => {
    if (!input.compact) ctx.fillText(s, x, y);
  };
  const cx = W / 2;
  const cy = H / 2;
  // Active destination (and the named moon of a planetary-moon flight), plus the bodies the
  // path flies past. Earth is the origin and always drawn; no other planet is.
  if (state.flybysFor !== input.mission) {
    state.flybysFor = input.mission;
    state.ringLabelAngles.clear();
    state.flybys = flybyBodyIds(input.mission);
  }
  const targets = select2dTargets(
    input.activeDestination,
    input.mission.targetMoon ?? null,
    !!input.mission.sunTarget,
    state.flybys,
  );
  let BASE_SCALE_2D = Math.min(W, H) / 4;
  let radial: Radial2d | null = null;
  let dataset: Plan2dDataset;
  if (!input.isMoonMission) {
    // Fit the destination's and flyby bodies' orbits or the trajectory, whichever reaches
    // farther (G-11a).
    const destAu = targets.bodyId ? destExtentAu(targets.bodyId) : 0;
    const flybyAu = targets.flybyIds.map(destExtentAu);
    const pathAu = pointsExtentAu(input.outPts, input.retPts);
    // The wall's map is framed to the flight (wallExtentAu); the plan view fits the orbits too.
    const extentAu = input.compact
      ? wallExtentAu(pathAu, flybyAu, destAu)
      : Math.max(destAu, ...flybyAu, pathAu);
    const nowMs = input.nowMs;
    const dtS = state.fitLastMs ? Math.min((nowMs - state.fitLastMs) / 1000, 0.1) : 0;
    state.fitLastMs = nowMs;
    state.fitExtent = input.reducedMotion ? extentAu : easeScale2d(state.fitExtent, extentAu, dtS);
    // The ARRIVAL ring (11 px) and its stroke stay on the small wall map.
    radial = radial2d(state.fitExtent, W, H, input.compact ? 14 : 0);
    // px per AU at the fit extent: the true scale, or the compressed view's at its edge.
    BASE_SCALE_2D = radial.fitPx / radial.extentAu;
    // What the canvas drew, for the e2e (fly-visuals.spec.ts); the canvas has no DOM text.
    dataset = {
      body2d: targets.bodyId ?? '',
      moon2d: targets.moonId ?? '',
      flyby2d: targets.flybyIds.join(','),
      scale2d: BASE_SCALE_2D.toFixed(3),
      exponent2d: String(radial.exponent),
      extent2d: extentAu.toFixed(3),
    };
  } else {
    dataset = {
      body2d: 'moon',
      moon2d: '',
      flyby2d: '',
      scale2d: '',
      exponent2d: '',
      extent2d: '',
    };
  }
  // Moon-mode 2D mirrors 3D camera: origin is live Earth (so the
  // Earth+Moon system stays centred as Earth orbits the Sun) and
  // the scale is zoomed 6× so the 0.15 AU Moon offset reads as
  // ~90 px instead of ~30 px. Heliocentric flights keep the Sun-centred origin
  // at canvas centre and the fitted scale.
  const originAU = input.isMoonMission ? earthPos(input.simDay) : { x: 0, z: 0 };
  const SCALE_2D = input.isMoonMission ? BASE_SCALE_2D * 6 : BASE_SCALE_2D;
  // Every plan-view point goes through this: the heliocentric view's radial scale, or the Moon
  // view's linear one around live Earth.
  const P = (p: { x: number; z: number }): [number, number] => {
    if (radial) {
      const o = project2d(p.x, p.z, radial);
      return [cx + o.x, cy + o.y];
    }
    return [cx + (p.x - originAU.x) * SCALE_2D, cy + (p.z - originAU.z) * SCALE_2D];
  };

  // No stars on the wall's map: at some widths the field's x step is half the canvas and the
  // stars stack into vertical lines (W = 321 px on a 393 px phone).
  for (let i = 0; i < (input.compact ? 0 : 150); i++) {
    const sx = (i * 137.5 * 31 + i * 71) % W;
    const sy = (i * 137.5 * 17 + i * 53) % H;
    ctx.beginPath();
    ctx.arc(sx, sy, i % 8 === 0 ? 1.2 : 0.5, 0, Math.PI * 2);
    ctx.fillStyle = rgba(FLY_2D_STYLE.star.rgb, starAlpha(i));
    ctx.fill();
  }

  // Earth + destination orbits + Sun (Moon-mode is Earth-centered;
  // rings + Sun would be misleading reference points for a cislunar
  // transit). Rings are neutral white: the identity colour is on the live body.
  if (!input.isMoonMission) {
    const ringOf = (path: Vec2[]) => {
      ctx.beginPath();
      for (const [i, p] of path.entries()) {
        const [x, y] = P(p);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      strokeLine2d(ctx, FLY_2D_STYLE.ring);
    };
    ringOf(EARTH_ORBIT_PATH);
    if (targets.bodyId) ringOf(destOrbitPath(targets.bodyId));
    for (const id of targets.flybyIds) ringOf(destOrbitPath(id));

    const glowR =
      radial && radial.exponent !== 1 ? Math.min(30, Math.max(10, 0.6 * radialPx(1, radial))) : 30;
    const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    sg.addColorStop(0, 'rgba(255,228,130,0.4)');
    sg.addColorStop(1, 'rgba(255,120,0,0)');
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8e7';
    ctx.fill();
  }

  // Past/future split — past solid, future dashed at low opacity.
  function drawSplit(pts: Vec2[], t: number, past: Line2d, future: Line2d) {
    if (pts.length < 2) return;
    const split = Math.max(0, Math.min(pts.length - 1, Math.floor(t * (pts.length - 1))));
    if (split > 0) {
      ctx.beginPath();
      ctx.moveTo(...P(pts[0]));
      for (let i = 1; i <= split; i++) {
        ctx.lineTo(...P(pts[i]));
      }
      ctx.setLineDash([]);
      strokeLine2d(ctx, past);
    }
    ctx.beginPath();
    ctx.moveTo(...P(pts[split]));
    for (let i = split + 1; i < pts.length; i++) {
      ctx.lineTo(...P(pts[i]));
    }
    ctx.setLineDash([4, 6]);
    strokeLine2d(ctx, future);
    ctx.setLineDash([]);
  }

  const sc = spacecraftPos(input.simDay, input.arcTimeline, input.outPts, input.retPts);
  const useCislunar2D =
    input.isMoonMission &&
    input.cislunarTrajectory != null &&
    input.cislunarTrajectory.phases.length > 0;

  // Not before the flight's Moon has loaded (RFC-046).
  if (
    useCislunar2D &&
    input.cislunarTrajectory &&
    moonSceneReady(input.simDay) &&
    moonSceneReady(input.arcTimeline.flyby_day)
  ) {
    // ADR-058: 2D Moon-mission view rendered from the cislunar
    // trajectory (ECI km), mirroring the 3D cislunar scene. Earth
    // at canvas centre, Moon orbit ring at scale, phase-coloured
    // trajectory lines with the lunar-phase moon-frame offset
    // applied so orbit + descent track the moving Moon.
    const BASE_CIS_SCALE = (Math.min(W, H) * 0.4) / A_MOON_KM;
    const moonRef = moonEciPos(input.arcTimeline.flyby_day);
    const moonNow = moonEciPos(input.simDay);
    const moonDeltaX = moonNow.x - moonRef.x;
    const moonDeltaZ = moonNow.z - moonRef.z;

    // Auto-zoom: lerp scale + centre toward target based on whether
    // the active phase is lunar-local. Closeup scale × CIS2D_CLOSEUP_SCALE,
    // centre tracks Moon. Wide stays at base scale + Earth centre.
    const LUNAR_LOCAL_2D = new Set([
      'lunar_orbit',
      'spiral_lunar',
      'lunar_flyby',
      'descent',
      'ascent',
    ]);
    const metDaysForZoom = input.simDay - input.arcTimeline.dep_day;
    let activePhaseForZoom = input.cislunarTrajectory.phases[0];
    for (const p of input.cislunarTrajectory.phases) {
      if (metDaysForZoom >= p.start_met_days && metDaysForZoom <= p.end_met_days) {
        activePhaseForZoom = p;
        break;
      }
    }
    if (LUNAR_LOCAL_2D.has(activePhaseForZoom.type)) {
      state.cisTargetScale = CIS2D_CLOSEUP_SCALE;
      state.cisTargetCenterX = moonNow.x;
      state.cisTargetCenterZ = moonNow.z;
    } else {
      state.cisTargetScale = CIS2D_WIDE_SCALE;
      state.cisTargetCenterX = 0;
      state.cisTargetCenterZ = 0;
    }
    // 0.04 ≈ 1.25 s transition at 60 fps (matches 3D zoom feel).
    const LERP = 0.04;
    state.cisScale += (state.cisTargetScale - state.cisScale) * LERP;
    state.cisCenterX += (state.cisTargetCenterX - state.cisCenterX) * LERP;
    state.cisCenterZ += (state.cisTargetCenterZ - state.cisCenterZ) * LERP;

    const SCALE_CIS_2D = BASE_CIS_SCALE * state.cisScale;
    const cisX = (km: number) => cx + (km - state.cisCenterX) * SCALE_CIS_2D;
    const cisZ = (km: number) => cy + (km - state.cisCenterZ) * SCALE_CIS_2D;

    // Moon orbit ring (centred on Earth).
    ctx.beginPath();
    ctx.arc(cx, cy, A_MOON_KM * SCALE_CIS_2D, 0, Math.PI * 2);
    strokeLine2d(ctx, FLY_2D_STYLE.ring);

    const PHASE_COLORS_2D: Record<string, string> = {
      parking: '#a9c8e6',
      tli_coast: '#e9dcb8',
      lunar_orbit: '#d2c6ee',
      lunar_flyby: '#f0cfae',
      descent: '#efb8c2',
      ascent: '#efb8c2',
      tei_coast: '#b9d8e8',
      reentry: '#efb8c2',
      spiral_earth: '#a9c8e6',
      spiral_lunar: '#d2c6ee',
    };

    // Render each phase. Lunar-frame phases (orbit, descent, etc.)
    // get the (currentMoon - moonAtFlyby) offset so they track Moon.
    for (const phase of input.cislunarTrajectory.phases) {
      if (phase.points.length < 2) continue;
      const lunarLocal = LUNAR_LOCAL_2D.has(phase.type);
      const ox = lunarLocal ? moonDeltaX : 0;
      const oz = lunarLocal ? moonDeltaZ : 0;
      ctx.beginPath();
      ctx.moveTo(cisX(phase.points[0].x + ox), cisZ(phase.points[0].z + oz));
      for (let i = 1; i < phase.points.length; i++) {
        ctx.lineTo(cisX(phase.points[i].x + ox), cisZ(phase.points[i].z + oz));
      }
      ctx.strokeStyle = PHASE_COLORS_2D[phase.type] ?? '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Earth at origin.
    const eg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 12);
    eg.addColorStop(0, 'rgba(75,156,211,0.55)'); // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    eg.addColorStop(1, 'rgba(75,156,211,0)'); // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#4b9cd3'; // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    ctx.fill();
    ctx.font = FLY_2D_STYLE.label.font;
    ctx.fillStyle = FLY_2D_STYLE.label.color;
    ctx.textAlign = 'left';
    label(m.nav_earth(), cx + 9, cy + 3);

    // Moon at current position.
    const mx = cisX(moonNow.x);
    const my = cisZ(moonNow.z);
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, 8);
    mg.addColorStop(0, 'rgba(220,220,220,0.5)');
    mg.addColorStop(1, 'rgba(220,220,220,0)');
    ctx.beginPath();
    ctx.arc(mx, my, 8, 0, Math.PI * 2);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#dddddd';
    ctx.fill();
    label(m.nav_moon(), mx + 7, my + 3);

    // Spacecraft sprite at its cislunar-trajectory position. Walk
    // the phase list using MET to find current absolute position,
    // applying the same lunar-frame offset for lunar phases.
    const phases = input.cislunarTrajectory.phases;
    const cisAt = (simDay: number): [number, number] => {
      const metDays = simDay - input.arcTimeline.dep_day;
      let active = phases[0];
      for (const p of phases) {
        if (metDays >= p.start_met_days && metDays <= p.end_met_days) {
          active = p;
          break;
        }
      }
      const span = active.end_met_days - active.start_met_days;
      const tt = span > 0 ? Math.max(0, Math.min(1, (metDays - active.start_met_days) / span)) : 0;
      const last = active.points.length - 1;
      const f = tt * last;
      const i = Math.min(last - 1, Math.max(0, Math.floor(f)));
      const frac = f - i;
      const a = active.points[i];
      const b = active.points[i + 1] ?? a;
      // Lunar-frame phases ride the Moon as it is now, as the drawn path does.
      const lunarLocal = LUNAR_LOCAL_2D.has(active.type);
      const ox = lunarLocal ? moonDeltaX : 0;
      const oz = lunarLocal ? moonDeltaZ : 0;
      return [cisX(a.x + (b.x - a.x) * frac + ox), cisZ(a.z + (b.z - a.z) * frac + oz)];
    };
    const [sx, sy] = cisAt(input.simDay);
    // Red filled circle matching the 3D sprite glyph.
    const scGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 10);
    scGlow.addColorStop(0, 'rgba(255,58,76,0.45)');
    scGlow.addColorStop(1, 'rgba(255,58,76,0)');
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.fillStyle = scGlow;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,8,12,0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ff3a4c';
    ctx.fill();

    // The marks over the craft: its dot shows through a mark's translucent disc.
    if (input.marks) {
      dataset.marks2d = drawMarks(
        ctx,
        input.marks.map((mk): PlacedMark => {
          const [x, y] = cisAt(mk.simDay);
          return { n: mk.n, state: mk.state, x, y };
        }),
        { w: W, h: H },
      );
    }

    return {
      dataset,
      baseScale2dPerAu: BASE_SCALE_2D,
      radial,
      cislunar: true,
      flybyIds: targets.flybyIds,
    };
  }

  drawSplit(
    input.outPts,
    Math.min(1, sc.progress / 0.5),
    FLY_2D_STYLE.pastOut,
    FLY_2D_STYLE.futureOut,
  );
  drawSplit(
    input.retPts,
    Math.max(0, (sc.progress - 0.5) / 0.5),
    FLY_2D_STYLE.pastRet,
    FLY_2D_STYLE.futureRet,
  );

  // Bodies at simDay. Moon-mode: heliocentric like Mars but
  // viewport-centred on live Earth (originAU above). Live Earth +
  // Moon discs and the launch / arrival anchor rings are all
  // drawn through ptX/ptZ so they share the same coordinate frame
  // as the trajectory tube.
  if (input.isMoonMission) {
    const eLive = earthPos(input.simDay);
    const mLive = moonHelioPos(input.simDay);
    const eAnchor = input.outPts.length > 0 ? input.outPts[0] : eLive;
    const mAnchor =
      input.outPts.length > 0 ? input.outPts[input.outPts.length - 1] : (mLive ?? eLive);
    // LAUNCH anchor ring (where Earth was at depDay).
    ctx.beginPath();
    ctx.arc(...P(eAnchor), 14, 0, Math.PI * 2);
    strokeLine2d(ctx, FLY_2D_STYLE.anchor);
    ctx.font = FLY_2D_STYLE.label.font;
    ctx.fillStyle = FLY_2D_STYLE.label.color;
    ctx.textAlign = 'left';
    label(m.fly_event_launch(), P(eAnchor)[0] + 18, P(eAnchor)[1] + 3);
    // ARRIVAL anchor ring (where Moon will be at arrDay).
    ctx.beginPath();
    ctx.arc(...P(mAnchor), 13, 0, Math.PI * 2);
    strokeLine2d(ctx, FLY_2D_STYLE.anchor);
    ctx.fillStyle = FLY_2D_STYLE.label.color;
    label(m.fly_event_arrival(), P(mAnchor)[0] + 16, P(mAnchor)[1] + 3);
    // Live Earth — halo + disc.
    const [ex, ey] = P(eLive);
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 14);
    eg.addColorStop(0, 'rgba(75,156,211,0.6)'); // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    eg.addColorStop(1, 'rgba(75,156,211,0)'); // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    ctx.beginPath();
    ctx.arc(ex, ey, 14, 0, Math.PI * 2);
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#4b9cd3'; // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    ctx.fill();
    label(m.nav_earth(), ex + 11, ey + 3);
    // Live Moon — halo + disc (skipped until the Moon's decade is loaded).
    if (mLive) {
      const [mx, my] = P(mLive);
      const mg = ctx.createRadialGradient(mx, my, 0, mx, my, 10);
      mg.addColorStop(0, 'rgba(220,220,220,0.5)');
      mg.addColorStop(1, 'rgba(220,220,220,0)');
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.fillStyle = mg;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#dddddd';
      ctx.fill();
      label(m.nav_moon(), mx + 9, my + 3);
    }
  } else {
    // Heliocentric: live Earth + the active destination orbit the Sun as the spacecraft
    // flies; the launch / arrival anchors stay pinned to outPts[0]
    // and outPts[N-1]. Two pieces of state to read separately so
    // the user can watch the destination travel toward the ARRIVAL ring as the
    // rocket transits.
    const eLive = earthPos(input.simDay);
    const eAnchor = input.outPts.length > 0 ? input.outPts[0] : eLive;
    const mAnchor =
      input.outPts.length > 0 ? input.outPts[input.outPts.length - 1] : { x: 0, z: 0 };
    const [ex, ey] = P(eLive);
    const [eAx, eAy] = P(eAnchor);
    const [mAx, mAy] = P(mAnchor);
    // LAUNCH anchor ring (where Earth was at depDay).
    ctx.beginPath();
    ctx.arc(eAx, eAy, 12, 0, Math.PI * 2);
    strokeLine2d(ctx, FLY_2D_STYLE.anchor);
    ctx.font = FLY_2D_STYLE.label.font;
    ctx.fillStyle = FLY_2D_STYLE.label.color;
    ctx.textAlign = 'left';
    label(m.fly_event_launch(), eAx + 16, eAy + 3);
    // ARRIVAL anchor ring (where the arc terminates).
    ctx.beginPath();
    ctx.arc(mAx, mAy, 11, 0, Math.PI * 2);
    strokeLine2d(ctx, FLY_2D_STYLE.anchor);
    ctx.fillStyle = FLY_2D_STYLE.label.color;
    label(m.fly_event_arrival(), mAx + 14, mAy + 3);
    // Live Earth — halo + disc.
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 14);
    eg.addColorStop(0, 'rgba(75,156,211,0.6)'); // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    eg.addColorStop(1, 'rgba(75,156,211,0)'); // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    ctx.beginPath();
    ctx.arc(ex, ey, 14, 0, Math.PI * 2);
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex, ey, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#4b9cd3'; // a3-keep: trajectory phase / Earth identity colour, palette review at the end
    ctx.fill();
    label(m.nav_earth(), ex + 9, ey + 3);
    // A live body: halo + disc in its identity colour, at its position on this day.
    const bodyDisc = (id: DestinationId) => {
      const live = destinationPos(input.simDay, id);
      const [bx, by] = P(live);
      const bRgb = hexToRgb(DESTINATION_LABEL_COLORS[id]);
      const discR = Math.min(9, Math.max(3.5, 2 + (DEST_STYLE[id]?.size ?? 1)));
      const bg = ctx.createRadialGradient(bx, by, 0, bx, by, discR + 8);
      bg.addColorStop(0, rgba(bRgb, 0.6));
      bg.addColorStop(1, rgba(bRgb, 0));
      ctx.beginPath();
      ctx.arc(bx, by, discR + 8, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by, discR, 0, Math.PI * 2);
      ctx.fillStyle = rgba(bRgb, 1);
      ctx.fill();
      ctx.fillStyle = FLY_2D_STYLE.label.color;
      return { bx, by, discR };
    };
    // A body's label to the right of its disc, or to the left where it would leave the canvas
    // (Saturn at the right edge of a phone).
    const labelBeside = (text: string, bx: number, by: number, discR: number) => {
      const w = ctx.measureText(text).width;
      const right = bx + discR + 5 + w <= W - 4;
      ctx.textAlign = right ? 'left' : 'right';
      label(text, right ? bx + discR + 5 : bx - discR - 5, by + 3);
      ctx.textAlign = 'left';
    };
    // The flyby bodies, each labelled beside its disc.
    for (const id of targets.flybyIds) {
      const { bx, by, discR } = bodyDisc(id);
      labelBeside(destinationLabel(id), bx, by, discR);
    }
    // The destination, the label beside it. A planetary-moon flight draws the host plus the
    // named moon on a short ring.
    if (targets.bodyId) {
      const { bx, by, discR } = bodyDisc(targets.bodyId);
      if (targets.moonId) {
        const ringR = discR + 14;
        ctx.beginPath();
        ctx.arc(bx, by, ringR, 0, Math.PI * 2);
        strokeLine2d(ctx, FLY_2D_STYLE.ring);
        const phase = (input.simDay / moonPeriodDays(targets.moonId)) * Math.PI * 2;
        const moonX = bx + Math.cos(phase) * ringR;
        const moonY = by + Math.sin(phase) * ringR;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#dddddd';
        ctx.fill();
        ctx.fillStyle = FLY_2D_STYLE.label.color;
        label(destinationLabel(targets.moonId), moonX + 7, moonY + 3);
        // Under the ring, centred: the moon's label follows its dot and never meets it.
        ctx.textAlign = 'center';
        label(destinationLabel(targets.bodyId), bx, by + ringR + 14);
        ctx.textAlign = 'left';
      } else {
        labelBeside(destinationLabel(targets.bodyId), bx, by, discR);
      }
    }
  }

  // Scale readout (G-11a): on a compressed view, faint rings at 1, 3, 10, 30, 100 AU, each
  // labelled, since no single bar holds; at true scale a 1 AU bar and its pixel length.
  // Heliocentric view only; the Moon view has its own scale.
  // The wall's small map keeps the rings unlabelled and draws no bar.
  const rings = radial ? referenceRings2d(radial) : [];
  if (radial && rings.length && input.compact) {
    for (const au of rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, radialPx(au, radial), 0, Math.PI * 2);
      ctx.setLineDash([2, 6]);
      strokeLine2d(ctx, FLY_2D_STYLE.ring);
      ctx.setLineDash([]);
    }
  } else if (radial && rings.length) {
    // What a ring label must not cover: the bodies, the craft, the anchors, and each one's label
    // to its right, as boxes (offsets from the Sun) sized from the text actually drawn.
    ctx.font = FLY_2D_STYLE.label.font;
    const lineH = 14;
    const obstacles: Box2d[] = [];
    const block = (p: { x: number; z: number }, label: string, r = 8) => {
      const [x, y] = P(p);
      const w = label ? ctx.measureText(label).width : 0;
      obstacles.push({ x: x - cx - r, y: y - cy - r, w: 2 * r + 6 + w, h: 2 * r });
    };
    block(earthPos(input.simDay), m.nav_earth());
    if (targets.bodyId)
      block(destinationPos(input.simDay, targets.bodyId), destinationLabel(targets.bodyId));
    for (const id of targets.flybyIds)
      block(destinationPos(input.simDay, id), destinationLabel(id));
    block(sc.pos, '', 10);
    if (input.outPts.length) {
      block(input.outPts[0], m.fly_event_launch(), 14);
      block(input.outPts[input.outPts.length - 1], m.fly_event_arrival(), 14);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const au of rings) {
      const rPx = radialPx(au, radial);
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.setLineDash([2, 6]);
      strokeLine2d(ctx, FLY_2D_STYLE.ring);
      ctx.setLineDash([]);
      const text = m.fly_2d_ring_au({ n: au });
      const w = ctx.measureText(text).width;
      const labelR = rPx + lineH / 2 + 2;
      const a = ringLabelAngle(labelR, w, lineH, obstacles, state.ringLabelAngles.get(au) ?? null);
      state.ringLabelAngles.set(au, a);
      obstacles.push(ringLabelBox(labelR, a, w, lineH));
      ctx.fillStyle = FLY_2D_STYLE.label.color;
      ctx.fillText(text, cx + labelR * Math.cos(a), cy + labelR * Math.sin(a));
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else if (!input.isMoonMission && !input.compact) {
    const barPx = Math.round(SCALE_2D);
    const barX = 16;
    const barY = H - (W < 768 || H < 500 ? SCALE_READOUT_BOTTOM_TOUCH_PX : SCALE_READOUT_BOTTOM_PX);
    ctx.beginPath();
    ctx.moveTo(barX, barY - 4);
    ctx.lineTo(barX, barY);
    ctx.lineTo(barX + barPx, barY);
    ctx.lineTo(barX + barPx, barY - 4);
    strokeLine2d(ctx, FLY_2D_STYLE.ring);
    ctx.font = FLY_2D_STYLE.label.font;
    ctx.fillStyle = FLY_2D_STYLE.label.color;
    ctx.textAlign = 'left';
    ctx.fillText(m.fly_2d_scale_label({ px: barPx }), barX, barY - 9);
  }

  // Spacecraft glyph — gold chevron sitting at sc.pos. The
  // heading rotation is preserved so the glyph points along the
  // direction of travel (eye reads "moving" from a glance), but
  // the shape is small enough (~6 px) that any heading drift
  // doesn't drag it off the arc visually. Matches the 3D sprite.
  const heading = spacecraftHeading(input.simDay, input.arcTimeline, input.outPts, input.retPts);
  const [sx, sy] = P(sc.pos);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.atan2(heading.z, heading.x));
  // Halo
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
  sg.addColorStop(0, 'rgba(255,200,80,0.35)');
  sg.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = sg;
  ctx.fill();
  // Chevron ▶
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fillStyle = '#ffc850';
  ctx.fill();
  ctx.restore();

  // Flyby ring — anchored to the arc's flyby waypoint instead of
  // Mars's heliocentric position so the ring always sits on the
  // arc the spacecraft is flying. Same indexing the 3D side uses.
  if (input.marks) {
    dataset.marks2d = drawMarks(
      ctx,
      input.marks.map((mk): PlacedMark => {
        const at = spacecraftPos(mk.simDay, input.arcTimeline, input.outPts, input.retPts).pos;
        const [x, y] = P(at);
        return { n: mk.n, state: mk.state, x, y };
      }),
      { w: W, h: H },
    );
  }

  // Not on the wall's map: the wall never pulses.
  if (!input.compact && sc.progress >= 0.45 && sc.progress <= 0.55 && input.outPts.length > 0) {
    const flybyIdx = Math.floor(0.95 * (input.outPts.length - 1));
    const fp = input.outPts[flybyIdx];
    const pulse = 0.5 + 0.5 * Math.sin(input.simDay * 0.5);
    ctx.beginPath();
    ctx.arc(...P(fp), 14 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,200,80,${0.5 + pulse * 0.3})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return {
    dataset,
    baseScale2dPerAu: BASE_SCALE_2D,
    radial,
    cislunar: false,
    flybyIds: targets.flybyIds,
  };
}

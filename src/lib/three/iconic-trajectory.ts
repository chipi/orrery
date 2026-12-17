// Iconic spacecraft trajectory renderer (#306 / PRD-023 adjacent).
//
// Builds a Three.js Line2 polyline from a dated heliocentric-AU
// waypoint list for /explore's PATHS layer. Each labeled waypoint
// (Jupiter / Saturn / Uranus / Neptune / Heliopause / Today) gets
// a small marker sphere along the line. The "Today" marker is the
// click target — clicking it opens the spacecraft's MissionPanel.
// While a mission is highlighted each labelled waypoint also shows a milestone box (`n/N ·
// date` over the milestone's name) and the Today marker shows the one mission box. The boxes are
// screen-sized canvas sprites placed by the shared pass in universe/scene-pins.ts (UXD-026).
//
// Trajectory data lives at static/data/trajectories/<id>.json and is
// decoupled from the /fly Lambert simulator's mission-file trajectories.
// This file targets the visual story (heliocentric scale, log-radial
// compression past Neptune) — not ephemeris-grade propagation.

import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import {
  cameraFov,
  labelRect,
  liftOnScreen,
  newLabelSlot,
  overlaps,
  placeLabels,
  projectedPx,
  viewDepth,
  worldPerPx,
  type LabelSlot,
  type PlaceSlot,
} from '$lib/universe/scene-pins';
import {
  BOX_BODY_LINE,
  BOX_BODY_PX,
  BOX_GAP_PX,
  BOX_HEADER_LINE,
  BOX_HEADER_PX,
  BOX_PAD_X,
  BOX_PAD_Y,
  BOX_ROW_GAP,
  MISSION_BOX_MAX_LINES,
  MISSION_BOX_MAX_W,
  boxHeader,
  layoutBox,
  type BoxLayout,
  type Measure,
} from './iconic-box';
import { TEXTURE_2D } from './texture-canvas';

export interface IconicTrajectoryWaypoint {
  date: string;
  /** English label: code matches on it ('Launch', 'Today'), so it never changes. */
  label?: string;
  /** Translated label for display (a locale overlay), when there is one. */
  display_label?: string;
  x: number;
  y: number;
  z: number;
}

export interface IconicTrajectoryData {
  id: string;
  name: string;
  mission_id: string;
  category: 'interstellar-bound' | 'departed' | 'planet-focal';
  color: string;
  current_position_au: [number, number, number];
  /** When the path runs past today (a planned arrival, JUICE): the date of `current_position_au`.
   *  The path after it is drawn dashed; absent, the craft is at the last waypoint. */
  current_date?: string;
  current_distance_au: number;
  current_distance_label: string;
  interstellar_since?: string;
  interstellar_since_label?: string;
  /** #410 — operating agency (all current interstellar craft are NASA). */
  agency?: string;
  /** #410 — culture-door object id for the message this craft carries
   *  (e.g. 'voyager' → Golden Record, 'pioneer' → Pioneer Plaque). Absent
   *  when the craft carries no formal message (e.g. New Horizons). */
  culture_object_id?: string;
  /** #410 — the star/constellation this craft is heading toward, for
   *  the mission panel's message section + direction indicator. `star` is null when there is no
   *  close stellar encounter (New Horizons → Sagittarius, no target star). */
  heading?: {
    star: string | null;
    constellation: string;
  };
  waypoints: IconicTrajectoryWaypoint[];
}

/** `userData.kind` of the milestone sprites a click opens a mission from (IM5). */
export const PICK_KINDS = {
  marker: 'iconic-trajectory-marker',
  launch: 'iconic-trajectory-launch',
  label: 'iconic-trajectory-label',
} as const;

export interface IconicTrajectoryHandle {
  /** Root group holding the line + markers. Add to scene. */
  group: THREE.Group;
  /** The click-target marker (Today position). Use for raycaster hit-tests. */
  clickTarget: THREE.Mesh;
  /** Every clickable / hover-able object on this trajectory — Today
   *  marker plus every encounter sprite — each tagged with missionId
   *  so the page's raycaster can resolve mission identity in one pass. */
  hoverTargets: THREE.Object3D[];
  /** The milestone markers and boxes a click opens the mission from (IM5). The pick contract,
   *  kept by every skin of these sprites: `userData.kind` is one of `PICK_KINDS` and
   *  `userData.missionId` is the mission to open. */
  pickTargets: THREE.Object3D[];
  /** Mission ID this trajectory belongs to — used for hover-highlight pairing. */
  missionId: string;
  /** Update line material resolution on canvas resize. */
  onResize: (width: number, height: number) => void;
  /** Dispose all GL resources. */
  dispose: () => void;
  /** Show / hide the entire trajectory (e.g. PATHS layer toggle). */
  setVisible: (visible: boolean) => void;
  /** The "→ <star>" pill of a craft heading for a named star, null for the others. Shown with the highlight. */
  directionLabel: THREE.Sprite | null;
  /** The star's catalogue name as the data has it (the pill's text before it is localised). */
  headingStar: string | null;
  /** Bring the mission into focus (true) or not. `anyFocused`: some mission is in focus, so an
   *  unfocused path fades further and hides its name. Default: the overview. */
  setHighlight: (highlighted: boolean, anyFocused?: boolean, showAll?: boolean) => void;
  /** The name tag's slot: the host places every path's name in one pass (scene-pins
   *  `placeLabels`) after `relayoutLabels`, so two names never overlap. */
  nameSlot: LabelSlot;
  /** Per-frame size and placement of the milestone boxes and the mission box (UXD-026). Each
   *  box is `BOX_*` CSS px wherever the camera is (sized from the view depth), lifted a steady
   *  distance above its marker along screen-up, and run through the shared placement pass
   *  (scene-pins.ts `placeLabels`): a box that would overlap a higher-priority one is hidden
   *  and returns when there is room. Launch comes first, the rest by index; the hovered
   *  milestone's box is always shown. No-op unless the mission is highlighted. */
  relayoutLabels: (camera: THREE.PerspectiveCamera, canvasHeight: number) => void;
  /** The milestone whose marker (or box) the pointer is over, or null: its box is forced
   *  visible so a box the placement pass hid can be read from its marker. */
  setHoveredMilestone: (obj: THREE.Object3D | null) => void;
  /** Read-only probe for the e2e (`window.__iconicBoxes`): every box as drawn, canvas px. */
  snapshotBoxes: (camera: THREE.Camera, canvasW: number, canvasH: number) => IconicBoxSnapshot[];
}

export interface IconicBoxSnapshot {
  missionId: string;
  kind: 'milestone' | 'mission';
  /** Milestone number and the count of labelled milestones; 0 for the mission box. */
  n: number;
  total: number;
  header: string;
  /** The lines as drawn (a long name wraps to two; the full text stays in `userData.label`). */
  lines: string[];
  shown: boolean;
  /** Rectangle as drawn in canvas px (left, top, size). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Body text height in CSS px; 12 at every zoom. */
  textPx: number;
}

export interface BuildIconicTrajectoryOpts {
  data: IconicTrajectoryData;
  /** AU → scene-units mapping. /explore passes its `auToPx` log-radial scale. */
  auToPx: (au: number) => number;
  /** Canvas dimensions for LineMaterial.resolution. */
  width: number;
  height: number;
  /** Line stroke width in screen pixels (Line2 honours this regardless of GL). */
  lineWidth?: number;
  /** Default visibility (PATHS layer is off by default). */
  visible?: boolean;
  /** The path line drawn before any hover or selection (the legend's ALL PATHS); without it
   *  only the Today dot and name show until `setHighlight` brings the line up. Default true. */
  showAll?: boolean;
}

const DEFAULT_LINE_WIDTH = 2.5;
// The pick sphere under the Today dot: radius 1, scaled each frame to this many CSS px.
const CLICK_TARGET_RADIUS_PX = 7;
// Milestone ticks, the Today dot and the name tag are drawn in CSS px at every zoom (sized each
// frame from the view depth, like the boxes). The world-sized chevron markers grew into large
// rings round the planets when the view closed in, and every path's launch stacked on Earth.
const MARKER_TEXTURE_PX = 32;
const MARKER_PX = 10;
const TODAY_TEXTURE_PX = 64;
const TODAY_PX = 18;
const NAME_GAP_PX = 6;

// The PATHS layer draws every iconic trajectory at once, so the overview is quiet: faint lines,
// each craft's Today dot and its name, and no milestone marks. Hovering a legend row or a Today dot
// (or selecting a mission) brings that mission's line, ticks and boxes up and fades the others
// further, their names hidden, so the one in focus can be read.
const LINE_OPACITY_DIM = 0.05;
const LINE_OPACITY_FADED = 0.03;
const LINE_OPACITY_BRIGHT = 0.95;
// Out of focus a path is also thinner: with every path in the planets' plane the inner system is a
// band of overlapping loops, so the quiet ones recede by width as well as by opacity.
const LINE_WIDTH_QUIET = 0.6;
// The ticks are gone until their mission is in focus. Hover still hits them (a sprite raycasts
// whatever its opacity), as it did when they were faint.
const MARKER_OPACITY_DIM = 0;
const MARKER_OPACITY_BRIGHT = 1.0;
const TODAY_OPACITY_IDLE = 0.85;
const TODAY_OPACITY_FADED = 0.3;
const TODAY_OPACITY_BRIGHT = 1.0;

/** A milestone tick: a small dot in the mission's colour on a dark rim, so it reads on a bright
 *  planet or the Sun's glow as well as on black. The launch is the same size, hollow. */
function buildMarkerSprite(
  color: string,
  launch: boolean,
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture; material: THREE.SpriteMaterial } {
  const canvas = document.createElement('canvas');
  canvas.width = MARKER_TEXTURE_PX;
  canvas.height = MARKER_TEXTURE_PX;
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (ctx) {
    const c = MARKER_TEXTURE_PX / 2;
    ctx.fillStyle = 'rgba(6, 9, 20, 0.85)';
    ctx.beginPath();
    ctx.arc(c, c, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c, c, launch ? 7 : 8, 0, Math.PI * 2);
    if (launch) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: MARKER_OPACITY_DIM,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 9;
  return { sprite, texture, material };
}

/** Where the craft is now: a soft glow with a bright core, the one mark each path keeps. */
function buildTodaySprite(color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = TODAY_TEXTURE_PX;
  canvas.height = TODAY_TEXTURE_PX;
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (ctx) {
    const c = TODAY_TEXTURE_PX / 2;
    const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
    const rgb = new THREE.Color(color);
    const tone = (a: number) =>
      `rgba(${Math.round(rgb.r * 255)}, ${Math.round(rgb.g * 255)}, ${Math.round(rgb.b * 255)}, ${a})`;
    glow.addColorStop(0, tone(0.55));
    glow.addColorStop(0.35, tone(0.22));
    glow.addColorStop(1, tone(0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, TODAY_TEXTURE_PX, TODAY_TEXTURE_PX);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(c, c, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(c, c, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: TODAY_OPACITY_IDLE,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.renderOrder = 9;
  return sprite;
}

/** The craft's name beside its Today dot: plain text in its colour with a dark halo, no box. */
function buildNameSprite(
  name: string,
  color: string,
): { sprite: THREE.Sprite; w: number; h: number } {
  const dpr = boxDpr();
  const w = Math.ceil(boxMeasure(BOX_FONT_BODY, BOX_BODY_PX)(name)) + 8;
  const h = BOX_BODY_LINE + 6;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * dpr);
  canvas.height = Math.ceil(h * dpr);
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.font = BOX_FONT_BODY;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(6, 9, 20, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(name, w / 2, h / 2);
    ctx.fillStyle = color;
    ctx.fillText(name, w / 2, h / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.renderOrder = 10;
  sprite.visible = false;
  return { sprite, w, h };
}

/**
 * Project a heliocentric-ecliptic AU waypoint into scene units via the
 * route's radial-log scale. The scale function compresses outer
 * distances so Neptune (30 AU) and Voyager 2's current position
 * (138 AU) both fit in the same view. We apply the scale to the
 * radial magnitude and re-scale the unit direction vector so the
 * trajectory's angular shape is preserved.
 */
function projectWaypoint(
  p: IconicTrajectoryWaypoint,
  auToPx: (au: number) => number,
): THREE.Vector3 {
  // /explore's ecliptic plane maps to Three.js (x, z), with y = inclination.
  const r = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
  if (r < 1e-6) return new THREE.Vector3(0, 0, 0);
  const scaled = auToPx(r);
  return new THREE.Vector3((p.x / r) * scaled, (p.z / r) * scaled, (p.y / r) * scaled);
}

// ── Milestone and mission boxes (UXD-026) ────────────────────────────
// A box is a canvas sprite drawn once, at the device pixel ratio, in the size `layoutBox` gives
// it in CSS px; every frame `relayoutLabels` sizes the sprite so those CSS px stay CSS px at any
// zoom (a world-sized sprite was the blur and the too-small-far-away of the first skin).

/** Texture scale: 2 at least, so 12 px type is drawn from 24 px glyphs (the pins' rule). */
function boxDpr(): number {
  return Math.max(2, Math.min(3, typeof window === 'undefined' ? 2 : window.devicePixelRatio || 1));
}

const BOX_FONT_HEADER = `bold ${BOX_HEADER_PX}px "Space Mono", monospace`;
const BOX_FONT_BODY = `bold ${BOX_BODY_PX}px "Space Mono", monospace`;

/** `measureText` of a font; without a canvas (a unit test's jsdom) a monospace estimate. */
function boxMeasure(font: string, px: number): Measure {
  const ctx =
    typeof document === 'undefined'
      ? null
      : document.createElement('canvas').getContext('2d', TEXTURE_2D);
  if (!ctx) return (text) => text.length * px * 0.6;
  ctx.font = font;
  return (text) => ctx.measureText(text).width;
}

function drawBox(layout: BoxLayout, color: string, rtl: boolean): THREE.CanvasTexture {
  const dpr = boxDpr();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(layout.w * dpr);
  canvas.height = Math.ceil(layout.h * dpr);
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.fillStyle = 'rgba(15, 18, 35, 0.86)';
    ctx.beginPath();
    ctx.roundRect(0.75, 0.75, layout.w - 1.5, layout.h - 1.5, 6);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    const x = rtl ? layout.w - BOX_PAD_X : BOX_PAD_X;
    // The header is digits and an ISO date (or a Latin mission name): always left-to-right,
    // whatever the page direction; in a right-to-left box it sits at the right edge like the body.
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(221, 228, 255, 0.78)';
    ctx.font = BOX_FONT_HEADER;
    const headerX = rtl ? x - ctx.measureText(layout.header).width : x;
    ctx.fillText(layout.header, headerX, BOX_PAD_Y + BOX_HEADER_LINE / 2);
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = rtl ? 'right' : 'left';
    ctx.fillStyle = color;
    ctx.font = BOX_FONT_BODY;
    layout.lines.forEach((line, i) => {
      ctx.fillText(
        line,
        x,
        BOX_PAD_Y + BOX_HEADER_LINE + BOX_ROW_GAP + i * BOX_BODY_LINE + BOX_BODY_LINE / 2,
      );
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** A box sprite with no texture yet: it is drawn the first time its mission is highlighted. */
function buildBoxSprite(): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }),
  );
  sprite.renderOrder = 10;
  return sprite;
}

interface Box {
  sprite: THREE.Sprite;
  /** The marker the box hangs from (the Today marker for the mission box). */
  base: THREE.Vector3;
  kind: 'milestone' | 'mission';
  n: number;
  total: number;
  header: string;
  body: string;
  maxW?: number;
  maxLines?: number;
  layout: BoxLayout | null;
  slot: LabelSlot;
  /** The milestone's marker: the pointer over it forces this box. */
  marker: THREE.Object3D | null;
}

// #410 — one-line "→ <star>" heading label for the direction indicator at a
// craft's Today endpoint. Smaller + lighter than the encounter labels. Hidden until its
// owner is hovered or selected (UXD-021): the heading craft's pill with its highlight,
// ʻOumuamua's with the body, so no unexplained pill sits on the scene at load.
const DIR_LABEL_TEXTURE_W = 224;
const DIR_LABEL_TEXTURE_H = 56;
const DIR_LABEL_SCALE_X = 60;
const DIR_LABEL_SCALE_Y = 15;
// Length (scene units) of the short arrow continuing past Today along the
// craft's final heading — enough to read as "onward", short enough not to
// collide with neighbouring trajectories in the outer scene.
const DIR_ARROW_LEN = 62;

function drawDirectionLabel(canvas: HTMLCanvasElement, text: string, color: string): void {
  const ctx = canvas.getContext('2d', TEXTURE_2D);
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(15, 18, 35, 0.7)';
  const padX = 8;
  const padY = 6;
  ctx.beginPath();
  ctx.roundRect(padX, padY, canvas.width - padX * 2, canvas.height - padY * 2, 8);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.font = 'bold 20px "Space Mono", monospace';
  ctx.fillText(text, padX + 12, canvas.height / 2 + 1);
}

/** A direction pill. Both callers hide it; its owner shows it (hover, selection). */
export function buildDirectionLabelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = DIR_LABEL_TEXTURE_W;
  canvas.height = DIR_LABEL_TEXTURE_H;
  drawDirectionLabel(canvas, text, color);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.scale.set(DIR_LABEL_SCALE_X, DIR_LABEL_SCALE_Y, 1);
  sprite.renderOrder = 10;
  sprite.userData = { directionLabel: { text, color } };
  return sprite;
}

/** Redraw a direction pill with new text (the star name once its localised form has loaded). */
export function setDirectionLabelText(sprite: THREE.Sprite, text: string): void {
  const state = sprite.userData.directionLabel as { text: string; color: string } | undefined;
  const map = sprite.material.map;
  if (!state || !(map instanceof THREE.CanvasTexture)) return;
  state.text = text;
  drawDirectionLabel(map.image as HTMLCanvasElement, text, state.color);
  map.needsUpdate = true;
}

export function buildIconicTrajectory(opts: BuildIconicTrajectoryOpts): IconicTrajectoryHandle {
  const { data, auToPx, width, height, lineWidth = DEFAULT_LINE_WIDTH, visible = false } = opts;

  const group = new THREE.Group();
  group.name = `iconic-trajectory:${data.id}`;
  group.visible = visible;

  // ── Line geometry ────────────────────────────────────────────────
  const positions: number[] = [];
  const projected: THREE.Vector3[] = [];
  for (const wp of data.waypoints) {
    const v = projectWaypoint(wp, auToPx);
    projected.push(v);
    positions.push(v.x, v.y, v.z);
  }
  // Where the craft is now: `current_position_au` (the last waypoint for a path that ends today or
  // in the past). A planned path past today is drawn dashed from there on.
  const [cx, cy, cz] = data.current_position_au;
  const nowPos = projectWaypoint({ date: data.current_date ?? '', x: cx, y: cy, z: cz }, auToPx);
  const futureFrom = data.current_date
    ? data.waypoints.findIndex((w) => w.date > data.current_date!)
    : -1;
  const pastPositions =
    futureFrom > 0
      ? [...positions.slice(0, futureFrom * 3), nowPos.x, nowPos.y, nowPos.z]
      : positions;
  const lineGeo = new LineGeometry();
  lineGeo.setPositions(pastPositions);

  const lineMaterial = new LineMaterial({
    color: new THREE.Color(data.color).getHex(),
    linewidth: lineWidth * LINE_WIDTH_QUIET,
    transparent: true,
    opacity: LINE_OPACITY_DIM,
    dashed: false,
  });
  lineMaterial.resolution.set(width, height);
  const line = new Line2(lineGeo, lineMaterial);
  line.computeLineDistances();
  line.userData = { kind: 'iconic-trajectory', id: data.id };
  line.visible = opts.showAll ?? true;
  group.add(line);
  let futureGeo: LineGeometry | null = null;
  let futureMaterial: LineMaterial | null = null;
  let future: Line2 | null = null;
  if (futureFrom > 0) {
    futureGeo = new LineGeometry();
    futureGeo.setPositions([nowPos.x, nowPos.y, nowPos.z, ...positions.slice(futureFrom * 3)]);
    futureMaterial = new LineMaterial({
      color: new THREE.Color(data.color).getHex(),
      linewidth: lineWidth,
      transparent: true,
      opacity: LINE_OPACITY_DIM,
      dashed: true,
      dashSize: 6,
      gapSize: 5,
    });
    futureMaterial.resolution.set(width, height);
    future = new Line2(futureGeo, futureMaterial);
    future.computeLineDistances();
    future.userData = { kind: 'iconic-trajectory-planned', id: data.id };
    future.visible = line.visible;
    group.add(future);
  }

  // ── Encounter markers ────────────────────────────────────────────
  // Each labeled waypoint gets a tick (a small dot, hollow for the launch, CSS px at every zoom)
  // and a box, both shown only while the mission is in focus.
  const boxes: Box[] = [];
  const markerTextures: THREE.CanvasTexture[] = [];
  const markerMaterials: THREE.SpriteMaterial[] = [];
  const hoverTargets: THREE.Object3D[] = [];
  const pickTargets: THREE.Object3D[] = [];
  const labelGroup = new THREE.Group();
  labelGroup.visible = false;
  labelGroup.userData = { kind: 'iconic-trajectory-labels', id: data.id };
  group.add(labelGroup);

  const labeledWaypoints = data.waypoints
    .map((wp, i) => ({ wp, pos: projected[i] }))
    .filter((entry) => entry.wp.label && entry.wp.label !== 'Today');

  labeledWaypoints.forEach(({ wp, pos }, index) => {
    // Launch waypoint gets the square endpoint marker; everything else
    // (gravity assists, encounters, intermediate fixes) gets the chevron
    // encounter marker. We detect Launch by label content rather than
    // index because some trajectories have an unlabeled launch-day
    // waypoint before the labeled "Launch (vehicle)" entry.
    const isLaunch = !!wp.label?.toLowerCase().includes('launch');
    const { sprite: markerSprite, texture, material } = buildMarkerSprite(data.color, isLaunch);
    markerSprite.position.copy(pos);
    markerSprite.userData = {
      kind: isLaunch ? PICK_KINDS.launch : PICK_KINDS.marker,
      id: data.id,
      missionId: data.mission_id,
      label: wp.display_label ?? wp.label,
      date: wp.date,
    };
    group.add(markerSprite);
    markerTextures.push(texture);
    markerMaterials.push(material);
    hoverTargets.push(markerSprite);
    pickTargets.push(markerSprite);

    // The box: `n/N · date` over the milestone's name, no mission name (the arc's colour and
    // the mission box carry it). Pick contract unchanged: the sprite is a pick target.
    const label = wp.display_label ?? wp.label ?? '';
    const sprite = buildBoxSprite();
    sprite.userData = {
      kind: PICK_KINDS.label,
      id: data.id,
      missionId: data.mission_id,
      label,
      date: wp.date,
    };
    pickTargets.push(sprite);
    labelGroup.add(sprite);
    boxes.push({
      sprite,
      base: pos,
      kind: 'milestone',
      n: index + 1,
      total: labeledWaypoints.length,
      header: boxHeader(index + 1, labeledWaypoints.length, wp.date),
      body: label,
      layout: null,
      // Launch first, then by index: the placement pass hides the later of two that collide.
      slot: newLabelSlot(sprite, 1, isLaunch ? 0 : index + 1),
      marker: markerSprite,
    });
  });

  // ── "Today" click target — small filled sphere + thin halo ring.
  //    Round + glowing visually distinguishes "current position" from
  //    the square Launch marker + the chevron encounter markers. The
  //    halo ring also reads as a click affordance on hover. ─
  const todayWp = data.waypoints[data.waypoints.length - 1];
  const todayPos = futureFrom > 0 ? nowPos : projected[projected.length - 1];
  // The pick sphere is unit-sized and scaled each frame to CLICK_TARGET_RADIUS_PX; it draws nothing
  // (the Today dot is the sprite above it) but keeps the click and hover contract.
  const clickTargetGeo = new THREE.SphereGeometry(1, 12, 12);
  const clickTargetMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    colorWrite: false,
    depthWrite: false,
  });
  const clickTarget = new THREE.Mesh(clickTargetGeo, clickTargetMaterial);
  clickTarget.position.copy(todayPos);
  clickTarget.scale.setScalar(CLICK_TARGET_RADIUS_PX);
  clickTarget.userData = {
    kind: 'iconic-trajectory-today',
    id: data.id,
    missionId: data.mission_id,
    date: data.current_date ?? todayWp.date,
    label: data.current_distance_label,
  };
  group.add(clickTarget);
  hoverTargets.push(clickTarget);
  const todaySprite = buildTodaySprite(data.color);
  todaySprite.position.copy(todayPos);
  todaySprite.userData = { kind: 'iconic-trajectory-today-dot', id: data.id };
  group.add(todaySprite);

  // The craft's name over its Today dot, in the overview only (a mission in focus has its box).
  // Every path's name goes through one placement pass in the host (`nameSlot`), so two craft
  // ending near each other never print over one another.
  const name = buildNameSprite(data.name, data.color);
  name.sprite.userData = { kind: 'iconic-trajectory-name', id: data.id };
  group.add(name.sprite);
  const nameSlot = newLabelSlot(name.sprite, name.w / name.h, 0);
  let highlightedNow = false;
  let fadedNow = false;

  // ── #410 heading indicator ───────────────────────────────────────
  //    For an interstellar-bound craft, a short arrow continues past
  //    Today along its final heading, capped by a "→ <star>" label.
  //    This is the honest substitute for a to-scale line into the
  //    stellar neighbourhood: at parsec scale these craft (~0.001 pc
  //    out) would be a dot on the Sun, so we point rather than draw.
  let dirLineGeo: THREE.BufferGeometry | null = null;
  let dirLineMat: THREE.LineBasicMaterial | null = null;
  let dirLabel: THREE.Sprite | null = null;
  if (data.heading?.star && projected.length >= 2) {
    const prev = projected[projected.length - 2];
    const dir = new THREE.Vector3().subVectors(todayPos, prev).normalize();
    const tip = new THREE.Vector3().copy(todayPos).addScaledVector(dir, DIR_ARROW_LEN);
    dirLineGeo = new THREE.BufferGeometry().setFromPoints([todayPos.clone(), tip]);
    dirLineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(data.color).getHex(),
      transparent: true,
      opacity: 0.55,
    });
    const dirLine = new THREE.Line(dirLineGeo, dirLineMat);
    dirLine.userData = { kind: 'iconic-trajectory-heading', id: data.id };
    group.add(dirLine);
    dirLabel = buildDirectionLabelSprite(`→ ${data.heading.star}`, data.color);
    dirLabel.visible = false;
    dirLabel.position.copy(tip);
    group.add(dirLabel);
  }

  // ── The one mission box (IM3): the name once, with where the craft is now. Drawn with the
  //    highlight, at the Today marker; first in the placement pass, so it is never the one hidden.
  //    Not a pick target: Today's own sphere opens the mission.
  if (data.current_distance_label) {
    const sprite = buildBoxSprite();
    labelGroup.add(sprite);
    boxes.push({
      sprite,
      base: todayPos,
      kind: 'mission',
      n: 0,
      total: 0,
      header: data.name,
      body: data.current_distance_label,
      maxW: MISSION_BOX_MAX_W,
      maxLines: MISSION_BOX_MAX_LINES,
      layout: null,
      slot: newLabelSlot(sprite, 1, -1),
      marker: null,
    });
  }
  const slots: PlaceSlot[] = boxes.map((b) => b.slot);
  // The heading pill is required while its mission is highlighted (UXD-021): it is an obstacle the
  // boxes yield to (a forced slot, placed first), not a candidate. It has no `sprite`, so the pass
  // never hides it, and an off-screen pill (a phone's sheet and edge) stays drawn as before.
  const dirSlot: PlaceSlot | null = dirLabel
    ? { rank: -2, order: -1, force: true, visible: false, rect: { l: 0, r: 0, b: 0, t: 0 } }
    : null;
  if (dirSlot) slots.push(dirSlot);
  let boxTextures: THREE.CanvasTexture[] = [];
  let disposed = false;

  const layoutAndDraw = (): void => {
    for (const t of boxTextures) t.dispose();
    boxTextures = [];
    const measureHeader = boxMeasure(BOX_FONT_HEADER, BOX_HEADER_PX);
    const measureBody = boxMeasure(BOX_FONT_BODY, BOX_BODY_PX);
    const root = typeof document === 'undefined' ? null : document.documentElement;
    const rtl = root?.dir === 'rtl';
    const lang = root?.lang || undefined;
    for (const b of boxes) {
      b.layout = layoutBox({
        header: b.kind === 'mission' ? b.header.toLocaleUpperCase(lang) : b.header,
        body: b.body,
        measureHeader,
        measureBody,
        maxW: b.maxW,
        maxLines: b.maxLines,
      });
      const texture = drawBox(b.layout, data.color, rtl);
      boxTextures.push(texture);
      b.sprite.material.map = texture;
      b.sprite.material.needsUpdate = true;
    }
  };

  /** Lays out and draws every box, once, when the mission is first highlighted: the 18 builds at
   *  load stay cheap (perf-explore-iconic-clicks). If the mono font was not loaded yet the sizes
   *  came from the fallback, so they are drawn again when it has. */
  const ensureBoxes = (): void => {
    if (boxes.length === 0 || boxes[0].layout) return;
    layoutAndDraw();
    const fonts = typeof document === 'undefined' ? undefined : document.fonts;
    if (fonts && !fonts.check(BOX_FONT_BODY)) {
      void fonts.load(BOX_FONT_BODY).then(() => {
        if (!disposed) layoutAndDraw();
      });
    }
  };

  let forced: Box | null = null;
  const tmp = new THREE.Vector3();

  return {
    group,
    clickTarget,
    hoverTargets,
    pickTargets,
    missionId: data.mission_id,
    directionLabel: dirLabel,
    headingStar: data.heading?.star ?? null,
    onResize: (w: number, h: number) => {
      lineMaterial.resolution.set(w, h);
      futureMaterial?.resolution.set(w, h);
    },
    setVisible: (v: boolean) => {
      group.visible = v;
      if (!v) forced = null;
    },
    setHighlight: (highlighted: boolean, anyFocused = highlighted, showAll = true) => {
      highlightedNow = highlighted;
      // Without "show all" a path is drawn only while it is hovered or selected; its Today dot
      // and name stay, so every craft can still be found and picked.
      line.visible = highlighted || showAll;
      fadedNow = anyFocused && !highlighted;
      lineMaterial.opacity = highlighted
        ? LINE_OPACITY_BRIGHT
        : fadedNow
          ? LINE_OPACITY_FADED
          : LINE_OPACITY_DIM;
      lineMaterial.linewidth = highlighted ? lineWidth : lineWidth * LINE_WIDTH_QUIET;
      if (futureMaterial) {
        if (future) future.visible = line.visible;
        futureMaterial.opacity = lineMaterial.opacity * 0.8;
        futureMaterial.linewidth = lineMaterial.linewidth;
      }
      for (const m of markerMaterials)
        m.opacity = highlighted ? MARKER_OPACITY_BRIGHT : MARKER_OPACITY_DIM;
      todaySprite.material.opacity = highlighted
        ? TODAY_OPACITY_BRIGHT
        : fadedNow
          ? TODAY_OPACITY_FADED
          : TODAY_OPACITY_IDLE;
      if (highlighted) ensureBoxes();
      else forced = null;
      labelGroup.visible = highlighted;
      if (dirLabel) dirLabel.visible = highlighted;
    },
    setHoveredMilestone: (obj: THREE.Object3D | null) => {
      forced = obj ? (boxes.find((b) => b.marker === obj || b.sprite === obj) ?? null) : null;
    },
    nameSlot,
    relayoutLabels: (camera: THREE.PerspectiveCamera, canvasHeight: number) => {
      nameSlot.visible = false;
      if (!group.visible) return;
      camera.updateMatrixWorld();
      const fov = cameraFov(camera);
      const todayDepth = viewDepth(camera, todayPos);
      if (todayDepth > 0.01) {
        const wpp = worldPerPx(todayDepth, fov, canvasHeight);
        todaySprite.scale.setScalar(TODAY_PX * wpp);
        clickTarget.scale.setScalar(CLICK_TARGET_RADIUS_PX * wpp);
        // The name sits over the dot in the overview, and over a mission in focus that has no box.
        if (!fadedNow && (!highlightedNow || !data.current_distance_label)) {
          name.sprite.scale.set(name.w * wpp, name.h * wpp, 1);
          liftOnScreen(name.sprite.position, todayPos, camera, (name.h / 2 + NAME_GAP_PX) * wpp);
          nameSlot.force = highlightedNow;
          nameSlot.visible = labelRect(name.sprite, camera, nameSlot.rect, tmp);
        }
      }
      name.sprite.visible = nameSlot.visible;
      // Out of focus too: a hidden tick still takes hover and the click (MARKER_OPACITY_DIM), and
      // only at its CSS-px size can the pointer find it.
      for (const b of boxes) {
        if (!b.marker) continue;
        const d = viewDepth(camera, b.base);
        if (d > 0.01) b.marker.scale.setScalar(MARKER_PX * worldPerPx(d, fov, canvasHeight));
      }
      if (!labelGroup.visible) return;
      // The heading pill is an obstacle for the boxes (its sprite is world-sized, its rectangle is
      // read the same way).
      if (dirSlot && dirLabel) dirSlot.visible = labelRect(dirLabel, camera, dirSlot.rect, tmp);
      for (const b of boxes) {
        const layout = b.layout;
        if (!layout) continue;
        const depth = viewDepth(camera, b.base);
        const slot = b.slot;
        slot.force = b === forced;
        if (depth <= 0.01) {
          slot.visible = false;
          continue;
        }
        const wpp = worldPerPx(depth, fov, canvasHeight);
        const lift = (layout.h / 2 + BOX_GAP_PX) * wpp;
        b.sprite.scale.set(layout.w * wpp, layout.h * wpp, 1);
        liftOnScreen(b.sprite.position, b.base, camera, lift);
        slot.visible = labelRect(b.sprite, camera, slot.rect, tmp);
        // The mission box and the pill both sit at Today: when they would meet, the box goes
        // below the marker, the pill keeps its place at the arrow tip.
        if (
          b.kind === 'mission' &&
          slot.visible &&
          dirSlot?.visible &&
          overlaps(slot.rect, dirSlot.rect)
        ) {
          liftOnScreen(b.sprite.position, b.base, camera, -lift);
          slot.visible = labelRect(b.sprite, camera, slot.rect, tmp);
        }
      }
      placeLabels(slots);
    },
    snapshotBoxes: (camera: THREE.Camera, canvasW: number, canvasH: number) => {
      camera.updateMatrixWorld();
      const out: IconicBoxSnapshot[] = [];
      for (const b of boxes) {
        if (!b.layout) continue;
        const s = b.sprite;
        s.getWorldPosition(tmp);
        const pw = projectedPx(camera, tmp, s.scale.x, 0, canvasW);
        const ph = projectedPx(camera, tmp, s.scale.y, 1, canvasH);
        tmp.project(camera);
        const cx = ((tmp.x + 1) / 2) * canvasW;
        const cy = ((1 - tmp.y) / 2) * canvasH;
        out.push({
          missionId: data.mission_id,
          kind: b.kind,
          n: b.n,
          total: b.total,
          header: b.layout.header,
          lines: b.layout.lines,
          shown: labelGroup.visible && group.visible && s.visible,
          x: cx - s.center.x * pw,
          y: cy - (1 - s.center.y) * ph,
          w: pw,
          h: ph,
          textPx: (BOX_BODY_PX * ph) / b.layout.h,
        });
      }
      return out;
    },
    dispose: () => {
      lineGeo.dispose();
      lineMaterial.dispose();
      futureGeo?.dispose();
      futureMaterial?.dispose();
      for (const t of markerTextures) t.dispose();
      for (const m of markerMaterials) m.dispose();
      clickTargetGeo.dispose();
      clickTargetMaterial.dispose();
      todaySprite.material.map?.dispose();
      todaySprite.material.dispose();
      name.sprite.material.map?.dispose();
      name.sprite.material.dispose();
      disposed = true;
      for (const t of boxTextures) t.dispose();
      for (const b of boxes) b.sprite.material.dispose();
      dirLineGeo?.dispose();
      dirLineMat?.dispose();
      dirLabel?.material.map?.dispose();
      dirLabel?.material.dispose();
    },
  };
}

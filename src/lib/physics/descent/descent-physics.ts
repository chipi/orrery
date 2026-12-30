/**
 * Powered-descent engine — the headless physics core for the /fly Entry,
 * Descent & Landing act (RFC-034 §9). The inverse of ascent-physics.ts:
 * where ascent integrates a stack from the pad to orbit, descent integrates
 * a lander from the entry interface down to touchdown. Pure functions, no
 * Three.js, no DOM — the same module drives the animated DescentScene AND
 * the headless profile validation harness.
 *
 * Model: a planar 2-DOF entry integration in SI units (RFC-036 / #419). The
 * state is speed `v`, altitude `h`, and — for sub-circular orbital-decay reentry
 * — the flight-path angle γ (below the local horizontal), integrated as a second
 * degree of freedom: v·dγ/dt = g·cosγ − L/m − (v²/(R+h))·cosγ. At orbital speed
 * the curvature term v²/(R+h) ≈ g so the trajectory skims shallow (long,
 * realistic duration); as drag sheds v, gravity wins and γ steepens into the
 * deceleration spike — so honest *duration* and *peak-g* emerge together.
 * SUPER-circular interplanetary arrivals (v > v_circ: Mars/Venus/Titan/Jupiter)
 * keep the 1-DOF fixed-γ model (a lift-free 2-DOF would skip out); guided
 * (powered_retro/skycrane) + explicit-γ + terminal phases also hold γ fixed.
 * Each EDL phase (ballistic entry → parachute → heat-shield sep → powered-retro /
 * skycrane / airbag → touchdown) swaps in its own drag area (with a chute-
 * inflation ramp) + retro thrust and ends on an altitude / velocity / duration /
 * ground trigger. It produces HONEST altitude, velocity, deceleration-g, Mach and
 * dynamic-pressure readouts (what the descent HUD teaches) without a full 3-DOF
 * trajectory the scene never renders.
 *
 * Units: SI internally (m, s, kg, N, Pa). Summaries expose km where natural
 * but keep velocities in m·s⁻¹ (EDL spans 6 km·s⁻¹ entry → <1 m·s⁻¹ touchdown).
 */

import {
  ATM_SCALE_HEIGHT_M,
  G0,
  MU_BODY_M3_S2,
  R_BODY_M,
  SOUND_SPEED_MS,
  SURFACE_DENSITY_KGM3,
} from './descent-physics-constants';
import { ATM_PROFILE, interpAtm } from './descent-atmosphere-tables';
import { EARTH_SIDEREAL_DAY_S, MARS_SIDEREAL_DAY_S } from '../util/constants';
// Powered-descent throttle law now lives in the kernel SYSTEMS layer (ADR-087).
import { poweredDescentThrottle } from '../systems/powered-descent';
// Entry range control (the bank solve and the lift-up hold) lives there too (ADR-087, 2026-12-09).
import {
  entryLiftHeld,
  holdsLiftUpThroughPulse,
  RANGE_CONTROL,
  solveRangeControlBank,
  type EntryGuidanceMode,
} from '../systems/entry-guidance';
// The Apollo CMC's closed-loop entry (ADR-104).
import {
  CMC_ENTRY,
  CMC_UNITS,
  createApolloEntryComputer,
  type CmcEntryPhase,
} from '../systems/apollo-entry-guidance';

const DEG2RAD = Math.PI / 180;

// ─── Types ──────────────────────────────────────────────────────────

/**
 * A destination body the descent engine can land on (or, for Jupiter, descend
 * into). Phase 1: Moon/Mars/Venus. Phase 2 (RFC-034 §12) adds Titan (thick cold
 * N₂), Jupiter (atmosphere, no solid surface), comet 67P and the sampled
 * asteroids (micro-g, airless), each keyed to its real μ/R so the felt-g and
 * timeline stay honest across ten-orders-of-magnitude gravity. Tier-1 Earth-orbit
 * re-entry (RFC-034 §13) adds Earth — the one *return* body, where a capsule
 * deorbits from LEO and rides a heat-shield + parachutes down to splashdown/ground.
 * Mercury (P6 · #530) is the airless heavyweight nobody has landed on — modelled
 * so the Lab can show honestly WHY (a Δv bill with no atmosphere to pay it).
 */
export type DescentBody =
  | 'moon'
  | 'mars'
  | 'venus'
  | 'titan'
  | 'earth'
  | 'jupiter'
  | 'mercury'
  | 'comet_67p'
  | 'itokawa'
  | 'ryugu'
  | 'bennu'
  | 'eros'
  // The airless bodies a /plan landing reaches (RFC-044 step 6d): flown on /fly, not in a Lab goal.
  | 'io'
  | 'europa'
  | 'ganymede'
  | 'callisto'
  | 'enceladus'
  | 'triton'
  | 'pluto'
  | 'ceres'
  | 'vesta'
  | 'psyche'
  | 'phobos'
  | 'deimos';

/**
 * The physical behaviour of one EDL phase. Determines defaults for the
 * flight-path angle and the terminal-velocity clamp; the drag area + retro
 * thrust come from the phase fields.
 */
export type EDLPhaseKind =
  | 'ballistic_entry' // hypersonic free-fall into the atmosphere (heat-shield drag)
  | 'parachute' // decelerating on the chute
  | 'powered_retro' // retro-rocket braking (Apollo/Viking/Phoenix/InSight/lunar)
  | 'skycrane' // hover + tether-lower (Curiosity/Perseverance)
  | 'airbag_bounce' // airbag impact + settle (Pathfinder/MER)
  | 'aeroshell_descent' // dense-atmosphere passive braking (Venera/Vega/Huygens/Galileo)
  | 'direct_impact' // no soft-landing system — hard arrival (Luna 9-class)
  | 'touch_and_go_contact' // micro-g sample contact then immediate departure (Hayabusa/OSIRIS-REx)
  | 'coast'; // unpowered coast (e.g. terminal free-fall, or comet drift between bounces)

/** Discrete descent beats the HUD + scene key off. */
export type DescentEventType =
  | 'entry'
  | 'entry_flip' // capsule rotates from tip-first to heat-shield-forward (Earth crewed)
  | 'landing_flip' // Starship swings belly-down to tail-down as the landing burn lights
  | 'peak_heat'
  | 'peak_decel'
  | 'parachute_deploy'
  | 'heatshield_sep'
  | 'backshell_sep'
  | 'skycrane_lower'
  | 'skycrane_flyaway'
  | 'retro_ignition'
  | 'airbag_deploy'
  | 'harpoon_fire' // comet anchoring attempt (Philae)
  | 'first_contact' // first surface touch (comet bounce / asteroid TAG)
  | 'bounce' // rebound off a low-g surface (Philae, MER airbags)
  | 'sample_collected' // touch-and-go sample horn fired, ascent begins
  | 'parachute_jettison' // drogue/main chute released (Huygens two-chute, Galileo)
  | 'probe_signal_lost' // atmospheric probe crushed / comms end (Galileo, no surface)
  | 'record_ends' // the published record of the descent stops in the air (recordEndsAltM)
  | 'skip_out' // super-circular lifting entry lofts back above the atmosphere (Apollo-4 skip)
  | 'second_entry' // the lofted capsule falls back into the atmosphere for the second pulse
  | 'radar_lock' // the radar altimeter acquires the ground
  | 'bridle_lower' // the lander slides down its bridle below the backshell (Pathfinder, MER)
  | 'bridle_cut' // the bridle is cut: backshell and chute fly off, the airbag ball falls free
  | 'at_rest' // the airbag ball stops rolling
  | 'petals_open' // the lander's petals open (Pathfinder, MER, Beagle 2)
  | 'high_gate' // the braking burn ends and the lander pitches over to see the site (Apollo)
  | 'low_gate' // the approach ends and the final vertical descent starts (Apollo)
  | 'contact_light' // a footpad probe touches the surface (Apollo's blue light)
  | 'main_cutoff' // the main descent engine cuts and the verniers burn on (Luna E-8, ~20 m)
  | 'engine_cutoff' // the descent engine shuts down just above the surface
  | 'leg_deploy' // the landing legs unfold (Viking, Phoenix, InSight)
  | 'terrain_nav' // terrain-relative navigation starts (Perseverance)
  | 'hover' // the lander holds its altitude to pick a site (Tianwen-1)
  | 'constant_descent' // the engines hold a constant descent rate to touchdown (Viking, from 17 m)
  | 'arrays_open' // the solar arrays open after landing (Phoenix, InSight)
  | 'ramp_deploy' // the landing platform's ramps unfold (Tianwen-1)
  | 'hatch_blow' // the side hatch blows after splashdown and the capsule floods (Liberty Bell 7)
  | 'capsule_inverted' // the capsule turns over apex-down in the water (Apollo's stable II)
  | 'capsule_upright' // the uprighting bags right it to stable I
  | 'rover_egress' // the rover drives down the ramp onto the surface (Tianwen-1)
  | 'eject' // the hatch blows and the cosmonaut ejects in the seat (Vostok)
  | 'seat_sep' // the seat falls away; the cosmonaut descends on a personal parachute (Vostok)
  | 'apex_cover_jettison' // the forward heat shield (apex cover) is jettisoned (Apollo CM)
  | 'touchdown';

/**
 * A beat placed inside the descent instead of at a phase start (pass 2): it fires as the craft
 * descends through `altM`, or `afterS` seconds after the `after` beat. A profile beat of the same
 * type as a phase-start beat replaces it (Pathfinder's heat shield goes 20 s after the chute, not
 * with it).
 */
export interface DescentBeatSpec {
  type: DescentEventType;
  altM?: number;
  after?: DescentEventType;
  afterS?: number;
}

/**
 * What happens after the first ground contact, scripted rather than integrated: an airbag ball's
 * bounces and roll, then the beats on the ground, `afterS` after it comes to rest on screen.
 * `realAfterS` is when the beat really happened, in seconds after first contact (Pathfinder's
 * petals: 87 min); the event carries it as `realT` for the HUD's clock.
 */
export interface AfterTouchdown {
  /** `rollM`: ground distance from first contact to rest; `restS`: the time that took. */
  bounces?: { count: number; firstHeightM: number; rollM: number; restS: number };
  beats?: { type: DescentEventType; afterS: number; realAfterS?: number }[];
  /** Seconds the clip runs on past the last beat so what it starts plays out. Default 6. */
  holdS?: number;
  /**
   * Touch-and-go: the craft holds on the surface `afterS`, then backs away on its thrusters,
   * reaching `rateMs` within a second and climbing at it for `durationS`.
   */
  ascent?: { afterS: number; rateMs: number; durationS: number };
}

/**
 * When a phase ends. `ground` fires at h ≤ 0 (touchdown). `pressure_pa` fires
 * when the ambient pressure exceeds `value` — the terminus for a body with no
 * solid surface (Jupiter probe crush), where `ground` never trips.
 */
export interface EDLEndTrigger {
  type: 'altitude_m' | 'velocity_ms' | 'duration_s' | 'ground' | 'pressure_pa';
  value: number;
}

/** One phase of an EDL sequence. Masses SI, thrust in kN, drag as Cd·A (m²). */
export interface EDLPhase {
  kind: EDLPhaseKind;
  endTrigger: EDLEndTrigger;
  /** Beats emitted at the START of this phase, in order (e.g. parachute_deploy). */
  events?: DescentEventType[];
  /** Specific impulse (s) for the retro propellant burn on guided powered
   *  phases — the throttle thrust is back-solved from the descent-rate
   *  schedule, and this converts it to a mass-flow for the fuel gauge. */
  ispS?: number;
  /** Effective drag area Cd·A (m²) — parachute/aeroshell override the entry value. */
  cdA?: number;
  /** A reefed canopy's stages (ADR-088 amendment, 0.9.17): it holds `frac` of the drag area it
   *  adds (above the area it opens from) until `untilS` after deploy, stage after stage, then
   *  opens fully. Absent: one stage. */
  reefing?: { frac: number; untilS: number }[];
  /** Time (s) the canopy takes to fill to each stage's drag area, linearly from the previous one.
   *  Set with `reefing`, or alone (Mars's unreefed disk-gap-band, MSL's 0.635 s). Absent with no
   *  reefing: the generic ramp below. */
  fillS?: number;
  /** The opening's overshoot (0.9.17): over the full-open stage's fill the drag area rises to
   *  this many times its steady value, then settles back over one more fill time (an
   *  infinite-mass supersonic opening: MSL's Cx 1.407 times its Mach efficiency, 1.662 at Mach
   *  1.7, Way NTRS 20180006292). Absent: 1, no overshoot. */
  openingOvershoot?: number;
  /** Flight-path angle below horizontal (deg). Default: entry keeps the profile
   *  entry angle; every other kind goes near-vertical (90°). */
  flightPathAngleDeg?: number;
  /** Controlled terminal speed (m·s⁻¹) for guided powered/skycrane descent —
   *  the touchdown speed. Default 0.75. Ignored by aerodynamic phases. */
  terminalVelocityMs?: number;
  /** Descent-rate guidance gain (s⁻¹) for powered_retro/skycrane: the throttle
   *  holds descent-rate ≈ gain·altitude (bounded by the incoming speed and the
   *  terminal floor), so the vehicle slows smoothly and touches down soft.
   *  Default 0.06. Ignored by aerodynamic phases. */
  descentRateGain?: number;
  /** Max braking the retro can command (Earth-g) on a guided phase — rate-limits
   *  the descent-rate schedule so a fast-incoming direct-powered descent (e.g. a
   *  lunar high-gate) ramps down instead of snapping v in one step (which would
   *  read as a spurious 100-g spike). Default 5. Ignored by aerodynamic phases. */
  maxBrakeG?: number;
  /** The engine's maximum thrust (N) on a guided phase. When set, the braking cap is this
   *  thrust over the CURRENT mass, so the deceleration grows as propellant burns off — a real
   *  engine at full throttle, not a fixed-g limit. Overrides `maxBrakeG`. */
  maxThrustN?: number;
  /** Mass dropped at the START of this phase (kg) — heat-shield / backshell /
   *  chute / spent descent-stage. Lowers the flying mass (drag decel rises,
   *  propellant lasts longer) and keeps the fuel gauge honest, mirroring
   *  ascent staging. */
  jettisonKg?: number;
}

/** A mission's descent profile. See RFC-034 §9 for the shipped JSON schema. */
export interface DescentProfile {
  /** Landing-site id — the stable key (matches moon-sites/mars-sites `id`). */
  siteId: string;
  /** Mission id this profile belongs to. */
  missionId: string;
  body: DescentBody;
  /** Landing coordinates (deg) — from moon-sites.json / mars-sites.json. */
  landingSite: { lat: number; lon: number };
  /** The landing point is a model estimate (no source gives it): the UI does not print it. */
  landingSiteEstimated?: boolean;
  /** Touchdown (or impact) instant, ISO UTC, from the profile's provenance: the scene lights the
   *  site with the real Sun and Earth of that minute (W8 G3). Absent = the fixed studio sun. */
  touchdownUtc?: string;
  /** Entry-interface state: top of the simulation. */
  entryState: {
    altitudeM: number;
    velocityMs: number;
    /** Angle below the local horizontal (deg, positive). Shallow = long entry. */
    flightPathAngleDeg: number;
  };
  /** Vehicle mass at the entry interface (kg). */
  entryMassKg: number;
  /** Ballistic entry drag area Cd·A (m²) — the heat-shield. */
  entryCdA: number;
  /**
   * Lift-to-drag ratio for the 2-DOF flight-path-angle integration (RFC-036 / #419).
   * 0 = purely ballistic (a non-lifting capsule flying zero angle of attack —
   * Mercury / Vostok / Voskhod / ballistic-mode Soyuz). A small positive L/D
   * (Apollo CM ~0.3, Gemini/Soyuz lifting ~0.2) flattens the corridor + lowers
   * peak-g. Default 0. Only the free-aerodynamic phases (entry / chute /
   * aeroshell) integrate γ; guided + explicit-γ phases ignore it.
   */
  liftToDragRatio?: number;
  /**
   * Guided-entry target downrange (km) from the entry interface to touchdown. When set (with a
   * positive L/D), `integrateGuidedDescent` SOLVES the constant bank angle that lands the capsule
   * here — the real Apollo/Orion/Soyuz range-control job, the same range-target → commanded-bank
   * PRINCIPLE the Lab entry lessons teach, with the same solver (ADR-088 Phase 0d). Absent = full
   * lift-up.
   */
  targetDownrangeKm?: number;
  /** The capsule's maximum entry load (g), from its program (Shenzhou: 4 g, CAST). With a range
   *  target the solved bank is lifted until the peak stays under it (the target then given up);
   *  without one the bank is solved so the peak meets it (0.9.16). */
  entryLoadLimitG?: number;
  /** A rolling entry (Gemini IV's open-loop roll after its computer failed): the capsule spins
   *  through its bank, so its lift averages to nothing vertical: flown at cos(bank) = 0, no range
   *  control (0.9.16). */
  entryRolling?: boolean;
  /** Earth only: the inclination (deg) to the equator of the orbit or return trajectory the vehicle
   *  enters from. With it the entry flies Earth's rotation (0.9.16): drag, heating and dynamic
   *  pressure on the air-relative speed, and the Coriolis term 2ω·cos i in the flight-path angle.
   *  The air's speed along a ground track is ω·r·cos i at any latitude. Absent: no rotation. */
  entryInclinationDeg?: number;
  /** Frame of `entryState.velocityMs` and its angle when `entryInclinationDeg` is set: 'inertial'
   *  (Apollo's tabulated entry speeds; the default) is converted to air-relative at the interface,
   *  'relative' (Earth-fixed, as Gemini's reports tabulate) is flown as given. */
  entrySpeedFrame?: 'inertial' | 'relative';
  /** Fly the entry on the Apollo CMC's closed-loop guidance (ADR-104): the computer steers to
   *  `targetDownrangeKm` every 2 s from what it senses, instead of flying one pre-solved bank. */
  /** The bank a predictor-corrector commanded (RFC-047), baked at build time by
   *  `scripts/descent/bake-entry-schedules.ts`: cos(bank) held from each `tS` (s after entry) to the
   *  next. A profile carrying it flies it, the roll chasing each command at the CM's roll
   *  acceleration; no guidance runs in the browser. */
  entryBankSchedule?: { tS: number; cos: number; rollDeg?: number; mode?: string }[];
  /** The lander's own measured atmosphere, [height above the site (m), kg·m⁻³, Pa] rows, in place
   *  of the body's (0.9.17: the Mars landers' entry reconstructions, in their profiles' `atmosphere`). */
  atmosphere?: readonly (readonly [number, number, number])[];
  entryGuidance?: 'apollo-cmc' | 'predictor-corrector' | 'predguid';
  /** The CMC's initial roll (deg) in place of lift-up: Orion's PredGuid limits its pre-selected 0°
   *  bank to 15° (AAS 24-174, flown flat at 15° on Artemis I). */
  entryInitialRollDeg?: number;
  /** The CMC never skips (Artemis II's direct entry): HUNTEST hands to the final phase where it
   *  would start up control. */
  entryDirect?: boolean;
  /** Whose names the HUD gives the CMC's programs on a skip entry (ADR-105): Orion's PredGuid
   *  phases or Chang'e's skip phases. The guidance flown is the same; only the names change. */
  entryComputerNames?: 'orion' | 'change';
  /**
   * Integrate the flight-path angle (2-DOF) for a non-lifting super-circular entry too. A real
   * ballistic Mars entry at its true 12–16° flattens as it sheds speed (the curvature term
   * outweighs gravity at orbital speed), which is what makes its entry-to-chute time ~4 min;
   * the fixed-γ default rushes it. Set on profiles flown at their sourced entry angle; a
   * shallow invented angle would skim out, which is why it is not the default.
   */
  dynamicGamma?: boolean;
  /** Descent-stage retro propellant (kg) for the fuel gauge. Default ∞ (never gates). */
  retroPropellantKg?: number;
  /** Ordered EDL phases; the last should end on `ground`. */
  phases: EDLPhase[];
  /** Max touchdown speed the lander survives (m·s⁻¹). Default 3; airbags ~25;
   *  crash reconstructions keep it low so the impact reads as a failure. */
  survivableTouchdownMs?: number;
  /** The descent ends at this altitude (m), where the published record of the descent stops
   *  (Chandrayaan-2's Vikram: ISRO's account covers rough braking to 7.4 km, then only that it
   *  hard-landed; contact was lost lower, at about 2.1 km). It closes on a `record_ends` beat
   *  (HUD DATA ENDS); nothing below is modelled. Absent = to the ground. */
  recordEndsAltM?: number;
  /** Beats inside the descent, by altitude or delay (see DescentBeatSpec). */
  beats?: DescentBeatSpec[];
  /** The bounces, roll and ground beats after the first contact (airbag landers). */
  afterTouchdown?: AfterTouchdown;
  source_tier: 'flagship' | 'generic';
  provenance?: { l: string; u: string }[];
}

/** A sampled instant of the descent trajectory. */
export interface DescentState {
  /** Seconds since the entry interface. */
  t: number;
  altKm: number;
  altM: number;
  /** Speed magnitude (m·s⁻¹). */
  velocityMs: number;
  /** Vertical descent rate (m·s⁻¹, positive downward) = v·sinγ. */
  velDownMs: number;
  /** Felt deceleration (Earth-g) from drag + thrust — free-fall reads 0. */
  decelG: number;
  massKg: number;
  /** Retro thrust (N); 0 in aerodynamic/coast phases. For the forces lens. */
  thrustN: number;
  /** The thrust's tilt from the local vertical (rad; positive leaning back against the motion):
   *  the guided burn's along-path brake and across-path hold, at the flight-path angle. 0 with the
   *  engine off. The descent scene draws the craft at it (audit C4). */
  thrustTiltRad: number;
  /** Aerodynamic drag (N). For the forces lens. */
  dragN: number;
  /** Active EDL phase index. */
  phaseIndex: number;
  phaseKind: EDLPhaseKind;
  /** Mach number (v / a); 0 in vacuum (Moon). */
  machNumber: number;
  /** Dynamic pressure q = ½ρv² (Pa). */
  dynamicPressurePa: number;
  /** Stagnation aero-heating proxy ∝ √ρ·v³ (Sutton-Graves). PROPORTIONAL,
   *  arbitrary units — relative HUD gauge only, never an absolute flux. */
  aeroHeatFlux: number;
  /** Retro propellant remaining (kg). */
  propRemainingKg: number;
  /** Flight-path angle below horizontal (deg) — for the scene's attitude. */
  flightPathAngleDeg: number;
  /** Ground distance flown from the entry interface (km) — the entry ground track. */
  downrangeKm: number;
  /** Which flight computer flew this instant (systems/): absent when none does. */
  guidanceMode?: DescentGuidanceMode;
  /** The Apollo CMC's commanded roll (deg from lift-up, positive lifts right): closed-loop entries. */
  entryRollDeg?: number;
}

/** The landing throttle (`powered-descent`), or the entry computer's hold or bank. */
/** Flying a predictor-corrector's baked bank schedule (RFC-047): `predict` before the first
 *  skip-out (or for an entry that never skips), `predict-coast` above the air between the entries,
 *  `predict-final` after the second entry. */
export type PredictorGuidanceMode = 'predict' | 'predict-coast' | 'predict-final';
export type DescentGuidanceMode =
  EntryGuidanceMode | CmcGuidanceMode | 'throttle' | PredictorGuidanceMode;

/** The Apollo CMC's programs past the initial roll (which reads as the lift-up hold). */
export type CmcGuidanceMode = 'constant-drag' | 'upcontrol' | 'kepler' | 'final';

/**
 * The CM's roll angular acceleration (deg/s²): "approximately 5.0 degrees per second squared, as
 * expected from preflight data" (Apollo 10 entry postflight analysis, MSC-00126 Supp. 10 §3.1.2).
 * No roll-rate limit is sourced, so none is modelled.
 */
const CM_ROLL_ACCEL_DPS2 = 5;

const CMC_MODE: Record<CmcEntryPhase, EntryGuidanceMode | CmcGuidanceMode> = {
  'pre-entry': 'lift-up',
  'initial-roll': 'lift-up',
  'constant-drag': 'constant-drag',
  upcontrol: 'upcontrol',
  kepler: 'kepler',
  final: 'final',
  'steering-off': 'final',
};

/** A discrete descent beat. */
export interface DescentEvent {
  type: DescentEventType;
  t: number;
  altKm: number;
  velocityMs: number;
  note?: string;
  /** Ground distance from the entry interface (km) at the beat. */
  downrangeKm?: number;
  /** When the beat really happened (s from entry), where the scene shows it sooner (`t`). */
  realT?: number;
}

/** The result of integrating a descent. */
export interface DescentSummary {
  body: DescentBody;
  /** Trajectory sampled at `sampleDtS` (default 0.5 s). */
  states: DescentState[];
  /** Beats in chronological order. */
  events: DescentEvent[];
  totalDurationS: number;
  /** Peak felt deceleration over the whole descent, the parachute openings included. */
  peakDecel: { t: number; g: number; altKm: number };
  /** Peak felt deceleration of the entry phase alone (phase 0, before the first parachute or
   *  jettison): what a flown entry peak and an entry load limit describe. The model opens a canopy
   *  at once, with no inflation time, so its opening can read above the entry pulse. */
  entryPeakDecel: { t: number; g: number; altKm: number };
  /** Peak aero-heating proxy. */
  peakHeat: { t: number; altKm: number; flux: number };
  /** Speed at touchdown (m·s⁻¹). */
  touchdownVelocityMs: number;
  /** True when touchdown speed ≤ the lander's survivable limit. */
  touchdownSuccess: boolean;
  /** Ground distance flown from the entry interface to touchdown (km). */
  landingDownrangeKm: number;
  /** A PredGuid look-ahead ended where the CMC's final phase takes over (`stopAtFinalPhase`). */
  stoppedAtFinalPhase?: boolean;
  /** The guided burns' Δv (m·s⁻¹): the thrust's acceleration integrated over the burn (the Lab's
   *  powered-descent card reads it). */
  retroDvMs: number;
  /** For a guided entry (targetDownrangeKm set): the bank the computer solved, and whether the
   *  target sat inside the reachable footprint. Undefined for an unguided (full-lift-up) descent. */
  guidance?: {
    entryBankCos: number;
    targetReachable: boolean;
    /** The bank was set by the capsule's load limit (`entryLoadLimitG`), not by a range target. */
    loadLimited?: boolean;
  };
}

// ─── Per-body atmosphere + gravity ──────────────────────────────────

/** Air density (kg·m⁻³) at altitude for a body — single-exponential, or the measured profile where one exists (Venus, Titan, Jupiter); Moon = 0.
 *  Altitude is NOT clamped at the datum: a surface-bound descent never goes
 *  below h=0 (the ground break stops it), but an atmospheric probe (Jupiter)
 *  sinks below the 1-bar datum into ever-denser gas, so the drag must rise. */
export function bodyAirDensity(altM: number, body: DescentBody): number {
  const rho0 = SURFACE_DENSITY_KGM3[body];
  if (rho0 <= 0) return 0;
  const table = ATM_PROFILE[body];
  if (table) return interpAtm(table, altM, 1);
  return rho0 * Math.exp(-altM / ATM_SCALE_HEIGHT_M[body]);
}

/** Local gravitational acceleration (m·s⁻²): g = μ / (R + h)². */
export function bodyGravity(altM: number, body: DescentBody): number {
  const r = R_BODY_M[body] + Math.max(0, altM);
  return MU_BODY_M3_S2[body] / (r * r);
}

/**
 * Ambient atmospheric pressure (Pa) at altitude — the measured profile where one exists, else isothermal hydrostatic
 * P(h) = ρ₀·g·H·exp(−h/H). Unlike `bodyAirDensity`, altitude is NOT clamped at
 * the datum, so pressure keeps rising as an atmospheric probe sinks below it
 * (Jupiter has no solid surface — the `pressure_pa` end-trigger fires here).
 * Airless bodies return 0.
 */
export function bodyAmbientPressurePa(altM: number, body: DescentBody): number {
  const rho0 = SURFACE_DENSITY_KGM3[body];
  if (rho0 <= 0) return 0;
  const table = ATM_PROFILE[body];
  if (table) return interpAtm(table, altM, 2);
  const gSurf = MU_BODY_M3_S2[body] / (R_BODY_M[body] * R_BODY_M[body]);
  const H = ATM_SCALE_HEIGHT_M[body];
  return rho0 * gSurf * H * Math.exp(-altM / H);
}

/** Dynamic pressure q = ½ρv² (Pa). */
export function dynamicPressure(densityKgM3: number, speedMs: number): number {
  return 0.5 * densityKgM3 * speedMs * speedMs;
}

/** Mach number at a body; 0 in vacuum (no speed of sound). */
export function machNumber(speedMs: number, body: DescentBody): number {
  const a = SOUND_SPEED_MS[body];
  return a > 0 ? speedMs / a : 0;
}

// ─── Integrator ─────────────────────────────────────────────────────

export interface DescentOptions {
  /** Integration step (s). Default 0.02 — small enough for Venus's fierce drag. */
  dtS?: number;
  /** Trajectory sample interval (s). Default 0.5. */
  sampleDtS?: number;
  /** Hard stop (s) so a mis-authored profile can't loop forever. Default 12000 —
   *  Titan's parachute descent legitimately runs ~3 h; every other body reaches
   *  the ground (or the Jupiter crush) long before the cap. */
  maxTS?: number;
  /** Guided entry (#29 · ADR-088): constant vertical-lift fraction cos(bank) applied to the entry
   *  γ integration. Internal — set by the range-control solve when a profile carries a
   *  `targetDownrangeKm`. Default 1 (full lift-up, the unguided behaviour). */
  entryBankCos?: number;
  /** Guided entry only: fly full lift-up until the first deceleration pulse is past, then the
   *  commanded bank (Apollo's lunar-return entry guidance). Set by the range-control solve for a
   *  lunar-return entry; an orbital-speed entry banks from the entry interface on. */
  holdLiftUpThroughPulse?: boolean;
  /** Guided entry only: fly the Apollo CMC's closed loop (ADR-104). Set for `entryGuidance`. */
  closedLoopEntry?: boolean;
  /** Let a lift-free capsule climb back out on its 2-DOF arc (a super-circular ballistic entry that
   *  is too shallow skips out, with no lift involved), with the same skip bookkeeping as a lifting
   *  one. Opt-in, for the Lab's entry corridor; no flight sets it, so /fly keeps the γ floor. */
  liftFreeLoft?: boolean;
  /** End the run with the entry: when the first phase ends (chute deploy) or at the first skip-out.
   *  For the Lab's entry sweeps, which read only the entry. */
  stopAtEntryEnd?: boolean;
  /** End the run when the first phase ends (chute deploy), not at a skip-out: a predictor's
   *  look-ahead (RFC-047). */
  stopAtChute?: boolean;
  /** Fly this commanded cos(bank) against time (s after entry), held from each point to the next,
   *  in place of the profile's own schedule: the predictor's look-aheads (RFC-047). */
  bankSchedule?: { tS: number; cos: number; rollDeg?: number; mode?: string }[];
  /** Build time only (the PredGuid bake, RFC-047 / ADR-113): the bank magnitude (deg) the numeric
   *  predictor commands in the CMC's up-control and ballistic phases, given the time and the
   *  commands so far; null keeps the CMC's own. */
  cmcPredictor?: (
    tS: number,
    log: { tS: number; rollDeg: number; mode: string }[],
  ) => number | null;
  /** Build time only (PredGuid's look-ahead): end the run where the CMC's final phase would take
   *  over, after `afterS`: the aerodynamic acceleration has fallen below `exitFps2` (the skip) and
   *  risen back above `enterFps2` (Q7F / Q7FKDMIN). `stoppedAtFinalPhase` reports it. */
  stopAtFinalPhase?: { afterS: number; exitFps2: number; enterFps2: number };
  /** Build time only: every CMC roll command is pushed here (signed, with its phase). */
  cmcCommandLog?: { tS: number; rollDeg: number; mode: string }[];
}

/** Default flight-path angle (deg below horizontal) for a phase. */
function gammaDegFor(phase: EDLPhase, profile: DescentProfile): number {
  if (phase.flightPathAngleDeg != null) return phase.flightPathAngleDeg;
  if (phase.kind === 'ballistic_entry') return Math.abs(profile.entryState.flightPathAngleDeg);
  return 90; // terminal phases descend near-vertically
}

/**
 * Free-aerodynamic-flight phases whose flight-path angle γ is INTEGRATED as a
 * second degree of freedom (2-DOF, RFC-036 / #419) rather than held at a fixed
 * per-phase constant. Only these carry the entry-corridor dynamics that make
 * realistic *duration* and *peak-g* emerge together: at orbital speed the
 * curvature term v²/(R+h) nearly cancels gravity so the trajectory skims
 * shallow (long duration); as drag sheds v, gravity wins and γ steepens into
 * the deceleration spike. Guided phases (powered_retro / skycrane) track a
 * descent-rate schedule, and any phase with an explicit `flightPathAngleDeg`
 * is a hard author constraint — both keep the fixed-γ behaviour.
 */
const GAMMA_DYNAMICAL: ReadonlySet<EDLPhaseKind> = new Set([
  'ballistic_entry',
  'parachute',
  'aeroshell_descent',
  'coast',
]);

/** Whether a phase integrates γ (2-DOF) vs. holds it fixed. */
function gammaIsDynamical(phase: EDLPhase): boolean {
  return phase.flightPathAngleDeg == null && GAMMA_DYNAMICAL.has(phase.kind);
}

/** A powered phase is throttle-guided (descent-rate schedule); the rest are
 *  pure force integration (drag + gravity). */
function isGuidedPhase(kind: EDLPhaseKind): boolean {
  return kind === 'powered_retro' || kind === 'skycrane';
}

function triggerMet(
  trigger: EDLEndTrigger,
  altM: number,
  velMs: number,
  tInPhase: number,
  ambientPa: number,
): boolean {
  switch (trigger.type) {
    case 'altitude_m':
      return altM <= trigger.value;
    case 'velocity_ms':
      return velMs <= trigger.value;
    case 'duration_s':
      return tInPhase >= trigger.value;
    case 'ground':
      return altM <= 0;
    case 'pressure_pa':
      return ambientPa >= trigger.value;
  }
}

/**
 * Integrate an EDL profile from the entry interface to touchdown (or
 * `maxTS`). Aerodynamic phases (entry / parachute / aeroshell / coast /
 * airbag / direct-impact) are explicit-Euler force integration — per-body
 * exponential drag + the gravity component along a per-phase flight-path
 * angle. Powered phases (powered_retro / skycrane) are throttle-GUIDED: the
 * descent rate tracks `gain·altitude` down to a soft terminal velocity, and
 * the retro thrust needed to fly that schedule (cancel weight + brake) is
 * back-solved for the fuel gauge and the felt-g readout. Pure — safe from a
 * Svelte scene, a worker, or a vitest test.
 */
export function integrateDescent(
  profile: DescentProfile,
  opts: DescentOptions = {},
): DescentSummary {
  // Guided range-control entry (#29 · ADR-088): when a profile carries a target downrange, the
  // entry computer solves the constant bank angle that lands there before flying the trajectory.
  const bankSchedule = opts.bankSchedule ?? profile.entryBankSchedule;
  if (
    (profile.targetDownrangeKm != null || profile.entryLoadLimitG != null) &&
    !profile.entryRolling &&
    !bankSchedule &&
    opts.entryBankCos === undefined
  ) {
    return integrateGuidedDescent(profile, opts);
  }
  // full lift-up unless a solve set a bank; a rolling entry's lift averages to nothing vertical
  const entryBankCos = opts.entryBankCos ?? (profile.entryRolling ? 0 : 1);
  const holdLiftUp = opts.holdLiftUpThroughPulse === true;
  const dt = opts.dtS ?? 0.02;
  const sampleDt = opts.sampleDtS ?? 0.5;
  const maxT = opts.maxTS ?? 12000;
  const body = profile.body;
  const survivable = profile.survivableTouchdownMs ?? 3;
  const propTotal = profile.retroPropellantKg ?? Infinity;

  let h = profile.entryState.altitudeM;
  let v = profile.entryState.velocityMs;
  let mass = profile.entryMassKg - (profile.phases[0]?.jettisonKg ?? 0);
  let downrange = 0; // ground distance flown from the entry interface (m)
  let phaseIndex = 0;
  let phaseStartT = 0;
  let propUsed = 0;
  let retroDvMs = 0;
  let t = 0;

  // Flight-path angle γ (rad below horizontal), the 2-DOF state (#419). Seeded
  // from the entry angle (== gammaDegFor for a ballistic-entry first phase);
  // integrated while in a GAMMA_DYNAMICAL phase, else pinned to gammaDegFor each
  // step. `liftBonus` = L/D applied as a fraction of drag in the γ EOM.
  let gammaRad = gammaDegFor(profile.phases[0], profile) * DEG2RAD;
  // Earth's rotation (0.9.16): the air moves at ω·r·cos i along the ground track, so the vehicle
  // flies its air-relative speed (drag, heating, q) with the Coriolis term 2ω·cos i lifting it on a
  // prograde track, and the centrifugal ω²·r·cos²φ outward (0.03 m/s², but near orbital speed
  // ~3 % of what gravity nets over v²/r; φ taken as the landing latitude). An inertial entry state
  // is converted to air-relative here.
  // Mars's rotation the same way (0.9.17): a Mars lander with an entry inclination flies it.
  const siderealDayS =
    body === 'earth' ? EARTH_SIDEREAL_DAY_S : body === 'mars' ? MARS_SIDEREAL_DAY_S : undefined;
  const rotating = siderealDayS !== undefined && profile.entryInclinationDeg != null;
  const rotOmegaCosI = rotating
    ? (2 * Math.PI * Math.cos(profile.entryInclinationDeg! * DEG2RAD)) / siderealDayS!
    : 0;
  const airAlong = (alt: number) => rotOmegaCosI * (R_BODY_M[body] + alt);
  const omegaSq = rotating ? ((2 * Math.PI) / siderealDayS!) ** 2 : 0;
  const cos2Lat = Math.cos(profile.landingSite.lat * DEG2RAD) ** 2;
  /** The centrifugal acceleration outward (m/s²) at height `alt`. */
  const centrifugalUp = (alt: number) => omegaSq * (R_BODY_M[body] + alt) * cos2Lat;
  if (rotOmegaCosI !== 0 && profile.entrySpeedFrame !== 'relative') {
    const vh = v * Math.cos(gammaRad) - airAlong(h);
    const vd = v * Math.sin(gammaRad);
    v = Math.hypot(vh, vd);
    gammaRad = Math.atan2(vd, vh);
  }
  /** Inertial speed from the air-relative speed `vr` at angle `gam` and height `alt`. */
  const inertialSpeed = (vr: number, gam: number, alt: number) =>
    Math.hypot(vr * Math.cos(gam) + airAlong(alt), vr * Math.sin(gam));
  const liftBonus = profile.liftToDragRatio ?? 0;
  const hasLift = liftBonus > 0;
  // may the capsule climb (γ < 0) and skip: a lifting one always; a lift-free one only on request
  const canLoft = hasLift || opts.liftFreeLoft === true;
  const bodyRadiusM = R_BODY_M[body];
  const muBody = MU_BODY_M3_S2[body];
  // 2-DOF γ integration (#419) is enabled for SUB-CIRCULAR (orbital-decay) reentry — the
  // Earth-capsule case, where the shallow-skim corridor produces the honest duration + peak-g —
  // AND for LIFTING super-circular entries (#29 · ADR-089: lunar-return 11 km/s, Mars guided
  // lifting), where the lift vector produces the real loft/skip. Non-lifting super-circular arrivals
  // (ballistic Mars/Venus/Titan/Jupiter probes) keep the validated fixed-γ model — a lift-free 2-DOF
  // would skim out unrealistically.
  const vCircEntry = Math.sqrt(
    bodyGravity(profile.entryState.altitudeM, body) * (bodyRadiusM + profile.entryState.altitudeM),
  );
  const subCircular = profile.entryState.velocityMs <= vCircEntry * 1.02;
  // Loft/skip bookkeeping (ADR-089). A lifting entry may climb back above the atmosphere (γ<0);
  // above SKIP_ALT_M the air is negligible and explicit Euler drifts specific energy, so we HOLD
  // the conserved orbital energy on the exo-atmospheric coast. `lofted` gates the skip beats.
  const SKIP_ALT_M = 105_000;
  let skipArmed = false; // true once the capsule has descended into the atmosphere (below SKIP_ALT_M)
  let lofted = false;
  let coastEnergy: number | null = null; // specific orbital energy held during the vacuum coast
  let stoppedEarly = false; // opts.stopAtEntryEnd ended the run before the ground
  // Drag-area a phase inflates FROM (the previous phase's Cd·A). A chute/aeroshell
  // deploy is not instantaneous — it inflates over ~INFLATION_S, so the effective
  // Cd·A ramps up smoothly instead of applying full area at deploy velocity (which
  // explicit Euler turns into a spurious multi-g opening spike). Only increases
  // ramp; a jettison (area drop) is instant.
  let deployFromCdA = profile.phases[0]?.cdA ?? profile.entryCdA;
  let lastCdA: number; // the drag area flown on the last step
  // A lander's own measured atmosphere where it has one, else the body's.
  const atm = profile.atmosphere;
  const airDensity = (hm: number) => (atm ? interpAtm(atm, hm, 1) : bodyAirDensity(hm, body));
  const ambientPressure = (hm: number) =>
    atm ? interpAtm(atm, hm, 2) : bodyAmbientPressurePa(hm, body);
  // Base chute-inflation time. Real reefed mains disreef over several seconds;
  // bigger area jumps take longer to inflate, so the per-deploy time scales
  // (mildly) with the area ratio — this spreads the opening shock to the
  // physical few-g range instead of a one-step spike. Capped so a huge ratio
  // can't stall the descent.
  const INFLATION_BASE_S = 3.5;

  // Force locals for the current instant — updated each step, read by makeState.
  let curThrustN = 0;
  let curTiltRad = 0;
  let curDragN = 0;
  let curDecelG = 0;
  // Which flight computer flies this step (systems/): none, the landing throttle, or the entry
  // computer's lift-up hold or range-control bank (a guided entry only).
  let curMode: DescentGuidanceMode | undefined;
  const guidedEntry = opts.entryBankCos !== undefined;
  // The Apollo CMC (ADR-104): it senses every 2 s and commands a roll; between cycles the roll is
  // held. Its lateral channel needs a crossrange, so a closed-loop entry also carries a heading and
  // a lateral offset (small-angle, flat: the target is taken to lie in the entry plane).
  const cmc =
    opts.closedLoopEntry === true && profile.targetDownrangeKm != null && liftBonus > 0
      ? createApolloEntryComputer(liftBonus, { direct: profile.entryDirect === true })
      : null;
  let nextCmcT = 0;
  let cmcRollDeg = 0;
  // The capsule's actual roll chases the command at the roll jets' angular acceleration.
  let rollDeg = 0;
  let rollRateDps = 0;
  let cmcMode: DescentGuidanceMode = 'lift-up';
  let cmcFinal = false; // EGSW: the CMC has entered its final phase (P67)
  let schedIdx = 0; // the bank schedule's current command (RFC-047)
  let skippedOnce = false; // a skip-out has happened (the predictor's phase names)
  let belowFinalExit = false; // PredGuid look-ahead: the drag has fallen below the skip level
  let stoppedAtFinalPhase = false;
  let cmcRelVel = false; // RELVELSW: the CMC has switched to Earth-relative velocity
  let headingRad = 0;
  let lateralM = 0;
  let latAccel = 0;

  const states: DescentState[] = [];
  const events: DescentEvent[] = [];
  let peakDecel = { t: 0, g: 0, altKm: h / 1000 };
  let entryPeakDecel = { t: 0, g: 0, altKm: h / 1000 };
  let peakHeat = { t: 0, altKm: h / 1000, flux: 0 };

  const makeState = (): DescentState => {
    const phase = profile.phases[phaseIndex];
    const sinG = Math.sin(gammaRad); // the live 2-DOF flight-path angle
    const rho = airDensity(h);
    return {
      t,
      altKm: h / 1000,
      altM: h,
      velocityMs: v,
      velDownMs: v * sinG,
      decelG: curDecelG,
      massKg: mass,
      thrustN: curThrustN,
      thrustTiltRad: curTiltRad,
      dragN: curDragN,
      phaseIndex,
      phaseKind: phase.kind,
      machNumber: machNumber(v, body),
      dynamicPressurePa: dynamicPressure(rho, v),
      aeroHeatFlux: Math.sqrt(rho) * v * v * v,
      propRemainingKg: Number.isFinite(propTotal) ? Math.max(0, propTotal - propUsed) : Infinity,
      flightPathAngleDeg: gammaRad / DEG2RAD,
      downrangeKm: downrange / 1000,
      guidanceMode: curMode,
      ...(cmc || bankSchedule ? { entryRollDeg: cmcRollDeg } : {}),
    };
  };

  const pushEvent = (type: DescentEventType, note?: string): void => {
    events.push({ type, t, altKm: h / 1000, velocityMs: v, note, downrangeKm: downrange / 1000 });
  };
  const placed = profile.beats ?? [];
  const placedTypes = new Set(placed.map((b) => b.type));
  const emitPhaseStartEvents = (idx: number): void => {
    for (const e of profile.phases[idx].events ?? []) if (!placedTypes.has(e)) pushEvent(e);
  };
  const pending = [...placed];
  const firePlacedBeats = (): void => {
    for (let i = 0; i < pending.length;) {
      const b = pending[i];
      const ref = b.after != null ? events.find((e) => e.type === b.after) : undefined;
      if ((b.altM != null && h <= b.altM) || (ref != null && t >= ref.t + (b.afterS ?? 0))) {
        pushEvent(b.type);
        pending.splice(i, 1);
      } else i++;
    }
  };

  pushEvent('entry');
  emitPhaseStartEvents(0);
  states.push(makeState());
  let nextSampleT = sampleDt;

  while (t < maxT) {
    const phase = profile.phases[phaseIndex];
    // 2-DOF flight-path angle (#419): a free-aerodynamic phase evolves γ (below);
    // every other phase pins it to the profile/default constant. sinG/cosG are
    // read from the live γ at the start of the step (semi-implicit Euler with h).
    const dynamicalGamma =
      (subCircular || hasLift || profile.dynamicGamma === true) && gammaIsDynamical(phase);
    if (!dynamicalGamma) gammaRad = gammaDegFor(phase, profile) * DEG2RAD;
    const sinG = Math.sin(gammaRad);
    const cosG = Math.cos(gammaRad);
    const rho = airDensity(h);
    const g = bodyGravity(h, body);
    // Cd·A with inflation ramp: a deploy grows the drag area from the prior
    // phase's over INFLATION_S; a jettison (smaller area) applies instantly.
    const targetCdA = phase.cdA ?? profile.entryCdA;
    let cdA = targetCdA;
    if (phase.reefing || phase.fillS !== undefined) {
      // Staged opening: each stage's area, reached over `fillS` from the one before.
      const el = t - phaseStartT;
      const stages = phase.reefing ?? [];
      let k = stages.findIndex((st) => el < st.untilS);
      if (k < 0) k = stages.length;
      // A stage's `frac` is of what the canopy adds to the area it opens from (the body, or the
      // drogue a main replaces), so a reefed stage never flies with less drag than before it.
      const areaOf = (i: number) =>
        i < stages.length
          ? deployFromCdA + stages[i].frac * (targetCdA - deployFromCdA)
          : targetCdA;
      const fromCdA = k === 0 ? deployFromCdA : areaOf(k - 1);
      const stageStart = k === 0 ? 0 : stages[k - 1].untilS;
      const to = areaOf(k);
      const fill = phase.fillS ?? 1;
      const frac = Math.min(1, (el - stageStart) / Math.max(1e-3, fill));
      const over = k === stages.length ? (phase.openingOvershoot ?? 1) : 1;
      if (over !== 1 && to > fromCdA) {
        const peak = to * over;
        const into = (el - stageStart) / Math.max(1e-3, fill);
        cdA =
          into < 1
            ? fromCdA + (peak - fromCdA) * into
            : into < 2
              ? peak + (to - peak) * (into - 1)
              : to;
      } else cdA = to > fromCdA ? fromCdA + (to - fromCdA) * frac : to;
    } else if (targetCdA > deployFromCdA) {
      const ratio = targetCdA / Math.max(1e-6, deployFromCdA);
      const inflationS = Math.min(8, INFLATION_BASE_S * Math.sqrt(Math.max(1, ratio)) * 0.25);
      const inflateFrac = Math.min(1, (t - phaseStartT) / inflationS);
      cdA = deployFromCdA + (targetCdA - deployFromCdA) * inflateFrac;
    }
    lastCdA = cdA;
    const drag = 0.5 * rho * v * v * cdA;

    curMode = undefined;
    if (isGuidedPhase(phase.kind)) {
      curMode = 'throttle';
      // Throttle-guided controlled descent — the kernel SYSTEMS powered-descent controller
      // (ADR-087) runs the descent-rate schedule + rate limit; the integrator just applies its
      // command. Same controller the /fly descent sim and the Lab powered-descent lesson use.
      const vPrev = v;
      const cmd = poweredDescentThrottle({
        altitudeM: h,
        speedMs: v,
        gravityMs2: g,
        maxBrakeMs2:
          phase.maxThrustN != null
            ? phase.maxThrustN / Math.max(1, mass)
            : (phase.maxBrakeG ?? 5) * G0,
        descentRateGain: phase.descentRateGain ?? 0.06,
        terminalVelocityMs: phase.terminalVelocityMs ?? 0.75,
        dtS: dt,
      });
      v = cmd.nextSpeedMs;
      // The thrust flies the schedule along the path (the brake, plus the gravity component
      // along it) and holds the path against gravity across it, less the orbital relief
      // v²/(R+h): near orbital speed (a lunar braking burn at ~1.7 km/s) the vehicle's own
      // motion carries most of its weight. Vertical descent (γ = 90°) reduces to brake + g.
      const cosGamma = Math.cos(gammaRad);
      const alongAccel = cmd.brakeAccelMs2 + g * sinG;
      const acrossAccel = Math.max(0, (g - (v * v) / (bodyRadiusM + h)) * cosGamma);
      const thrustAccel = Math.hypot(alongAccel, acrossAccel);
      const thrustN = propUsed < propTotal ? mass * thrustAccel : 0; // engine out if tanks dry
      if (thrustN > 0) retroDvMs += thrustAccel * dt;
      // No propellant → guidance can't hold: the vehicle falls under gravity and drag (it
      // used to hold its speed, so an engine-out crash like Schiaparelli's hit far too slow).
      if (thrustN <= 0) v = Math.max(0, vPrev + (g * sinG - drag / Math.max(1, mass)) * dt);
      curThrustN = thrustN;
      // thrust = along·(−v̂) + across·n̂ in the (horizontal, up) plane, v̂ γ below the horizontal
      curTiltRad =
        thrustN > 0
          ? Math.atan2(
              alongAccel * cosGamma - acrossAccel * sinG,
              alongAccel * sinG + acrossAccel * cosGamma,
            )
          : 0;
      curDragN = thrustN > 0 ? 0 : drag;
      curDecelG = thrustN / (mass * G0);
      if (thrustN > 0 && phase.ispS) {
        // Burned propellant leaves the vehicle: it gets lighter as it brakes (the Apollo LM
        // roughly halved), so the same deceleration costs less thrust as the burn goes on.
        const dm = (thrustN / (phase.ispS * G0)) * dt;
        propUsed += dm;
        mass = Math.max(1, mass - dm);
      }
    } else {
      // Aerodynamic / ballistic: gravity component adds speed, drag sheds it.
      const dvdt = (g - centrifugalUp(h)) * sinG - drag / Math.max(1, mass);
      let vNext = v + dvdt * dt;
      if (vNext < 0) vNext = 0;
      // A body decelerating under drag asymptotes to its terminal velocity and
      // never overshoots it. Explicit Euler with a stiff chute WOULD overshoot in
      // one step — a spurious multi-g spike at deploy (v snapping 133→25 m/s).
      // Clamp to terminal velocity (drag balances the along-track weight); the
      // felt-g then reads the physical sustained value, not the numerical artifact.
      if (drag > 0 && v > 0) {
        const sinGabs = Math.max(Math.abs(sinG), 1e-3);
        const vTerm = Math.sqrt((2 * Math.max(1, mass) * g * sinGabs) / (rho * cdA));
        if (v > vTerm && vNext < vTerm) vNext = vTerm;
      }
      // Report drag + felt-g at the resolved velocity (post-clamp) so a deploy
      // step reads the sustained load, not the pre-clamp overshoot.
      const effDrag = 0.5 * rho * vNext * vNext * cdA;
      v = vNext;
      curThrustN = 0;
      curTiltRad = 0;
      curDragN = effDrag;
      curDecelG = effDrag / (mass * G0);

      // 2-DOF: integrate the flight-path angle (#419). v·dγ/dt = g·cosγ − L/m −
      // (v²/(R+h))·cosγ — gravity steepens the dive, lift + planetary curvature
      // flatten it. At orbital speed v²/(R+h) ≈ g so the trajectory skims shallow
      // (long duration); as drag sheds v the curvature term collapses, gravity
      // wins, and γ steepens into the deceleration spike — realistic duration AND
      // peak-g from one model. Guided/explicit/terminal phases skip this (γ pinned).
      if (dynamicalGamma) {
        // Lift flown vertical-up caps the peak-g (Apollo's "heads-down, lift-up" ~7 g attitude).
        // Its magnitude = (L/D)·D, scaled by the commanded bank: cos(bank)=+1 full lift-up (max
        // range, min g), −1 lift-down (dig in, short + high g). `entryBankCos` is 1 for an unguided
        // capsule; a guided entry (targetDownrangeKm) sets it via the range-control solve so the
        // computer steers to its landing point — the range-control job the Lab teaches.
        // Lift only exists on the LIFTING BODY (the capsule/aeroshell at angle of attack) — a
        // deployed PARACHUTE is a symmetric canopy with ~zero L/D, so zero its lift (M1 fix): under
        // the chute γ still integrates as a ballistic falling body, just with no lift term.
        const isLiftingBody =
          phase.kind === 'ballistic_entry' || phase.kind === 'aeroshell_descent';
        // The entry computer: lift held up through a lunar return's first pulse, then the bank.
        const held = entryLiftHeld(holdLiftUp, peakDecel.g, curDecelG);
        let bankCos = held ? 1 : entryBankCos;
        if (guidedEntry && isLiftingBody && !cmc) curMode = held ? 'lift-up' : 'range';
        latAccel = 0;
        if ((cmc || bankSchedule) && isLiftingBody) {
          if (bankSchedule) {
            // the predictor's command at this time (RFC-047), the roll chasing it below
            while (schedIdx + 1 < bankSchedule.length && bankSchedule[schedIdx + 1].tS <= t)
              schedIdx++;
            const cmdNow = bankSchedule[schedIdx];
            cmcRollDeg =
              cmdNow.rollDeg ?? Math.acos(Math.max(-1, Math.min(1, cmdNow.cos))) / DEG2RAD;
            cmcMode = cmdNow.mode
              ? (cmdNow.mode as DescentGuidanceMode)
              : lofted
                ? 'predict-coast'
                : skippedOnce
                  ? 'predict-final'
                  : 'predict';
          } else if (cmc && t >= nextCmcT) {
            nextCmcT += CMC_ENTRY.cycleS;
            const ftS = 1 / 0.3048;
            const xToGoM = (profile.targetDownrangeKm ?? 0) * 1000 - downrange;
            // The target's offset right of the trajectory plane (m), then as the CMC's LATANG.
            const rightM = -lateralM * Math.cos(headingRad) - xToGoM * Math.sin(headingRad);
            // With Earth's rotation the CMC works as Comanche 055 did (REENTRY_CONTROL, GETETA /
            // SUBETA / UPDATERT): inertial speed until it falls below VS/2 ("SWITCH FROM INERTIAL TO
            // RELATIVE VEL", RELVELSW, latched), and the target carried along by Earth's rate over a
            // time to go of the range over that speed (THETAH·KT1/V), or in the final phase
            // 1,000 s per radian of range (THETAH·KTETA, "1000X2PI").
            const vInertial = inertialSpeed(v, gammaRad, h);
            if (vInertial * ftS < CMC_ENTRY.vsatFps / 2) cmcRelVel = true;
            const vCmc = cmcRelVel ? v : vInertial;
            const tToGoS = cmcFinal
              ? (1000 * Math.max(0, xToGoM)) / bodyRadiusM
              : Math.max(0, xToGoM) / Math.max(vCmc, 1);
            const xToGoInertialM = xToGoM + airAlong(0) * tToGoS;
            const cmd = cmc.step({
              vFps: vCmc * ftS,
              rdotFps: -v * sinG * ftS,
              // The PIPAs sense the whole aerodynamic acceleration, lift with drag.
              dFps2: (effDrag / Math.max(1, mass)) * Math.hypot(1, liftBonus) * ftS,
              rangeToGoNmi: (xToGoInertialM / bodyRadiusM) * CMC_UNITS.NMI_PER_RAD,
              latAngRad: -rightM / bodyRadiusM,
            });
            cmcRollDeg = cmd.rollDeg;
            // Orion's PredGuid: its initial roll is limited to 15° (AAS 24-174), not lift-up
            if (
              (cmd.phase === 'initial-roll' || cmd.phase === 'pre-entry') &&
              profile.entryInitialRollDeg != null &&
              Math.abs(cmcRollDeg) < 90
            )
              cmcRollDeg = profile.entryInitialRollDeg;
            // and its numeric predictor flies up control and the ballistic coast
            if ((cmd.phase === 'upcontrol' || cmd.phase === 'kepler') && opts.cmcPredictor) {
              const mag = opts.cmcPredictor(t, opts.cmcCommandLog ?? []);
              if (mag != null) cmcRollDeg = (cmcRollDeg < 0 ? -1 : 1) * mag;
            }
            cmcMode = CMC_MODE[cmd.phase];
            opts.cmcCommandLog?.push({ tS: t, rollDeg: cmcRollDeg, mode: cmcMode });
            if (cmd.phase === 'final' || cmd.phase === 'steering-off') cmcFinal = true;
          }
          curMode = cmcMode;
          const errDeg = ((((cmcRollDeg - rollDeg) % 360) + 540) % 360) - 180;
          const wantDps = Math.sign(errDeg) * Math.sqrt(2 * CM_ROLL_ACCEL_DPS2 * Math.abs(errDeg));
          const accel = Math.max(
            -CM_ROLL_ACCEL_DPS2,
            Math.min(CM_ROLL_ACCEL_DPS2, (wantDps - rollRateDps) / dt),
          );
          rollRateDps += accel * dt;
          rollDeg = ((((rollDeg + rollRateDps * dt) % 360) + 540) % 360) - 180;
          bankCos = Math.cos(rollDeg * DEG2RAD);
          latAccel = (liftBonus * drag * Math.sin(rollDeg * DEG2RAD)) / Math.max(1, mass);
        }
        const lift = isLiftingBody ? liftBonus * drag * bankCos : 0; // L = (L/D)·D, bank-scaled
        const dGammaDt =
          ((g - centrifugalUp(h)) * cosG -
            lift / Math.max(1, mass) -
            (v * v * cosG) / (bodyRadiusM + h)) /
            Math.max(v, 1) -
          2 * rotOmegaCosI;
        gammaRad += dGammaDt * dt;
        // A LIFTING entry may loft (γ<0 = climbing back up) — that IS the super-circular skip
        // (ADR-089), so don't floor it. A non-lifting capsule can't fly upward: floor γ at ~0.1°.
        if (!canLoft && gammaRad < 0.0017) gammaRad = 0.0017;
        else if (gammaRad > Math.PI / 2) gammaRad = Math.PI / 2; // cap at vertical
      }
    }

    if (curDecelG > peakDecel.g) peakDecel = { t, g: curDecelG, altKm: h / 1000 };
    if (phaseIndex === 0 && curDecelG > entryPeakDecel.g)
      entryPeakDecel = { t, g: curDecelG, altKm: h / 1000 };
    if (opts.stopAtFinalPhase && t > opts.stopAtFinalPhase.afterS) {
      const aeroFps2 = ((curDragN / Math.max(1, mass)) * Math.hypot(1, liftBonus)) / 0.3048;
      if (aeroFps2 < opts.stopAtFinalPhase.exitFps2) belowFinalExit = true;
      else if (belowFinalExit && aeroFps2 > opts.stopAtFinalPhase.enterFps2) {
        stoppedEarly = true;
        stoppedAtFinalPhase = true;
        states.push(makeState());
        break;
      }
    }
    const flux = Math.sqrt(rho) * v * v * v;
    if (flux > peakHeat.flux) peakHeat = { t, altKm: h / 1000, flux };

    h += -v * sinG * dt;
    downrange += v * cosG * dt; // ground track advances with the horizontal velocity component
    if (cmc) {
      headingRad += (latAccel / Math.max(v * cosG, 1)) * dt;
      lateralM += v * cosG * Math.sin(headingRad) * dt;
    }
    t += dt;

    if (pending.length) firePlacedBeats();

    // ── Loft/skip handling (ADR-089), lifting entries only ──────────────────────────────────
    // A super-circular lifting entry can climb back above the atmosphere (the Apollo-4 skip). The
    // capsule ENTERS above SKIP_ALT_M (interface ~122 km), so skip-detection only becomes meaningful
    // once it has been IN the atmosphere — `skipArmed` gates that. On a real upward crossing we emit
    // skip_out and HOLD the conserved specific orbital energy (E = v²/2 − μ/r; gravity is
    // conservative) so explicit Euler doesn't drift the vacuum coast; on the downward crossing back
    // into the air we emit second_entry and re-arm for a possible further skip.
    if (canLoft) {
      const aboveSkip = h > SKIP_ALT_M;
      if (!aboveSkip) skipArmed = true; // has now touched the atmosphere → crossings are real
      if (skipArmed && aboveSkip) {
        if (!lofted) {
          lofted = true;
          skippedOnce = true;
          pushEvent('skip_out');
          if (opts.stopAtEntryEnd) {
            stoppedEarly = true;
            break;
          }
          // enter the vacuum coast; the energy is the inertial one
          const vi = inertialSpeed(v, gammaRad, h);
          coastEnergy = (vi * vi) / 2 - muBody / (bodyRadiusM + h);
        } else if (coastEnergy !== null) {
          // Conserve energy: v = √(2·(E + μ/r)). Gravity is conservative, so the coast keeps E;
          // with Earth's rotation, back to the air-relative speed along the same path angle.
          const viSq = 2 * (coastEnergy + muBody / (bodyRadiusM + h));
          if (viSq > 0) {
            const w = airAlong(h) * Math.cos(gammaRad);
            const a = airAlong(h);
            v = -w + Math.sqrt(Math.max(0, w * w - a * a + viSq));
          }
        }
      } else if (lofted && !aboveSkip) {
        // Fell back into the atmosphere — the second entry pulse begins; drag resumes.
        pushEvent('second_entry');
        coastEnergy = null;
        lofted = false; // re-armable: a lifting entry can skip more than once
      }
    }

    if (t >= nextSampleT) {
      states.push(makeState());
      nextSampleT += sampleDt;
    }

    // No-surface terminus (Jupiter probe): the final phase ends when the rising
    // pressure crushes the probe, not at a ground the body doesn't have. Let the
    // probe sink below the datum until the pressure trigger fires.
    if (phase.endTrigger.type === 'pressure_pa') {
      if (ambientPressure(h) >= phase.endTrigger.value) {
        pushEvent('probe_signal_lost');
        break;
      }
    } else if (profile.recordEndsAltM != null && h <= profile.recordEndsAltM) {
      pushEvent('record_ends');
      break;
    } else if (h <= 0) {
      h = 0;
      pushEvent('touchdown');
      break;
    }

    // Phase transition. `ground` is handled by the h ≤ 0 break above; other
    // triggers advance to the next phase (staying on the last if exhausted).
    if (
      phase.endTrigger.type !== 'ground' &&
      triggerMet(phase.endTrigger, h, v, t - phaseStartT, ambientPressure(h))
    ) {
      if ((opts.stopAtEntryEnd || opts.stopAtChute) && phaseIndex === 0) {
        stoppedEarly = true;
        break;
      }
      if (phaseIndex < profile.phases.length - 1) {
        // Remember the drag area we're leaving so the next phase inflates FROM it (a staged
        // canopy cut while still reefed leaves at its reefed area).
        deployFromCdA =
          phase.reefing || phase.fillS !== undefined ? lastCdA : (phase.cdA ?? profile.entryCdA);
        phaseIndex += 1;
        phaseStartT = t;
        mass = Math.max(1, mass - (profile.phases[phaseIndex].jettisonKg ?? 0));
        emitPhaseStartEvents(phaseIndex);
      }
    }
  }

  // Ensure a final sample + a terminal beat even if maxT clamped the run. A
  // no-surface probe (Jupiter) closes on `probe_signal_lost`, everything else on
  // `touchdown` — don't append a spurious touchdown when the probe already ended.
  const final = makeState();
  states.push(final);
  if (
    !stoppedEarly &&
    !events.some(
      (e) => e.type === 'touchdown' || e.type === 'probe_signal_lost' || e.type === 'record_ends',
    )
  ) {
    pushEvent('touchdown', 'timeout');
  }

  if (profile.afterTouchdown && events.some((e) => e.type === 'touchdown')) {
    appendAfterTouchdown(profile.afterTouchdown, final, body, states, events);
  }

  // Splice the peak beats in at their recorded instants, then re-sort.
  // No air, no heating: an airless body's descent (the Moon, Eros) has no peak-heat beat.
  if (peakHeat.flux > 0) {
    events.push({ type: 'peak_heat', t: peakHeat.t, altKm: peakHeat.altKm, velocityMs: 0 });
  }
  events.push({ type: 'peak_decel', t: peakDecel.t, altKm: peakDecel.altKm, velocityMs: 0 });
  events.sort((a, b) => a.t - b.t);

  const touchdownVelocityMs = final.velocityMs;
  return {
    body,
    states,
    events,
    totalDurationS: states[states.length - 1].t,
    peakDecel,
    entryPeakDecel,
    peakHeat,
    touchdownVelocityMs,
    touchdownSuccess: touchdownVelocityMs <= survivable,
    landingDownrangeKm: downrange / 1000,
    ...(stoppedAtFinalPhase ? { stoppedAtFinalPhase: true } : {}),
    retroDvMs,
  };
}

/**
 * Guided range-control entry (#29 · ADR-088): the entry computer (systems/entry-guidance) solves
 * the constant bank that lands the capsule at its `targetDownrangeKm` by flying this integrator,
 * then this flies that trajectory. The Lab's range-control card runs the same solve
 * (`descent/capsule-entry`, ADR-088 Phase 0d).
 */
function integrateGuidedDescent(profile: DescentProfile, opts: DescentOptions): DescentSummary {
  if (profile.entryGuidance === 'apollo-cmc') {
    // Closed loop (ADR-104): one flight, steered as it goes; no bank is solved beforehand.
    const r = integrateDescent(profile, { ...opts, entryBankCos: 1, closedLoopEntry: true });
    const last = r.states.findLast((x) => x.entryRollDeg !== undefined);
    const missKm = Math.abs(r.landingDownrangeKm - (profile.targetDownrangeKm ?? 0));
    return {
      ...r,
      guidance: {
        entryBankCos: Math.cos(((last?.entryRollDeg ?? 0) * Math.PI) / 180),
        targetReachable: missKm <= RANGE_CONTROL.convergedKm,
      },
    };
  }
  const holdLiftUpThroughPulse = holdsLiftUpThroughPulse(profile.entryState.velocityMs);
  const run = (u: number): DescentSummary =>
    integrateDescent(profile, { ...opts, entryBankCos: u, holdLiftUpThroughPulse });
  // A load-limit trial needs only the entry's peak, which ends at the chute: flying each trial
  // on to the ground under staged canopies made Shenzhou's solve ten full flights (0.9.17).
  const entryOnly = (u: number): DescentSummary =>
    integrateDescent(profile, {
      ...opts,
      entryBankCos: u,
      holdLiftUpThroughPulse,
      stopAtChute: true,
    });
  const limitG = profile.entryLoadLimitG;
  if (profile.targetDownrangeKm != null) {
    const s = solveRangeControlBank(profile.targetDownrangeKm, run);
    if (limitG == null || s.result.entryPeakDecel.g <= limitG) {
      return {
        ...s.result,
        guidance: { entryBankCos: s.entryBankCos, targetReachable: s.targetReachable },
      };
    }
    return loadLimitedEntry(run, entryOnly, limitG, s.entryBankCos);
  }
  return loadLimitedEntry(run, entryOnly, limitG ?? Infinity, -1);
}

/** The bank that keeps an entry's peak at its load limit: the peak falls as the lift turns up, so
 *  a bisection on cos(bank) between `fromCos` and full lift-up; full lift-up if even that is over. */
function loadLimitedEntry(
  run: (u: number) => DescentSummary,
  entryOnly: (u: number) => DescentSummary,
  limitG: number,
  fromCos: number,
): DescentSummary {
  if (entryOnly(1).entryPeakDecel.g >= limitG) {
    return { ...run(1), guidance: { entryBankCos: 1, targetReachable: false, loadLimited: true } };
  }
  let lo = fromCos;
  let hi = 1;
  for (let i = 0; i < RANGE_CONTROL.bisectionIters; i += 1) {
    const mid = (lo + hi) / 2;
    if (entryOnly(mid).entryPeakDecel.g > limitG) lo = mid;
    else hi = mid;
  }
  return { ...run(hi), guidance: { entryBankCos: hi, targetReachable: false, loadLimited: true } };
}

/** The last hop of a bounce series (m): below this the ball reads as rolling. */
const LAST_HOP_M = 0.1;
/** Tail sample step (s): fine enough that a 10 cm hop keeps its arc. */
const TAIL_DT_S = 0.05;
/** The slow roll after the hops is shown in at most this long; `at_rest` notes the real time. */
const ROLL_SHOWN_MAX_S = 20;
/** A touch-and-go back-away burn builds to its climb rate over this long (s). */
const ASCENT_RAMP_S = 1;

/**
 * Append the scripted ground tail to a finished descent. The hops are honest ballistic arcs in
 * the body's gravity, `count` of them, decaying geometrically from `firstHeightM` to LAST_HOP_M.
 * The ball's ground speed falls evenly from first contact to rest `restS` later, covering `rollM`.
 * The slow roll after the hops is shortened to ROLL_SHOWN_MAX_S on screen. Then `at_rest`, and
 * the ground beats `afterS` after it.
 */
function appendAfterTouchdown(
  tail: AfterTouchdown,
  impact: DescentState,
  body: DescentBody,
  states: DescentState[],
  events: DescentEvent[],
): void {
  const g = bodyGravity(0, body);
  const ground: DescentState = {
    ...impact,
    altM: 0,
    altKm: 0,
    velocityMs: 0,
    velDownMs: 0,
    thrustN: 0,
    dragN: 0,
    decelG: 0,
    machNumber: 0,
    dynamicPressurePa: 0,
    aeroHeatFlux: 0,
    phaseKind: 'airbag_bounce',
  };
  const x0 = impact.downrangeKm * 1000;
  let t = impact.t;
  let x = x0;
  const b = tail.bounces;
  if (b && b.count > 0) {
    const ratio = b.count > 1 ? (LAST_HOP_M / b.firstHeightM) ** (1 / (b.count - 1)) : 1;
    const hops = Array.from({ length: b.count }, (_, k) => b.firstHeightM * ratio ** k);
    const hopS = hops.map((H) => 2 * Math.sqrt((2 * H) / g));
    const airS = hopS.reduce((a, c) => a + c, 0);
    const restS = Math.max(b.restS, airS);
    const v0 = (2 * b.rollM) / restS;
    // Real time since first contact → ground speed and distance covered.
    const speed = (tau: number): number => v0 * Math.max(0, 1 - tau / restS);
    const dist = (tau: number): number => {
      const u = Math.min(tau, restS);
      return v0 * u - (v0 * u * u) / (2 * restS);
    };
    let tau0 = 0;
    hops.forEach((H, k) => {
      const vUp = Math.sqrt(2 * g * H);
      if (k > 0) events.push({ type: 'bounce', t, altKm: 0, velocityMs: vUp, note: `${k + 1}` });
      for (let a = TAIL_DT_S; a < hopS[k]; a += TAIL_DT_S) {
        const h = Math.max(0, vUp * a - 0.5 * g * a * a);
        const vz = vUp - g * a;
        states.push({
          ...ground,
          t: t + a,
          altM: h,
          altKm: h / 1000,
          velocityMs: Math.hypot(vz, speed(tau0 + a)),
          velDownMs: -vz,
          downrangeKm: (x0 + dist(tau0 + a)) / 1000,
        });
      }
      t += hopS[k];
      tau0 += hopS[k];
      states.push({ ...ground, t, velocityMs: speed(tau0), downrangeKm: (x0 + dist(tau0)) / 1000 });
    });
    const rollS = restS - airS;
    const shownS = Math.min(rollS, ROLL_SHOWN_MAX_S);
    for (let a = 0.5; a < shownS; a += 0.5) {
      const tau = airS + (a / shownS) * rollS;
      states.push({
        ...ground,
        t: t + a,
        velocityMs: speed(tau),
        downrangeKm: (x0 + dist(tau)) / 1000,
      });
    }
    t += shownS;
    x = x0 + b.rollM;
    const realT = shownS < rollS ? impact.t + restS : undefined;
    events.push({ type: 'at_rest', t, altKm: 0, velocityMs: 0, realT });
  }
  const asc = tail.ascent;
  if (asc) {
    const hold: DescentState = { ...ground, phaseKind: 'touch_and_go_contact' };
    states.push({ ...hold, t });
    const t0 = t + asc.afterS;
    states.push({ ...hold, t: t0 });
    const frac = (tau: number): number => Math.min(1, tau / ASCENT_RAMP_S);
    const climb = (tau: number): number =>
      asc.rateMs *
      (tau < ASCENT_RAMP_S ? (tau * tau) / (2 * ASCENT_RAMP_S) : tau - ASCENT_RAMP_S / 2);
    for (let a = 0.25; a <= asc.durationS + 1e-9; a += 0.25) {
      const h = climb(a);
      states.push({
        ...hold,
        t: t0 + a,
        altM: h,
        altKm: h / 1000,
        velocityMs: asc.rateMs * frac(a),
        velDownMs: -asc.rateMs * frac(a),
        thrustN: 1,
        phaseKind: 'powered_retro',
      });
    }
    const top = climb(asc.durationS);
    t = t0 + asc.durationS + 3;
    states.push({ ...hold, t, altM: top, altKm: top / 1000, phaseKind: 'coast' });
  }
  const rest: DescentState = { ...ground, t, downrangeKm: x / 1000 };
  if (!asc) states.push(rest);
  let end = t;
  for (const gb of tail.beats ?? []) {
    const realT = gb.realAfterS != null ? impact.t + gb.realAfterS : undefined;
    events.push({ type: gb.type, t: t + gb.afterS, altKm: 0, velocityMs: 0, realT });
    end = Math.max(end, t + gb.afterS);
  }
  // Hold a few seconds past the last beat so what it starts (petals opening) plays out; a tail of
  // only a hold keeps the craft on screen after contact (Apollo 14's fouled main on the water).
  if (end > t || tail.holdS != null) states.push({ ...rest, t: end + (tail.holdS ?? 6) });
}

/**
 * Linear-interpolate a descent state at time `t` (s) from the sampled
 * `states` (ascending in t). Clamps to the endpoints. Lets the render /
 * scrubber read a smooth state at any clock position between samples.
 */
export function sampleDescentAt(states: DescentState[], t: number): DescentState {
  if (states.length === 0) throw new Error('sampleDescentAt: empty trajectory');
  if (t <= states[0].t) return states[0];
  const last = states[states.length - 1];
  if (t >= last.t) return last;
  let lo = 0;
  let hi = states.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (states[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = states[lo];
  const b = states[hi];
  const span = b.t - a.t;
  const f = span > 0 ? (t - a.t) / span : 0;
  const lerp = (x: number, y: number): number => x + (y - x) * f;
  return {
    t,
    altKm: lerp(a.altKm, b.altKm),
    altM: lerp(a.altM, b.altM),
    velocityMs: lerp(a.velocityMs, b.velocityMs),
    velDownMs: lerp(a.velDownMs, b.velDownMs),
    decelG: lerp(a.decelG, b.decelG),
    massKg: lerp(a.massKg, b.massKg),
    thrustN: lerp(a.thrustN, b.thrustN),
    thrustTiltRad: lerp(a.thrustTiltRad, b.thrustTiltRad),
    dragN: lerp(a.dragN, b.dragN),
    phaseIndex: f < 0.5 ? a.phaseIndex : b.phaseIndex,
    phaseKind: f < 0.5 ? a.phaseKind : b.phaseKind,
    machNumber: lerp(a.machNumber, b.machNumber),
    dynamicPressurePa: lerp(a.dynamicPressurePa, b.dynamicPressurePa),
    aeroHeatFlux: lerp(a.aeroHeatFlux, b.aeroHeatFlux),
    propRemainingKg: lerp(a.propRemainingKg, b.propRemainingKg),
    flightPathAngleDeg: lerp(a.flightPathAngleDeg, b.flightPathAngleDeg),
    downrangeKm: lerp(a.downrangeKm, b.downrangeKm),
    guidanceMode: f < 0.5 ? a.guidanceMode : b.guidanceMode,
    // the nearer sample's roll: interpolating across ±180° would sweep through lift up
    ...(a.entryRollDeg !== undefined
      ? { entryRollDeg: f < 0.5 ? a.entryRollDeg : (b.entryRollDeg ?? a.entryRollDeg) }
      : {}),
  };
}

<script lang="ts">
  import { moonDecadeFor } from '$lib/physics/ephemeris/moon-horizons';
  import { parseMoonSite } from '$lib/physics/transfer/moon-launch-sites';
  import { moonSceneReady } from '$lib/orbital/cislunar/cislunar-geometry';
  import { simDayDate } from '$lib/orbital/cislunar/cislunar-sun';
  import { ensureMoon } from '$lib/data/moon';
  import { julianDay } from '$lib/physics/ephemeris/time';
  import { EPOCH_JD as MOON_GRID_EPOCH_JD } from '$lib/physics/transfer/lambert-geocentric-grid.constants';
  import { onMount, onDestroy, tick, untrack } from 'svelte';
  import { page } from '$app/state';
  import { base } from '$app/paths';
  import { goto } from '$app/navigation';
  import { metaDescription } from '$lib/seo';
  import { viewport } from '$lib/viewport.svelte';
  import type { FleetIndexEntry } from '$types/fleet';
  import * as THREE from 'three';
  import { disposeScene } from '$lib/three/dispose-object3d';
  import { createAnimateLoop } from '$lib/three/animate-loop';
  import { createFlyFrameRunner, type BeatWarmView } from '$lib/three/fly-frame-runner';
  import { createFlyInputHandlers } from '$lib/three/fly-input-handlers';
  import { createFlySceneHost } from '$lib/three/fly-scene-host';
  import { portraitFov } from '$lib/three/phone-framing';
  import { CISLUNAR_FOV } from '$lib/three/fly-cislunar-scene';
  import { createRouteLifecycle } from '$lib/three/route-lifecycle';
  import {
    earthPos,
    marsPos,
    destinationPos,
    spacecraftPos,
    type MissionTimeline,
    type Vec2,
  } from '$lib/physics/transfer/mission-arc';
  import { buildArcs } from '$lib/fly-moon-arc';
  import {
    SCALE_3D,
    GRAVITY_ASSIST_CAVEAT_DESTINATIONS,
    DESTINATION_LABEL_COLORS,
  } from '$lib/fly-scene-constants';
  import {
    resolveQualitySync,
    kickOffBackgroundDetect,
    writeUserChoice,
    type QualityTier,
  } from '$lib/quality/quality-tier';
  import {
    attachFrameMonitor,
    nextLowerTier,
    type FrameMonitorHandle,
  } from '$lib/quality/frame-monitor';
  import type { FlyUpdaters } from '$lib/three/fly-updaters';
  import {
    type LoadedMission,
    type MissionApplyDefaults,
    type PlanFlightExtras,
    type TrajectoryOverride,
    flyDestinationOf,
    flyHudTargetAt,
    landingDay,
    planLander,
    landsMidFilm,
    orbitInsertionDay,
    planTypeFromParam,
    type PlanSelectionType,
  } from '$lib/fly-mission-apply';
  import { resolveRocketHandoff } from '$lib/plan/rocket-handoff';
  import {
    genericPayloadLine,
    resolvePlanFlightDestination,
    type PlanFlightDestination,
  } from '$lib/plan/flight-destination';
  import {
    CINEMATIC_TIMINGS,
    createCinematicBeatState,
    resetCinematicBeatState,
  } from '$lib/fly-cinematic-beats';
  import type { TrajectoryWaypoint } from '$lib/trajectory-spline';
  import {
    DESTINATIONS,
    R_EARTH_AU,
    R_MARS_AU,
    type DestinationId,
  } from '$lib/physics/transfer/lambert-grid.constants';
  import {
    getMission,
    getMissionIndex,
    getScenario,
    getMissionGallery,
    getFleet,
    getFleetIndex,
    getFleetGallery,
  } from '$lib/data';
  import { localeFromPage, localHref } from '$lib/locale';
  import { missionDestToDataFolder } from '$lib/mission-dest';
  import { missionDestLabel } from '$lib/mission-dest-label';
  import {
    auToMkm,
    distanceBetween,
    heliocentricSpeed as flyHeliocentricSpeed,
    signalDelayMin as flySignalDelayMin,
  } from '$lib/orbital/fly-physics';
  import { type CislunarTrajectory } from '$lib/orbital/cislunar/cislunar-geometry';
  import {
    phaseMarkerKmPositions,
    currentPhaseFor,
    primaryScienceRefFor,
    type PhaseMarker,
    type ScienceRef,
  } from '$lib/orbital/cislunar/cislunar-events';
  import { type InterplanetaryTrajectory } from '$lib/interplanetary-geometry';
  import {
    phaseMarkerAuPositions,
    currentInterplanetaryPhaseFor,
    primaryInterplanetaryPhaseScienceRef,
    type InterplanetaryPhaseMarker,
  } from '$lib/interplanetary-events';
  import PhaseMarkerLabel from '$lib/components/PhaseMarkerLabel.svelte';
  import AgencyBadge from '$lib/components/AgencyBadge.svelte';
  import FdPhaseMarkerLabel from '$lib/components/FdPhaseMarkerLabel.svelte';
  import { launchSiteForPad, resolveLaunchContext } from '$lib/launches/launch-instant';
  import type { PadSpec } from '$lib/launches/pad-family';
  import type { LaunchInstant } from '$lib/orbital/launch-sun';
  import type { DirectorDebugData } from '$lib/orbital/launch-director-debug-plot';
  import DebugPanelRegistrar from '$lib/components/DebugPanelRegistrar.svelte';
  import ShaderLinkDebug from '$lib/components/ShaderLinkDebug.svelte';
  import { readDebugMode } from '$lib/debug-mode.svelte';
  import { installShaderLinkMeter, type ShaderLinkMeter } from '$lib/three/shader-link-meter';
  import { pickWarmMode, shadersLazy, warmShaders } from '$lib/three/shader-warmup';
  import RenderingDebugRegistrar from '$lib/components/RenderingDebugRegistrar.svelte';
  import QualitySettingsModal from '$lib/components/QualitySettingsModal.svelte';
  import type { QualitySource } from '$lib/components/debug-panel-context';
  import { offersDemotion, resolveQualitySource } from '$lib/quality/quality-tier';
  import type { QualityConfig } from '$lib/quality/quality-tier';
  import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
  import type { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
  import type { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js';
  import type { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
  import { type PlanetId as FlybyPlanetId } from '$lib/orbital/flyby-camera-plan';
  import { type ShotKind } from '$lib/orbital/flyby-shots';
  import { installFlyTestHooks } from '$lib/fly/fly-test-hooks';
  import { stackLabelOffsets } from '$lib/fly/label-stack';
  import { trajectoryType, type TrajectoryType } from '$lib/fly/trajectory-type';
  import { missionSignature, missionTone } from '$lib/fly/mission-direction';
  import { LANDED_HOLD_S } from '$lib/fly/landed-hold';
  import {
    beatCaptionEvent,
    coastBeatAt,
    coastBeatMet,
    beatEventFor,
    beatWindow,
    flightBeats,
    frameBeatAt,
  } from '$lib/fly/flight-beats';
  import { inEarthrise } from '$lib/orbital/cislunar/earthrise-shot';
  import {
    applyMissionToPage,
    applyPlanSelectionMoonToPage,
    applyPlanSelectionToPage,
    applyScenarioToPage,
    type FlyApplyContext,
  } from '$lib/fly/apply-to-page';
  import {
    coastAscentFraction,
    descentSeparationTimes,
    descentPlayClock,
    isCinematicCutJump,
    OI_WINDOW_DAYS,
    OI_WINDOW_DAYS_CISLUNAR,
    isOrbitInsertionBeatActive,
    isOrbitInsertionFiring,
    orbitInsertionStage,
    jumpToMet as jumpToMetImpl,
    launchSeparationTimes,
    launchPlayClock,
    masterScrubFraction,
    masterScrubTarget,
    type JumpToMetContext,
    type MasterScrubTarget,
  } from '$lib/fly/fly-clock';
  import {
    declutterMarkers,
    eventPct,
    eventPips,
    journeyMarkers,
    notePassed,
    type EventPip,
    type JourneyMarker,
  } from '$lib/fly/journey-markers';
  import {
    buildPlanBeats,
    descentPlanBeats,
    withoutOwnBeats,
  } from '$lib/orbital/flight-plan-beats';
  import {
    beatCardDate,
    formatTMinus,
    labGoalFor,
    metStyle,
    wallState,
    wallVisible,
  } from '$lib/fly/capcom';
  import { flightHasParams } from '$lib/data/flight-record';
  import type { WallMapInput } from '$lib/fly/capcom-wall-map';
  import { PLANET_SIZES } from '$lib/orbital/find-flyby-planet';

  import {
    MOON_COMPOSITION,
    CISLUNAR_HERO_LEAD_DAYS,
  } from '$lib/orbital/cislunar/cislunar-hero-shot';

  import { buildTubeGeometry } from '$lib/three/fly-helio-overlays';
  import {
    type PhaseMarkerRenderState,
    type FdStage,
    type FdPhaseMarkerRender,
    type MilestoneRender,
  } from '$lib/fly/fly-frame-projections';
  import { fdStagesFor, flyPhaseKey } from '$lib/fly/fly-frame-selectors';
  import { AU_TO_KM, MOON_VISUAL_DISTANCE } from '$lib/fly-physics-constants';
  import { cislunarRange } from '$lib/orbital/sample-cislunar-spacecraft';
  import { onReducedMotionChange, prefersReducedMotion } from '$lib/reduced-motion';
  import type { Mission, MissionEvent } from '$types/mission';
  import type { LocalizedScenario } from '$types/scenario';
  import * as m from '$lib/paraglide/messages';
  import { parseFamily } from '$lib/physics/transfer/loops';
  import { familyLabel } from '$lib/plan/loop-label';
  import BeatCaption from '$lib/components/BeatCaption.svelte';
  import InsertionCallout from '$lib/components/InsertionCallout.svelte';
  import {
    arrivalActDays,
    arrivalUAtDay,
    poweredDescentStartMs,
    type ArrivalSpec,
  } from '$lib/fly/arrival-spec';
  import Chip from '$lib/components/Chip.svelte';
  import PlayPauseIcon from '$lib/components/icons/PlayPauseIcon.svelte';
  import ChipGroup from '$lib/components/ChipGroup.svelte';
  import { closesPopover } from '$lib/components/chip-nav';
  import { hudLabel } from '$lib/orbital/hud-labels';
  import { destinationLabel } from '$lib/destination-label';
  import { qualityTierLabel } from '$lib/quality/quality-tier-label';
  import { cue } from '$lib/sensory/feedback';
  import { sensory } from '$lib/sensory/state.svelte';
  import { flyVelocitySon } from '$lib/sensory/sonify/fly-velocity';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import LaunchScene from '$lib/components/LaunchScene.svelte';
  import {
    descentDue,
    hasReturnProfile,
    loadReturnProfile,
    type ReturnProfile,
  } from '$lib/fly/return-profile';
  import { hasReturnLeg, returnLegFile, returnLegSplashes } from '$lib/fly/return-leg';
  import type { AnyDeployProfile } from '$lib/fly/deploy-profile';
  import type { DockingProfile } from '$lib/fly/docking-profile';
  import type { WingedProfile } from '$lib/fly/winged-profile';
  import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';
  import { preloadFlyCraft } from '$lib/three/fly-craft';
  import { preloadLauncherModel, prepareLauncherModel } from '$lib/three/launcher-models';
  import { VEHICLE_LENGTH_KM } from '$lib/three/ascent-scene';
  import { LOOP_CAP as LEO_LOOP_CAP } from '$lib/orbital/coast-craft';
  import {
    loadLaunchProfile,
    resolveLauncher,
    hasLaunchProfile,
  } from '$lib/physics/ascent/launch-profile-registry';
  import {
    loadDescentProfile,
    loadDescentProfileFile,
    hasDescentProfile,
  } from '$lib/physics/descent/descent-profile-registry';
  import {
    ascentSummaryFor,
    payloadSeparationDelayFor,
    upperStageBurnEndFor,
    profileForMission,
    landingsEndS,
    landingsFor,
    type LaunchProfile,
  } from '$lib/physics/ascent/ascent-physics';
  import {
    integrateDescent,
    type DescentProfile,
    type EDLPhaseKind,
    type DescentBody,
  } from '$lib/physics/descent/descent-physics';
  import {
    makeTimeline,
    pointToScrubber,
    formatAscentClock,
    formatDescentClock,
    ASCENT_SPEED_MULTIPLIERS,
    DESCENT_SPEED_MULTIPLIERS,
    type JourneyTimeline,
  } from '$lib/orbital/ascent-clock';
  import { L2_PACE_DAYS } from '$lib/orbital/l2-transfer';
  import { T_MINUS_S, launchActEndS, payloadSepTFor, secoTimeS } from '$lib/orbital/ascent-hud';
  import { launchCoastWarp, toMissionT, toSceneT } from '$lib/orbital/launch-coast-warp';
  import { resolveInjectionBurn } from '$lib/physics/transfer/injection-burn';
  import { resolveOrbitInsertion } from '$lib/physics/transfer/orbit-insertion';
  import { orbitInsertionBurn } from '$lib/physics/transfer/orbit-insertion-burns';
  import PhasePanel from '$lib/components/PhasePanel.svelte';
  import FlightDirectorBanner from '$lib/components/FlightDirectorBanner.svelte';
  import WhyPopover from '$lib/components/WhyPopover.svelte';
  import ScienceLayersPanel from '$lib/components/ScienceLayersPanel.svelte';
  import SpacecraftInfoCard from '$lib/components/SpacecraftInfoCard.svelte';
  import { classifyConic } from '$lib/orbit-overlays';
  import ConicSectionPanel from '$lib/components/ConicSectionPanel.svelte';
  import MobileControlsDrawer from '$lib/components/MobileControlsDrawer.svelte';
  import VisuallyHiddenH1 from '$lib/components/VisuallyHiddenH1.svelte';
  import { isLayerOn, onLayerChange, type LayerKey } from '$lib/science-layers';
  import {
    reduceFlyAct,
    type FlyAct,
    type FlightPhaseEvent,
  } from '$lib/fly/flight-phase-controller';
  import { createHandoff } from '$lib/fly/cruise-cover';
  import { isScienceLensOn, onScienceLensChange } from '$lib/science-lens';
  import { track, trackMissionComplete, trackFlyPhase } from '$lib/analytics';

  // ─── Default scenario (ORRERY-1 free-return per ADR-009) ─────────
  // Static-imported so the Three.js scene can initialise synchronously
  // at onMount. The runtime fetch via `getScenario()` happens too,
  // pulling in the editorial overlay for whichever locale the user
  // has — when other locales ship, the overlay swap is a one-line
  // change without restructuring the scene.
  import defaultScenarioBase from '$data/scenarios/orrery-1.json';
  import defaultScenarioOverlay from '$i18nSrc/en-US/scenarios/orrery-1.json';
  import { dataLoadFailed } from '$lib/data/core';
  import { ensureHorizonsOrbits } from '$lib/data/horizons-orbits';
  import { ensureFlyArrivals } from '$lib/data/fly-arrivals';
  import { catalogTour } from '$lib/fly/catalog-arrivals';
  import { bodyTextureName } from '$lib/three/body-texture-name';
  import { EQUATORIAL_RADIUS_KM, type ArrivalPlanet } from '$lib/physics/transfer/planet-constants';
  import { flyTrajectoryPath } from '$lib/data/interstellar';
  import { MOON_ORBIT_RADIUS_KM } from '$lib/physics/util/constants';

  const FLEET_ROLE_LABEL: Record<string, () => string> = {
    launcher: m.fly_opening_role_launcher,
    spacecraft: m.fly_opening_role_spacecraft,
    payload: m.fly_opening_role_payload,
    'launch-site': m.fly_opening_role_launch_site,
  };

  const DEFAULT_SCENARIO_ID = 'orrery-1';
  // Whitelist of synthesised teaching scenarios (live in
  // static/data/scenarios/). Used to gate the getScenario() probe
  // when ?mission=id is supplied so we don't 404 on every real
  // mission ID — most ?mission= values are historical missions, not
  // scenarios, and the server log was full of dev-time 404 noise.
  const KNOWN_SCENARIO_IDS = new Set<string>([DEFAULT_SCENARIO_ID]);

  // LoadedMission: exported from $lib/fly-mission-apply (W9 wave 5).

  // Bootstrapped from the static import; replaced by getScenario() in
  // onMount once the locale-overlay-aware fetch resolves.
  function scenarioToLoaded(
    s: typeof defaultScenarioBase,
    o: typeof defaultScenarioOverlay,
  ): LoadedMission {
    return {
      name: o.name,
      vehicle: s.vehicle,
      payload: s.payload,
      dv_total: s.dv_total_km_s,
      dv_used: s.dv_used_km_s,
      dep_label: o.dep_label,
      arr_label: o.arr_label,
      timeline: { dep_day: s.dep_day, flyby_day: s.flyby_day, arr_day: s.arr_day },
      isFromData: true,
    };
  }

  let mission: LoadedMission = $state(
    scenarioToLoaded(defaultScenarioBase, defaultScenarioOverlay),
  );
  let missionEvents: MissionEvent[] = $state(defaultScenarioOverlay.events as MissionEvent[]);
  let liftoffBeatEvent = $derived.by(() => {
    const b = flightBeats(mission.id ?? '').find((x) => x.view === 'liftoff');
    const e = b ? missionEvents.find((x) => x.met === 0) : null;
    return b && e ? { ...e, spanS: b.spanS } : null;
  });
  // The separation beat (Webb off the Ariane 5): the launch holds past it, a clean frame.
  let separationBeat = $derived(
    flightBeats(mission.id ?? '').find((x) => x.view === 'separation') ?? null,
  );
  let separationBeatEvent = $derived.by(() => {
    const b = separationBeat;
    const e = b ? beatEventFor(b, missionEvents) : null;
    return b && e ? { ...e, atS: b.metS, spanS: b.spanS } : null;
  });
  // /fly's event list adds the planned burns, so a landed beat's event is found by its time, not
  // its index in the mission file. The first captions touchdown; a second (Chang'e 3) the rover's
  // roll-off.
  let landedBeatEvents = $derived.by(() =>
    flightBeats(mission.id ?? '')
      .filter((x) => x.view === 'landed')
      .map((b) => {
        if (!missionEvents.length) return null;
        const d = b.eventMetDays ?? b.metS / 86_400;
        return missionEvents.reduce((a, e) => (Math.abs(e.met - d) < Math.abs(a.met - d) ? e : a));
      }),
  );

  // A beat on this page (a flyby's slow passage, a cislunar view, a cruise milestone): the frame
  // clears to the picture, and the mission's own event captions it (flight-beats.ts).
  let frameBeat = $derived.by(() =>
    flyAct === 'cruise' ? frameBeatAt(mission.id ?? '', met) : null,
  );
  /** A beat drawn in its own scene (the balloon, a moon or small body, a plunge): the cruise's
   *  trajectory markers have no place over it. */
  let ownSceneBeat = $derived(
    frameBeat?.sight === 'balloon' ||
      frameBeat?.sight === 'moon_pass' ||
      frameBeat?.sight === 'plunge',
  );
  let launchSepBeat = $derived.by(
    () =>
      flyAct === 'ascent' &&
      !!separationBeat &&
      launchT >= separationBeat.metS &&
      launchT <= separationBeat.metS + separationBeat.spanS,
  );
  // The liftoff beat (Gagarin's "Poyekhali!") clears the frame while its caption shows, as the
  // separation beat does (LaunchScene's liftoffBeatLive: the same event and span).
  let launchLiftoffBeat = $derived.by(
    () =>
      flyAct === 'ascent' &&
      !!liftoffBeatEvent?.note &&
      launchT >= 0 &&
      launchT <= liftoffBeatEvent.spanS,
  );
  // A coast beat (Webb unfolding, Glenn's fireflies) clears the frame the same way.
  let coastBeat = $derived.by(() =>
    flyAct === 'coast' ? coastBeatAt(mission.id ?? '', coastMetDays) : null,
  );
  // Apollo 8's Earthrise is a hero shot through the crew's lens: a clean frame like a beat.
  let earthriseCam: { readonly earthriseMet: number | null } | null = $state.raw(null);
  let earthriseFrame = $derived.by(() => {
    const rise = earthriseCam?.earthriseMet;
    return rise != null && inEarthrise(met, rise);
  });
  let flybyBeatEvent = $derived.by(() => {
    const rise = earthriseFrame ? earthriseCam?.earthriseMet : null;
    if (rise != null) return missionEvents.find((e) => Math.abs(e.met - rise) < 0.01) ?? null;
    const b = frameBeat;
    if (!b || b.event == null) return null;
    // A beat that names its event's day takes that event, not a later one in reach (Triton,
    // 5 hours after a Neptune the mission file logs on the rounded day).
    if (b.eventMetDays != null) return beatEventFor(b, missionEvents);
    return beatCaptionEvent(missionEvents, b.metS / 86_400, met);
  });

  // ─── Launch pre-roll (RFC-034 §11 / Track A) — USER CHOICE from the opening ─
  // The #86 opening cinematic shows as before (planetary-orbits backdrop). When
  // the mission's launcher has an ascent profile, the opening offers START WITH
  // LAUNCH (plays the launch act → warp → transfer) alongside PROCEED TO
  // SIMULATION (fly from mid-point, exactly as before). ?launch=1 auto-starts.
  // ─── Flight-act state machine (RFC-036 WS-A · #440) ───────────────
  // `flyAct` is the single source of truth for which /fly act is on screen
  // (opening→ascent→coast→cruise→descent→recovery); the legacy show* booleans
  // are now derived from it, and every transition goes through the pure,
  // unit-tested reducer via dispatchPhase(). The show* flags depend only on
  // flyAct (declared first), so no forward-ref TDZ hazard. See the A0 contract in
  // flight-phase-controller.ts.
  let flyAct = $state<FlyAct>('opening');
  const showLaunch = $derived(flyAct === 'ascent');
  const showCoast = $derived(flyAct === 'coast');
  const showDescent = $derived(flyAct === 'descent');
  const showArrival = $derived(flyAct === 'arrival');
  const showRecovery = $derived(flyAct === 'recovery');
  // A load in flight (a ?mission= link before its JSON lands) re-arms the opening when it applies,
  // so the opening on screen until then belongs to the default scenario: a SKIP there was undone
  // and the mission's own opening played in full. No overlay until the load settles.
  let missionLoading = $state(true);
  const openingActive = $derived(flyAct === 'opening');
  const openingShown = $derived(openingActive && !missionLoading);
  /** Apply a phase event through the reducer, reading the live mission inputs at
   *  call time (a function, so it captures later-declared vars without TDZ). */
  function dispatchPhase(event: FlightPhaseEvent): void {
    const db = descentProfile?.body;
    flyAct = reduceFlyAct(
      flyAct,
      {
        isMoonMission,
        launchAvailable,
        earthCoast: !!earthCoast,
        descentAvailable: descentProfile != null || wingedProfile != null,
        arrivalAvailable: mission.arrival != null,
        arrivalFliesOn,
        // The controller only distinguishes earth (→ recovery card) from the
        // surface-route bodies (page does the goto); collapse anything wider
        // (e.g. a gas-giant descentProfile.body) to null.
        descentBody:
          db === 'earth' || db === 'moon' || db === 'mars' || db === 'venus'
            ? db
            : !descentProfile && wingedProfile
              ? 'earth'
              : null,
        deepLink: {
          launch: wantLaunchDeep,
          descent: wantDescentDeep,
          missionMatches: deepMissionId == null || mission.id === deepMissionId,
        },
      },
      event,
    );
  }
  let launchProfile = $state.raw<LaunchProfile | null>(null);
  // The launch's real instant + pad (light) and the director's debug data (?debug=1 Page tab).
  let launchInstant = $state<LaunchInstant | null>(null);
  // Seconds from SECO to spacecraft separation for the flown mission (plan L63).
  let launchSepDelayS = $state<number | undefined>(undefined);
  // The displayed pad: the mission's launch-site ref, else the launches entry's pad, else the profile's.
  let launchSiteName = $state<string | undefined>(undefined);
  // The pad model of that site at the launch year (G4); null keeps the generic tower.
  let launchPadSpec = $state<PadSpec | null>(null);
  let launchDirectorDebug = $state<DirectorDebugData | null>(null);
  // The launcher's real height (fleet specs), so a showcase craft rides it at true scale.
  let launcherHeightM = $state<number | undefined>(undefined);
  async function loadLauncherHeight(): Promise<void> {
    const ref = mission.fleet_refs?.find((r) => r.role === 'launcher');
    const entry = ref ? await getFleet(ref.id, 'launcher').catch(() => null) : null;
    const h = entry?.specs?.height_m;
    launcherHeightM = typeof h === 'number' ? h : undefined;
  }
  // Master-clock state for the unified pad→arrival scrubber (RFC-034 §4/§11).
  // `launchT` is the ascent MET (s) the /fly rAF loop advances during the launch
  // phase and binds into LaunchScene (which renders but no longer self-advances);
  // `launchSpeed` is the ascent real-time multiplier the shared speed pills set.
  let launchT = $state(-T_MINUS_S);
  /** An act is linking its shaders while still hidden (RFC-042): the master clock holds. */
  let actWarming = $state(false);
  /** The cruise warm-up is still linking: a SKIP before it ends must not start the film. */
  let cruiseWarming = $state(false);
  /** Links the cruise's programs, hidden objects too, while the opening card is up (RFC-042). */
  let warmCruise: (() => void) | null = null;
  /** The frame runner's beat views for a mission, built for the cruise warm-up to link. */
  let prepareBeatViews: ((id: string) => BeatWarmView[]) | null = null;
  let cruiseWarmedFor: string | null = null;
  let cruiseRun = 0;
  $effect(() => {
    const id = mission?.id ?? null;
    if (!openingShown || !id || id === cruiseWarmedFor || !warmCruise) return;
    cruiseWarmedFor = id;
    warmCruise();
  });
  let launchSpeed = $state(5);
  let launchAvailable = $derived(
    !mission.noFlight && hasLaunchProfile(mission.fleet_refs, mission.vehicle),
  );
  // #83 — trajectory-tube thickness invariant now lives in
  // $lib/three/trajectory-tube (pure + unit-tested): trajectoryTubeRadius()
  // scales the world radius with camera distance so every trajectory reads
  // identically thin at every zoom. Never hard-code a fixed tube radius.
  // The post-SECO injection burn for this mission (RFC-034 §3.1) — the kick /
  // upper stage that leaves parking orbit. Null when the mission has no
  // injection stage; the LaunchScene beat is then absent.
  let launchInjectionBurn = $derived(
    launchProfile && launchAvailable && !launchProfile.payloadInBay
      ? resolveInjectionBurn(
          resolveLauncher(mission.fleet_refs, mission.vehicle)?.id,
          mission.flight?.launch?.vehicle_stage,
          mission.flight?.totals?.tli_or_tmi_dv_km_s,
          mission.dest,
          mission.flight?.launch?.departure,
        )
      : null,
  );
  let launchDossier = $derived({
    name: mission.name,
    agency: mission.agency ?? mission.agency_full ?? '',
    site: launchSiteName ?? launchProfile?.launchSite?.name ?? m.hud_launch_complex(),
    // The destination's name, as the /missions cards write it (F6: `arr_label` is the arrival
    // date, and the row read "2024-10-13").
    destination: mission.dest ? missionDestLabel(mission.dest) : '',
    spacecraftId: mission.id,
    missionId: mission.id,
    launcherHeightM,
    injectionBurn: launchInjectionBurn,
    launchAzimuthDeg: mission.flight?.launch?.azimuth_deg,
    // The Shuttle's orbiter and its era (SILTS, the white tanks of STS-1 and STS-2).
    flight: {
      orbiterId: mission.fleet_refs?.find((r) => r.role === 'spacecraft')?.id,
      date: mission.dep_label,
    },
    events: missionEvents,
  });
  function startLaunch() {
    // Until the URL's flight is applied, `mission` is still the default ORRERY-1 flight: a launch
    // started now would fly its Falcon Heavy under the requested mission's title (plan A9).
    if (!requestedFlightLoaded) return;
    const launcher = resolveLauncher(mission.fleet_refs, mission.vehicle);
    if (!launcher) return;
    // Load the profile first, THEN swap the opening for the launch overlay — no
    // flash of the cruise scene during the fetch.
    void prepareLaunch(launcher)
      .then((prep) => {
        if (!prep) return;
        launchInstant = prep.instant;
        launchSiteName = prep.siteName;
        launchPadSpec = prep.padSpec;
        launchSepDelayS = prep.sepDelayS;
        launchProfile = prep.profile;
        dispatchPhase({ type: 'startLaunch' });
      })
      .catch(dataLoadFailed);
  }
  interface LaunchPrep {
    profile: LaunchProfile;
    instant: LaunchInstant | null;
    siteName: string | undefined;
    padSpec: PadSpec | null;
    sepDelayS: number | undefined;
  }
  // One preparation per mission and launcher, shared by the opening screen (which starts it
  // while it waits) and the launch.
  let launchPrep: { key: string; done: Promise<LaunchPrep | null> } | null = null;
  function prepareLaunch(launcher: { id: string; name: string }): Promise<LaunchPrep | null> {
    const key = `${mission.id}|${launcher.id}`;
    if (launchPrep?.key === key) return launchPrep.done;
    const missionId = mission.id;
    const depLabel = mission.dep_label;
    const siteRef = mission.fleet_refs?.find((r) => r.role === 'launch-site')?.id;
    // The showcase craft (CSM, Soyuz, Dragon, probes) loads with the profile, so the ascent
    // and coast scenes can build it synchronously.
    const done = Promise.all([
      loadLaunchProfile(launcher.id, fetch, base, launcher.name),
      preloadFlyCraft(missionId ?? ''),
      loadLauncherHeight(),
      preloadLauncherModel(launcher.id),
    ]).then(async ([p]): Promise<LaunchPrep | null> => {
      if (!p) return null;
      // The real launch time and pad for the launch's light (null for a Plan flight or a
      // mission with no time of day: the light is then seeded).
      const depDate = /^\d{4}-\d{2}-\d{2}$/.test(depLabel) ? depLabel : undefined;
      const ctx = await resolveLaunchContext(
        { missionId, departureDate: depDate, launcherId: launcher.id, launchSiteRef: siteRef },
        p.launchSite,
        fetch,
        base,
      ).catch(() => null);
      // The flight's own launch (payload, a suborbital cutoff) merged once here, so the scene
      // and the play bar integrate the same ascent.
      // A flight from another pad than the vehicle's usual one (DART, SPHEREx) is drawn there.
      const flown = profileForMission(p, missionId);
      return {
        profile: { ...flown, launchSite: launchSiteForPad(flown.launchSite, ctx?.pad) },
        instant: ctx?.instant ?? null,
        siteName: ctx?.pad?.name,
        padSpec: ctx?.padSpec ?? null,
        sepDelayS: payloadSeparationDelayFor(p, missionId),
      };
    });
    launchPrep = { key, done };
    // A failed load is tried again by the next call, not remembered.
    done.catch(() => {
      if (launchPrep?.done === done) launchPrep = null;
    });
    return done;
  }
  // The launch instant, resolved when the mission is applied: the CAPCOM wall's UTC, and the
  // light of a flight that skipped its launch (until 0.9.14 only `startLaunch` set it).
  let launchUtcMs = $state<number | null>(null);
  let launchUtcFor: string | null = null;
  $effect(() => {
    const id = mission?.id;
    // A /plan flight: its launch window's liftoff, no launch entry to look up.
    if (requestedFlightLoaded && !id) {
      launchUtcFor = null;
      launchUtcMs = mission?.planLaunchUtcMs ?? null;
      return;
    }
    if (!requestedFlightLoaded || !id || id === launchUtcFor) return;
    launchUtcFor = id;
    // A previous mission's instant must not light this one.
    launchUtcMs = null;
    launchInstant = null;
    const depLabel = mission.dep_label;
    // A flight without a date (the demo, a Plan pick) has no launch entry: no decade files fetched.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(depLabel ?? '')) return;
    void resolveLaunchContext(
      {
        missionId: id,
        departureDate: depLabel,
        launcherId: resolveLauncher(mission.fleet_refs, mission.vehicle)?.id,
        launchSiteRef: mission.fleet_refs?.find((r) => r.role === 'launch-site')?.id,
      },
      undefined,
      fetch,
      base,
    )
      .then((ctx) => {
        // A later mission's apply owns the clock now.
        if (mission?.id !== id) return;
        launchUtcMs = ctx.utcMs;
        if (!launchInstant && ctx.instant) launchInstant = ctx.instant;
      })
      .catch(() => undefined);
  });
  const whenIdle = (fn: () => void): void => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 1000 });
    else setTimeout(fn, 50);
  };
  // While the opening screen waits for a tap: the launch's data, then its ascent, then its
  // launcher model, one idle slot each. Done when the launch opened, they were one frame
  // (STS-1, phone profile: ~0.6 s, the Shuttle's model ~200 ms and the ascent ~100 ms of it).
  $effect(() => {
    if (!openingShown || !launchAvailable || !requestedFlightLoaded) return;
    const launcher = resolveLauncher(mission.fleet_refs, mission.vehicle);
    if (!launcher) return;
    const flight = launchDossier.flight;
    let live = true;
    whenIdle(() => {
      if (!live) return;
      void prepareLaunch(launcher)
        .then((prep) => {
          if (!prep || !live) return;
          whenIdle(() => {
            if (!live) return;
            ascentSummaryFor(prep.profile);
            whenIdle(() => {
              if (!live) return;
              const p = prep.profile;
              prepareLauncherModel(p.id, VEHICLE_LENGTH_KM, p.boosters?.count ?? 0, flight);
            });
          });
        })
        .catch(() => undefined);
    });
    return () => {
      live = false;
    };
  });
  // ?launch=1 deep-link → auto-start once the URL-requested mission is loaded.
  const launchDeepParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const wantLaunchDeep = launchDeepParams?.get('launch') === '1';
  const deepMissionId = launchDeepParams?.get('mission') || null;
  const deepPlanUrl =
    deepMissionId == null &&
    (launchDeepParams?.has('dep') ?? false) &&
    (launchDeepParams?.has('tof') ?? false);
  let launchAutoStarted = false;
  $effect(() => {
    // Only auto-start when the LOADED flight is the one the URL asked for —
    // otherwise the deep-link fires on the default scenario mid-load. A /plan URL has no
    // mission id: its flight is loaded once the plan selection has been applied.
    const urlFlightLoaded = deepMissionId != null || deepPlanUrl ? requestedFlightLoaded : false;
    if (wantLaunchDeep && !launchAutoStarted && launchAvailable && urlFlightLoaded) {
      launchAutoStarted = true;
      startLaunch();
    }
  });

  // ─── Descent / landing act (RFC-034 §9 · Track D) ─────────────────
  // The inverse of the launch pre-roll: for the 37 Moon/Mars/Venus landers the
  // cruise ends at arrival, then the EDL act flies the lander down to the
  // surface (DescentScene, clock-driven, externalClock=true) and hands off to
  // the body's SurfaceScene. Gated on `hasDescentProfile`; orbiters never enter.
  // showDescent is derived from flyAct (see the flight-act block above).
  let descentProfile = $state<DescentProfile | null>(null);
  let descentT = $state(0);
  let descentSpeed = $state(3);
  // ─── Orbit-coast act (RFC-034 §13 · Tier-1 Earth-orbit capsules) ──────
  // For crewed capsules the flight is pad → orbit-COAST (loop Earth a while) →
  // re-entry. The coast slots between the launch + descent overlays: LaunchScene
  // onComplete hands to CoastScene (instead of revealing the cruise scene), which
  // then hands to DescentScene. Gated on the earth-orbit registry.
  // showCoast is derived from flyAct (see the flight-act block above).

  // ── Science-Lens layers offered per flight segment ────────────────────
  // Ascent, coast, descent and cruise are physically different regimes, so the
  // lens panel advertises only the layers that actually draw in the active
  // scene: ascent = powered-climb forces, coast = the orbit trio, descent =
  // atmospheric-entry forces, cruise = the full interplanetary orbital-mechanics
  // set. Keeps the panel honest — no "thrust" toggle on a free-fall coast, no
  // "conics" on a pad climb.
  const SEGMENT_LAYERS = {
    ascent: ['thrust', 'drag', 'gravity', 'velocity', 'ascent-losses'],
    coast: ['gravity', 'velocity', 'centripetal', 'apsides'],
    descent: ['thrust', 'drag', 'gravity', 'velocity'],
    cruise: [
      'hover',
      'soi',
      'gravity',
      'velocity',
      'centripetal',
      'apsides',
      'coast',
      'conics',
      'hill-sphere',
      'lagrange-points',
      'magnetosphere',
      'moons',
    ],
  } as const satisfies Record<string, LayerKey[]>;
  let flySegment: keyof typeof SEGMENT_LAYERS = $derived(
    showLaunch ? 'ascent' : showCoast ? 'coast' : showDescent ? 'descent' : 'cruise',
  );
  let availableLayers = $derived<LayerKey[]>([...SEGMENT_LAYERS[flySegment]]);

  // Flight-progression funnel. `flyAct` is the act state machine's single source
  // of truth, so this effect fires exactly on a real act transition — not per
  // frame and not on a scrub within an act. trackFlyPhase dedupes per
  // mission+phase, so dragging the master scrubber backwards and forwards
  // re-renders freely without inflating the funnel. Phase names are the app's
  // own acts (ascent / coast / cruise / descent / recovery); no invented stages.
  $effect(() => {
    const act = flyAct;
    const m = mission;
    if (act === 'opening') return;
    // `LoadedMission.id`/`dest` are optional — the default opening scenario
    // carries neither. An unidentified flight can't be attributed to a mission
    // in the funnel, so skip it rather than emit an 'unknown' bucket that would
    // silently absorb the default-scenario traffic.
    if (!m?.id || !m.dest) return;
    trackFlyPhase(m.id, m.dest, act);
  });

  // Fade-through-black seam for the cuts inside an act (the way home's entry and exit, the
  // booster-return cuts via onCut): SNAP to full black in the same tick as the cut (transition
  // disabled), hold a few frames, then fade in from black. Skips the initial mount.
  let seamFadeOpacity = $state(0);
  let seamSnap = $state(false);
  let seamInit = false;
  let seamTimer: ReturnType<typeof setTimeout> | undefined;
  function seamCut() {
    seamSnap = true; // disable the CSS transition → instant black
    seamFadeOpacity = 1;
    clearTimeout(seamTimer);
    seamTimer = setTimeout(() => {
      seamSnap = false; // re-enable the transition → fade in from black
      seamFadeOpacity = 0;
    }, 90);
  }
  // The way home plays inside the descent segment, so its entry and exit are seams of their own.
  // An act swap itself (flySegment) is a straight cut: the incoming scene's build stalls the main
  // thread, so the fade ran inside the stall and the act opened on up to 0.8 s of black (Apollo 17
  // into the descent, storyboard 4); without the black the last frame holds until the new act paints.
  $effect(() => {
    void wayHome;
    untrack(() => {
      if (!seamInit) {
        seamInit = true;
        return;
      }
      seamCut();
    });
    return () => clearTimeout(seamTimer);
  });

  let earthCoast = $derived(getEarthOrbitCoast(mission.id));
  // The coast is the "cruise" act of the unified pad→orbit→re-entry timeline for
  // Earth-orbit missions: `coastMetDays` is the elapsed on-orbit time (the master
  // clock's cruiseMetDays), and `coastFrac` (0..1) drives CoastScene via its
  // externalClock. The master scrubber owns both — one continuous timeline.
  let coastMetDays = $state(0);
  let coastDurationDays = $derived(earthCoast ? earthCoast.coastDurationS / 86400 : 0);
  let coastFrac = $derived(
    coastDurationDays > 0 ? Math.min(1, Math.max(0, coastMetDays / coastDurationDays)) : 0,
  );
  // Load the mission's descent profile whenever the mission changes. `missionDescentProfile` is the
  // mission's own landing; `descentProfile` is what the act flies, which at the Earth return of a
  // way home is the splashdown profile instead.
  let missionDescentProfile = $state<DescentProfile | null>(null);
  let splashdownProfile = $state<DescentProfile | null>(null);
  let splashdownActive = $state(false);
  $effect(() => {
    // A /plan landing flies its reference lander's descent (RFC-044 step 6d, decision 10).
    const id = mission.id ?? planLander(mission)?.missionId;
    splashdownActive = false;
    if (!hasDescentProfile(id)) {
      missionDescentProfile = null;
      descentProfile = null;
      return;
    }
    void loadDescentProfile(id, fetch, base)
      .then((p) => {
        if ((mission.id ?? planLander(mission)?.missionId) === id) {
          missionDescentProfile = p;
          // A return leg already flying (?leg=return) keeps the descent act on the capsule.
          if (!untrack(() => splashdownActive)) descentProfile = p;
        }
      })
      .catch(dataLoadFailed);
  });
  // A sample return's capsule fall home (return-leg.ts): its own Earth-entry profile, flown after
  // the arrival or straight away with ?leg=return. It reuses the splashdown flag: the descent act
  // flies an Earth return in place of the mission's own landing.
  let returnLegProfile = $state<DescentProfile | null>(null);
  $effect(() => {
    const id = mission.id;
    returnLegProfile = null;
    if (!id || !hasReturnLeg(id)) return;
    void loadDescentProfileFile(returnLegFile(id), fetch, base)
      .then((p) => {
        if (mission.id === id) returnLegProfile = p;
      })
      .catch(dataLoadFailed);
  });
  async function startReturnLeg() {
    if (!returnLegProfile) return;
    // Clear first so the mounted descent scene is rebuilt for the capsule.
    descentProfile = null;
    await tick();
    descentProfile = returnLegProfile;
    splashdownActive = true;
    descentT = 0;
  }
  // The way home (Apollo 11 first): a Moon landing's second half. A mission with a return profile
  // offers "Continue: the way home" at touchdown; the scene plays inside the descent act (no new
  // act: every full-frame gate on showDescent already applies), then the cruise resumes at TEI.
  let returnProfile = $state<ReturnProfile | null>(null);
  let wayHome = $state(false);
  /** The way home has resumed the cruise past the landing: the landing must not trigger again. */
  let wayHomeDone = $state(false);
  $effect(() => {
    const id = mission.id;
    if (!hasReturnProfile(id) || missionDescentProfile?.body !== 'moon') {
      returnProfile = null;
      return;
    }
    void loadReturnProfile(id, fetch, base)
      .then((p) => {
        if (mission.id === id) returnProfile = p;
      })
      .catch(dataLoadFailed);
  });
  // The Earth return of a way home: its entry and splashdown profile, fetched with the return
  // profile and swapped in as the descent profile when the cruise reaches Earth (enterSplashdown).
  $effect(() => {
    const file = returnProfile?.splashdownProfile;
    splashdownProfile = null;
    if (!file) return;
    void loadDescentProfileFile(file, fetch, base)
      .then((p) => {
        if (returnProfile?.splashdownProfile === file) splashdownProfile = p;
      })
      .catch(dataLoadFailed);
  });
  function enterSplashdown() {
    if (!splashdownProfile) return;
    descentProfile = splashdownProfile;
    splashdownActive = true;
  }
  // Scrubbed back from the Earth return: the lunar landing is the descent again, and re-arms.
  $effect(() => {
    if (splashdownActive && flyAct === 'cruise' && simDay < arcTimeline.arr_day - 1e-3) {
      descentProfile = missionDescentProfile;
      splashdownActive = false;
    }
  });
  $effect(() => {
    if (flyAct !== 'descent') wayHome = false;
  });
  $effect(() => {
    // A mission swap forgets the previous mission's way home.
    void mission.id;
    wayHomeDone = false;
  });
  function startWayHome() {
    if (!returnProfile) return;
    wayHome = true;
  }
  function endWayHome() {
    if (!returnProfile) return;
    wayHome = false;
    wayHomeDone = true;
    // Resume the cruise at TEI: the return arc plays on to Earth, and the landing is behind us.
    simDay = arcTimeline.dep_day + returnProfile.teiMetDays;
    camSnapUntil = performance.now() + 300;
    dispatchPhase({ type: 'returnComplete' });
    isPlaying = true;
  }
  // The Shuttle deploy (W10): a mission that left from the payload bay (Galileo, Magellan,
  // Ulysses, Chandra on the IUS; Hubble and Compton off the arm) plays its deploy after the launch,
  // before the cruise or the Earth-orbit coast. Inside the launch act (no new act): its own scene
  // and clock, the master clock paused; its end dispatches launchComplete. A crewed docking (W9:
  // Demo-2) takes the same slot, after the launch and before the Earth-orbit coast.
  let deployProfile = $state<AnyDeployProfile | DockingProfile | null>(null);
  let deploying = $state(false);
  let deployDone = $state(false);
  // The profile modules (ids, validator, loader) load on demand: /fly's own JS stays at its budget.
  $effect(() => {
    const id = mission.id;
    deployProfile = null;
    void Promise.all([import('$lib/fly/deploy-profile'), import('$lib/fly/docking-profile')])
      .then(([d, k]): Promise<AnyDeployProfile | DockingProfile | null> | null =>
        d.hasDeployProfile(id)
          ? d.loadDeployProfile(id, fetch, base)
          : k.hasDockingProfile(id)
            ? k.loadDockingProfile(id, fetch, base)
            : null,
      )
      .then((p) => {
        if (mission.id === id) deployProfile = p;
      })
      .catch(dataLoadFailed);
  });
  $effect(() => {
    // Out of the ascent act (or a new mission), a later launch plays the deploy again.
    void mission.id;
    if (flyAct !== 'ascent') {
      deploying = false;
      deployDone = false;
    }
  });
  // The winged return (W12): a runway landing (STS-1 first). A mission with a winged profile and no
  // descent profile plays it as its descent act (its own scene and clock); its end is the touchdown,
  // and the landing card follows (the reducer routes it as an Earth landing).
  let wingedProfile = $state<WingedProfile | null>(null);
  $effect(() => {
    const id = mission.id;
    wingedProfile = null;
    void import('$lib/fly/winged-profile')
      .then((w) => (w.hasWingedProfile(id) ? w.loadWingedProfile(id, fetch, base) : null))
      .then((p) => {
        if (mission.id === id) wingedProfile = p;
      })
      .catch(dataLoadFailed);
  });
  const wingedActive = $derived(showDescent && wingedProfile != null && !descentProfile);
  // The descent and orbit-coast scenes load on demand (route budget), fetched as soon as the
  // mission has the act, minutes before it plays, so the act never waits on them.
  let descentScene: Promise<typeof import('$lib/components/DescentScene.svelte')> | null = null;
  let coastScene: Promise<typeof import('$lib/components/CoastScene.svelte')> | null = null;
  const loadDescentScene = () => (descentScene ??= import('$lib/components/DescentScene.svelte'));
  const loadCoastScene = () => (coastScene ??= import('$lib/components/CoastScene.svelte'));
  $effect(() => {
    if (descentProfile) {
      void loadDescentScene().catch(dataLoadFailed);
      // The ground texture too: built when the descent opened, it stopped the film for about a second.
      const body = descentProfile.body;
      void import('$lib/three/descent-ground')
        .then((g) => (g.hasGroundDetail(body) ? g.prepareGroundTexture(body) : undefined))
        .catch(dataLoadFailed);
    }
    if (earthCoast) void loadCoastScene().catch(dataLoadFailed);
  });
  function startDeploy(): boolean {
    if (!deployProfile || deployDone) return false;
    deploying = true;
    isPlaying = false;
    return true;
  }
  function endDeploy(endMetS: number | null = null) {
    deploying = false;
    deployDone = true;
    dispatchPhase({ type: 'launchComplete' });
    // After a docking the coast carries on from the docking's end, not from orbit insertion.
    if (earthCoast) coastMetDays = (endMetS ?? 0) / 86400;
    else cruiseFromLaunchEnd();
    isPlaying = true;
  }
  // The cruise carries on from the MET the launch ended at; left at liftoff it replayed the ascent.
  // It opens as a loaded mission does, framed close on Earth, then pulls out: the camera still held
  // the opening's wide frame, so Apollo 17's parking orbit played as the HUD over empty space.
  let launchHandoff = false;
  // The cruise skips its frames under an opaque act (cruise-cover.ts); an act that ends inside its
  // own frame hands off through this, so the cruise draws once more before the act unmounts.
  const actExit = createHandoff();
  function cruiseFromLaunchEnd() {
    simDay = Math.max(simDay, arcTimeline.dep_day + launchDurationS / 86400);
    flyUpdaters?.helio.resetCamera();
  }
  // A second docking in the middle of the coast (Soyuz T-15 from Mir to Salyut 7): the playing
  // coast stops on its day, the docking plays in its own scene, and the coast carries on.
  let coastDockProfile = $state<DockingProfile | null>(null);
  let coastDocking = $state(false);
  $effect(() => {
    const id = mission.id;
    coastDockProfile = null;
    void import('$lib/fly/docking-profile')
      .then((k) => k.loadCoastDockingProfile(id, fetch, base))
      .then((p) => {
        if (mission.id === id) coastDockProfile = p;
      })
      .catch(dataLoadFailed);
  });
  $effect(() => {
    void mission.id;
    if (flyAct !== 'coast') coastDocking = false;
  });
  const coastDockAtDays = $derived(
    earthCoast && coastDockProfile ? coastDockProfile.captureS / 86400 : null,
  );
  function startCoastDock() {
    coastDocking = true;
    isPlaying = false;
  }
  function endCoastDock() {
    coastDocking = false;
    isPlaying = true;
  }
  function edlSystemLabel(p: DescentProfile): string {
    const kinds = new Set<EDLPhaseKind>(p.phases.map((x) => x.kind));
    if (kinds.has('touch_and_go_contact')) return m.edl_touch_and_go();
    if (p.body === 'comet_67p') return m.edl_harpoon();
    if (p.body === 'jupiter') return m.edl_atmospheric_probe();
    if (p.body === 'titan') return m.edl_parachute_descent();
    if (kinds.has('skycrane')) return m.chip_label_skycrane();
    if (kinds.has('airbag_bounce')) return m.edl_airbags();
    if (kinds.has('aeroshell_descent')) return m.edl_aeroshell();
    if (kinds.has('parachute') && kinds.has('powered_retro')) return m.edl_parachute_retro();
    if (kinds.has('powered_retro')) return m.edl_powered_retro();
    // A capsule with lift steers its entry (ADR-088): a guided one solves a bank to a target
    // downrange (Apollo/Soyuz/Dragon); a lift-up one just caps peak-g. Only a truly lift-free
    // capsule (Mercury/Vostok/Voskhod) is ballistic.
    if ((p.liftToDragRatio ?? 0) > 0) {
      return p.targetDownrangeKm != null ? m.edl_lifting_guided() : m.edl_lifting();
    }
    return m.edl_ballistic();
  }
  let descentDossier = $derived(
    descentProfile
      ? {
          name: mission.name,
          // A /plan landing names the catalog lander it flies.
          agency: planLander(mission)?.name ?? mission.agency ?? mission.agency_full ?? '',
          body: descentProfile.body,
          siteId: descentProfile.siteId,
          // An estimated landing point (no source gives it) is not printed as if it were known.
          siteName: descentProfile.landingSiteEstimated
            ? '—'
            : `${descentProfile.landingSite.lat.toFixed(2)}°, ${descentProfile.landingSite.lon.toFixed(2)}°`,
          edlSystem: edlSystemLabel(descentProfile),
          // The descent profile is the source of truth for the entry state.
          entryVelocityKms: descentProfile.entryState.velocityMs / 1000,
        }
      : null,
  );
  // Touchdown → hand off to the destination body's SurfaceScene, closing the
  // flight circle (RFC-034 §9). Moon, Mars and Venus have surface routes; Titan,
  // Jupiter and the small bodies have none, so their touchdown rests on the landed frame.
  function handleTouchdown() {
    const b = descentProfile?.body;
    const sid = descentProfile?.siteId;
    const landed = landingDay(mission, arcTimeline, b);
    if ((b === 'moon' || b === 'mars' || b === 'venus') && sid) {
      void goto(localHref(`/${b}?site=${sid}&from=descent`));
    } else if (b !== 'earth' && landed < arcTimeline.arr_day - 1) {
      // A probe inside a film that runs on (Galileo's into Jupiter, Huygens onto Titan): the cruise
      // resumes past the landing, the way a lunar film resumes after its way home.
      wayHomeDone = true;
      // A probe released at the insertion (Galileo's) lands inside the arrival act's span: the
      // cruise resumes where the act ends, not back into it.
      simDay =
        arrivalFliesOn && arrivalSpan && landed < arrivalSpan.end
          ? arrivalSpan.end
          : landed + 0.001;
      camSnapUntil = performance.now() + 300;
      dispatchPhase({ type: 'returnComplete' });
      isPlaying = true;
    } else {
      // Earth re-entry has no surface-explore route — the reducer routes touchdown
      // by descentBody: earth → the recovery card; anything else stays put (the
      // goto above already left the route for a surface body).
      dispatchPhase({ type: 'touchdown' });
    }
  }
  // Recovery card shown after an Earth re-entry touchdown (RFC-034 §13).
  // showRecovery is derived from flyAct (see the flight-act block above).
  // US capsules splash down at sea; Soviet/Chinese capsules land on the steppe.
  const SPLASHDOWN_CAPSULES = new Set(['mercury', 'gemini', 'apollo-cm', 'dragon', 'starship']);
  // Honest-failure captions — the re-entry outcome is not always a success.
  const RECOVERY_CAPTIONS: Record<string, () => string> = {
    'soyuz-1': () => m.fly_recovery_caption_soyuz1(),
    'soyuz-11': () => m.fly_recovery_caption_soyuz11(),
    'starship-flight-5': () => m.fly_recovery_caption_starship_flight5(),
  };
  let recoveryOutcome = $derived.by(() => {
    const ok = descentSummaryFly?.touchdownSuccess ?? true;
    // The sample capsules and Chang'e came down on land (Kazakhstan, Siberia, Woomera, Utah, Inner
    // Mongolia); Orion in the Pacific.
    const splash =
      splashdownActive && hasReturnLeg(mission.id)
        ? returnLegSplashes(mission.id)
        : earthCoast
          ? SPLASHDOWN_CAPSULES.has(earthCoast.capsuleId)
          : true;
    if (!ok) return { eyebrow: m.hud_impact(), fail: true };
    return { eyebrow: splash ? m.hud_recovery_splash() : m.hud_recovery_land(), fail: false };
  });
  /** Opening CTA for a mission with a return leg and no landing: straight to the capsule's
   *  Earth entry. */
  function startReturnLegFromOpening() {
    if (!returnLegProfile) return;
    descentProfile = returnLegProfile;
    splashdownActive = true;
    startDescent();
  }
  /** Opening CTA (landing missions only): jump straight to the EDL act, past the
   *  launch + cruise — the descent counterpart of startLaunch. */
  function startDescent() {
    if (!descentProfile && !wingedProfile) return;
    dispatchPhase({ type: 'startDescent' });
    descentT = 0;
  }
  // ?descent=1 deep-link → jump straight to the EDL act once the profile loads
  // (mirrors ?launch=1). Deterministic entry for browser/e2e checks + a direct
  // "watch the landing" link.
  // ?winged=1 is the same jump for a runway landing (W12).
  const wantDescentDeep =
    launchDeepParams?.get('descent') === '1' || launchDeepParams?.get('winged') === '1';
  const wantWayHomeDeep = launchDeepParams?.get('wayhome') === '1';
  // ?deploy=1 (with ?launch=1): straight to the Shuttle deploy (or the docking, ?dock=1) once its
  // profile loads.
  const wantDeployDeep =
    launchDeepParams?.get('deploy') === '1' || launchDeepParams?.get('dock') === '1';
  $effect(() => {
    if (wantDeployDeep && deployProfile != null && showLaunch && !deploying && !deployDone) {
      startDeploy();
    }
  });
  $effect(() => {
    if (wantWayHomeDeep && returnProfile != null && showDescent && !wayHome && !wayHomeDone) {
      wayHome = true;
    }
  });
  // ?descent=1&leg=return: a sample return's capsule fall home, not its arrival.
  const wantReturnLegDeep = launchDeepParams?.get('leg') === 'return';
  $effect(() => {
    if (wantReturnLegDeep && returnLegProfile != null && !splashdownActive && !descentAutoStarted) {
      descentProfile = returnLegProfile;
      splashdownActive = true;
    }
  });
  let descentAutoStarted = false;
  $effect(() => {
    if (
      wantDescentDeep &&
      !descentAutoStarted &&
      (descentProfile != null || wingedProfile != null) &&
      (!wantReturnLegDeep || splashdownActive) &&
      (deepMissionId == null || mission.id === deepMissionId)
    ) {
      descentAutoStarted = true;
      dispatchPhase({ type: 'startDescent' });
      descentT = 0;
    }
  });
  // The play bar is banded (ascent … descent) once the launch profile is in; a viewer's film has
  // it from the opening, the descent link fetches it alongside (same preparation, no launch act),
  // so the bar runs through the descent's band instead of standing at 0.
  $effect(() => {
    if (!wantDescentDeep || !requestedFlightLoaded || !launchAvailable || launchProfile) return;
    const launcher = resolveLauncher(mission.fleet_refs, mission.vehicle);
    if (!launcher) return;
    const id = mission.id;
    void untrack(() => prepareLaunch(launcher))
      .then((prep) => {
        if (!prep || mission.id !== id || launchProfile) return;
        launchInstant = prep.instant;
        launchSiteName = prep.siteName;
        launchPadSpec = prep.padSpec;
        launchSepDelayS = prep.sepDelayS;
        launchProfile = prep.profile;
      })
      // A failed fetch leaves the bar unbanded, as before; the descent itself does not need it.
      .catch(() => {});
  });

  // ─── Rendering debug bridge (#334) ───────────────────────────────
  // Exposed so <RenderingDebugRegistrar> in the template can register
  // the live renderer + quality with the DebugPanel context. Filled
  // from inside onMount after the helio scene builds the renderer;
  // null before then (registrar guarded by `{#if}` in the template).
  let liveRenderer: THREE.WebGLRenderer | null = $state(null);
  let liveQuality: QualityConfig | null = $state(null);
  let liveQualitySource: QualitySource = $state('fallback');
  let liveBloomPass: UnrealBloomPass | null = $state(null);
  let liveBokehPass: BokehPass | null = $state(null);
  let liveFilmPass: FilmPass | null = $state(null);
  let liveVignettePass: ShaderPass | null = $state(null);
  let liveSkydomeMesh: THREE.Object3D | null = $state(null);
  let liveSunLensFlareGroup: THREE.Object3D | null = $state(null);
  let liveFrameMonitor: FrameMonitorHandle | null = $state(null);

  // ─── HUD-collapse toggle (mobile) ────────────────────────────────
  // Phase 25 (#342) — "throne of glory" default. On touch devices the
  // cinematic moment lands chrome-free: hud-stack, capcom-panel,
  // fly-toggle-rows (gold + right clusters), and fly-bottom-strips
  // all collapse under one toggle so the YouTube/Wired-grade animation
  // breathes. Tap the floating ◐ top-left to expand. Desktop / mouse
  // devices default to chrome-visible as before (no behavioural change).
  let hudHidden = $state(false);
  // The bar's height changes with the input (touch: one speed chip; a narrow window with a mouse:
  // all of them inline), so overlays that sit above it (the launch readouts) read its real top.
  let scrubberEl: HTMLDivElement | undefined = $state();
  $effect(() => {
    const el = scrubberEl;
    if (!el) return;
    const root = document.documentElement;
    const set = () => {
      const r = el.getBoundingClientRect();
      if (r.height > 0) root.style.setProperty('--fly-bar-clear', `${innerHeight - r.top}px`);
    };
    const ro = new ResizeObserver(set);
    ro.observe(el);
    addEventListener('resize', set);
    set();
    return () => {
      ro.disconnect();
      removeEventListener('resize', set);
      root.style.removeProperty('--fly-bar-clear');
    };
  });
  function toggleHud() {
    hudHidden = !hudHidden;
  }
  // Default-collapse on touch devices (viewport.isTouch = coarse pointer / no
  // hover, so touch-laptops + iPad-with-trackpad keep the desktop default). The
  // store is seeded at module load, so this is valid here at script-init.
  if (viewport.isTouch) {
    hudHidden = true;
  }

  // Settings panel — wave 2/3 punch #3. Gear button top-right opens a
  // The user-facing settings modal (button + radio panel) moved to
  // $lib/components/QualitySettingsModal.svelte in #339 so /explore,
  // /iss, /tiangong can share the same UI. We still hold the active
  // tier here because the perf-toast (below) shows the "drop to <tier>"
  // suggestion which needs the resolved tier label.
  let activeQualityTier = $state<QualityTier>('medium');

  // Runtime adaptive — wave 2/3 punch #4. The frame monitor reports a
  // sustained-over-budget rolling average; when it fires, we surface a
  // non-blocking toast suggesting the next-lower tier rather than
  // silently demoting mid-cinematic. User decides whether to flip.
  let perfToastVisible = $state(false);
  let perfToastAvgMs = $state(0);
  let perfToastSuggestedTier = $state<QualityTier | null>(null);
  function applyPerfSuggestion() {
    if (!perfToastSuggestedTier) return;
    writeUserChoice(perfToastSuggestedTier);
    if (typeof window !== 'undefined') window.location.reload();
  }
  function dismissPerfToast() {
    perfToastVisible = false;
  }

  // ─── Arc geometries — recomputed per loaded mission ──────────────
  // Each mission gets its own outbound arc anchored to *its* actual
  // launch window (Earth/Mars phases at the mission's departure date).
  // Free-return scenarios additionally render a long-CCW return arc;
  // historical Mars-bound missions land there and don't return, so
  // their retPts is empty (no return arc rendered).
  //
  // The arc + Moon-mode heliocentric math lives in $lib/fly-moon-arc
  // (W9 wave 1 / #279) — pure functions, unit-tested. This component
  // owns only the reactive state + Three.js side effects.

  // Initial timeline + arc come from the default ORRERY DEMO scenario
  // (which is a free-return). Mutated by applyMissionAsLoaded /
  // applyScenarioAsLoaded as the user navigates.
  // The initial-arc computation deliberately reads the static-imported
  // scenario values rather than the reactive `arcTimeline` state to
  // avoid Svelte's "state referenced in its own scope" warning.
  const INITIAL_TIMELINE: MissionTimeline = {
    dep_day: defaultScenarioBase.dep_day,
    flyby_day: defaultScenarioBase.flyby_day,
    arr_day: defaultScenarioBase.arr_day,
  };
  const INITIAL_ARCS = buildArcs(INITIAL_TIMELINE, true);
  let arcTimeline: MissionTimeline = $state({ ...INITIAL_TIMELINE });
  // The act starts where the craft crosses the destination's sphere of influence; its periapsis is
  // the cruise's arrival day (RFC-044 step 6).
  // A film's arrival acts in order (Dawn has two) and the one the clock is at: the latest to start
  // by now. A scrub into a band sets the clock to that act's start, so the act follows.
  const arrivalActs = $derived(
    mission.arrival ? [mission.arrival, ...(mission.laterArrivals ?? [])] : [],
  );
  const actSpans = $derived(arrivalActs.map((a) => arrivalActDays(a, arcTimeline.arr_day)));
  const actIndex = $derived(
    Math.max(
      0,
      actSpans.findLastIndex((s) => s.start <= simDay + 1e-9),
    ),
  );
  const activeArrival = $derived(arrivalActs[actIndex]);
  // The film's last act stops at the body (not a flyby act): the HUD and the CAPCOM wall name the
  // flight by it, not by its destination alone.
  const flightArrives = $derived(
    arrivalActs.length > 0 && arrivalActs[arrivalActs.length - 1].input.kind !== 'flyby',
  );
  // Juno, Cassini, Galileo: the planet-centred tour after the act (RFC-044 step 6g), loaded with
  // the film.
  let tourView = $state.raw<import('$lib/three/fly-tour-view').TourView | null>(null);
  // One load per mission, shared with the cruise warm-up, which links the tour's shaders while the
  // opening card is up (RFC-042).
  const tourLoads = new Map<string, Promise<import('$lib/three/fly-tour-view').TourView | null>>();
  function loadTour(id: string | undefined, body: ArrivalPlanet | undefined) {
    const tour = catalogTour(id);
    if (!id || !tour || !body) return Promise.resolve(null);
    let load = tourLoads.get(id);
    if (!load) {
      load = Promise.all([
        import('$lib/three/fly-tour-view'),
        fetch(`${base}/data/${tour.path}`).then((r) => {
          if (!r.ok) throw new Error(`${tour.path}: ${r.status}`);
          return r.json();
        }),
      ])
        .then(([mod, data]) =>
          mod.createTourView({
            data,
            radiusKm: EQUATORIAL_RADIUS_KM[body],
            textureUrl: `${base}/textures/2k_${bodyTextureName(body)}.jpg`,
            rings: tour.rings,
          }),
        )
        .catch((e) => {
          dataLoadFailed(e);
          return null;
        });
      tourLoads.set(id, load);
    }
    return load;
  }
  $effect(() => {
    const id = mission.id;
    tourView = null;
    void loadTour(id, mission.arrival?.body).then((v) => {
      if (mission.id === id) tourView = v;
    });
  });
  // Dawn's acts fly their positions as flown (decision 18), fetched with the act.
  const arrivalSpecReady = (spec: ArrivalSpec): Promise<ArrivalSpec> =>
    spec.spiral && !spec.spiral.data
      ? import('$lib/fly/spiral-path').then((sp) => sp.withSpiralData(spec, fetch, base))
      : Promise.resolve(spec);
  const arrivalSpan = $derived(actSpans[actIndex] ?? null);
  const arrivalStartDay = $derived(arrivalSpan?.start ?? null);
  // A catalog film that flies on after its first orbit (Juno, Cassini): the act sits mid-film
  // (decision 16) and the cruise resumes where it ends.
  const arrivalFliesOn = $derived(
    arrivalSpan != null && activeArrival?.catalog != null && arrivalSpan.end < arcTimeline.arr_day,
  );
  let arrivalU = $state(0);
  // Any way the cruise clock reaches the crossing (playing, a wall pip's jump, a scrub) hands the
  // flight to the arrival act, from its start; past the act's end the film flies on.
  $effect(() => {
    if (flyAct !== 'cruise' || !arrivalSpan || simDay < arrivalSpan.start) return;
    if (arrivalFliesOn && simDay >= arrivalSpan.end) return;
    const start = arrivalSpan.start;
    untrack(() => {
      simDay = start;
      arrivalU = 0;
      dispatchPhase({ type: 'startArrival' });
    });
  });
  let isFreeReturn = $state(true);
  let activeDestination = $state<DestinationId>('mars');
  // Follow-up: secondary-flyby destinationMesh swap. Some missions
  // (NH past Pluto → Arrokoth) fly past a body that ISN'T one of the
  // 8 always-rendered context planets AND ISN'T the mission's primary
  // destination — so neither the context system nor the
  // destinationMesh holds geometry for it. Track which body we've
  // currently swapped the destinationMesh to so we can swap back when
  // the flyby window closes. Null = mesh matches activeDestination.
  let currentDestMeshId: DestinationId = 'mars';
  let isMoonMission = $state(false);

  /** Human-readable orbit/trajectory regime for the identity HUD (`trajectoryType`). */
  const TRAJECTORY_TYPE_LABEL: Record<TrajectoryType, () => string> = {
    suborbital: m.fly_traj_type_suborbital,
    'earth-orbit': m.fly_traj_type_earth_orbit,
    'l2-transfer': m.fly_traj_type_l2_transfer,
    'l1-transfer': m.fly_traj_type_l1_transfer,
    'cislunar-free-return': m.fly_traj_type_cislunar_free_return,
    cislunar: m.fly_traj_type_cislunar,
    'helio-flyby': m.fly_traj_type_helio_flyby,
    'helio-free-return': m.fly_traj_type_helio_free_return,
    'helio-hohmann': m.fly_traj_type_helio_hohmann,
    'helio-transfer': m.fly_traj_type_helio_transfer,
    'helio-orbit': m.fly_traj_type_helio_orbit,
  };
  let trajectoryTypeLabel = $derived(
    TRAJECTORY_TYPE_LABEL[
      trajectoryType({
        earthCoast,
        dest: mission.dest,
        isMoonMission,
        isFreeReturn,
        activeDestination,
        arrives: flightArrives,
        loops: mission.loopFamily?.loops,
      })
    ](),
  );
  /** A loop transfer's family under the trajectory type (RFC-045): "1 loop · lower orbit". */
  let loopFamilyLabel = $derived(mission.loopFamily ? familyLabel(mission.loopFamily) : null);
  let outPts: Vec2[] = $state(INITIAL_ARCS.out);
  let retPts: Vec2[] = $state(INITIAL_ARCS.ret);

  // Earth-Moon scene constants for Moon-mode rendering. The Moon
  // orbits Earth at ~384,000 km (0.0026 AU). At the heliocentric
  // SCALE_3D = 80, that's 0.21 scene units — too small to see
  // alongside Earth's 2.6-unit mesh. So Moon-mode uses a separate,
  // exaggerated Earth-Moon scale where Earth sits at the origin and
  // the Moon at MOON_VISUAL_DISTANCE units away. Educational
  // compromise: distances aren't to-scale, but the spacecraft path
  // and timing relative to the Moon's orbital motion are accurate.
  // Constants live in $lib/fly-physics-constants (v0.2.0 / ADR-030).

  // ─── State ───────────────────────────────────────────────────────
  let view: '3d' | '2d' = $state('3d');
  // Per-panel visibility toggles — let the user dismiss any of the
  // surrounding HUD elements to see more of the scene. All default ON.
  // Split into two clusters in the markup:
  //  - Right cluster (always visible, blue theme): HUD, CAP, 2D.
  //  - Left cluster (lens-gated, gold theme): FD, LYR, CON. These
  //    three only have an effect when the Science Lens is on, so the
  //    cluster also only appears when the lens is on — keeps the chrome
  //    minimal for casual users.
  let showHud = $state(true);
  let showCapcom = $state(true);
  /** Wall-clock ms timestamp until which the sim holds at MET 0 after a
   *  mission load. Lets the camera lerp from its previous framing to the
   *  prelaunch composition before the clock starts. 0 = no hold. */
  let launchDwellUntil = 0;
  let showFlightDirector = $state(true);
  let showLayersPanel = $state(true);
  let showConicPanel = $state(true);
  let lensOnState = $state(isScienceLensOn());
  let conicsLayerOnState = $state(isLayerOn('conics'));

  // Mobile: which HUD panel the bottom tab accordion currently shows
  // (null = none, the 3D scene is the hero). Ties into hudHidden so the
  // existing touch scene-hero default cooperates — opening a tab reveals
  // its panel, closing returns to the clean canvas.
  let mobilePanel: 'mission' | 'events' | 'phase' | null = $state(null);
  function setMobilePanel(p: 'mission' | 'events' | 'phase') {
    mobilePanel = mobilePanel === p ? null : p;
    hudHidden = mobilePanel === null;
  }
  // A narrow mouse window takes the same scene-hero collapse as touch (the tab accordion
  // is its only HUD); widening it hands the desktop HUD back, since no desktop control
  // can un-collapse it.
  $effect(() => {
    if (viewport.isTouch || viewport.isNarrow) {
      if (mobilePanel === null) hudHidden = true;
    } else {
      hudHidden = false;
    }
  });
  $effect(() => {
    // svelte-check flow-analysis misses the template reads at the
    // `{#if lensOnState}` / CON-button gate sites; nudge it with
    // explicit reads.
    void lensOnState;
    void conicsLayerOnState;
    const stopLens = onScienceLensChange((on) => {
      lensOnState = on;
    });
    const stopConics = onLayerChange('conics', (on) => {
      conicsLayerOnState = on;
    });
    return () => {
      stopLens?.();
      stopConics?.();
    };
  });
  // Cislunar view mode (ADR-058). Derived from mission destination —
  // Moon missions render in the Earth-centred cislunar scene, all
  // others render heliocentrically. The user-facing Cislunar/Solar
  // toggle was dropped during smoke testing: at solar zoom the
  // cislunar trip is sub-pixel, so a "Solar" view of a Moon mission
  // was either misleading or a fuzzy duplicate of the cislunar view.
  const viewMode = $derived<'heliocentric' | 'cislunar'>(
    isMoonMission ? 'cislunar' : 'heliocentric',
  );
  let cislunarTrajectory: CislunarTrajectory | null = $state(null);
  let container: HTMLDivElement | undefined = $state();
  let canvas2d: HTMLCanvasElement | undefined = $state();
  let simDay = $state(INITIAL_TIMELINE.dep_day);

  // GH #107 — cislunar phase markers. PhaseMarker descriptors (event
  // + ECI km position + science ref) are derived from the trajectory
  // and mission events; the per-frame render path projects each one
  // to screen pixels via the projection helpers and writes the result
  // here. $state.raw because we re-assign the whole array each frame
  // (deep reactivity would over-trigger).
  // PhaseMarkerRenderState imported from $lib/fly/fly-frame-projections (WS-B/B4).
  let phaseMarkers: PhaseMarker[] = $derived.by(() =>
    isMoonMission ? phaseMarkerKmPositions(mission.flight?.events, cislunarTrajectory) : [],
  );
  // GH #107 Step 6e — Mars + outer-system phase markers (heliocentric).
  // interplanetaryTrajectory is built in the mission loader; markers
  // derive from flight.events + the heliocentric trajectory, mirroring
  // the cislunar pipeline.
  let interplanetaryTrajectory: InterplanetaryTrajectory | null = $state(null);
  let interplanetaryPhaseMarkers: InterplanetaryPhaseMarker[] = $derived.by(() => {
    if (isMoonMission) return [];
    const events = mission.flight?.events;
    if (!events || events.length === 0) return [];
    // Spline path: when /fly has built outPts from the labeled
    // trajectory.json waypoints, every milestone sits at a specific
    // index along that spline (t = met_days / transit_days). Lerping
    // outPts gives the diamond the EXACT position the spacecraft will
    // pass through, so diamond + ship + planet mesh coincide at the
    // flyby moment. Falls back to the raw interplanetary trajectory
    // for missions without an outPts spline (Hohmann-only).
    const totalDays = arcTimeline.arr_day - arcTimeline.dep_day;
    if (outPts.length >= 2 && totalDays > 0) {
      const out: InterplanetaryPhaseMarker[] = [];
      for (const e of events) {
        if (typeof e.met_days !== 'number') continue;
        const tRaw = e.met_days / totalDays;
        const t = Math.max(0, Math.min(1, tRaw));
        const last = outPts.length - 1;
        const f = t * last;
        const i = Math.min(last - 1, Math.max(0, Math.floor(f)));
        const frac = f - i;
        const a = outPts[i];
        const b = outPts[i + 1];
        const ay = a.y ?? 0;
        const by = b.y ?? 0;
        out.push({
          event: e,
          posAu: {
            x: a.x + (b.x - a.x) * frac,
            y: ay + (by - ay) * frac,
            z: a.z + (b.z - a.z) * frac,
          },
          scienceRef: null,
        });
      }
      return out;
    }
    return phaseMarkerAuPositions(events, interplanetaryTrajectory);
  });
  /** True when the mission should render phase markers — Moon path
   *  (cislunar) OR Mars/outer-system path (interplanetary). The two
   *  branches are mutually exclusive: a mission is one or the other. */
  const hasPhaseMarkers = $derived(
    phaseMarkers.length > 0 || interplanetaryPhaseMarkers.length > 0,
  );
  let phaseMarkerScreens: PhaseMarkerRenderState[] = $state.raw([]);

  /** FlightDirectorBanner stages — each stage spans an arcProgress range
   *  (startArc → endArc) and renders as a boundary tick on the
   *  trajectory at startArc + a labelled chip at the stage midpoint.
   *  Stage transitions read as "this is where <next-stage> starts /
   *  <prev-stage> ended". `arcThreshold` is the FD reveal threshold,
   *  mirrored from FlightDirectorBanner.svelte — keep the two in sync.
   *  INJECTION's start tick is suppressed because it coincides with the
   *  LAUNCH anchor ring at arc 0; the ARRIVAL anchor ring covers
   *  arc 1.0 the same way. */
  // FdStage imported from $lib/fly/fly-frame-projections (WS-B/B4). FD_STAGES stays
  // here — its labels call the component's i18n m.* messages.
  const FD_STAGES: FdStage[] = [
    // Outbound leg — INJECTION sits at LAUNCH (no diamond, the LAUNCH
    // ring is its visual anchor); SEPARATION / CRUISE / APPROACH /
    // ARRIVAL diamonds sit at each stage's START so the diamond
    // appears at the exact point on the arc where the FD banner
    // switches to that phase.
    //
    // CAPCOM cadence (polish-wave-2): the early sequence used to be
    // INJECTION (0-3%) → straight to CRUISE. User feedback: "Launch
    // stays for a while, real flight has separation of spaceship
    // from rocket then some sort of acceleration." Split the early
    // window into 3 beats:
    //   INJECTION (0 - 0.5%): liftoff + trans-X burn
    //   SEPARATION (0.5% - 2.5%): spacecraft separates from upper
    //     stage, deploys solar panels + antennas, first TCM checkout
    //   CRUISE (2.5% - 80%): long coast
    // At sim speed 30 d/s on a Cassini-class 7-year cruise this gives
    // ~12 days of INJECTION (~0.4 s wall-clock) → ~50 days of
    // SEPARATION (~1.7 s wall-clock) → long cruise. Brief but
    // perceptible CAPCOM beats instead of one slow LAUNCH label.
    {
      id: 'injection',
      leg: 'out',
      tickArc: 0.0,
      arcThreshold: 0.0,
      label: () => m.fly_fd_marker_injection(),
    },
    {
      id: 'separation',
      leg: 'out',
      tickArc: 0.005,
      arcThreshold: 0.005,
      label: () => m.fly_fd_marker_separation(),
    },
    {
      id: 'cruise',
      leg: 'out',
      tickArc: 0.025,
      arcThreshold: 0.025,
      label: () => m.fly_fd_marker_cruise(),
    },
    {
      id: 'approach',
      leg: 'out',
      tickArc: 0.8,
      arcThreshold: 0.8,
      label: () => m.fly_fd_marker_approach(),
    },
    {
      id: 'arrival',
      leg: 'out',
      tickArc: 0.95,
      arcThreshold: 0.95,
      label: () => m.fly_fd_marker_arrival(),
    },
    // Return leg — only render on round-trip missions (retPts.length
    // > 0). The cadence mirrors the outbound: CRUISE just past Mars
    // depart, APPROACH closing on Earth, ARRIVAL at the Earth-return
    // ring. Reuses the same i18n keys because the semantic beat is
    // identical.
    {
      id: 'cruise-return',
      leg: 'return',
      tickArc: 0.03,
      arcThreshold: 0.03,
      label: () => m.fly_fd_marker_cruise(),
    },
    {
      id: 'approach-earth',
      leg: 'return',
      tickArc: 0.8,
      arcThreshold: 0.8,
      label: () => m.fly_fd_marker_approach(),
    },
    {
      id: 'arrival-earth',
      leg: 'return',
      tickArc: 0.95,
      arcThreshold: 0.95,
      label: () => m.fly_fd_marker_arrival(),
    },
  ];
  // FdPhaseMarkerRender imported from $lib/fly/fly-frame-projections (WS-B/B4).
  let fdPhaseMarkerScreens = $state.raw<FdPhaseMarkerRender[]>([]);

  /** Milestone overlay (#306-companion) — labeled `flight.events[]`
   *  entries surface as accent blue chips on the trajectory. Distinct from
   *  the gold FD stage markers above: FD stages are the 7-stage
   *  cinematic cadence (INJECTION → CRUISE → APPROACH → ARRIVAL × 2
   *  legs) shared by every mission, milestones are the per-mission
   *  historical narrative beats backfilled from /explore's labeled
   *  trajectory waypoints (Cassini's "Venus #1 — gravity assist",
   *  Voyager 2's "Neptune closest approach", etc.). */
  // MilestoneRender imported from $lib/fly/fly-frame-projections (WS-B/B4).
  let milestoneScreens = $state.raw<MilestoneRender[]>([]);

  // defaultEventLabel: extracted to $lib/fly-event-labels (W9 / #279).
  let simSpeed = $state(7); // days/sec
  // Mobile: collapse the speed pills into a single tap-to-reveal slot so the
  // scrubber track can reclaim the freed horizontal space (matches /explore).
  let speedPopoverOpen = $state(false);
  // DEV-only live-camera mirror for the FlybyDebugViewer 2D plot — the
  // real scene camera (camera.position + flyCam.camTarget) is closure-local in
  // the animate loop, so we mirror it into $state each frame (DEV builds
  // only) so the debug plot can draw the camera MOVING with the flight
  // instead of frozen at the iconic-shot position.
  let debugCamWorld = $state<{ x: number; y: number; z: number } | null>(null);
  let debugCamTargetWorld = $state<{ x: number; y: number; z: number } | null>(null);
  // Active montage shot kind, surfaced to the FLY debug panel (#371).
  let debugMontageShot = $state<ShotKind | null>(null);
  // ADR-025: reduced-motion users start paused. They can press play
  // to step forward manually. We also subscribe to changes so an
  // OS-level toggle mid-session pauses the sim live (post-v1.0
  // audit — /explore + /moon already did this; /fly was init-only).
  let isPlaying = $state(!prefersReducedMotion());
  /** The shader-link meter, on a debug page only (RFC-042 step 0). */
  let shaderLinks = $state<ShaderLinkMeter | null>(null);
  // /fly funnel: which loaded mission we've already counted as "arrived",
  // so mission-complete fires once per load. Abandonment = a mission-load
  // with no matching mission-complete. Reset in applyMissionAsLoaded.
  let completedForId: string | null = $state(null);
  // GH #107 — phase marker reveal animation gates on this; pulled
  // out as $state so the marker per-frame projection can pass it in.
  let reducedMotion = $state(prefersReducedMotion());
  const stopReducedMotionWatch = onReducedMotionChange((reduced) => {
    reducedMotion = reduced;
    if (reduced && isPlaying) isPlaying = false;
  });
  let cleanup: (() => void) | undefined;

  // ─── Three.js handles hoisted out of onMount ───────────────────────
  // The outbound + return arcs need to react to outPts/retPts state
  // changes triggered by mission loading. Holding the Mesh refs at
  // component scope lets a $effect rebuild their TubeGeometry without
  // tearing down the whole scene.
  //
  // v0.1.9: switched from THREE.Line (1px on most platforms; barely
  // visible) to THREE.Mesh with TubeGeometry — gives a thick glowing
  // path that reads clearly across viewports. drawRange-based "trim
  // future part" semantics dropped: the full mission path now stays
  // visible so users can see start + end + curve at all times.
  let outLine: THREE.Mesh | undefined;
  /** Tube rebuilds since mount, for the test hook (ADR-056). */
  let tubeBuilds = 0;
  let retLine: THREE.Mesh | undefined;
  // v0.6.3 #228 rewrite: each arc is ONE tube with a custom shader
  // that paints bright/dim per fragment based on uProgress. See the
  // long comment block in onMount where the tube is built — the
  // previous four-tube + drawRange + vertex-mutation approach had a
  // root-cause arc-length-vs-uniform-t mismatch with TubeGeometry.
  // rebuildTubeGeometry + apsidesRecompute + resetCamera all migrated
  // to flyUpdaters.helio.* (W9 wave B).
  // Departure + arrival markers — per-mission fixed rings at Earth's
  // position on dep_day and Mars's (or destination's) position on
  // arr_day. Updated whenever a new mission loads so each mission has
  // a visibly distinct anchor pair, not just a different arc curve.
  let depMarker: THREE.Mesh | undefined;
  let arrMarker: THREE.Mesh | undefined;
  let depLabelSprite: THREE.Sprite | undefined;
  let arrLabelSprite: THREE.Sprite | undefined;
  // Round-trip return anchor — third torus + label at retPts[last]
  // (Earth on return-arrival day). Visible only when the loaded
  // mission has a non-empty retPts geometry (round-trip / sample
  // return / free-return). Distinct accent blue chrome so it doesn't read
  // as a duplicate of the blue LAUNCH ring at Earth-on-dep.
  let retMarker: THREE.Mesh | undefined;
  let retLabelSprite: THREE.Sprite | undefined;
  // Moon's orbit-ring around Earth — visible only during cislunar
  // missions. Hoisted so the marker $effect can re-position it onto
  // Earth and toggle visibility per-mode.
  let moonOrbitRing: THREE.Mesh | undefined;
  // Cislunar scene refs (ADR-058). Populated inside onMount; used by
  // applyMissionAsLoaded to rebuild lines on Moon-mission load, and
  // by the render loop to update spacecraft + Moon position each
  // frame. cislunarSceneRef / cislunarCameraRef will be used by the
  // Stage 1 picture-in-picture inset; kept un-exported for now.
  let cislunarMoonMeshRef: THREE.Mesh | undefined;
  let cislunarMoonFrameGroupRef: THREE.Group | undefined;
  // applyDestinationVisualsRef + the 4 cislunar update refs all
  // migrated onto flyUpdaters.helio / flyUpdaters.cislunar (W9 wave B).
  // Refresh-callback for the LAUNCH / ARRIVAL sprite textures. Assigned
  // in onMount; called from a $effect whenever the mission or its
  // dates change so each mission shows its actual launch/arrival
  // labels — e.g. "LAUNCH · 2011-11-26" and "MARS · 2012-08-06".
  // refreshLabelSprites migrated to flyUpdaters.helio.refreshLabelSprites (W9 wave B).
  /** Aggregate per-frame + per-mission updater handle for both
   *  scenes (W9 wave B / #279). Typed contract lives in
   *  $lib/three/fly-updaters. Populated at the end of onMount once
   *  all the local closures have captured their builder + state
   *  refs. Coexists with the 9 freestanding refs above during the
   *  staged migration; future commits will retire the freestanding
   *  refs as their call sites move onto flyUpdaters.helio / .cislunar. */
  let flyUpdaters: FlyUpdaters | undefined;
  // SCALE_3D, GRAVITY_ASSIST_CAVEAT_DESTINATIONS, DESTINATION_LABEL_COLORS,
  // and cameraDistanceFor live in $lib/fly-scene-constants (W9 / #279).

  let showPlanOuterTrajectoryCaveat = $derived(
    !isMoonMission &&
      mission.name.startsWith('EARTH →') &&
      GRAVITY_ASSIST_CAVEAT_DESTINATIONS.includes(activeDestination),
  );

  // Update the Three.js Tube geometry whenever the arc-point arrays
  // change. The Mesh refs are created in onMount, so this effect is
  // a no-op on first run (outLine/retLine still undefined). Once
  // mounted, every mission load rebuilds the tube along the new
  // CatmullRom curve.
  $effect(() => {
    // Read reactive state FIRST so Svelte 5 registers outPts + retPts
    // as deps even on the bail-out path (refs not yet defined). Without
    // these locals the $effect would never re-run on mission load — its
    // initial run hits the early-return before reading either array,
    // so no deps get tracked, and subsequent retPts mutations are
    // ignored. That left the previous mission's return tube visible
    // (e.g. ORRERY DEMO's purple loop persisting after Curiosity loads).
    const outArc = outPts;
    const retArc = retPts;
    if (!outLine || !retLine || !flyUpdaters) return;
    // Moon-mode tubes get a thinner radius — the cislunar arc spans
    // ~32 scene units (Earth-Moon at exaggerated 0.4 AU, vs ~40 for an
    // Earth→Mars Hohmann), and the camera sits closer (≈100u vs
    // ≈200u). 0.25u keeps the arc legible while restoring the
    // proportional sense of distance between Earth and the Moon —
    // the 0.6u heliocentric radius read as a fat sausage. Same scale
    // factor re-applies to dep / arr markers + label sprites below.
    const outRadius = isMoonMission ? 0.25 : 0.35;
    const retRadius = isMoonMission ? 0.2 : 0.3;
    outLine.geometry.dispose();
    outLine.geometry = flyUpdaters.helio.rebuildTubeGeometry(outArc, outRadius);
    retLine.geometry.dispose();
    retLine.geometry = flyUpdaters.helio.rebuildTubeGeometry(retArc, retRadius);
    tubeBuilds += 1;
    retLine.visible = retArc.length >= 2;
  });

  // The apsides apart from the tubes: on a Moon mission they are found about the Earth on the
  // film's day, so this reruns every frame the clock moves. In the effect above it rebuilt both
  // tubes each such frame too (Apollo 11, ~30 rebuilds of 601 points a second).
  $effect(() => {
    void outPts;
    flyUpdaters?.helio.apsidesRecompute();
  });

  // Position the per-mission DEPARTURE + ARRIVAL anchor rings + their
  // labels whenever arcTimeline or activeDestination changes. The
  // rings + sprites are created in onMount; this effect is a no-op
  // until they exist. Sprites float ~6u above the marker rings so
  // they don't z-fight with the ring geometry.
  $effect(() => {
    // Read state FIRST so Svelte 5 tracks outPts + isMoonMission +
    // retPts as deps even on the bail-out path (refs not yet defined).
    // Same tracking-bug shape as the arc-rebuild $effect: the initial
    // run early-returns before reading them, so subsequent mission
    // loads never re-run this effect and the markers stay invisible.
    const arc = outPts;
    const moonMode = isMoonMission;
    const retArcLen = retPts.length;
    void retArcLen;
    if (!depMarker || !arrMarker || !depLabelSprite || !arrLabelSprite) return;
    if (arc.length === 0) return;
    // Moon mode uses much smaller marker rings that hug the Earth and
    // Moon meshes (Earth = 2.6u, Moon = 2.0u): a 3u-radius torus sits
    // visibly around each planet without dwarfing the arc between
    // them. The label sprites + Y-offset shrink in parallel so the
    // text doesn't tower over a planet that's barely 3u wide.
    const markerRadius = moonMode ? 3 : 12;
    const markerTube = moonMode ? 0.08 : 0.25;
    const labelW = moonMode ? 14 : 34;
    const labelH = moonMode ? 4 : 10;
    const labelY = moonMode ? 3.5 : 6;
    // Swap geometry on mode change. Cheap: only fires when isMoonMission
    // flips because the new radius differs from the existing one.
    const depGeom = depMarker.geometry as THREE.TorusGeometry;
    const currentRadius = depGeom?.parameters?.radius;
    if (currentRadius !== markerRadius) {
      depMarker.geometry.dispose();
      arrMarker.geometry.dispose();
      depMarker.geometry = new THREE.TorusGeometry(markerRadius, markerTube, 12, 64);
      arrMarker.geometry = new THREE.TorusGeometry(markerRadius, markerTube, 12, 64);
      depLabelSprite.scale.set(labelW, labelH, 1);
      arrLabelSprite.scale.set(labelW, labelH, 1);
    }
    // Anchor markers to outPts itself — the arc IS the geometry, so
    // dep/arr markers must sit at outPts[0] and outPts[N-1] which now
    // coincide with the live planet positions at dep_day / arr_day
    // (transferEllipse pins both endpoints).
    const first = arc[0];
    const last = arc[arc.length - 1];
    const depX = first.x * SCALE_3D;
    const depZ = first.z * SCALE_3D;
    const arrX = last.x * SCALE_3D;
    const arrZ = last.z * SCALE_3D;
    depMarker.position.set(depX, 0, depZ);
    arrMarker.position.set(arrX, 0, arrZ);
    depLabelSprite.position.set(depX, labelY, depZ);
    arrLabelSprite.position.set(arrX, labelY, arrZ);
    depMarker.visible = true;
    arrMarker.visible = true;
    depLabelSprite.visible = true;
    arrLabelSprite.visible = true;
    // Round-trip RETURN anchor — sits at retPts[last], which is the
    // Earth heliocentric position on the return-arrival day. Hidden
    // unless the mission carries a return arc.
    if (retMarker && retLabelSprite) {
      if (retPts.length >= 2) {
        const retLast = retPts[retPts.length - 1];
        const retX = retLast.x * SCALE_3D;
        const retZ = retLast.z * SCALE_3D;
        const retGeom = retMarker.geometry as THREE.TorusGeometry;
        if (retGeom?.parameters?.radius !== markerRadius) {
          retMarker.geometry.dispose();
          retMarker.geometry = new THREE.TorusGeometry(markerRadius, markerTube, 12, 64);
          retLabelSprite.scale.set(labelW, labelH, 1);
        }
        retMarker.position.set(retX, 0, retZ);
        retLabelSprite.position.set(retX, labelY, retZ);
        retMarker.visible = true;
        retLabelSprite.visible = true;
      } else {
        retMarker.visible = false;
        retLabelSprite.visible = false;
      }
    }
    // Moon's orbit ring: visible in moon mode, anchored to Earth's
    // live heliocentric position so it tracks correctly through the
    // ~year-long Earth orbit even on long cislunar mission loads.
    if (moonOrbitRing) {
      moonOrbitRing.visible = moonMode;
      if (moonMode) {
        const ePos = earthPos(simDay);
        moonOrbitRing.position.set(ePos.x * SCALE_3D, (ePos.y ?? 0) * SCALE_3D, ePos.z * SCALE_3D);
      }
    }
    // Context planets — toggle on for missions that have flyby events
    // OR an outer-system destination (Jupiter and beyond). The grand-
    // tour visualisation only carries value when there are multiple
    // bodies to see along the trajectory; Mars-rover missions don't
    // benefit. Moon missions skip entirely (cislunar scene).
    if (flyUpdaters) {
      const flybyCount = (mission.flight?.events ?? []).filter((e) => e.type === 'flyby').length;
      const outerDest = ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(
        activeDestination,
      );
      flyUpdaters.helio.setContextPlanetsVisible(!moonMode && (flybyCount >= 1 || outerDest));
    }
  });

  // Refresh the LAUNCH / ARRIVAL sprite textures whenever the loaded
  // mission's identity changes. Each sprite gets a two-line texture:
  // LAUNCH      | <destination-name>
  // <dep date>  | <arr date>
  // This makes each mission's start + end self-describing in 3D.
  $effect(() => {
    // Read state first so deps are tracked across re-runs (same
    // shape as the marker / arc-rebuild effects above).
    const moonMode = isMoonMission;
    const dest = activeDestination;
    const depLabel = mission.dep_label || '—';
    const arrLabelData = mission.arr_label || '—';
    const isRoundTrip = retPts.length > 0;
    if (!flyUpdaters) return;
    const arrColor = moonMode
      ? DESTINATION_LABEL_COLORS.moon
      : mission.sunTarget
        ? DESTINATION_LABEL_COLORS.sun
        : DESTINATION_LABEL_COLORS[dest];
    // For round-trips the ARRIVAL ring sits at the destination's
    // flyby/arrival position while a separate RETURN ring sits at
    // Earth-on-return-day. Override the per-mission arr_label data
    // (which describes the mission's terminal event = Earth return)
    // with a position-accurate "<destination> arrival" subtitle, and
    // give the RETURN ring an "Earth arrival" subtitle. One-way
    // missions keep the original arr_label behaviour because their
    // arrival ring genuinely sits at the labelled point.
    const arrSubLabel = isRoundTrip
      ? m.hud_body_arrival({ body: destinationLabel(dest) })
      : arrLabelData;
    if (isRoundTrip) {
      flyUpdaters.helio.refreshLabelSprites(
        m.fly_event_launch(),
        depLabel,
        '#4b9cd3', // a3-keep: Earth identity colour (trajectory labels), palette review at the end
        m.fly_event_arrival(),
        arrSubLabel,
        arrColor,
        m.hud_return(),
        m.hud_body_arrival({ body: m.lab_body_earth() }),
        '#4b9cd3', // a3-keep: Earth identity colour (trajectory labels), palette review at the end
      );
    } else {
      flyUpdaters.helio.refreshLabelSprites(
        m.fly_event_launch(),
        depLabel,
        '#4b9cd3', // a3-keep: Earth identity colour (trajectory labels), palette review at the end
        m.fly_event_arrival(),
        arrSubLabel,
        arrColor,
      );
    }
  });

  // Animation always rides the free-return arc; HUDs surface the
  // loaded mission's identity strings around it.
  let scState = $derived(spacecraftPos(simDay, arcTimeline, outPts, retPts));
  // Orbit-only flights (Apollo 8, 10) have no return profile; their flight record's TEI holds them
  // at the Moon just the same.
  let teiMetDays = $derived(
    returnProfile?.teiMetDays ??
      mission.flight?.events?.find((e) => e.type === 'tei')?.met_days ??
      null,
  );
  let phase = $derived(
    flyPhaseKey(
      scState.phase,
      !mission.sunTarget,
      teiMetDays != null ? { metDays: simDay - arcTimeline.dep_day, teiMetDays } : undefined,
      flyAct !== 'opening',
    ),
  );
  // PhasePanel modal state — opens when the user clicks the HUD phase
  // pill. ESC + backdrop close. Lives in the regime-panel z-stack at
  // zIndex=28 so the cinematic stays uninterrupted underneath.
  let phasePanelOpen = $state(false);
  // The tour is on screen: after the act, before the film's end (the frame runner's own test).
  const tourNow = $derived(
    tourView != null &&
      !showArrival &&
      arrivalSpan != null &&
      simDay >= arrivalSpan.end &&
      simDay <= tourView.endDay,
  );
  const tourState = $derived(tourNow && tourView ? tourView.stateAt(simDay) : null);
  const fmtKm = (km: number) =>
    km >= 1e6
      ? m.fly_hud_mkm({ value: (km / 1e6).toFixed(2) })
      : m.fly_tour_km({ value: Math.round(km).toLocaleString() });
  let phaseLabel = $derived(
    tourNow
      ? m.fly_phase_in_orbit()
      : phase === 'pre-launch'
        ? m.fly_phase_pre_launch()
        : phase === 'outbound'
          ? m.fly_phase_outbound()
          : phase === 'return'
            ? m.fly_phase_return()
            : m.fly_phase_arrived(),
  );

  // GH #107 — science chip on the HUD phase pill.
  // For Moon missions: derive the precise cislunar phase from
  // currentPhaseFor(simMet, trajectory) and look up the matching
  // /science section via primaryScienceRefFor.
  // For Mars + outer-system missions (Step 6e): same shape but via
  // currentInterplanetaryPhaseFor + interplanetary_phase_refs.
  // Falls back to a coarse map for missions without a trajectory.
  let phaseScienceRef: ScienceRef | null = $derived.by(() => {
    if (isMoonMission && cislunarTrajectory) {
      const simMet = simDay - mission.timeline.dep_day;
      const cur = currentPhaseFor(simMet, cislunarTrajectory);
      if (cur) {
        return primaryScienceRefFor({ phaseType: cur.type });
      }
    }
    if (!isMoonMission && interplanetaryTrajectory) {
      const simMet = simDay - mission.timeline.dep_day;
      const cur = currentInterplanetaryPhaseFor(simMet, interplanetaryTrajectory);
      if (cur) {
        return primaryInterplanetaryPhaseScienceRef(cur.type);
      }
    }
    // Coarse heliocentric map. Each entry returns the closest /science
    // explainer for the current journey state. This fallback only
    // fires when the trajectory isn't built or has no current phase
    // at simMet — the primary path goes through currentPhaseFor /
    // currentInterplanetaryPhaseFor with their specific science refs.
    if (phase === 'pre-launch') return { tab: 'mission-phases', slug: 'launch' };
    if (phase === 'outbound') return { tab: 'transfers', slug: 'transfer-ellipse' };
    if (phase === 'return') return { tab: 'mission-phases', slug: 'edl' };
    // arrived — prefer orbit-insertion over edl since the majority of
    // arrived Mars missions (Maven, Mars Express, MRO, MAVEN, MMX
    // pre-descent) are in captured orbit rather than the EDL phase
    // (#107 review finding 9).
    return { tab: 'mission-phases', slug: 'orbit-insertion' };
  });

  // ─── Live derived navigation values ──────────────────────────────
  // Pure functions in fly-physics.ts (v0.2.0 / ADR-030).
  //
  // Moon-mode caveat: the cislunar arc lives in Earth-centred scene
  // units / SCALE_3D = "fake AU" (Moon at 1.25 fake-AU vs the real
  // ~0.00257 AU). For HUD honesty we (a) use Earth's heliocentric
  // radius for vis-viva so HELIO ΔV reads ~29.78 km/s consistently
  // (the spacecraft co-orbits with Earth around the Sun during the
  // transit), and (b) scale fake-AU → real AU when displaying
  // FROM EARTH + signal delay. FROM MARS is hidden in Moon-mode.
  const MOON_FAKE_TO_REAL_AU = MOON_ORBIT_RADIUS_KM / AU_TO_KM / (MOON_VISUAL_DISTANCE / SCALE_3D);
  let scR = $derived(isMoonMission ? R_EARTH_AU : Math.hypot(scState.pos.x, scState.pos.z));
  // The body the HUD measures to: the mission's own target (a /plan selection is its
  // activeDestination). Null for Moon mode and for missions /fly has no body for (Sun
  // missions ending at a perihelion), whose scene keeps Mars only as a stand-in.
  let hudTarget = $derived(
    isMoonMission
      ? null
      : mission.dest
        ? flyDestinationOf({ id: mission.id ?? '', dest: mission.dest })
        : activeDestination,
  );
  // Vis-viva on the Hohmann ellipse from Earth to the target's orbit (an Earth–Mars ellipse
  // for every mission put Cassini on Mars's orbit). No target: the Earth–Mars stand-in.
  let transferA = $derived.by(() => {
    if (!hudTarget) return (R_EARTH_AU + R_MARS_AU) / 2;
    const t = destinationPos(arcTimeline.arr_day, hudTarget);
    return (R_EARTH_AU + Math.hypot(t.x, t.z)) / 2;
  });
  // A timed spline: the ship's own motion over a day, centred on now. The day stays inside the
  // path: at its end half of it was the craft standing still (Voyager 1 read 15.7 km/s at one
  // light-day, JPL 16.9).
  let arcSpeedKms = $derived.by(() => {
    if (!mission.arcTimed || scState.phase !== 'outbound') return null;
    const to = Math.min(simDay + 0.5, arcTimeline.flyby_day);
    const a = spacecraftPos(to - 1, arcTimeline, outPts, retPts).pos;
    const b = spacecraftPos(to, arcTimeline, outPts, retPts).pos;
    return (Math.hypot(b.x - a.x, (b.y ?? 0) - (a.y ?? 0), b.z - a.z) * AU_TO_KM) / 86400;
  });
  let heliocentricKms = $derived(
    arcSpeedKms ?? flyHeliocentricSpeed(scR, isMoonMission ? R_EARTH_AU : transferA),
  );

  // A Moon flight's range and speed from Earth, on the time-correct path the camera follows. The
  // scaled scene position read 0.31 million km for Apollo 17 at 5 h (flight journal: 29,400 km).
  let cisRange = $derived(
    isMoonMission && cislunarTrajectory
      ? cislunarRange(
          cislunarTrajectory,
          simDay - arcTimeline.dep_day,
          arcTimeline.dep_day,
          arcTimeline.flyby_day,
        )
      : null,
  );

  let earthNow = $derived(earthPos(simDay));
  let marsNow = $derived(marsPos(simDay));
  let distFromEarthAu = $derived(
    isMoonMission
      ? cisRange
        ? cisRange.distKm / AU_TO_KM
        : Math.hypot(scState.pos.x, scState.pos.z) * MOON_FAKE_TO_REAL_AU
      : distanceBetween(scState.pos, earthNow),
  );
  // distFromMarsAu is meaningless for Moon-mode (the cislunar arc
  // doesn't traverse Mars's orbit) so the FROM MARS HUD row is
  // hidden. We still compute a finite value here so the e2e
  // render-state hook stays parseable.
  let distFromMarsAu = $derived(distanceBetween(scState.pos, marsNow));
  let distFromEarthMkm = $derived(auToMkm(distFromEarthAu));
  let hudTargetNow = $derived(
    hudTarget && mission.dest
      ? flyHudTargetAt(
          { ...mission, id: mission.id ?? '', dest: mission.dest },
          simDay - arcTimeline.dep_day,
        )
      : hudTarget,
  );
  let distFromTargetAu = $derived(
    hudTargetNow ? distanceBetween(scState.pos, destinationPos(simDay, hudTargetNow)) : null,
  );
  let distFromTargetMkm = $derived(distFromTargetAu === null ? null : auToMkm(distFromTargetAu));
  let signalDelayMin = $derived(flySignalDelayMin(distFromEarthAu));

  // ─── Render-state hash (Layer 2 of /fly validation strategy) ─────
  // Stable signature of the outbound arc geometry: first 5 + middle +
  // last 5 vertices, each x/z to 6 decimals. Lets Playwright assert
  // the rendered Line geometry matches the math output across views
  // without snapshotting the full 201-point array.
  let outVertexHash = $derived(
    (() => {
      if (outPts.length < 11) return '';
      const sample = [
        ...outPts.slice(0, 5),
        outPts[Math.floor(outPts.length / 2)],
        ...outPts.slice(-5),
      ];
      return sample.map((p) => `${p.x.toFixed(6)},${p.z.toFixed(6)}`).join('|');
    })(),
  );

  // ─── Test-only readiness hooks (ADR-056) — issue #133 ────────────
  // `window.__flyArcHash` / `__fly2DArcHash` / `__flyMissionId` — installed from
  // $lib/fly/fly-test-hooks; they ship in the prod bundle (e2e runs against it).
  $effect(() =>
    installFlyTestHooks({
      lastAppliedMissionId: () => lastAppliedMissionId,
      outPtsLength: () => outPts.length,
      outVertexHash: () => outVertexHash,
      tubeBuilds: () => tubeBuilds,
    }),
  );

  // Mission elapsed time = days since the simulation departed the arc's
  // start, mapped to the loaded mission's apparent transit time so the
  // user-visible "DAY 138" feels right whether they loaded Curiosity
  // (254 days) or the default ORRERY-1 (509 days).
  let arcTotalDays = $derived(arcTimeline.arr_day - arcTimeline.dep_day);
  let arcProgress = $derived((simDay - arcTimeline.dep_day) / arcTotalDays);
  let totalDays = $derived(mission.timeline.arr_day - mission.timeline.dep_day);
  // The HUD's ETA. An Earth-orbit record's transit_days is already the whole flight (0 for a
  // same-day one), and the timeline doubles it as a round trip or falls back to 250 days when it
  // is 0 (Vostok 1 read DAY 500), so these flights show their real time on orbit (plan A10).
  let etaDays = $derived(earthCoast ? earthCoast.coastDurationS / 86400 : totalDays);
  // The HUD's ETA is the day of its ARRIVAL row; the film can run past it (Cassini 2004 to 2017,
  // Parker to its 22nd perihelion, a Moon flight to splashdown), so it is not etaDays.
  let hudEtaDays = $derived(
    earthCoast || !(mission.arrival_days && mission.arrival_days > 0)
      ? etaDays
      : mission.arrival_days,
  );
  let met = $derived(Math.max(0, arcProgress * totalDays));
  // The beat's MET counts from liftoff: from the departure date at midnight, Cassini's Huygens
  // release (02:00 UTC, 25 Dec 2004) read the 24th.
  let beatDate = $derived(beatCardDate(mission.dep_label, launchUtcMs, met));

  // Fire mission-complete once when the trajectory reaches arrival (by
  // playback or scrub). Completes the /fly load→complete funnel.
  $effect(() => {
    if (mission?.id && arcProgress >= 0.999 && completedForId !== mission.id) {
      completedForId = mission.id;
      trackMissionComplete(mission.id, mission.sunTarget ? 'sun' : activeDestination);
    }
  });

  // FD-stage tick positions for the time scrubber. Each FD_STAGES
  // entry's tickArc (0..1 along its leg) maps to a percent along the
  // scrubber: outbound stages span 0..50% on round-trips or 0..100%
  // on one-ways; return stages span 50..100%. Adds gold ticks on the
  // scrubber that mirror the on-canvas gold diamonds — clicking a
  // stage tick jumps to that stage's MET.
  let fdScrubberTicks = $derived.by(() => {
    if (!arcTotalDays || arcTotalDays <= 0)
      return [] as Array<{
        id: string;
        label: string;
        pct: number;
        met_days: number;
      }>;
    const hasReturn = retPts.length >= 2;
    const out = [] as Array<{ id: string; label: string; pct: number; met_days: number }>;
    for (const s of fdStagesFor(FD_STAGES, !mission.sunTarget)) {
      if (s.leg === 'return' && !hasReturn) continue;
      const legSpan = hasReturn ? 0.5 : 1;
      const legStart = s.leg === 'out' ? 0 : 0.5;
      const pct = (legStart + s.tickArc * legSpan) * 100;
      // ARRIVAL on a one-way mission sits at 100% (= end of scrubber).
      // INJECTION at 0% would overlap the play button — but its
      // diamond is suppressed anyway (LAUNCH ring covers it), so the
      // scrubber tick is also suppressed for that stage. Same for
      // ARRIVAL-EARTH on round-trips.
      if (s.id === 'injection' || s.id === 'arrival-earth') continue;
      const met_days = (legStart + s.tickArc * legSpan) * arcTotalDays;
      out.push({ id: s.id, label: s.label(), pct, met_days });
    }
    return out;
  });

  // Phase I — current conic classification from heliocentric (r, v).
  // Cislunar conic state — Earth-centric classifier in km/s units,
  // updated from the animate() rAF callback when a Moon mission is
  // active. Module-scope $state so the conicState $derived below can
  // switch into it when isMoonMission is true.
  let conicStateCislunar = $state<{
    shape: 'circle' | 'ellipse' | 'parabola' | 'hyperbola';
    a: number;
    e: number;
    epsilon: number;
  } | null>(null);

  // Velocity by finite-difference of the planned arc 0.5 days ahead.
  // Re-derives whenever simDay advances (per frame) or arc swaps.
  // On Moon missions, returns the Earth-centric cislunar conic state
  // computed each frame; heliocentric missions use the Sun-centric
  // classifier on the planned arc.
  let conicState = $derived.by(() => {
    if (isMoonMission && conicStateCislunar) return conicStateCislunar;
    const sc0 = spacecraftPos(simDay, arcTimeline, outPts, retPts).pos;
    const sc1 = spacecraftPos(simDay + 0.5, arcTimeline, outPts, retPts).pos;
    const r = { x: sc0.x, y: 0, z: sc0.z };
    const v = {
      x: (sc1.x - sc0.x) / 0.5,
      y: 0,
      z: (sc1.z - sc0.z) / 0.5,
    };
    return classifyConic(r, v);
  });

  // classifyConicEarth: extracted to $lib/fly-conics-earth (W9 / #279).
  // Naive ∆v ledger: full burn at TMI plus a small TCM allocation; we
  // surface the scenario's headline numbers without re-running an
  // optimal-burn schedule. A future slice with per-burn data could
  // refine this into a live consume-as-you-go ledger.
  // Null when the source carries no ledger (missions: dv_used null); a Plan flight has one.
  let dvRemaining = $derived(
    mission.dv_used == null ? null : Math.max(0, mission.dv_total - mission.dv_used),
  );

  // FLIGHT PARAMS HUD readout (ADR-027). Visible only when the loaded
  // mission has structured flight data; missing fields render as `—`
  // (em-dash) — never fake numbers.
  let hasFlightParams = $derived(flightHasParams(mission.flight));
  let flightCaveat = $derived.by<string | null>(() => {
    const q = mission.flight_data_quality;
    if (q === 'reconstructed') return m.fly_flight_caveat_reconstructed();
    if (q === 'sparse') return m.fly_flight_caveat_sparse();
    if (q === 'unknown') return m.fly_flight_caveat_unknown();
    return null;
  });
  // Long-form "Why this caveat?" body — same mapping as the banner text.
  let flightCaveatWhy = $derived.by<string | null>(() => {
    const q = mission.flight_data_quality;
    if (q === 'reconstructed') return m.why_caveat_reconstructed_body();
    if (q === 'sparse') return m.why_caveat_sparse_body();
    if (q === 'unknown') return m.why_caveat_unknown_body();
    return null;
  });
  function fmtNumOrDash(value: number | null | undefined, digits = 2): string {
    if (value == null) return '—';
    return value.toFixed(digits);
  }

  // W3.7 — find the midpoint of the longest cruise gap between two
  // consecutive labeled events. Returns null when no qualifying gap
  // exists (short missions, single-event Moon flights). The midpoint
  // is in sim-day units relative to arcTimeline.dep_day.
  let cruiseHoldTriggerSimDay = $derived.by(() => {
    const events = mission.flight?.events;
    if (!events || events.length < 2) return null;
    const mets = events
      .filter((e) => e.met_days != null)
      .map((e) => e.met_days as number)
      .sort((a, b) => a - b);
    let longestGap = 0;
    let longestStart = 0;
    for (let i = 1; i < mets.length; i++) {
      const gap = mets[i] - mets[i - 1];
      if (gap > longestGap) {
        longestGap = gap;
        longestStart = mets[i - 1];
      }
    }
    if (longestGap < CINEMATIC_TIMINGS.CRUISE_HOLD_MIN_GAP_DAYS) return null;
    return arcTimeline.dep_day + longestStart + longestGap / 2;
  });

  // ACTIVE EVENT row (polish-wave-2, 2026-06). Surfaces the current
  // active milestone — the one within the ±active window — out of the
  // milestoneScreens computed by the frame loop. Replaces the floating
  // on-canvas chip with an HUD line; the pulsing diamond on the path
  // is the graphic correlation. Null when no milestone is active.
  let activeMilestone = $derived(milestoneScreens.find((m) => m.state === 'active') ?? null);
  // Milestone labels that land on each other (Curiosity's cruise-stage separation and EDL sit
  // 7 minutes apart, the same spot on the arc) stack one line down instead of overprinting.
  let milestoneLabelDy = $derived(
    stackLabelOffsets(
      milestoneScreens.map((m) => m.screen),
      { gap: 12, line: 13, reach: 140 },
    ),
  );
  // The flight-phase labels the same way (Pioneer 10's separation and cruise near Earth at the
  // film's end overprinted, 0.9.17): their 16 px line.
  let fdPhaseLabelDy = $derived(
    stackLabelOffsets(
      fdPhaseMarkerScreens.map((m) => ({
        x: m.tickScreen.x,
        y: m.tickScreen.y,
        onScreen: m.tickScreen.onScreen && m.revealed && m.showTick,
      })),
      { gap: 10, line: 16, reach: 140 },
    ),
  );

  function toggleView() {
    view = view === '3d' ? '2d' : '3d';
  }
  function togglePlay() {
    // If user presses Play after the flight has completed, rewind to
    // launch and replay the mission.
    if (!isPlaying && simDay >= arcTimeline.arr_day) {
      simDay = arcTimeline.dep_day;
    }
    isPlaying = !isPlaying;
    // Umami custom event: did people actually press play, and on
    // which mission? Engagement-depth signal beyond just `mission-load`.
    track('mission-play-toggle', { id: mission?.name ?? 'unknown', playing: isPlaying });
  }
  function setSpeed(v: number) {
    if (simDay >= arcTimeline.arr_day) {
      simDay = arcTimeline.dep_day;
    }
    simSpeed = v;
    isPlaying = true;
  }

  // ─── Unified master clock (RFC-034 §4 · §11) ──────────────────────
  // The launch act and the cruise are one continuous timeline on one scrubber.
  // The launch owns `[0, ascentScrubberFraction)`; the cruise owns the rest.
  // `simDay` stays the cruise source of truth — the master fraction is DERIVED
  // from whichever phase is live, and the shared control writes back to the
  // right one. When no launch profile is loaded, the bar is the cruise-only
  // `arcProgress`, unchanged.
  let launchSummaryFly = $derived(launchProfile ? ascentSummaryFor(launchProfile) : null);
  // Where the coast's clock starts on the mission's: a beat's sourced insertion time, else the
  // simulated ascent's SECO (the HUD ran that far behind the real MET).
  let coastInsertMetS = $derived(
    flightBeats(mission.id ?? '').find((b) => b.insertMetS)?.insertMetS ??
      (launchSummaryFly ? secoTimeS(launchSummaryFly) : 0),
  );

  // ─── CAPCOM wall (plan 0.9.14 §7; pure logic in $lib/fly/capcom) ──
  // One MET for the wall and the HUD's NEXT. The coast act runs its own clock from orbit
  // insertion; the coast HUD adds the insertion time, and so does the wall.
  let wallMet = $derived(flyAct === 'coast' ? coastMetDays + coastInsertMetS / 86_400 : met);
  // The MET the film spans, and the last one it reaches: an Earth-orbit flight's film plays on
  // through the deorbit and the landing, so every one of its events is reached.
  let wallFilmDays = $derived(earthCoast ? etaDays + coastInsertMetS / 86_400 : etaDays);
  let wallReachDays = $derived(earthCoast ? Number.POSITIVE_INFINITY : etaDays);
  let wallNow = $derived(wallState(missionEvents, wallMet, wallReachDays));
  let wallStyle = $derived(metStyle(wallFilmDays));
  let wallTrajectoryKind = $derived(
    trajectoryType({
      earthCoast,
      dest: mission.dest,
      isMoonMission,
      isFreeReturn,
      activeDestination,
      arrives: flightArrives,
      loops: mission.loopFamily?.loops,
    }),
  );
  let wallLabGoal = $derived(labGoalFor(wallTrajectoryKind, mission.dest));
  const LAB_MAP_TITLE: Record<string, () => string> = {
    'reach-orbit': m.lab_map_orbit_title,
    'apollo-round-trip': m.lab_map_apollo_title,
    'reach-the-moon': m.lab_map_moon_title,
    'leave-the-solar-system': m.lab_map_tour_title,
    'get-to-mars': m.lab_map_mars_title,
    'plan-a-mission': m.lab_map_plan_title,
  };
  function wallMapInput(): WallMapInput {
    return {
      kind: wallTrajectoryKind,
      metDays: wallMet,
      filmDays: wallFilmDays,
      simDaysPerMetDay: totalDays > 0 ? arcTotalDays / totalDays : 1,
      mission,
      activeDestination,
      isMoonMission,
      simDay,
      arcTimeline,
      outPts,
      retPts,
      cislunarTrajectory,
      // The small map snaps to its fit: it redraws at 4 Hz, too seldom to ease.
      reducedMotion: true,
    };
  }
  // The HUD's NEXT row: the wall's next event (reachable, on the same clock).
  let nextFlightEvent = $derived(wallNow.next?.event ?? null);
  // The ascent slice of the unified scrubber spans pad → SECO → (injection beat).
  // When the mission has an injection burn, extend the ascent duration by the
  // coast + burn + spacecraft-separation window so the seam lands after the
  // spacecraft leaves the stage, not at SECO.
  let launchDurationS = $derived(
    launchSummaryFly
      ? launchActEndS(
          launchSummaryFly.totalDurationS,
          launchInjectionBurn,
          launchSepDelayS,
          Math.max(
            launchProfile ? landingsEndS(landingsFor(launchProfile, mission.id)) : 0,
            separationBeat ? separationBeat.metS + separationBeat.spanS : 0,
          ),
          secoTimeS(launchSummaryFly),
        )
      : 540,
  );
  // ─── Orbit-insertion beat (RFC-034 §12) — the arrival mirror of the launch
  // injection burn: an ORBITER's capture burn at the destination (MOI/VOI/SOI/
  // JOI…). Shown as a callout in the arrival window for missions that go into
  // orbit (an authored orbit_insertion_dv) rather than land.
  let orbitInsertion = $derived(
    // Landers descend, they don't capture into orbit; an arrival act shows the burn itself.
    descentProfile || mission.arrival
      ? null
      : resolveOrbitInsertion(mission.dest, mission.flight?.arrival?.orbit_insertion_dv_km_s),
  );
  /** A few-day cislunar flight gets a one-day insertion window, not the cruise's five. */
  let oiWindowDays = $derived(isMoonMission ? OI_WINDOW_DAYS_CISLUNAR : OI_WINDOW_DAYS);
  /** The capture burn's day: the film's end, or its own beat when the film runs on in orbit. */
  let oiDay = $derived(orbitInsertionDay(mission, arcTimeline));
  let oiBeatActive = $derived(
    !!orbitInsertion &&
      isOrbitInsertionBeatActive({
        showLaunch,
        showDescent,
        simDay,
        arrDay: oiDay,
        windowDays: oiWindowDays,
      }),
  );
  /** Burn firing — the last half of the window into arrival (the retro burn). */
  let oiFiring = $derived(
    !!orbitInsertion && isOrbitInsertionFiring({ simDay, arrDay: oiDay, windowDays: oiWindowDays }),
  );
  /** Approach → capture burn → on orbit. */
  let oiStage = $derived(orbitInsertionStage({ simDay, arrDay: oiDay, windowDays: oiWindowDays }));
  /** The engine that fired the capture burn, when sourced (null: callout only). */
  let oiBurn = $derived(orbitInsertion ? orbitInsertionBurn(mission.id) : null);

  // The descent act (RFC-034 §9): integrate the EDL profile and give it the
  // scrubber TAIL. 0 duration / fraction when the mission doesn't land — the
  // bar stays the 2-segment ascent→cruise, unchanged for orbiters.
  let descentSummaryFly = $derived(descentProfile ? integrateDescent(descentProfile) : null);
  let descentDurationS = $derived(descentSummaryFly ? descentSummaryFly.totalDurationS : 0);
  // ?debug=1 (dev): put the descent at an EDL time from a script, as LaunchScene's __ascentSetT
  // does for the launch — the master scrubber's tail is too short to aim at a landing beat.
  $effect(() => {
    if (!import.meta.env.DEV || page.url.searchParams.get('debug') !== '1') return;
    Object.assign(window as unknown as Record<string, unknown>, {
      __descentSetT: (v: number) => {
        isPlaying = false;
        dispatchPhase({ type: 'scrubTo', phase: 'descent' });
        descentT = Math.max(0, Math.min(descentDurationS, v));
      },
      __descentDuration: () => descentDurationS,
      // Read the clock and start play, to time an act from a script (the F8 activity clock).
      __descentT: () => descentT,
      __flyPlay: () => {
        isPlaying = true;
      },
      // A splashdown is reached only through the way home: load its profile file directly.
      __descentLoadProfile: (file: string) =>
        loadDescentProfileFile(file, fetch, base).then(async (p) => {
          // Clear first so the mounted descent scene is rebuilt, as the way home mounts it fresh.
          descentProfile = null;
          await tick();
          descentProfile = p;
          splashdownActive = true;
        }),
    });
  });
  // Separation-event times for the cinematic slow-mo beat (item 3) — the play-
  // clock eases into slow-motion as it passes each. Ascent times are already in
  // the launch clock's base; descent times are in *trajectory* time, so they're
  // unwarped into raw-scrubber time to align with where the sep actually renders
  // (the descent scene warps its sample clock — descent-timewarp.ts).
  let launchSepTimes = $derived(
    launchSeparationTimes(
      launchSummaryFly,
      launchSummaryFly
        ? payloadSepTFor(
            launchSummaryFly.totalDurationS,
            launchInjectionBurn,
            launchSepDelayS,
            secoTimeS(launchSummaryFly),
          )
        : undefined,
      launchProfile?.payloadInBay === true,
    ),
  );
  let descentSepTimes = $derived(descentSeparationTimes(descentSummaryFly));
  // F8: the activity clocks — each act plays fast where little changes, at the pill speed where
  // it does, in slow motion at the separations.
  let launchPlayClockFly = $derived(
    launchPlayClock(
      launchSummaryFly,
      launchSepTimes,
      launchDurationS,
      flightBeats(mission.id ?? '').find((b) => b.view === 'liftoff')?.spanS ?? 0,
    ),
  );
  let descentPlayClockFly = $derived(descentPlayClock(descentSummaryFly));
  // A direct insertion's coast to OMS-2 plays compressed (launch-coast-warp): the master bar's
  // ascent band is laid out on the play clock, `launchT` stays mission time.
  let launchCoastWarpFly = $derived(
    launchSummaryFly ? launchCoastWarp(launchSummaryFly.events) : null,
  );
  let launchSceneDurationS = $derived(toSceneT(launchCoastWarpFly, launchDurationS));
  // F8 phase 2 (W6): the bar's ascent and descent bands are laid out by watching time at the
  // default pill, so the playhead moves evenly while the activity clock speeds up and slows down.
  // Without a play clock the ascent keeps the coast-warp layout and the descent its raw time.
  const toAscentBar = (t: number) =>
    launchPlayClockFly ? launchPlayClockFly.layout.toBar(t) : toSceneT(launchCoastWarpFly, t);
  const fromAscentBar = (w: number) =>
    launchPlayClockFly ? launchPlayClockFly.layout.fromBar(w) : toMissionT(launchCoastWarpFly, w);
  let ascentBarS = $derived(
    launchPlayClockFly ? launchPlayClockFly.layout.total : launchSceneDurationS,
  );
  const toDescentBar = (t: number) =>
    descentPlayClockFly ? descentPlayClockFly.layout.toBar(t) : t;
  const fromDescentBar = (w: number) =>
    descentPlayClockFly ? descentPlayClockFly.layout.fromBar(w) : w;
  let descentBarS = $derived(
    descentPlayClockFly ? descentPlayClockFly.layout.total : descentDurationS,
  );
  // Compressive coast-band width (RFC-034 §13): a 1-orbit hop and an 84-day
  // marathon shouldn't own the same slice of the scrubber (see fly-clock).
  let coastAscentFrac = $derived(coastAscentFraction(!!earthCoast, coastDurationDays));
  let masterTimeline: JourneyTimeline = $derived(
    makeTimeline(
      // No launch act (a plan flight without a rocket): no ascent slice on the bar.
      launchProfile ? ascentBarS : 0,
      // Earth-orbit missions: the "cruise" act IS the orbit-coast, so its duration
      // is the on-orbit time (days). Interplanetary: the transfer arc.
      earthCoast ? Math.max(0.01, coastDurationDays) : Math.max(1, arcTotalDays),
      coastAscentFrac,
      descentBarS,
      // The descent owns a wider band of the master scrubber (was 0.1) so the
      // terminal EDL — parachute, skycrane, touchdown — is actually reachable by
      // scrubbing, not crushed into a sliver next to the huge cruise.
      descentProfile ? 0.2 : 0,
      // An L2 cruise plays in log time; its band follows, so the bar moves at the play speed.
      earthCoast?.l2 ? L2_PACE_DAYS : undefined,
      // The planet-centred arrival act's band, between the cruise and any descent (RFC-044 step 6).
      {
        arrivalScrubberFraction: mission.arrival ? 0.2 : 0,
        arrivalActs: actSpans.map((s) => ({
          startDays: s.start - arcTimeline.dep_day,
          endDays: s.end - arcTimeline.dep_day,
        })),
      },
    ),
  );
  let hasLaunchAct = $derived(!!launchProfile);
  // The bar is banded (ascent, cruise, arrival, descent) once the flight has an act besides the
  // cruise; a plan flight without a rocket still gets its arrival band.
  let bandedBar = $derived(hasLaunchAct || mission.arrival != null);
  // Where the arrival band starts on the bar: the cruise's end.
  // Where each arrival act's band starts on the bar.
  let arrivalBandStarts = $derived(
    arrivalActs.map((_, k) =>
      pointToScrubber(
        {
          phase: 'arrival',
          ascentT: masterTimeline.ascentDurationS,
          cruiseMetDays: 0,
          arrivalU: 0,
          arrivalAct: k,
        },
        masterTimeline,
      ),
    ),
  );
  // Ascent real-time × pills · descent real-time × pills · cruise day/s pills —
  // swapped at each seam.
  let speedPills = $derived(
    showLaunch
      ? [...ASCENT_SPEED_MULTIPLIERS]
      : showDescent
        ? [...DESCENT_SPEED_MULTIPLIERS]
        : isMoonMission
          ? [0.1, 0.5, 1, 3]
          : [1, 7, 30, 90],
  );
  let activeSpeed = $derived(showLaunch ? launchSpeed : showDescent ? descentSpeed : simSpeed);
  // The scrubber fraction for the live phase (∈ [0,1]).
  let masterU = $derived(
    masterScrubFraction({
      timeline: masterTimeline,
      live: showLaunch
        ? 'ascent'
        : showDescent
          ? 'descent'
          : showArrival
            ? 'arrival'
            : showCoast
              ? 'coast'
              : 'cruise',
      arrivalU,
      arrivalAct: actIndex,
      launchT: toAscentBar(launchT),
      descentT: toDescentBar(descentT),
      launchDurationS: ascentBarS,
      cruiseDays: earthCoast ? coastDurationDays : arcTotalDays,
      coastMetDays,
      simDay,
      depDay: arcTimeline.dep_day,
    }),
  );
  // The value the scrubber input + fill render: the master fraction once a
  // launch act exists, else the plain cruise progress (unchanged).
  let scrubValue = $derived(bandedBar ? masterU : Math.max(0, Math.min(1, arcProgress)));
  // The marker row on the bar (UXD-042): ascent beats, cruise milestones and stages, descent
  // beats, one row. Positions come from the same clock map the bar scrubs with; ticks closer
  // than 10 px on the measured track collapse into the first. The ascent beats are the flight
  // plan the launch HUD lists, so the two cannot disagree.
  let trackWidthPx = $state(0);
  let journeyRow = $derived(
    declutterMarkers(
      journeyMarkers({
        timeline: bandedBar ? masterTimeline : null,
        arcTotalDays,
        ascentBeats: launchSummaryFly
          ? withoutOwnBeats(
              buildPlanBeats(
                launchSummaryFly,
                launchInjectionBurn,
                launchSepDelayS,
                launchProfile ? landingsFor(launchProfile, mission.id) : [],
                [],
                launchProfile && !launchInjectionBurn
                  ? upperStageBurnEndFor(launchProfile, mission.id)
                  : undefined,
              ),
              missionEvents,
            ).map((b) => ({
              label: hudLabel(b.label),
              t: toAscentBar(b.t),
              actT: b.t,
            }))
          : [],
        descentBeats: descentSummaryFly
          ? descentPlanBeats(descentSummaryFly).map((b) => ({
              label: hudLabel(b.label),
              t: toDescentBar(b.t),
              actT: b.t,
            }))
          : [],
        // The mission's events are the numbered pips below (eventRow), not journey markers.
        milestones: [],
        stages:
          arcTotalDays > 0
            ? fdScrubberTicks.map((t) => ({ id: t.id, label: t.label, metDays: t.met_days }))
            : [],
      }),
      trackWidthPx,
    ),
  );
  // The bar's numbered event pips (round 6 option A, operator 2026-12-16): every event of the
  // wall's one list, numbered as the wall numbers it, notes hollow. Beats and stages stay as
  // faint ticks in journeyRow. An Earth-orbit flight places its events on its time on orbit.
  let eventRow = $derived(
    eventPips(
      missionEvents,
      (metDays) =>
        eventPct(metDays, {
          timeline: bandedBar ? masterTimeline : null,
          arcTotalDays,
          ...(earthCoast
            ? { coast: { insertDays: coastInsertMetS / 86_400, coastDays: coastDurationDays } }
            : {}),
          ascentBar: toAscentBar,
        }),
      trackWidthPx,
      wallMet,
      wallNow.next?.n ?? null,
    ),
  );
  // A note (an editorial moment the scene does not stage) gets a caption card as the playing film
  // passes it (round 6, operator 2026-12-16): its number, label and text, for NOTE_CAPTION_MS. A
  // drag across notes while it plays shows the last one crossed; a pip click shows its own note.
  const NOTE_CAPTION_MS = 6000;
  let noteCaption = $state<{ n: number; label: string; note: string } | null>(null);
  let noteCaptionPrevMet = 0;
  let noteCaptionTimer: ReturnType<typeof setTimeout> | undefined;
  function showNoteCaption(e: { n: number; label: string; note: string }) {
    noteCaption = { n: e.n, label: e.label, note: e.note };
    clearTimeout(noteCaptionTimer);
    noteCaptionTimer = setTimeout(() => (noteCaption = null), NOTE_CAPTION_MS);
  }
  $effect(() => {
    const now = wallMet;
    const prev = noteCaptionPrevMet;
    noteCaptionPrevMet = now;
    if (!filmPlaying || now <= prev) return;
    const passed = notePassed(
      untrack(() => missionEvents),
      prev,
      now,
    );
    if (passed) showNoteCaption(passed);
  });
  $effect(() => () => clearTimeout(noteCaptionTimer));
  /** An event the arrival act plays (JOI) opens the act at that moment of its own clock: true
   *  when `metDays` is in one. */
  function seekArrivalAt(metDays: number): boolean {
    const day = arcTimeline.dep_day + metDays;
    const k = actSpans.findIndex((s) => day >= s.start && day < s.end);
    if (k < 0) return false;
    isPlaying = false;
    applyScrubTarget({
      phase: 'arrival',
      arrivalU: arrivalUAtDay(arrivalActs[k], day, arcTimeline.arr_day),
      act: k,
    });
    return true;
  }
  function seekPip(pip: EventPip<MissionEvent>) {
    const metDays = Math.max(0, pip.events[0].met);
    if (seekArrivalAt(metDays)) return;
    // A seek lands on the note, so the film never passes it: a click on a note shows its caption.
    const note = pip.events.find((e) => e.kind === 'note');
    if (note) showNoteCaption(note);
    seekMarker({
      id: pip.key,
      kind: 'milestone',
      pct: pip.pct,
      label: pip.events[0].label,
      seek: { phase: 'cruise', metDays },
    });
  }
  // ?beat=<n> (n: the beat's index in flight-beats.ts): the film starts at that beat's window, in
  // its act, and plays into it as a viewer sees it. A shareable moment, and the e2e specs' way to
  // a beat on a production build (ADR-101).
  const beatDeepIndex = (() => {
    const v = launchDeepParams?.get('beat');
    return v != null && /^\d+$/.test(v) ? Number(v) : null;
  })();
  let beatDeepStage: 'wait' | 'entering' | 'done' = beatDeepIndex == null ? 'done' : 'wait';
  $effect(() => {
    // Read up front: a stage waits on what the act's entry loads, and the effect only re-runs on
    // what it has read.
    const ready = { launch: showLaunch && launchProfile != null, descent: descentSummaryFly };
    if (beatDeepStage === 'done' || !requestedFlightLoaded || beatDeepIndex == null) return;
    const b = flightBeats(mission.id ?? '')[beatDeepIndex];
    if (!b) {
      beatDeepStage = 'done';
      return;
    }
    const w = beatWindow(b);
    const play = () => {
      beatDeepStage = 'done';
      isPlaying = !reducedMotion;
    };
    if (w.act === 'ascent') {
      if (beatDeepStage === 'wait') {
        beatDeepStage = 'entering';
        untrack(startLaunch);
      } else if (ready.launch) {
        launchT = w.fromS;
        play();
      }
    } else if (w.act === 'descent') {
      // The launch loads first, as for a viewer who pressed play: the bar is laid out on it, and
      // without it a descent stays at the bar's 0. Then the bar's own target, as a pip click.
      if (beatDeepStage === 'wait' && launchAvailable) {
        beatDeepStage = 'entering';
        untrack(startLaunch);
        return;
      }
      if (!ready.descent || (launchAvailable && !ready.launch)) return;
      const td = ready.descent.events.find((e) => e.type === 'touchdown')?.t;
      // A second landed beat (Chang'e 3's Yutu, hours after touchdown) is drawn in the descent
      // seconds after it, at the rover's egress; the clock stays at the landing, where the film is.
      const landedBeats = flightBeats(mission.id ?? '').filter((x) => x.view === 'landed');
      const egressT = ready.descent.events.find((e) => e.type === 'rover_egress')?.t;
      const egress = landedBeats.indexOf(b) > 0 && egressT != null;
      const t = egress
        ? Math.max(0, egressT - 3)
        : Math.max(0, (td ?? ready.descent.totalDurationS) - 5);
      const landingS = egress ? landedBeats[0].metS : w.atS;
      untrack(() => {
        // The mission clock at the landing, where a viewer's film reaches it: the bar's pips and
        // the events follow it.
        simDay = arcTimeline.dep_day + landingS / 86_400;
        applyScrubTarget({ phase: 'descent', descentT: toDescentBar(t) });
      });
      play();
    } else if (w.act === 'coast') {
      if (!earthCoast) return;
      untrack(() =>
        applyScrubTarget({
          phase: 'coast',
          coastMetDays: Math.max(0, (w.fromS - (b.insertMetS ?? 0)) / 86_400),
        }),
      );
      play();
    } else {
      const metDays = Math.max(0.01, w.fromS / 86_400);
      untrack(() => {
        if (seekArrivalAt(metDays)) return;
        if (flyAct !== 'cruise') dispatchPhase({ type: 'scrubTo', phase: 'cruise' });
        jumpToMet(metDays);
      });
      play();
    }
  });
  /** A click on a marker seeks there. A cruise marker on the cruise-only bar (or in the cruise
   *  act) is the old milestone jump; everything else goes through the unified bar's own scrub,
   *  so a marker lands exactly where the same spot on the bar would. */
  function seekMarker(mk: JourneyMarker) {
    // A marker in the ascent slice (the launch, a stage at MET 0) seeks through the bar like a
    // beat, into the launch act: a cruise MET of 0 would keep the cruise.
    const inAscent = hasLaunchAct && mk.pct < masterTimeline.ascentScrubberFraction * 100;
    if (mk.seek.phase === 'cruise' && !inAscent && (!hasLaunchAct || flyAct === 'cruise')) {
      jumpToMet(mk.seek.metDays);
      return;
    }
    isPlaying = false;
    applyScrubTarget(masterScrubTarget(mk.pct / 100, masterTimeline, !!earthCoast));
    // Land on the beat itself, not a hair before it (the bar layout does not round-trip exactly).
    if (mk.seek.phase === 'ascent' && mk.seek.actT != null && showLaunch) launchT = mk.seek.actT;
    if (mk.seek.phase === 'descent' && mk.seek.actT != null && showDescent) descentT = mk.seek.actT;
  }
  /** The play bar's chip reads as a film's: over the opening card the film has not started, so it
   *  shows play (it read "Pause" and paused the card's timer). Play starts the film from its
   *  start: the launch where the card offers one, as "Start with launch" does; else PROCEED. */
  const filmPlaying = $derived(isPlaying && !openingShown);
  /** A press on the opening card (or play over it) asks for the film: it plays. Reduced motion
   *  only keeps it from starting by itself, so it waited paused and the act opened paused, a second
   *  press needed (operator 2026-12-12, iPhone). */
  const pressPlay = (start: () => void) => () => {
    isPlaying = true;
    start();
  };
  function masterTogglePlay() {
    if (openingShown) {
      pressPlay(launchAvailable && requestedFlightLoaded ? startLaunch : skipOpening)();
      return;
    }
    if (showLaunch || showDescent) {
      isPlaying = !isPlaying;
      track('mission-play-toggle', { id: mission?.name ?? 'unknown', playing: isPlaying });
    } else {
      togglePlay();
    }
  }
  function masterSetSpeed(v: number) {
    if (showLaunch) {
      launchSpeed = v;
      isPlaying = true;
    } else if (showDescent) {
      descentSpeed = v;
      isPlaying = true;
    } else {
      setSpeed(v);
    }
  }
  function onMasterScrub(event: Event) {
    const u = Number((event.target as HTMLInputElement).value);
    applyScrubTarget(masterScrubTarget(u, masterTimeline, !!earthCoast));
  }
  function applyScrubTarget(target: MasterScrubTarget) {
    if (target.phase === 'ascent') {
      // Scrubbing back into the ascent re-mounts LaunchScene fresh (resets any
      // completed warp) and drives it to the scrubbed MET.
      dispatchPhase({ type: 'scrubTo', phase: 'ascent' });
      launchT = fromAscentBar(target.launchT);
    } else if (target.phase === 'descent') {
      // Scrubbing into the tail enters the descent act at the scrubbed EDL time.
      dispatchPhase({ type: 'scrubTo', phase: 'descent' });
      descentT = fromDescentBar(target.descentT);
    } else if (target.phase === 'arrival') {
      // Scrubbing into the arrival band enters (or seeks) the planet-centred act.
      // The act's own start on the clock picks which act plays (Dawn's Vesta or Ceres).
      const s = actSpans[target.act];
      if (s) simDay = s.start;
      dispatchPhase({ type: 'scrubTo', phase: 'arrival' });
      arrivalU = target.arrivalU;
    } else if (target.phase === 'coast') {
      // Cruise band of a Tier-1 Earth-orbit flight = the orbit-coast act (the
      // reducer maps the cruise band → coast when earthCoast is set).
      dispatchPhase({ type: 'scrubTo', phase: 'cruise' });
      coastMetDays = target.coastMetDays;
    } else {
      dispatchPhase({ type: 'scrubTo', phase: 'cruise' });
      simDay = arcTimeline.dep_day + target.cruiseMetDays;
    }
  }
  // ─── Scrubber ──────────────────────────────────────────────────
  // Pause-on-scrub: writing to simDay while isPlaying is true would
  // race the rAF tick (next frame increments simDay over the user's
  // input). Pausing for the duration of the drag stops that.
  let wasPlayingBeforeScrub = false;
  function onScrubStart() {
    if (isPlaying) {
      wasPlayingBeforeScrub = true;
      isPlaying = false;
    } else {
      wasPlayingBeforeScrub = false;
    }
  }
  function onScrubEnd() {
    if (wasPlayingBeforeScrub) isPlaying = true;
    wasPlayingBeforeScrub = false;
  }

  /**
   * #107 Step 6g — click-event-to-jump scrubber. Called when a user
   * clicks a phase marker dot. Sets simDay to (mission depart day +
   * event's MET in days) and pauses the sim so the moment can be
   * examined. The user can press play to resume from there.
   *
   * Mirrors onScrub semantics for state coherence — no animation, just
   * a snap, even outside reduced-motion (reduced-motion users get the
   * same behaviour; the sim was already paused for them).
   */
  /** Wall-clock ms timestamp until which the camera should converge
   *  fast on its sub-phase target. Set by jumpToMet / onScrub so a
   *  scrubber jump across the system (Jupiter → Earth, say) doesn't
   *  spend 6-8 seconds in a slow lerp before the destination shot
   *  resolves. Once the boost window expires, lerp returns to the
   *  cinematic default. */
  let camSnapUntil = 0;

  /**
   * Reset all polish-wave-3 cinematic-beat state to defaults. Single
   * funnel called from each of the mission-load paths
   * (applyMissionAsLoaded, applyScenarioAsLoaded, applyPlanSelection)
   * so a Cassini-after-Voyager swap can't leak a still-future
   * `cine.peakHoldUntil` into the new mission and falsely freeze sim time
   * the moment the user presses play.
   *
   * Reset = the typed `resetCinematicBeatState(cine)` from the module
   * (covers the 13 non-reactive timestamps + flags) plus an explicit
   * reset of the 5 Svelte $state UI bindings (overlay opacities + the
   * chrome flag) — those aren't on `cine` because they need template
   * reactivity, so the module's reset can't touch them.
   */
  function resetCinematicForMissionSwap() {
    resetCinematicBeatState(cine);
    epilogueBlackOpacity = 0;
    inCinematicHeldBeat = false;
    cutBlackOpacity = 0;
    // #82 epilogue state
    epilogueStartedAt = 0;
    epilogueActive = false;
    epilogueCaptionOpacity = 0;
    // #86 v2 opening state — fires fresh on every mission swap.
    // Duration scales with description length + fleet asset count so
    // longer missions get more read time. Base 9.5 s, capped at 22 s.
    openingStartedAt = performance.now();
    openingEnded = false;
    dispatchPhase({ type: 'enterOpening' });
    openingTitleOpacity = 0;
    openingContextOpacity = 0;
    openingFleetOpacity = 0;
    openingMissionHeroUrl = null;
    openingFleetAssets = [];
    const descLen = mission.description?.length ?? 0;
    const refsCount = mission.fleet_refs?.length ?? 0;
    const extra = Math.min(8000, descLen * 25) + refsCount * 800;
    openingDurationMs = Math.min(22000, 9500 + extra);
    // Kick off async asset loads — race-guarded by openingLoadId so
    // a mission swap mid-flight discards the in-flight load.
    if (mission.id) {
      void loadOpeningAssets(mission.id, mission.fleet_refs ?? [], mission.vehicle ?? null);
    } else {
      // A /plan Moon flight names the site it launches from (RFC-046 decision 12).
      const site = (mission.fleet_refs ?? []).filter((r) => r.role === 'launch-site');
      if (site.length > 0) void loadOpeningAssets('', site, null);
    }
  }

  /** #86 v2 — async load mission hero image + per-fleet-ref full
   *  entries with hero paths. Updates openingMissionHeroUrl and
   *  openingFleetAssets when done. Race-guarded against mission swap. */
  async function loadOpeningAssets(
    missionId: string,
    refs: Array<{ id: string; role: 'launcher' | 'spacecraft' | 'payload' | 'launch-site' }>,
    missionVehicle?: string | null,
  ) {
    openingLoadId++;
    const myLoadId = openingLoadId;
    // untrack: this runs from effects; reading page reactively here would
    // re-fire them on every page mutation (see the URL-sync effect below).
    const locale = untrack(() => localeFromPage(page));
    // Mission hero — first image in the gallery (none for a /plan flight).
    try {
      const gallery = missionId ? await getMissionGallery(missionId) : [];
      if (myLoadId !== openingLoadId) return;
      openingMissionHeroUrl = gallery[0] ?? null;
    } catch {
      openingMissionHeroUrl = null;
    }
    if (refs.length === 0) {
      openingFleetAssets = [];
      return;
    }
    // Need fleet index to look up category per ref before getFleet.
    try {
      const fleetIndex = await getFleetIndex();
      if (myLoadId !== openingLoadId) return;
      const loaded = await Promise.all(
        refs.map(async (ref) => {
          const idxEntry = fleetIndex.find((f) => f.id === ref.id);
          if (!idxEntry) return null;
          const fullEntry = await getFleet(ref.id, idxEntry.category, locale);
          if (!fullEntry) return null;
          // Hero image — prefer fleet index's hero_path; fall back to
          // the first image in the fleet gallery (most entries don't
          // populate hero_path but DO have galleries under
          // static/images/fleet-galleries/<id>/). Without this fallback
          // the opening's fleet cards render with no thumbnail.
          // Hero is stored as a FULL URL (with base path) on the asset
          // so the markup can use src={heroPath} without an extra
          // base-prefix step. idxEntry.hero_path lacks the base; we
          // prefix it here. getFleetGallery() already returns full URLs.
          let heroPath: string | null = idxEntry.hero_path ? `${base}/${idxEntry.hero_path}` : null;
          if (!heroPath) {
            try {
              const gallery = await getFleetGallery(ref.id);
              heroPath = gallery[0] ?? null;
            } catch {
              heroPath = null;
            }
          }
          return {
            id: ref.id,
            role: ref.role,
            name: fullEntry.name ?? idxEntry.name,
            tagline: fullEntry.tagline ?? idxEntry.tagline ?? '',
            description: fullEntry.description ?? '',
            heroPath,
          } satisfies OpeningFleetAsset;
        }),
      );
      if (myLoadId !== openingLoadId) return;
      // Fuzzy-match the launcher when mission.fleet_refs lacks one but
      // mission.vehicle names a real fleet entry (e.g. Saturn V, Atlas
      // V 401). Search the index by name; if found, hydrate it as a
      // launcher-role OpeningFleetAsset so it gets the same hero image
      // + bio + clickable link as the spacecraft card. Missions like
      // Cassini (Titan IVB / Centaur) still fall through to the
      // synthetic card because no fleet entry matches.
      const resolved = loaded.filter((x): x is OpeningFleetAsset => x !== null);
      const hasLauncher = resolved.some((a) => a.role === 'launcher');
      const launcherCandidate =
        !hasLauncher && missionVehicle
          ? findFleetEntryByVehicleName(fleetIndex, missionVehicle)
          : null;
      if (launcherCandidate) {
        const fullLauncher = await getFleet(
          launcherCandidate.id,
          launcherCandidate.category,
          locale,
        );
        if (myLoadId !== openingLoadId) return;
        if (fullLauncher) {
          let heroPath: string | null = launcherCandidate.hero_path
            ? `${base}/${launcherCandidate.hero_path}`
            : null;
          if (!heroPath) {
            try {
              const gallery = await getFleetGallery(launcherCandidate.id);
              heroPath = gallery[0] ?? null;
            } catch {
              heroPath = null;
            }
          }
          resolved.push({
            id: launcherCandidate.id,
            role: 'launcher',
            name: fullLauncher.name ?? launcherCandidate.name,
            tagline: fullLauncher.tagline ?? launcherCandidate.tagline ?? '',
            description: fullLauncher.description ?? '',
            heroPath,
          } satisfies OpeningFleetAsset);
        }
      }
      // Sort spacecraft first (the hero asset), then launcher, then site.
      const roleOrder: Record<string, number> = {
        spacecraft: 0,
        payload: 1,
        launcher: 2,
        'launch-site': 3,
      };
      openingFleetAssets = resolved.sort(
        (a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9),
      );
    } catch {
      openingFleetAssets = [];
    }
  }

  /** Loose-match a fleet index entry by vehicle-name string. Lowercases
   *  both sides + strips punctuation/spaces so "Titan IVB / Centaur"
   *  matches "Titan IVB-Centaur" matches "Titan IV-B Centaur". Returns
   *  null if no entry shares meaningful tokens with the input. */
  function findFleetEntryByVehicleName(
    fleetIndex: FleetIndexEntry[],
    vehicle: string,
  ): FleetIndexEntry | null {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    const target = norm(vehicle);
    if (!target) return null;
    const targetTokens = new Set(target.split(' ').filter((t) => t.length >= 2));
    let best: { entry: (typeof fleetIndex)[number]; score: number } | null = null;
    for (const entry of fleetIndex) {
      if (entry.category !== 'launcher') continue;
      const entryTokens = norm(entry.name)
        .split(' ')
        .filter((t) => t.length >= 2);
      let score = 0;
      for (const tok of entryTokens) if (targetTokens.has(tok)) score++;
      if (score >= 2 && (!best || score > best.score)) best = { entry, score };
    }
    return best?.entry ?? null;
  }

  /** #86 v2 — skip the opening sequence on user click. Drops the
   *  opening overlays, ends the dwell, and lets the prelaunch
   *  composition take over for a brief settle before launch fires. */
  function skipOpening() {
    if (!openingShown) return;
    // The reducer forks skipOpening on earthCoast: earth-orbit → ascent (the
    // LaunchScene stays gated on launchProfile until the async load below lands,
    // so no blank flash), everything else → the cruise transfer scene.
    dispatchPhase({ type: 'skipOpening' });
    openingTitleOpacity = 0;
    openingContextOpacity = 0;
    openingFleetOpacity = 0;
    // Earth-orbit missions (Mercury/Vostok/Voskhod/Gemini…) have no interplanetary
    // cruise — their arc is launch → LEO/suborbital coast → reentry. Load the
    // launch profile (the reducer already put us in ascent); the launch's
    // onComplete hands off to CoastScene.
    if (earthCoast && launchAvailable) {
      startLaunch();
      return;
    }
    // Give 600 ms of prelaunch settle so the camera has time to
    // lerp from the wide top-down to the Earth-closeup before sim
    // starts advancing.
    launchDwellUntil = performance.now() + 600;
  }
  /** The opening card's timed end plays the film from its start, as a press of play does: the
   *  launch for every flight that has one, else the cruise (operator, 2026-12-12). It went to the
   *  cruise, so a visitor who only watched never saw Apollo 11 leave the pad, and an Earth-orbit
   *  flight crept from DAY 0 with no launch, which read as a stuck film. The frame calls this every
   *  frame past the end until the act changes, and the launch loads first: once per opening. */
  let openingEnded = false;
  function endOpening() {
    if (openingEnded || !openingShown) return;
    openingEnded = true;
    if (!(launchAvailable && requestedFlightLoaded)) {
      dispatchPhase({ type: 'openingComplete' });
      return;
    }
    startLaunch();
    // A launch that never loads (a missing profile, no network) must not hold the card for good.
    const startedAt = openingStartedAt;
    setTimeout(() => {
      if (openingShown && openingStartedAt === startedAt)
        dispatchPhase({ type: 'openingComplete' });
    }, 10_000);
  }
  // Polish-wave-3 cinematic state — all 13 timestamps + phase-tracking
  // flags live in a single CinematicBeatState instance. The struct
  // + predicates + reset are in $lib/fly-cinematic-beats; per-beat
  // timings live in CINEMATIC_TIMINGS (imported at top of script).
  //
  // What stays as Svelte $state below this block: the reactive UI
  // bindings the template observes — overlay opacities and the
  // chrome-suppression flag. The non-reactive timestamps in cine
  // are read from the raf loop; their changes don't need to drive
  // template re-renders, so $state would be wasted overhead.
  const cine = createCinematicBeatState();

  // W3.5 chrome-suppression flag — drives `.cinematic-hidden` class on
  // HUD stack, scrubber, FD banner, CAPCOM panel.
  let inCinematicHeldBeat = $state(false);
  // The CAPCOM wall: over the cruise and the coast, never over a beat (capcom.ts wallVisible).
  let wallShown = $derived(
    wallVisible(flyAct, inCinematicHeldBeat || frameBeat != null || coastBeat != null),
  );
  // An act with no wall (opening, launch, descent, recovery) leaves CAP unpressed and disabled:
  // a pressed CAP there opened nothing (operator 2026-12-17). A beat does not: the wall returns.
  let capAvailable = $derived(wallVisible(flyAct, false));
  // The phone's tabs ride above the full-frame acts that have their own HUD (coast, descent).
  const tabsOverAct = $derived(showCoast || showDescent);
  // The JPL credit: the cruise's frames only, never a film frame or an act's own scene.
  const showJplSource = $derived(
    !(
      showLaunch ||
      showCoast ||
      showDescent ||
      showArrival ||
      inCinematicHeldBeat ||
      wayHome ||
      deploying ||
      coastDocking ||
      wingedActive
    ),
  );
  // W3.6 cut overlay opacity — driven by animate() each frame.
  let cutBlackOpacity = $state(0);
  // #82 end-of-mission epilogue — fades in from black to a wide top-
  // down system view that shows the entire mission flight path as
  // a static tableau while the planetary system slowly rotates.
  // The "where Cassini went" beat.
  let epilogueStartedAt = 0;
  let epilogueActive = $state(false);
  // A beat on screen: the frame is clean (beat-frame), and its caption is the only text over it. The
  // performance toast waits until it ends (it lay under the phone captions), and a note's caption
  // card stays back (Gemini 8's docking is a note and a beat: the same lines twice). 0.9.17.
  const beatFrame = $derived(
    !!(frameBeat || earthriseFrame || coastBeat || launchSepBeat || launchLiftoffBeat) &&
      !epilogueActive,
  );
  const beatOnScreen = $derived(beatFrame || !!flybyBeatEvent?.note);
  let epilogueBlackOpacity = $state(0);
  let epilogueCaptionOpacity = $state(0);
  // #86 cinematic opening — mirrors the epilogue tableau but at the
  // START of the mission. Wide top-down system view + mission title +
  // agency + dates + 1-sentence story + key stats (vehicle / payload /
  // ∆v / duration) + a curated list of related fleet entries (the
  // spacecraft, launcher, launch-site cross-linked from mission.
  // fleet_refs) fade in over ~5.5 s, hold for 2 s, then the camera
  // lerps toward the Earth-closeup prelaunch composition. The whole
  // flyby reads as a movie: title card + context + body + credits.
  //
  // Timing:
  //   0-1.0s   title (mission name + agency + years) fades in
  //   1.5-3.0s context (story + stats) fades in
  //   3.0-5.5s fleet asset cards fade in (spacecraft / launcher / site)
  //   5.5-7.5s held: audience reads the context
  //   7.5-9.5s title + context + fleet fade OUT, camera lerps from
  //           wide top-down to Earth-closeup prelaunch composition
  //   9.5-13.5s existing W3.3 prelaunch dwell (4 s of static Earth)
  //           then launch fires.
  let openingStartedAt = 0;
  // openingActive is derived from flyAct (see the flight-act block above).
  let openingTitleOpacity = $state(0);
  let openingContextOpacity = $state(0);
  let openingFleetOpacity = $state(0);
  // #86 v2 — adaptive duration. Base 9.5 s + extra time proportional to
  // description length (so longer mission stories get more read time)
  // and a per-fleet-asset second-and-a-half so multi-asset missions
  // get a fair spotlight per item. Capped at 22 s total.
  let openingDurationMs = 9500;
  // #86 v2 — async asset loads. Mission hero image (first gallery
  // photo) + per-fleet-ref full FleetEntry + hero_path. Loaded after
  // applyMissionAsLoaded fires; opening renders with what's available
  // each frame (skeleton placeholders → rich cards as they hydrate).
  let openingMissionHeroUrl = $state<string | null>(null);
  interface OpeningFleetAsset {
    id: string;
    role: 'launcher' | 'spacecraft' | 'payload' | 'launch-site';
    name: string;
    tagline: string;
    description: string;
    heroPath: string | null;
  }
  let openingFleetAssets = $state<OpeningFleetAsset[]>([]);
  let openingLoadId = 0; // race-guard for async loads vs mission swaps
  // Hero sonification — the mission-arc velocity tone (PRD-017). Starts/stops with
  // AUDIO; pitch is fed the live heliocentric speed each frame (see onFrame).
  $effect(() => {
    if (sensory.active('audio')) flyVelocitySon.start();
    else flyVelocitySon.stop();
    return () => flyVelocitySon.stop();
  });

  const jumpToMetCtx: JumpToMetContext = {
    getSimDay: () => simDay,
    setSimDay: (d) => (simDay = d),
    getIsPlaying: () => isPlaying,
    setIsPlaying: (v) => (isPlaying = v),
    getMissionDepDay: () => mission.timeline.dep_day,
    getMissionFlightEvents: () => mission?.flight?.events,
    setCamSnapUntil: (ms) => (camSnapUntil = ms),
    setLaunchDwellUntil: (ms) => (launchDwellUntil = ms),
    getOpeningDurationMs: () => openingDurationMs,
    restartOpening: () => {
      openingStartedAt = performance.now();
      openingEnded = false;
      dispatchPhase({ type: 'enterOpening' });
      openingTitleOpacity = 0;
      openingContextOpacity = 0;
      openingFleetOpacity = 0;
    },
    cine,
    cueSelect: () => cue('select'),
    now: () => performance.now(),
  };
  function jumpToMet(metDays: number) {
    jumpToMetImpl(jumpToMetCtx, metDays);
  }
  function onScrub(event: Event) {
    const t = parseFloat((event.target as HTMLInputElement).value);
    const previousSimDay = simDay;
    simDay = arcTimeline.dep_day + t * arcTotalDays;
    camSnapUntil = performance.now() + 300;
    // W3.6 — scrubber drag that crosses > 1 mission year also
    // triggers the cinematic cut. Continuous-drag scrubs that drift
    // through the year boundary in increments stay under the
    // threshold per-event, so only big jumps fire the cut.
    if (isCinematicCutJump(previousSimDay, simDay)) {
      cine.cutStartedAt = performance.now();
    }
  }

  // ─── Mission loading from URL (?mission=id) ──────────────────────
  // Race-guarded by a monotonic loadId — if a newer URL change comes
  // in while a previous load is in flight, the older promise resolves
  // into a no-op rather than overwriting the newer state.
  let loadFailed = $state(false);
  let currentLoadId = 0;

  // ID of the mission/scenario most recently applied to the page state.
  // Used by the `window.__flyArcHash` test hook to distinguish "first
  // paint shows the default scenario" from "the URL-requested mission
  // has actually been applied" — fixes the v0.6.1 fly-render-validation
  // flake (issue #133). Null until the first apply* function runs.
  let lastAppliedMissionId = $state<string | null>(null);
  // The flight the URL asked for has been applied: its mission, its /plan selection, or (a bare
  // /fly) the default scenario. Before that `mission` is the static default flight (plan A9).
  let requestedFlightLoaded = $derived(
    deepMissionId != null
      ? mission.id === deepMissionId
      : deepPlanUrl
        ? (lastAppliedMissionId?.startsWith('plan-') ?? false)
        : lastAppliedMissionId != null,
  );

  const MISSION_APPLY_DEFAULTS: MissionApplyDefaults = {
    depFallback: defaultScenarioBase.dep_day,
    dvFallback: defaultScenarioBase.dv_total_km_s,
    depLabelFallback: defaultScenarioOverlay.dep_label,
    arrLabelFallback: defaultScenarioOverlay.arr_label,
  };

  // State writers for the apply* paths (write sequences live in $lib/fly/apply-to-page).
  const flyApplyCtx: FlyApplyContext = {
    setArcTimeline: (v) => (arcTimeline = v),
    setIsFreeReturn: (v) => (isFreeReturn = v),
    setIsMoonMission: (v) => (isMoonMission = v),
    setActiveDestination: (v) => (activeDestination = v),
    setCurrentDestMeshId: (v) => (currentDestMeshId = v),
    setCislunarTrajectory: (v) => (cislunarTrajectory = v),
    setInterplanetaryTrajectory: (v) => (interplanetaryTrajectory = v),
    setOutPts: (v) => (outPts = v),
    setRetPts: (v) => (retPts = v),
    setMission: (v) => (mission = v),
    setSimDay: (v) => (simDay = v),
    setSimSpeed: (v) => (simSpeed = v),
    setMissionEvents: (v) => (missionEvents = v),
    setLastAppliedMissionId: (v) => (lastAppliedMissionId = v),
    getFlyUpdaters: () => flyUpdaters,
    resetCinematicForMissionSwap,
    isOpeningActive: () => openingActive,
    getOpeningDurationMs: () => openingDurationMs,
    setLaunchDwellUntil: (ms) => (launchDwellUntil = ms),
    now: () => performance.now(),
    missionDefaults: MISSION_APPLY_DEFAULTS,
    planDefaults: { dvFallback: defaultScenarioBase.dv_total_km_s },
    defaultScenarioId: DEFAULT_SCENARIO_ID,
  };

  function applyMissionAsLoaded(m: Mission, trajectoryOverride?: TrajectoryOverride) {
    // Umami custom event — anonymous, production-host only.
    track('mission-load', {
      id: m.id,
      dest: m.dest,
      status: m.status ?? 'unknown',
      view:
        m.dest === 'MOON' || m.dest === 'EARTH' || m.dest === 'L2' || m.dest === 'L1'
          ? 'cislunar'
          : 'heliocentric',
    });
    completedForId = null; // new mission loaded — re-arm the completion event
    applyMissionToPage(flyApplyCtx, m, trajectoryOverride);
  }

  function applyScenarioAsLoaded(s: LocalizedScenario) {
    applyScenarioToPage(flyApplyCtx, s);
  }

  function applyPlanSelection(
    dest: DestinationId,
    type: PlanSelectionType,
    depDay: number,
    tofDays: number,
    extras?: PlanFlightExtras,
  ) {
    applyPlanSelectionToPage(flyApplyCtx, dest, type, depDay, tofDays, extras);
  }

  function applyPlanSelectionMoon(
    type: PlanSelectionType,
    depDay: number,
    tofDays: number,
    extras?: PlanFlightExtras,
  ) {
    applyPlanSelectionMoonToPage(flyApplyCtx, type, depDay, tofDays, extras);
  }

  /** What /plan hands /fly besides the arc (UXD-042): the destination enum, the moon a
   *  moon flight is going to, and the chosen rocket (`rocket=`) as vehicle, launcher ref and
   *  the payload line, which names the mass the ascent integrates for that launcher. */
  async function planFlightExtras(
    resolved: PlanFlightDestination,
    rocketParam: string | null,
    massKg: number | null = null,
  ): Promise<PlanFlightExtras> {
    const extras: PlanFlightExtras = { dest: resolved.missionDest };
    if (resolved.kind === 'planet' && resolved.targetMoon) extras.targetMoon = resolved.targetMoon;
    const handoff = resolveRocketHandoff(rocketParam);
    if (!handoff) return extras;
    extras.vehicle = handoff.vehicle;
    extras.fleet_refs = handoff.fleetRefs;
    const launcher = resolveLauncher(handoff.fleetRefs, handoff.vehicle);
    const profile = launcher
      ? await loadLaunchProfile(launcher.id, fetch, base, launcher.name).catch(() => null)
      : null;
    // /plan's payload (its rocket check's mass) names the payload; the ascent still integrates the
    // profile's own mass until the arrival act (RFC-044 step 6).
    const payloadKg = massKg ?? profile?.payloadKg ?? null;
    if (payloadKg !== null) extras.payload = genericPayloadLine(m.fly_payload_generic(), payloadKg);
    return extras;
  }

  // The scene reads the Moon at the clock's day and at the timeline's reference day (the frames'
  // moon-local offset): either can lie outside the decades a flight loaded first (Juno's clock
  // scrubbed into its tour; its reference day in 2024), so each loads when needed, and the frames
  // skip the Moon until it has (RFC-046). Keyed on the decades, not the days: the clock moves every
  // frame, its decade rarely.
  let clockMoonDecade = $derived(moonDecadeFor(julianDay(simDayDate(simDay))));
  let refMoonDecade = $derived(moonDecadeFor(julianDay(simDayDate(arcTimeline.flyby_day))));
  $effect(() => {
    void clockMoonDecade;
    void refMoonDecade;
    untrack(() => {
      for (const day of [simDay, arcTimeline.flyby_day])
        if (!moonSceneReady(day)) void ensureMoon(julianDay(simDayDate(day))).catch(dataLoadFailed);
    });
  });

  /** The Moon (RFC-046) for a flight's dates and for the scene clock's present day: the apply
   *  reads the Moon once at the old clock (the camera reset) before the clock moves. */
  function ensureMoonForFlight(jd0: number, jd1: number): Promise<void> {
    return Promise.all([ensureMoon(jd0, jd1), ensureMoon(julianDay(simDayDate(simDay)))]).then(
      () => undefined,
      dataLoadFailed,
    );
  }

  async function loadMissionFromUrl(url: URL): Promise<void> {
    missionLoading = true;
    const load = applyMissionFromUrl(url);
    // applyMissionFromUrl claims its load id before its first await.
    const myLoadId = currentLoadId;
    try {
      await load;
    } finally {
      if (myLoadId === currentLoadId) missionLoading = false;
    }
  }

  async function applyMissionFromUrl(url: URL): Promise<void> {
    loadFailed = false;
    const id = url.searchParams.get('mission');
    const destParam = (url.searchParams.get('dest') ?? '').toLowerCase();
    const typeParam = (url.searchParams.get('type') ?? '').toUpperCase();
    const depParam = url.searchParams.get('dep');
    const tofParam = url.searchParams.get('tof');
    const myLoadId = ++currentLoadId;
    // Small-body targets and Pluto sit on JPL Horizons orbits: fetched data, needed before any apply.
    // The catalog orbiters' arrival conics (6e): without them a film ends as before, so a failed
    // fetch is reported, not fatal.
    await Promise.all([
      ensureHorizonsOrbits().catch(dataLoadFailed),
      ensureFlyArrivals().catch(dataLoadFailed),
    ]);

    // /plan-driven entry: dep + tof set (no mission). dest is
    // optional — /plan omits it when the user picked the default
    // (Mars), so we coalesce missing/empty dest to 'mars'. Synthesise
    // an outbound-only arc to the chosen destination. Every /plan destination
    // resolves: the Moon to the cislunar flight (ADR-085), a planetary moon to
    // its host planet's arc with the moon named (ADR-086), the rest to their own arc.
    if (!id && depParam !== null && tofParam !== null) {
      const resolved = resolvePlanFlightDestination(destParam || 'mars');
      const depDay = Number(depParam);
      const tofDays = Number(tofParam);
      const validPlanParams = Number.isFinite(depDay) && Number.isFinite(tofDays) && tofDays > 0;
      if (resolved && validPlanParams) {
        const massParam = Number(url.searchParams.get('mass'));
        const extras = await planFlightExtras(
          resolved,
          url.searchParams.get('rocket'),
          Number.isFinite(massParam) && massParam > 0 ? massParam : null,
        );
        // A loop transfer (RFC-045); computePlanApply drops it where loops are not charted.
        if (resolved.kind !== 'moon')
          extras.family = parseFamily(
            url.searchParams.get('loops'),
            url.searchParams.get('branch'),
          );
        // The Moon's launch site (RFC-046), Kennedy when absent.
        else extras.site = parseMoonSite(url.searchParams.get('site'));
        // The Moon on the flight's dates (RFC-046): the cislunar scene, the Sun's light, the descent.
        await ensureMoonForFlight(
          MOON_GRID_EPOCH_JD + depDay - 1,
          MOON_GRID_EPOCH_JD + depDay + tofDays + 400,
        );
        if (myLoadId !== currentLoadId) return; // newer load superseded us
        if (resolved.kind === 'moon') {
          applyPlanSelectionMoon(planTypeFromParam(typeParam), depDay, tofDays, extras);
        } else {
          applyPlanSelection(resolved.dest, planTypeFromParam(typeParam), depDay, tofDays, extras);
        }
        return;
      }
      // A heliocentric body /plan does not list (a hand-written /fly URL): its own arc, no rocket.
      const bare = (destParam || 'mars') as DestinationId;
      if (Object.prototype.hasOwnProperty.call(DESTINATIONS, bare) && validPlanParams) {
        applyPlanSelection(bare, planTypeFromParam(typeParam), depDay, tofDays);
        return;
      }
    }

    const locale = localeFromPage(page);
    if (!id) {
      // No ?mission= param → fetch the locale overlay for the default
      // scenario (so non-en-US locales get translated strings); fall
      // back to the static import if even that fails.
      const s = await getScenario(DEFAULT_SCENARIO_ID, locale);
      if (myLoadId !== currentLoadId) return; // newer load superseded us
      if (s) applyScenarioAsLoaded(s);
      return;
    }

    // Try scenarios first (synthesised teaching trajectories), then
    // historical missions on Mars, then Moon. Gate the probe with the
    // known-scenarios whitelist so real mission IDs (e.g. "curiosity")
    // don't trigger a 404 round-trip and dev-server error log noise.
    if (KNOWN_SCENARIO_IDS.has(id)) {
      const scenario = await getScenario(id, locale);
      if (myLoadId !== currentLoadId) return;
      if (scenario) {
        applyScenarioAsLoaded(scenario);
        return;
      }
    }

    // Look the id up in the mission index first so we know which dest
    // folder to fetch. The previous implementation probed mars/ then
    // moon/ unconditionally, which leaked a 404 to the SvelteKit server
    // log (and the smoke test) for every Moon mission. The index is
    // tiny and aggressively cached by data.ts, so this is essentially
    // free.
    const idx = await getMissionIndex();
    if (myLoadId !== currentLoadId) return;
    const entry = idx.find((m) => m.id === id);
    if (entry) {
      const dest = missionDestToDataFolder(entry.dest);
      const m = await getMission(id, dest, locale);
      if (myLoadId !== currentLoadId) return;
      if (m) {
        // The Moon on the mission's dates (RFC-046), launch to arrival and 400 days on.
        const launchJd = julianDay(new Date(m.departure_date));
        if (Number.isFinite(launchJd))
          await ensureMoonForFlight(launchJd - 1, launchJd + (m.transit_days ?? 0) + 400);
        if (myLoadId !== currentLoadId) return;
        // Optional: load the iconic-mission trajectory.json (the same
        // labeled-waypoints file /explore's PATHS layer uses). When
        // present, computeMissionApply uses a Catmull-Rom spline
        // through the waypoints instead of the single Keplerian
        // ellipse — the trajectory then actually passes through each
        // flyby planet at the event MET. Fetched only for missions in
        // TRAJECTORY_IDS or the /fly-only FLY_TRAJECTORY_IDS; the rest use the fallback.
        let trajectoryOverride: TrajectoryOverride | undefined;
        const trajPath = flyTrajectoryPath(id);
        if (trajPath) {
          try {
            const tres = await fetch(`${base}/data/${trajPath}`);
            if (myLoadId !== currentLoadId) return;
            if (tres.ok) {
              const traj = (await tres.json()) as { waypoints?: TrajectoryWaypoint[] };
              if (traj.waypoints && traj.waypoints.length >= 2) {
                trajectoryOverride = { waypoints: traj.waypoints };
              }
            }
          } catch {
            // Silent — offline or a bad file; the fallback ellipse is used.
          }
        }
        if (myLoadId !== currentLoadId) return;
        applyMissionAsLoaded(m, trajectoryOverride);
        return;
      }
    }

    loadFailed = true;
  }

  // Re-sync mission whenever the URL changes (back/forward, or
  // cross-route navigation that lands here with a different ?mission=).
  // ADR-024 contract: "URL is the source of truth on entry."
  //
  // Follow-up 3: dep-track ONLY page.url; isolate the body in
  // untrack() so the many $state writes inside loadMissionFromUrl
  // (outPts, simDay, mission, isMoonMission, …) don't re-fire this
  // effect mid-run. Pre-fix the effect read page reactively via
  // localeFromPage(page) and was thus dirty against every page
  // mutation — that masked URL-change re-fires when the data hadn't
  // changed (rapid SPA swap V2 → V1 → A11 left mission stuck on the
  // first-arrived load while later URL changes silently dropped). The
  // source-of-truth guard also short-circuits same-URL re-fires when
  // SvelteKit batches page updates around HMR / hover-prefetch.
  $effect(() => {
    const url = page.url;
    untrack(() => {
      // Source-of-truth short-circuit: if URL's ?mission= matches what's
      // already loaded, skip. Avoids re-running the full apply chain on
      // unrelated page mutations (locale switch, HMR, hover-prefetch).
      // /plan-driven entries (no ?mission, has ?dep+?tof) still re-run
      // through loadMissionFromUrl — applyPlanSelection is idempotent on
      // identical params, and currentLoadId guards in-flight races.
      const urlMissionId = url.searchParams.get('mission');
      if (urlMissionId !== null && urlMissionId === lastAppliedMissionId) return;
      void loadMissionFromUrl(url);
    });
  });

  onMount(() => {
    if (!container || !canvas2d) return;
    // Before any WebGL context links a program (RFC-042 step 0): the FLY tab lists the links.
    if (readDebugMode()) shaderLinks = installShaderLinkMeter();
    // DEV-only test hook so chrome-devtools-mcp can drive jumpToMet on
    // missions whose flight.events lack labels (Galileo / Juno / Voyager
    // / JUICE / Orrery Demo etc. — labeled events get timeline buttons
    // automatically; unlabeled ones don't). Mirrors __flyDebug's DEV gate.
    if (import.meta.env.DEV) {
      window.__flyJumpToMet = jumpToMet;
      // Race-free test hook for the auto-zoom / hero-composition pipeline.
      // Unlike __flyJumpToMet, this skips the upstream input concerns
      // (iconic-moment biasing via biasJumpToIconicMoment, 700 ms snap-cut
      // via camSnapUntil, peakHold state clearing) and writes simDay +
      // pauses directly. Everything downstream — auto-zoom lerp, scene
      // render, hero detector — runs identically to a real user landing
      // at the same MET. Used by automated tests when chrome-devtools-mcp
      // shares its browser with another agent that would otherwise race
      // pause/click events. Whatever the scene composes here is also what
      // the user sees, minus the input animations.
      // Launch-phase seek for automated checks: ascent MET in seconds (negative = countdown),
      // paused there, so a check can look at staging beats without racing the clock.
      window.__flyLaunchT = (t: number) => {
        if (!Number.isFinite(t)) return;
        launchT = t;
        isPlaying = false;
      };
      // Earth-orbit coast seek, paused (a mid-coast docking plays when the clock is played across it)
      window.__flyCoastDays = (days: number) => {
        if (!Number.isFinite(days) || days < 0) return;
        coastMetDays = days;
        isPlaying = false;
      };
      // Descent seek, paused (seconds from the start of the descent act): storyboards render
      // landed frames without playing the whole descent on a CPU renderer.
      window.__flyDescentT = (t: number) => {
        if (!Number.isFinite(t) || t < 0) return;
        descentT = Math.min(descentDurationS, t);
        isPlaying = false;
      };
      window.__flySetSimDay = (met: number) => {
        if (!Number.isFinite(met) || met < 0) return;
        simDay = mission.timeline.dep_day + met;
        isPlaying = false;
        // A seek, as jumpToMet: a hold still running belongs to the moment left behind.
        cine.cruiseHoldUntil = 0;
        cine.afterglowUntil = 0;
      };
      // Cislunar diagnostic snapshot — mirror of __flyDebug for the
      // cislunar branch (which is gated out of helio __flyDebug via
      // !isMoonMission). Lets automated tests see active phase,
      // camera position, and the active hero event without spelunking
      // through Three.js scene refs.
      window.__flyCislunarDebug = () => ({
        simDay,
        depDay: mission?.timeline?.dep_day,
        met: simDay - (mission?.timeline?.dep_day ?? 0),
        isMoonMission,
        cislunarTrajectory: cislunarTrajectory
          ? {
              phases: cislunarTrajectory.phases.map((p) => ({
                type: p.type,
                start: p.start_met_days,
                end: p.end_met_days,
                pointCount: p.points.length,
              })),
              closestApproachKm: cislunarTrajectory.closest_approach_km,
            }
          : null,
        camPos: {
          x: cislunarCamera?.position.x,
          y: cislunarCamera?.position.y,
          z: cislunarCamera?.position.z,
        },
        camTarget: {
          x: flyCam.cislunarCamTarget.x,
          y: flyCam.cislunarCamTarget.y,
          z: flyCam.cislunarCamTarget.z,
        },
        camR: flyCam.cislunarCamR,
        autoZoomActive: flyCam.autoZoomActive,
        lastAutoZoomPhase: flyCam.lastAutoZoomPhase,
        moonInScenePos: {
          x: cislunarMoon?.position.x,
          y: cislunarMoon?.position.y,
          z: cislunarMoon?.position.z,
        },
        spacecraftPos: {
          x: cislunarSpacecraft?.position.x,
          y: cislunarSpacecraft?.position.y,
          z: cislunarSpacecraft?.position.z,
        },
        // The globe's turn and the Sun (cislunar-sun.ts): which face of Earth the crew sees.
        earthQuat: cislunarScene?.getObjectByName('cislunar-earth')?.quaternion.toArray(),
        sunPos: cislunarScene?.getObjectByName('cislunar-sun')?.position.toArray(),
      });
      // Tier-1 Earth-orbit re-entry diagnostic (RFC-034 §13) — the pad→coast→
      // re-entry counterpart of __flyCislunarDebug, for chrome-devtools + e2e.
      window.__flyReentryDebug = () => ({
        phase: showLaunch
          ? 'launch'
          : showCoast
            ? 'coast'
            : showDescent
              ? 'descent'
              : showRecovery
                ? 'recovery'
                : 'idle',
        earthCoast: earthCoast
          ? {
              capsuleId: earthCoast.capsuleId,
              suborbital: !!earthCoast.suborbital,
              apogeeKm: earthCoast.apogeeKm,
              perigeeKm: earthCoast.perigeeKm,
              inclinationDeg: earthCoast.inclinationDeg,
              revolutions: earthCoast.revolutions,
              coastDurationDays,
            }
          : null,
        coastFrac,
        coastMetDays,
        liveRev: earthCoast
          ? Math.min(earthCoast.revolutions, Math.floor(coastFrac * earthCoast.revolutions) + 1)
          : 0,
        renderedLoops: earthCoast
          ? earthCoast.suborbital
            ? 0
            : Math.min(LEO_LOOP_CAP, earthCoast.revolutions)
          : 0,
        masterU,
        coastAscentFrac,
        descent: descentSummaryFly
          ? {
              t: descentT,
              durationS: descentDurationS,
              // Entry peak (before the first parachute); the canopy opens in one step in the model,
              // so the whole-descent peak is the chute's opening shock (ADR-088 amendment, 0.9.17).
              peakG: descentSummaryFly.entryPeakDecel.g,
              descentPeakG: descentSummaryFly.peakDecel.g,
              touchdownMs: descentSummaryFly.touchdownVelocityMs,
              success: descentSummaryFly.touchdownSuccess,
            }
          : null,
        recovery: showRecovery ? recoveryOutcome.eyebrow : null,
      });
    }

    // Single registry for every listener + disposable this scene
    // owns. /fly carries 17 layer-stop callbacks + 9 input listeners
    // + scene / texture / renderer disposes; routing them all through
    // the LIFO registry keeps the cleanup block readable.
    // See $lib/three/route-lifecycle.
    const lifecycle = createRouteLifecycle();

    // ──────────────────────────────────────────────────────────────
    // 3D — heliocentric Three.js scene. Units = AU × SCALE_3D.
    // Static scene setup (scene, camera, renderer, lights, Sun, star
    // field, Earth + destination meshes + orbit rings, destination-
    // swap method) lives in $lib/three/fly-helio-scene (W9 wave A).
    // Mission-specific layers (tubes, dep/arr markers, label sprites,
    // historical-Mars arcs, science overlays) stay in this component
    // for now — extracted in wave B as the per-frame updater factory.
    // ──────────────────────────────────────────────────────────────
    // Resolve graphics quality tier — auto-detect (cached from prior
    // session) or read user choice or URL override. Drives every
    // gross knob (pixelRatio, bloom on/off, sphere segments, particle
    // counts) so a single dial demotes the whole pipeline gracefully
    // on a low-end GPU. See src/lib/quality/quality-tier.ts.
    const quality = resolveQualitySync(page.url);
    // Surface the active tier to the Settings panel for display.
    activeQualityTier = quality.tier;
    // Kick off detect-gpu in the background; the result populates
    // localStorage so the NEXT page load can resolve the right tier
    // synchronously. First-ever visit gets a `medium` baseline.
    void kickOffBackgroundDetect();
    // Runtime adaptive — tick this once per frame inside animate().
    // The onStruggle callback surfaces a toast suggesting a demotion;
    // user decides whether to apply. Skip entirely on the `minimal`
    // tier (we're already at the floor — nothing to suggest) and when
    // the tier was chosen, in Settings or by ?quality= (respect intent).
    const demotionOffered = offersDemotion(resolveQualitySource(page.url));
    const frameMonitor = attachFrameMonitor({
      onStruggle: (avg: number) => {
        const next = nextLowerTier(quality.tier);
        if (!next || !demotionOffered) return;
        perfToastAvgMs = avg;
        perfToastSuggestedTier = next;
        perfToastVisible = true;
      },
    });
    // ──────────────────────────────────────────────────────────────
    // 3D scene host (RFC-036 WS-B/1c) — heliocentric + cislunar scenes, the
    // reactive overlay layers, per-mission overlays, spacecraft sprite + plume,
    // and the cinematic camera controller. Live page reads thread in as getter
    // closures; every ref returns on the handle. Component-$state a module can't
    // write (DebugPanel live* passes, mission-swap `let`s, moon-mesh refs) is
    // assigned from the handle below.
    // ──────────────────────────────────────────────────────────────
    const sceneHost = createFlySceneHost({
      container,
      quality,
      cine,
      getArcTimeline: () => arcTimeline,
      getMission: () => mission,
      getIsMoonMission: () => isMoonMission,
      getActiveDestination: () => activeDestination,
      getSimDay: () => simDay,
      getSimSpeed: () => simSpeed,
      getViewMode: () => viewMode,
      getOutPts: () => outPts,
      getRetPts: () => retPts,
      getCislunarTrajectory: () => cislunarTrajectory,
      getEpilogueActive: () => epilogueActive,
      getOpeningActive: () => openingActive,
      getOpeningStartedAt: () => openingStartedAt,
      getOpeningDurationMs: () => openingDurationMs,
      getCamSnapUntil: () => camSnapUntil,
      getCurrentDestMeshId: () => currentDestMeshId,
      setCurrentDestMeshId: (id: DestinationId) => (currentDestMeshId = id),
      getFlyUpdaters: () => flyUpdaters,
    });
    const {
      helioHandles,
      scene,
      camera,
      baseFov,
      renderer,
      sunCore,
      earthMesh,
      marsMesh,
      earthOrbitLine,
      applyDestinationVisuals,
      cislunarHandles,
      cislunarScene,
      cislunarCamera,
      SCALE_CISLUNAR,
      cislunarMoon,
      cisGravEarthArrow,
      cisGravMoonArrow,
      cisVelocityArrow,
      cisCentripetalArrow,
      cisPeriMarker,
      cisApoMarker,
      cisCoastLine,
      cisReactive,
      cislunarMoonFrameGroup,
      cislunarSpacecraft,
      cislunarPhaseLines,
      rebuildCislunarLines,
      updateCislunarLineProgress,
      updateCislunarSpacecraft,
      rebuildCislunarAnnotations,
      helioMission,
      helioReactive,
      earthSoI,
      marsSoI,
      moonSoI,
      gravArrowEarth,
      gravArrowSun,
      velocityArrow,
      centripetalArrow,
      coastLine,
      moonMesh,
      recomputeApsides,
      scSprite,
      plumeMesh,
      plumeMat,
      flyCam,
    } = sceneHost;
    warmCruise = () => {
      const lazy = shadersLazy(new URL(window.location.href));
      const mode = pickWarmMode(renderer, !lazy);
      // Into the target each scene really draws into (fly-frame-runner's render chain): the helio
      // scene through the composer on the tiers with post-processing, else straight to the canvas,
      // as the cislunar scene always is. No hidden frame: the cruise is on screen under the card.
      const target = quality.postEnabled ? helioHandles.composer.readBuffer : null;
      // The clocks hold until it ends (ADR-106): a SKIP inside its ~2 s left the rest to link
      // once the film had started.
      const run = (cruiseRun += 1);
      cruiseWarming = mode !== 'off';
      const beatViews = prepareBeatViews?.(mission.id ?? '') ?? [];
      void warmShaders(renderer, scene, camera, { target, mode })
        .then(() =>
          isMoonMission
            ? warmShaders(renderer, cislunarScene, cislunarCamera, { target: null, mode })
            : null,
        )
        .then(async () => {
          for (const v of beatViews) {
            v.before?.();
            await warmShaders(renderer, v.scene, v.camera, { target: null, mode });
          }
          const tour = await loadTour(mission.id, mission.arrival?.body);
          if (tour) await warmShaders(renderer, tour.scene, tour.camera, { target: null, mode });
        })
        .catch(() => undefined)
        .finally(() => {
          if (run === cruiseRun) cruiseWarming = false;
        });
    };
    earthriseCam = flyCam;
    // Backflow — component $state a $lib module can't write. DebugPanel "Rendering"
    // tab live* passes + the mission-swap `let`s the page's $effects bind + the
    // moon-mesh refs, assigned from the scene-host handle.
    liveRenderer = renderer;
    liveQuality = quality;
    liveQualitySource = resolveQualitySource(page.url);
    liveBloomPass = helioHandles.bloomPass;
    liveBokehPass = helioHandles.bokehPass;
    liveFilmPass = helioHandles.filmPass;
    liveVignettePass = helioHandles.vignettePass;
    liveSkydomeMesh = helioHandles.skydomeMesh;
    liveSunLensFlareGroup = helioHandles.sunLensFlare?.group ?? null;
    liveFrameMonitor = frameMonitor;
    cislunarMoonMeshRef = cislunarMoon;
    cislunarMoonFrameGroupRef = cislunarMoonFrameGroup;
    outLine = helioMission.outLine;
    retLine = helioMission.retLine;
    depMarker = helioMission.depMarker;
    arrMarker = helioMission.arrMarker;
    retMarker = helioMission.retMarker;
    moonOrbitRing = helioMission.moonOrbitRing;
    depLabelSprite = helioMission.depLabelSprite;
    arrLabelSprite = helioMission.arrLabelSprite;
    retLabelSprite = helioMission.retLabelSprite;
    // Page-owned state that lived in the old camera block but belongs with the
    // frame loop / input handlers (montage cut-detection, flyby constants, drag).
    let lastMontageShotKind: ShotKind | null = null;
    const FLYBY_PEAK_DAYS = 4;
    const FLYBY_OVERRIDES: Record<
      string,
      { spriteScale: number; modelScale: number; toCameraR: number }
    > = {
      // With camera 5× body radius back, there is real room to put
      // the ship in foreground space. Each composition tunes its own
      // numbers — references vary (Cassini-Saturn vs Juno-Jupiter
      // vs Pioneer-Jupiter aren't the same shot).
      //
      //   spriteScale: sprite glyph size (cruise default = 2.5)
      //   modelScale:  per-mission 3D-model size (cruise default = 1.5)
      //   toCameraR:   push-toward-camera as a multiple of body radius;
      //                higher = ship closer to camera, lower = ship
      //                closer to planet. With FLYBY_BODY_R_MULTIPLIER=5
      //                a value of 0.5 puts the ship at 4.5×r from the
      //                camera (well clear of even Cassini's longest
      //                magnetometer-boom extent at modelScale=1.0).
      mercury: { spriteScale: 1.5, modelScale: 1.0, toCameraR: 0.5 },
      venus: { spriteScale: 1.5, modelScale: 1.0, toCameraR: 0.5 },
      earth: { spriteScale: 1.6, modelScale: 1.1, toCameraR: 0.5 },
      mars: { spriteScale: 1.5, modelScale: 1.0, toCameraR: 0.5 },
      // Gas giants — bigger body radius means the absolute camera
      // distance is bigger too, so the ship can carry slightly more
      // intrinsic scale before its booms catch the camera plane.
      jupiter: { spriteScale: 2.2, modelScale: 1.8, toCameraR: 0.5 },
      // Saturn's ring system extends well beyond the planet's visual
      // radius — at the default 0.5 push, Cassini reads tiny against
      // the rings. Bump the model scale + push the ship harder toward
      // camera so the spacecraft re-takes hero status; the rings sit
      // as a dramatic mid-frame backdrop instead of swallowing the ship.
      // Polish-wave-2 (2026-06): toCameraR bumped 0.7 → 0.9 so Cassini
      // is unambiguously in foreground space, the way Wernquist's
      // Grand Finale illustrations frame it.
      saturn: { spriteScale: 2.4, modelScale: 2.4, toCameraR: 0.9 },
      uranus: { spriteScale: 1.7, modelScale: 1.3, toCameraR: 0.5 },
      neptune: { spriteScale: 1.7, modelScale: 1.3, toCameraR: 0.5 },
    };
    const el3d = renderer.domElement;
    // Pointer/touch camera input handlers (RFC-036 WS-B/1c) — mouse orbit/pan,
    // wheel zoom, one-finger orbit / two-finger pinch-zoom+pan. Owns its own drag
    // bookkeeping; the frame loop reads flyInput.isDrag / .touchActive each tick.
    const flyInput = createFlyInputHandlers({
      el3d,
      flyCam,
      getViewMode: () => viewMode,
      scaleCislunar: SCALE_CISLUNAR,
      lifecycle,
    });

    const onResize = () => {
      if (!container) return;
      const ratio = container.clientWidth / container.clientHeight;
      camera.aspect = ratio;
      camera.updateProjectionMatrix();
      cislunarCamera.aspect = ratio;
      cislunarCamera.fov = portraitFov(CISLUNAR_FOV, ratio);
      cislunarCamera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      // EffectComposer maintains its own back-buffer at canvas size;
      // resize it together with the renderer so the post-processing
      // passes don't render at a stale resolution.
      helioHandles.composer.setSize(container.clientWidth, container.clientHeight);
    };
    lifecycle.on(window, 'resize', onResize);
    // A beat frame takes the nav's strip too, so the canvas follows its box, not only the window.
    const containerRo = new ResizeObserver(onResize);
    if (container) containerRo.observe(container);
    lifecycle.add(() => containerRo.disconnect());

    // W9 wave B: assemble the typed updater handle. Mirrors the 9
    // freestanding `*Ref` assignments above so callers can address
    // one typed object instead of nine nullable refs. Future commits
    // migrate callers off the freestanding refs onto flyUpdaters.*.
    flyUpdaters = {
      helio: {
        rebuildTubeGeometry: buildTubeGeometry,
        apsidesRecompute: recomputeApsides,
        resetCamera: flyCam.helioResetCamera,
        applyDestination: applyDestinationVisuals,
        setContextPlanetsVisible: helioHandles.setContextPlanetsVisible,
        setHillSpheresVisible: helioHandles.setHillSpheresVisible,
        setLagrangePointsVisible: helioHandles.setLagrangePointsVisible,
        updateHillSphereForBody: helioHandles.updateHillSphereForBody,
        setMagnetospheresVisible: helioHandles.setMagnetospheresVisible,
        updateMagnetosphereForBody: helioHandles.updateMagnetosphereForBody,
        setMoonsVisible: helioHandles.setMoonsVisible,
        updateMoonsForParent: helioHandles.updateMoonsForParent,
        setSpacecraftModel: (id: string) => {
          helioMission.applyMissionSpacecraftModel(id);
          cisReactive.setCislunarSpacecraftModel(id);
        },
        refreshLabelSprites: helioMission.refreshSpriteTextures,
      },
      cislunar: {
        rebuildLines: rebuildCislunarLines,
        rebuildAnnotations: rebuildCislunarAnnotations,
        updateSpacecraft: updateCislunarSpacecraft,
        updateLineProgress: updateCislunarLineProgress,
      },
    };

    // RFC-036 WS-B/1b — the per-frame runner lives in $lib/three/fly-frame-runner.
    // The frame reads AND writes component $state the template binds to; a module
    // can't touch component $state, so those thread through `frameBridge` (get/set
    // accessors; $derived are read-only getters). Every scene ref / handle / updater
    // passes by reference via `frameRefs`. Byte-identical to the old inline onFrame.
    const frameBridge = {
      get activeDestination() {
        return activeDestination;
      },
      set activeDestination(v) {
        activeDestination = v;
      },
      get arcTimeline() {
        return arcTimeline;
      },
      set arcTimeline(v) {
        arcTimeline = v;
      },
      get cislunarTrajectory() {
        return cislunarTrajectory;
      },
      set cislunarTrajectory(v) {
        cislunarTrajectory = v;
      },
      get coastMetDays() {
        return coastMetDays;
      },
      set coastMetDays(v) {
        coastMetDays = v;
      },
      get conicStateCislunar() {
        return conicStateCislunar;
      },
      set conicStateCislunar(v) {
        conicStateCislunar = v;
      },
      get container() {
        return container;
      },
      set container(v) {
        container = v;
      },
      get cutBlackOpacity() {
        return cutBlackOpacity;
      },
      set cutBlackOpacity(v) {
        cutBlackOpacity = v;
      },
      get debugCamTargetWorld() {
        return debugCamTargetWorld;
      },
      set debugCamTargetWorld(v) {
        debugCamTargetWorld = v;
      },
      get debugCamWorld() {
        return debugCamWorld;
      },
      set debugCamWorld(v) {
        debugCamWorld = v;
      },
      get debugMontageShot() {
        return debugMontageShot;
      },
      set debugMontageShot(v) {
        debugMontageShot = v;
      },
      get descentProfile() {
        return descentProfile;
      },
      get wingedReady() {
        return wingedProfile != null;
      },
      set descentProfile(v) {
        descentProfile = v;
      },
      get landingDay() {
        return landingDay(mission, arcTimeline, missionDescentProfile?.body);
      },
      get descentDue() {
        return descentDue({
          simDay,
          landingDay: landingDay(mission, arcTimeline, missionDescentProfile?.body),
          lateBy: landsMidFilm(mission.id) ? 2 : undefined,
          arrDay: arcTimeline.arr_day,
          wayHomeDone,
          hasSplashdown: splashdownProfile != null && !splashdownActive,
        });
      },
      enterSplashdown,

      get descentSpeed() {
        return descentSpeed;
      },
      set descentSpeed(v) {
        descentSpeed = v;
      },
      get descentT() {
        return descentT;
      },
      set descentT(v) {
        descentT = v;
      },
      get epilogueActive() {
        return epilogueActive;
      },
      set epilogueActive(v) {
        epilogueActive = v;
      },
      get epilogueCaptionOpacity() {
        return epilogueCaptionOpacity;
      },
      set epilogueCaptionOpacity(v) {
        epilogueCaptionOpacity = v;
      },
      get epilogueBlackOpacity() {
        return epilogueBlackOpacity;
      },
      set epilogueBlackOpacity(v) {
        epilogueBlackOpacity = v;
      },
      get fdPhaseMarkerScreens() {
        return fdPhaseMarkerScreens;
      },
      set fdPhaseMarkerScreens(v) {
        fdPhaseMarkerScreens = v;
      },
      get inCinematicHeldBeat() {
        return inCinematicHeldBeat;
      },
      set inCinematicHeldBeat(v) {
        inCinematicHeldBeat = v;
      },
      get isMoonMission() {
        return isMoonMission;
      },
      get launchUtcMs() {
        return launchInstant?.utcMs ?? null;
      },
      set isMoonMission(v) {
        isMoonMission = v;
      },
      get cruiseHandoff() {
        return launchHandoff || actExit.active;
      },
      get isPlaying() {
        return isPlaying;
      },
      get shadersWarming() {
        return actWarming || cruiseWarming;
      },
      set isPlaying(v) {
        isPlaying = v;
      },
      get launchSpeed() {
        return launchSpeed;
      },
      set launchSpeed(v) {
        launchSpeed = v;
      },
      get launchT() {
        return launchT;
      },
      set launchT(v) {
        launchT = v;
      },
      get milestoneScreens() {
        return milestoneScreens;
      },
      set milestoneScreens(v) {
        milestoneScreens = v;
      },
      get mission() {
        return mission;
      },
      set mission(v) {
        mission = v;
      },
      get openingContextOpacity() {
        return openingContextOpacity;
      },
      set openingContextOpacity(v) {
        openingContextOpacity = v;
      },
      get openingFleetOpacity() {
        return openingFleetOpacity;
      },
      set openingFleetOpacity(v) {
        openingFleetOpacity = v;
      },
      get openingTitleOpacity() {
        return openingTitleOpacity;
      },
      set openingTitleOpacity(v) {
        openingTitleOpacity = v;
      },
      get outPts() {
        return outPts;
      },
      set outPts(v) {
        outPts = v;
      },
      get phaseMarkerScreens() {
        return phaseMarkerScreens;
      },
      set phaseMarkerScreens(v) {
        phaseMarkerScreens = v;
      },
      get reducedMotion() {
        return reducedMotion;
      },
      set reducedMotion(v) {
        reducedMotion = v;
      },
      get retPts() {
        return retPts;
      },
      set retPts(v) {
        retPts = v;
      },
      get simDay() {
        return simDay;
      },
      set simDay(v) {
        simDay = v;
      },
      get simSpeed() {
        return simSpeed;
      },
      set simSpeed(v) {
        simSpeed = v;
      },
      get view() {
        return view;
      },
      set view(v) {
        view = v;
      },
      get canvas2d() {
        return canvas2d;
      },
      set canvas2d(v) {
        canvas2d = v;
      },
      get camSnapUntil() {
        return camSnapUntil;
      },
      set camSnapUntil(v) {
        camSnapUntil = v;
      },
      get epilogueStartedAt() {
        return epilogueStartedAt;
      },
      set epilogueStartedAt(v) {
        epilogueStartedAt = v;
      },
      get openingStartedAt() {
        return openingStartedAt;
      },
      set openingStartedAt(v) {
        openingStartedAt = v;
      },
      get openingDurationMs() {
        return openingDurationMs;
      },
      set openingDurationMs(v) {
        openingDurationMs = v;
      },
      get launchDwellUntil() {
        return launchDwellUntil;
      },
      set launchDwellUntil(v) {
        launchDwellUntil = v;
      },
      get currentDestMeshId() {
        return currentDestMeshId;
      },
      set currentDestMeshId(v) {
        currentDestMeshId = v;
      },
      get lastMontageShotKind() {
        return lastMontageShotKind;
      },
      set lastMontageShotKind(v) {
        lastMontageShotKind = v;
      },
      get isDrag() {
        return flyInput.isDrag;
      },
      get touchActive() {
        return flyInput.touchActive;
      },
      get coastDurationDays() {
        return coastDurationDays;
      },
      get coastDockAtDays() {
        return coastDockAtDays;
      },
      get descentDurationS() {
        return descentDurationS;
      },
      get descentSepTimes() {
        return descentSepTimes;
      },
      get earthCoast() {
        return earthCoast;
      },
      get heliocentricKms() {
        return heliocentricKms;
      },
      get interplanetaryPhaseMarkers() {
        return interplanetaryPhaseMarkers;
      },
      get launchDurationS() {
        return launchDurationS;
      },
      get launchCoastWarp() {
        return launchCoastWarpFly;
      },
      get launchSepTimes() {
        return launchSepTimes;
      },
      get launchPlayClock() {
        return launchPlayClockFly;
      },
      get descentPlayClock() {
        return descentPlayClockFly;
      },
      get phaseMarkers() {
        return phaseMarkers;
      },
      get viewMode() {
        return viewMode;
      },
      get showLaunch() {
        return showLaunch;
      },
      get showCoast() {
        return showCoast;
      },
      get showArrival() {
        return showArrival;
      },
      get hasArrivalAct() {
        // A film that flies on ends on its own epilogue, years after its act.
        return mission.arrival != null && !arrivalFliesOn;
      },
      get arrivalStartDay() {
        return arrivalStartDay;
      },
      get tourView() {
        return tourView;
      },
      get tourFromDay() {
        return arrivalSpan?.end ?? Infinity;
      },
      get arrivalEndDay() {
        return arrivalFliesOn && arrivalSpan ? arrivalSpan.end : null;
      },
      get showDescent() {
        return showDescent;
      },
      get openingActive() {
        return openingActive;
      },
      get hasPhaseMarkers() {
        return hasPhaseMarkers;
      },
      get oiBurnRecorded() {
        return oiBurn != null;
      },
      get oiBurningKind() {
        return oiFiring && oiBurn ? oiBurn.kind : null;
      },
      get cruiseHoldTriggerSimDay() {
        return cruiseHoldTriggerSimDay;
      },
    };
    const frameRefs = {
      scene,
      camera,
      renderer,
      cislunarScene,
      cislunarCamera,
      flyCam,
      helioHandles,
      helioReactive,
      cine,
      outLine,
      retLine,
      scSprite,
      plumeMesh,
      plumeMat,
      earthMesh,
      marsMesh,
      moonMesh,
      earthSoI,
      marsSoI,
      moonSoI,
      gravArrowEarth,
      gravArrowSun,
      velocityArrow,
      centripetalArrow,
      coastLine,
      moonOrbitRing,
      depMarker,
      arrMarker,
      retMarker,
      depLabelSprite,
      arrLabelSprite,
      retLabelSprite,
      sunCore,
      earthOrbitLine,
      cislunarMoonMeshRef,
      cislunarMoonFrameGroupRef,
      cislunarPhaseLines,
      cisCoastLine,
      cisGravEarthArrow,
      cisGravMoonArrow,
      cisVelocityArrow,
      cisCentripetalArrow,
      cisPeriMarker,
      cisApoMarker,
      helioMission,
      baseFov,
      frameMonitor,
      quality,
      FD_STAGES,
      flyUpdaters,
      dispatchPhase,
      endOpening,
      startDescent,
      startCoastDock,
      FLYBY_OVERRIDES,
      FLYBY_PEAK_DAYS,
      SCALE_CISLUNAR,
    };
    const frameRunner = createFlyFrameRunner(frameBridge, frameRefs);
    prepareBeatViews = frameRunner.prepareBeatViews;
    lifecycle.add(frameRunner.dispose);
    // The runner keeps its own reduced-motion rules (bridge.reducedMotion); the loop only times.
    const loop = createAnimateLoop({ onFrame: frameRunner.frame, reducedMotion: () => false });
    lifecycle.add(loop.cleanup);
    loop.start();

    // Disposables that aren't a listener live in the same chain. LIFO
    // drain so renderer / el3d teardowns run last; layer-stop watches
    // are only present when their corresponding overlay registered.
    lifecycle.add(() => frameMonitor.stop());
    // Helio + cislunar science-layer listeners unsubscribe via the reactive-layer
    // dispose() handles (RFC-036 WS-B) — including the cislunar lens watch.
    lifecycle.add(helioReactive.dispose);
    lifecycle.add(cisReactive.dispose);
    lifecycle.add(() => disposeScene(scene));
    // ADR-058: dispose the cislunar scene's GPU resources too.
    lifecycle.add(() => disposeScene(cislunarScene));
    // ADR-073 Layer B — dispose lazy 4K textures held in closures
    // (not reachable through cislunarScene's scene graph).
    lifecycle.add(() => cislunarHandles.disposeLod());
    lifecycle.add(() => renderer.dispose());
    // Force immediate WebGL context release (#363) — dispose() alone keeps
    // the context + GPU memory resident until lazy GC, piling up across
    // navigations. Mirrors disposeSceneRenderer.
    lifecycle.add(() => renderer.forceContextLoss());
    lifecycle.add(() => el3d.remove());

    cleanup = () => lifecycle.cleanup();
  });

  onDestroy(() => {
    cleanup?.();
    stopReducedMotionWatch();
  });
</script>

<svelte:head>
  <title>{m.fly_page_title()}</title>
  <meta name="description" content={metaDescription(m.landing_card_fly_desc())} />
</svelte:head>
<VisuallyHiddenH1 title={m.fly_page_title()} />

<!-- Launch pre-roll overlay (opt-in ?launch=1). Self-contained; dismisses to reveal the transfer scene. -->
{#if showLaunch && deploying && deployProfile}
  <!-- Only the Shuttle deploys and the dockings play it: its scene loads on demand (route budget). -->
  {#await import('$lib/components/DeployScene.svelte') then { default: DeployScene }}
    <DeployScene
      profile={deployProfile}
      missionName={mission.name}
      {hudHidden}
      onComplete={(endMetS) => actExit.run(() => endDeploy(endMetS))}
    />
  {/await}
{:else if showLaunch && launchProfile}
  <LaunchScene
    profile={launchProfile}
    mission={launchDossier}
    {hudHidden}
    onToggleHud={toggleHud}
    bind:t={launchT}
    bind:playing={isPlaying}
    bind:speed={launchSpeed}
    {launchInstant}
    {launchPadSpec}
    onDirectorDebug={(d) => (launchDirectorDebug = d)}
    onCut={seamCut}
    onWarming={(on) => (actWarming = on)}
    externalClock={true}
    liftoffCaption={liftoffBeatEvent}
    separationCaption={separationBeatEvent}
    onComplete={() =>
      actExit.run(() => {
        // ascent → coast (Tier-1 Earth-orbit: loop Earth → re-entry) or → cruise
        // (interplanetary transfer). The reducer forks on earthCoast; showCoast /
        // the cruise fallback follow flyAct. Keep playing so the one continuous
        // timeline from MET 0 flows across the seam. A Shuttle deploy plays first (endDeploy).
        if (startDeploy()) return;
        if (earthCoast) {
          dispatchPhase({ type: 'launchComplete' });
          coastMetDays = 0;
          isPlaying = true;
          return;
        }
        // The ascent's last frame holds until the cruise has drawn once framed on Earth, or the
        // cut opened on its old wide shot with Earth a dot (Apollo 17).
        if (launchHandoff) return;
        launchHandoff = true;
        cruiseFromLaunchEnd();
        requestAnimationFrame(() => {
          launchHandoff = false;
          dispatchPhase({ type: 'launchComplete' });
          isPlaying = true;
        });
      })}
  />
{/if}

{#if showCoast && coastDocking && coastDockProfile}
  {#await import('$lib/components/DeployScene.svelte') then { default: DeployScene }}
    <DeployScene
      profile={coastDockProfile}
      missionName={mission.name}
      {hudHidden}
      onComplete={() => actExit.run(endCoastDock)}
    />
  {/await}
{:else if showCoast && earthCoast}
  {#await loadCoastScene() then { default: CoastScene }}
    <CoastScene
      coast={earthCoast}
      missionName={mission.name}
      agency={mission.agency ?? mission.agency_full ?? ''}
      hudHidden={hudHidden || coastBeat != null}
      onToggleHud={toggleHud}
      onWarming={(on) => (actWarming = on)}
      externalClock={true}
      t={coastFrac}
      events={missionEvents}
      insertMetS={coastInsertMetS}
      onComplete={() => {
        // Deorbit burn → re-entry act. startDescent() dispatches coast→descent
        // (showCoast falls to false via the reducer).
        actExit.run(startDescent);
      }}
    />
  {/await}
{/if}

{#if showRecovery && (descentProfile || wingedProfile)}
  <div class="recovery-card" role="dialog" aria-label={m.fly_recovery_aria()}>
    <div class="recovery-inner" class:fail={recoveryOutcome.fail}>
      <div class="recovery-eyebrow">{recoveryOutcome.eyebrow}</div>
      <div class="recovery-name">{mission.name}</div>
      {#if descentProfile && !descentProfile.landingSiteEstimated}
        <div class="recovery-line">
          {descentProfile.landingSite.lat.toFixed(2)}° {descentProfile.landingSite.lat >= 0
            ? 'N'
            : 'S'},
          {Math.abs(descentProfile.landingSite.lon).toFixed(2)}° {descentProfile.landingSite.lon >=
          0
            ? 'E'
            : 'W'}
        </div>
      {/if}
      {#if !descentProfile && wingedProfile}
        <div class="recovery-line" data-testid="recovery-runway">
          {m.fly_winged_runway({
            n: String(Math.round(wingedProfile.runway.headingDeg / 10)).padStart(2, '0'),
          })}
        </div>
      {/if}
      {#if mission.id && RECOVERY_CAPTIONS[mission.id]}
        <div class="recovery-caption">{RECOVERY_CAPTIONS[mission.id]()}</div>
      {/if}
      <button class="recovery-close" onclick={() => dispatchPhase({ type: 'closeRecovery' })}
        >{m.hud_close()}</button
      >
    </div>
  </div>
{/if}

{#snippet landedActions()}
  <button class="landed-btn primary" data-testid="way-home-continue" onclick={startWayHome}
    >{m.fly_return_continue()} →</button
  >
  <button class="landed-btn" data-testid="way-home-surface" onclick={handleTouchdown}
    >{m.fly_return_surface()}</button
  >
{/snippet}

{#snippet returnLegActions()}
  <button class="landed-btn primary" data-testid="return-leg-home" onclick={startReturnLeg}
    >{m.fly_return_leg_home()} →</button
  >
{/snippet}

{#if showDescent && wayHome && returnProfile}
  <!-- Only the Apollo landings play the way home: its scene loads on demand (route budget). -->
  {#await import('$lib/components/ReturnScene.svelte') then { default: ReturnScene }}
    <ReturnScene
      profile={returnProfile}
      missionName={mission.name}
      site={missionDescentProfile?.landingSite}
      {hudHidden}
      onComplete={() => actExit.run(endWayHome)}
    />
  {/await}
{:else if wingedActive && wingedProfile}
  <!-- Only the winged returns play it: its scene loads on demand (route budget). -->
  {#await import('$lib/components/WingedReturnScene.svelte') then { default: WingedReturnScene }}
    <WingedReturnScene
      profile={wingedProfile}
      launchDate={mission.dep_label}
      missionName={mission.name}
      {hudHidden}
      onComplete={() => actExit.run(() => dispatchPhase({ type: 'touchdown' }))}
    />
  {/await}
{:else if showArrival && activeArrival}
  {#await Promise.all( [import('$lib/components/ArrivalScene.svelte'), arrivalSpecReady(activeArrival)] ) then [{ default: ArrivalScene }, spec]}
    <ArrivalScene
      {spec}
      missionName={mission.name}
      {hudHidden}
      bind:u={arrivalU}
      bind:playing={isPlaying}
      onComplete={(entrySpeedKms) => {
        // A landing: the reference lander's descent at the trip's own entry speed (decision 4).
        const ref = missionDescentProfile;
        const lander = activeArrival?.lander;
        const body = (activeArrival?.moon?.id ?? activeArrival?.body) as DescentBody | undefined;
        let landing = false;
        if (lander?.kind === 'entry' && ref && entrySpeedKms != null) {
          descentProfile = {
            ...ref,
            entryState: { ...ref.entryState, velocityMs: entrySpeedKms * 1000 },
          };
          landing = true;
        } else if (lander?.kind === 'powered' && !lander.noLanding && ref && body) {
          // Chandrayaan-3's descent at this body (decision 11): its gravity, its orbital speed; no
          // known site, so the coordinates are not printed.
          descentProfile = {
            ...ref,
            body,
            landingSiteEstimated: true,
            entryState: { ...ref.entryState, velocityMs: poweredDescentStartMs(body) },
          };
          landing = true;
        }
        if (!landing && lander?.kind === 'touch' && ref && body) {
          // A touch-and-go (decision 5): OSIRIS-REx at Bennu as flown; Hayabusa2 at Phobos or Deimos.
          descentProfile = ref.body === body ? ref : { ...ref, body, landingSiteEstimated: true };
          landing = true;
        }
        if (!landing && activeArrival?.releases && ref) {
          // The probe the orbiter carried (Beagle 2) enters next, on its own profile.
          descentProfile = ref;
          landing = true;
        }
        if (landing) descentT = 0;
        // A film that flies on picks the cruise up where the act ends (decision 16).
        if (!landing && arrivalFliesOn && arrivalSpan) simDay = arrivalSpan.end;
        dispatchPhase({ type: 'arrivalComplete', landing });
      }}
    />
  {/await}
{:else if showDescent && descentProfile && descentDossier}
  {#await loadDescentScene() then { default: DescentScene }}
    <DescentScene
      landedActions={splashdownActive || landsMidFilm(mission.id)
        ? undefined
        : returnProfile
          ? landedActions
          : returnLegProfile
            ? returnLegActions
            : undefined}
      profile={descentProfile}
      mission={descentDossier}
      precomputedSummary={descentSummaryFly ?? undefined}
      {hudHidden}
      onToggleHud={toggleHud}
      bind:t={descentT}
      bind:playing={isPlaying}
      bind:speed={descentSpeed}
      onWarming={(on) => (actWarming = on)}
      externalClock={true}
      landedHoldS={missionTone(mission.id ?? '') === 'loss' ? 0 : LANDED_HOLD_S}
      signature={missionSignature(mission.id ?? '')}
      landedCaption={landedBeatEvents[0] ?? null}
      egressCaption={landedBeatEvents[1] ?? null}
      onComplete={() => actExit.run(handleTouchdown)}
    />
  {/await}
{/if}

<!-- Cut seam: fade-through-black (see seamFadeOpacity effect). -->
<div
  class="seam-fade"
  class:snap={seamSnap}
  style="opacity:{seamFadeOpacity}"
  aria-hidden="true"
></div>

<!-- Orbit-insertion beat (RFC-034 §12) — an orbiter's capture burn at arrival,
     the mirror of the launch injection burn. Top-center amber callout. -->
{#if oiBeatActive && orbitInsertion && !hudHidden}
  <InsertionCallout
    tag={orbitInsertion.tag}
    label={hudLabel(orbitInsertion.label)}
    firing={oiFiring}
    status={`${
      oiStage === 'burn'
        ? m.hud_capture_burn()
        : oiStage === 'captured'
          ? m.hud_on_orbit()
          : m.hud_approach()
    }${oiBurn ? ` · ${oiBurn.engine}` : ''}${
      oiBurn?.durationS != null
        ? ` · ${m.earth_period_min({ value: Math.round(oiBurn.durationS / 60) })}`
        : ''
    }${
      orbitInsertion.dvKms != null
        ? ` · Δv ${m.mp_flight_unit_kms({ value: orbitInsertion.dvKms.toFixed(2) })}`
        : ''
    }`}
  >
    {#snippet after()}<ScienceChip
        tab="mission-phases"
        section="aerobraking"
        label={m.chip_label_aerobraking()}
      />{/snippet}
  </InsertionCallout>
{/if}

{#snippet flyDebugContent()}
  {#if shaderLinks}
    <ShaderLinkDebug meter={shaderLinks} />
  {/if}
  {#if showLaunch && launchDirectorDebug}
    <!-- The launch camera director (G3): the ascent path, every planned shot's camera, the live
         camera and a readout. Plot maths: $lib/orbital/launch-director-debug-plot.ts -->
    <!-- Debug-only: loaded when the panel shows it, not in /fly's first load. -->
    {#await import('$lib/components/LaunchDirectorDebugViewer.svelte') then { default: LaunchDirectorDebugViewer }}
      <LaunchDirectorDebugViewer
        model={launchDirectorDebug.model}
        live={launchDirectorDebug.live}
        trail={launchDirectorDebug.trail}
        vehicle={launchDirectorDebug.vehicle}
        light={launchDirectorDebug.light}
        cover={launchDirectorDebug.cover}
        opening={launchDirectorDebug.opening}
        seed={launchDirectorDebug.seed}
      />
    {/await}
  {:else if earthCoast}
    <!-- Tier-1 Earth-orbit re-entry (RFC-034 §13) — pad→coast→re-entry phase state,
         the counterpart of the flyby/cislunar debug for the launch/descent acts. -->
    {@const phase = showLaunch
      ? 'LAUNCH'
      : showCoast
        ? 'COAST'
        : showDescent
          ? 'DESCENT'
          : showRecovery
            ? 'RECOVERY'
            : 'IDLE'}
    {@const renderedLoops = earthCoast.suborbital
      ? 0
      : Math.min(LEO_LOOP_CAP, earthCoast.revolutions)}
    {@const liveRev = Math.min(
      earthCoast.revolutions,
      Math.floor(coastFrac * earthCoast.revolutions) + 1,
    )}
    {@const coastBand = 1 - coastAscentFrac - (descentProfile ? 0.1 : 0)}
    <div class="tier1-debug">
      <div class="t1-header">TIER-1 EARTH-ORBIT · {phase}</div>
      <div class="t1-row">
        <strong>capsule</strong>
        {earthCoast.capsuleId}{earthCoast.suborbital ? ' · SUBORBITAL' : ''}
      </div>
      <div class="t1-row">
        <strong>orbit</strong>
        {earthCoast.perigeeKm}×{earthCoast.apogeeKm} km · {earthCoast.inclinationDeg}° · {earthCoast.revolutions}
        rev · {(earthCoast.coastDurationS / 86400).toFixed(2)}d
      </div>
      <div class="t1-row">
        <strong>coast</strong>
        frac {coastFrac.toFixed(3)} · met {coastMetDays.toFixed(3)}d · REV {liveRev}/{earthCoast.revolutions}
        · rendered {renderedLoops} loops
      </div>
      <div class="t1-row">
        <strong>scrubber</strong>
        u {masterU.toFixed(3)} · ascentFrac {coastAscentFrac.toFixed(3)} · coastBand {coastBand.toFixed(
          3,
        )}
      </div>
      {#if descentSummaryFly}
        <div class="t1-row">
          <strong>re-entry</strong>
          t {descentT.toFixed(0)}/{descentDurationS.toFixed(0)}s · entry peak {descentSummaryFly.entryPeakDecel.g.toFixed(
            1,
          )}g · descent peak {descentSummaryFly.peakDecel.g.toFixed(1)}g · TD {descentSummaryFly.touchdownVelocityMs.toFixed(
            1,
          )} m/s · {descentSummaryFly.touchdownSuccess ? 'SURVIVE' : 'IMPACT'}
        </div>
      {/if}
      {#if showRecovery}<div class="t1-row">
          <strong>recovery</strong>
          {recoveryOutcome.eyebrow}
        </div>{/if}
    </div>
  {:else if showDescent && descentProfile && descentSummaryFly}
    <!-- Planetary descent (RFC-034 §12): the live EDL state against the integrated profile,
         so a wrong phase, a missed chute or a hard touchdown is read off the panel. -->
    {@const live =
      descentSummaryFly.states.findLast((s) => s.t <= descentT) ?? descentSummaryFly.states[0]}
    {@const beat = descentSummaryFly.events.findLast((e) => e.t <= descentT)}
    <div class="tier1-debug">
      <div class="t1-header">
        DESCENT · {descentProfile.body.toUpperCase()} · {descentProfile.siteId}
      </div>
      <div class="t1-row">
        <strong>entry</strong>
        {(descentProfile.entryState.altitudeM / 1000).toFixed(0)} km · {(
          descentProfile.entryState.velocityMs / 1000
        ).toFixed(2)} km/s · γ {descentProfile.entryState.flightPathAngleDeg}° · {descentProfile.entryMassKg}
        kg
      </div>
      <div class="t1-row">
        <strong>live</strong>
        t {descentT.toFixed(0)}/{descentDurationS.toFixed(0)}s · {live?.altKm.toFixed(2)} km · {live?.velocityMs.toFixed(
          1,
        )} m/s · {live?.decelG.toFixed(1)}g · {live?.massKg.toFixed(0)} kg
      </div>
      <div class="t1-row">
        <strong>beat</strong>
        {beat ? `${beat.type} @ ${beat.t.toFixed(0)}s, ${beat.altKm.toFixed(2)} km` : '—'}
      </div>
      <div class="t1-row">
        <strong>outcome</strong>
        entry peak {descentSummaryFly.entryPeakDecel.g.toFixed(1)}g @ {descentSummaryFly.entryPeakDecel.altKm.toFixed(
          0,
        )} km · descent peak {descentSummaryFly.peakDecel.g.toFixed(1)}g @ {descentSummaryFly.peakDecel.altKm.toFixed(
          1,
        )} km · TD {descentSummaryFly.touchdownVelocityMs.toFixed(1)} m/s · {descentSummaryFly.touchdownSuccess
          ? 'SURVIVE'
          : 'IMPACT'} · downrange {descentSummaryFly.landingDownrangeKm.toFixed(0)} km
      </div>
    </div>
  {:else if mission.flight?.events && outPts.length > 0}
    {@const flybyEventsForDebug = (mission.flight.events ?? []).filter(
      (e) => (e.type === 'flyby' || e.type === 'edl_or_oi') && e.met_days != null,
    )}
    {@const cislunarHeroEvents = (mission.flight.events ?? []).filter(
      (e) =>
        (e.type === 'loi' ||
          e.type === 'tei' ||
          e.type === 'descent_start' ||
          e.type === 'ascent') &&
        e.met_days != null,
    )}
    {@const defaultEvent = flybyEventsForDebug[0]}
    {#if defaultEvent}
      {@const peakMet = defaultEvent.met_days ?? 0}
      {@const planetIdGuess = (() => {
        const label = (defaultEvent.label_en ?? defaultEvent.label ?? '').toLowerCase();
        const ids: FlybyPlanetId[] = [
          'mercury',
          'venus',
          'earth',
          'mars',
          'jupiter',
          'saturn',
          'uranus',
          'neptune',
          'pluto',
          'arrokoth',
          'halley',
          '67p',
          // #341 Batch 5 small bodies.
          'itokawa',
          'dimorphos',
          'didymos',
          'donaldjohanson',
          'eurybates',
          'polymele',
          'leucus',
          'orus',
          'patroclus',
          'menoetius',
          'ryugu',
        ];
        for (const p of ids) if (label.includes(p)) return p;
        if (/\beros\b/.test(label)) return 'eros' as FlybyPlanetId;
        return 'venus' as FlybyPlanetId;
      })()}
      {@const planetPosForDebug =
        planetIdGuess === 'earth'
          ? earthPos(arcTimeline.dep_day + peakMet)
          : destinationPos(arcTimeline.dep_day + peakMet, planetIdGuess)}
      {@const planetRadiusForDebug = PLANET_SIZES[planetIdGuess] ?? 2.5}
      {#await import('$lib/components/FlybyDebugViewer.svelte') then { default: FlybyDebugViewer }}
        <FlybyDebugViewer
          planetId={planetIdGuess}
          planetPos={{ x: planetPosForDebug.x * SCALE_3D, z: planetPosForDebug.z * SCALE_3D }}
          planetRadius={planetRadiusForDebug}
          {peakMet}
          liveMet={simDay - arcTimeline.dep_day}
          liveCameraPos={debugCamWorld}
          liveCameraTarget={debugCamTargetWorld}
          activeShot={debugMontageShot}
          shipPosAtMet={(met: number) => {
            const totalOutboundDays = arcTimeline.arr_day - arcTimeline.dep_day;
            if (totalOutboundDays <= 0 || outPts.length < 2) return null;
            const fraction = Math.max(0, Math.min(1, met / totalOutboundDays));
            const idxF = fraction * (outPts.length - 1);
            const i = Math.floor(idxF);
            const t = idxF - i;
            const a = outPts[i];
            const b = outPts[Math.min(i + 1, outPts.length - 1)];
            const ay = a.y ?? 0;
            const by = b.y ?? 0;
            return {
              x: (a.x + (b.x - a.x) * t) * SCALE_3D,
              y: (ay + (by - ay) * t) * SCALE_3D,
              z: (a.z + (b.z - a.z) * t) * SCALE_3D,
            };
          }}
        />
      {/await}
    {:else if cislunarHeroEvents.length > 0}
      <!-- Follow-up 5 — cislunar missions don't emit flyby/edl_or_oi
           events; their iconic moments are loi / tei / descent_start
           / ascent. FlybyDebugViewer is heliocentric-only (planetPos,
           PLANET_COMPOSITION), so surface the hero metadata as text
           instead of an empty "no events" message. Per-event MET +
           iconic-shot lead-day offset + Moon composition snapshot. -->
      <div class="cislunar-hero-debug">
        <div class="cislunar-hero-header">{m.fly_cislunar_hero_header()}</div>
        {#each cislunarHeroEvents as e (e)}
          {@const t = e.type as 'loi' | 'tei' | 'descent_start' | 'ascent'}
          {@const leadDays = CISLUNAR_HERO_LEAD_DAYS[t]}
          {@const peak = e.met_days ?? 0}
          {@const iconicMet = peak - leadDays}
          <div class="cislunar-hero-row">
            <strong>{t.toUpperCase()}</strong>
            <span>peak MET {peak.toFixed(2)}d</span>
            <span>iconic MET {iconicMet.toFixed(2)}d</span>
            <span>lead {leadDays}d</span>
          </div>
        {/each}
        <div class="cislunar-hero-comp">
          composition: side {Math.round((MOON_COMPOSITION.sideAngleRad * 180) / Math.PI)}° · pitch
          {Math.round((MOON_COMPOSITION.pitchRad * 180) / Math.PI)}° · R ×{MOON_COMPOSITION.camRMultiplier}
          R_moon · targetBias
          {MOON_COMPOSITION.targetBias}
        </div>
      </div>
    {:else}
      <div>No flyby/EDL events in mission.</div>
    {/if}
  {:else}
    <div>Trajectory not yet loaded.</div>
  {/if}
{/snippet}

<DebugPanelRegistrar label="FLY" content={flyDebugContent} />

{#if liveRenderer && liveQuality}
  <RenderingDebugRegistrar
    renderer={liveRenderer}
    quality={liveQuality}
    qualitySource={liveQualitySource}
    bloomPass={liveBloomPass}
    bokehPass={liveBokehPass}
    filmPass={liveFilmPass}
    vignettePass={liveVignettePass}
    skydomeMesh={liveSkydomeMesh}
    sunLensFlareGroup={liveSunLensFlareGroup}
    frameMonitor={liveFrameMonitor}
  />
{/if}

<div class="fly" class:hud-hidden={hudHidden} class:beat-frame={beatFrame}>
  <!-- Mobile HUD-collapse toggle. Always rendered, hidden on desktop
       via CSS @media. Tapping it hides hud-stack + capcom-panel so the
       canvas is visible; tap again to restore. -->
  <Chip
    kind="toggle"
    class="hud-collapse"
    active={hudHidden}
    onclick={toggleHud}
    aria-label={hudHidden ? m.hud_show_panels_aria() : m.hud_hide_panels_aria()}
    title={hudHidden ? m.coast_show_hud() : m.coast_hide_hud()}
  >
    {hudHidden ? '◐' : '◑'}
  </Chip>
  <!-- Mobile top-left: 2D/3D view toggle. The remaining toggles fold into
       the bottom tab accordion, so the canonical view switch lives here. -->
  <div class="fly-top-mobile">
    <Chip
      kind="toggle"
      active={view === '2d'}
      data-testid="fly-view-toggle-mobile"
      onclick={toggleView}
    >
      {view === '3d' ? m.fly_label_view_2d() : m.fly_label_view_3d()}
    </Chip>
  </div>
  <!-- Phone mini-HUD: touch screens start with the full HUD collapsed, which left the
       cruise view with no numbers at all. One strip keeps the essentials; tapping it
       opens the full MISSION panel. Hidden on desktop by CSS. -->
  {#if mission && hudHidden && !openingActive && !showLaunch && !showDescent}
    <button
      type="button"
      class="fly-mini-hud"
      data-testid="fly-mini-hud"
      onclick={() => setMobilePanel('mission')}
      aria-label={m.fly_panel_identity()}
    >
      <span class="mh-top">
        <span class="mh-name">{mission.name}</span>
        <span class="mh-phase phase-{phase}">{phaseLabel}</span>
      </span>
      <span class="mh-row">
        <span>{m.fly_hud_met_value({ day: Math.round(met).toString() })}</span>
        <span
          >{m.fly_hud_kms({
            value: (tourState?.speedKms ?? cisRange?.speedKms ?? heliocentricKms).toFixed(2),
          })}</span
        >
        <span
          >{m.fly_hud_mkm({
            value: distFromEarthMkm < 1 ? distFromEarthMkm.toFixed(2) : distFromEarthMkm.toFixed(0),
          })}</span
        >
      </span>
    </button>
  {/if}
  <!-- Settings — wave 2/3 punch #3. Gear icon top-right; click opens
       the shared QualitySettingsModal (#339) with quality-tier radios.
       Choice persists to localStorage globally and applies on reload. -->
  <QualitySettingsModal {activeQualityTier} />
  <!-- Runtime adaptive — wave 2/3 punch #4. Non-blocking toast at
       bottom-right when the rolling-average frame time has stayed over
       budget. Suggests the next-lower quality tier; user decides. It steps aside while the
       speed menu is open: on a phone it lay over the menu's pills and took their taps. -->
  {#if perfToastVisible && perfToastSuggestedTier && !speedPopoverOpen && !beatOnScreen}
    <div class="perf-toast" role="status" aria-live="polite">
      <div class="perf-toast-title">{m.fly_perf_title()}</div>
      <div class="perf-toast-body">
        {m.fly_perf_body({
          ms: perfToastAvgMs.toFixed(0),
          tier: qualityTierLabel(perfToastSuggestedTier),
        })}
      </div>
      <div class="perf-toast-actions">
        <button type="button" class="perf-toast-apply" onclick={applyPerfSuggestion}
          >{m.fly_perf_apply()}</button
        >
        <button type="button" class="perf-toast-dismiss" onclick={dismissPerfToast}
          >{m.fly_not_now()}</button
        >
      </div>
    </div>
  {/if}
  <div
    class="layer"
    bind:this={container}
    class:hidden={view !== '3d'}
    role="region"
    aria-label={m.fly_canvas_aria_3d()}
  ></div>
  <canvas
    class="layer"
    bind:this={canvas2d}
    class:hidden={view !== '2d'}
    aria-label={m.fly_canvas_aria_2d()}
  ></canvas>

  <!-- GH #107 — phase marker overlay. Renders one PhaseMarkerLabel per
       event on the cislunar trajectory, positioned at the projected
       (screen.x, screen.y) computed each frame in the animate loop.
       Same overlay covers both 3D and 2D views (the projection helper
       chosen per-frame determines which path's coordinates feed
       phaseMarkerScreens). Hidden when the mission has no
       phase-marker pipeline (no Moon cislunar nor Mars heliocentric
       trajectory + events). -->
  {#if hasPhaseMarkers && phaseMarkerScreens.length > 0 && !inCinematicHeldBeat && !ownSceneBeat}
    <div
      class="phase-markers-overlay"
      data-testid="phase-markers-overlay"
      data-marker-count={phaseMarkerScreens.length}
      data-on-screen-count={phaseMarkerScreens.filter((m) => m.screen.onScreen).length}
    >
      {#each phaseMarkerScreens as marker, idx (idx + '@' + marker.event.type + '@' + (marker.event.met_days ?? 0))}
        <PhaseMarkerLabel
          screenX={marker.screen.x}
          screenY={marker.screen.y}
          onScreen={marker.screen.onScreen}
          eventLabel={marker.eventLabel}
          scienceRef={marker.scienceRef}
          reveal={marker.reveal}
          eventMetDays={marker.event.met_days}
          onJump={() => jumpToMet(marker.event.met_days ?? 0)}
        />
      {/each}
    </div>
  {/if}

  <!-- FlightDirectorBanner phase markers — gold dots + labels at the 5
       narrative-phase boundaries (departure/injection/cruise/approach/
       arrival). Lens-gated like FD itself: showFlightDirector mirrors
       the Science Lens, so the markers and the banner appear together.
       Hidden in 2D mode for now (heliocentric projection only). -->
  {#if showFlightDirector && view === '3d' && fdPhaseMarkerScreens.length > 0 && !inCinematicHeldBeat && !frameBeat}
    <div
      class="fd-phase-markers-overlay"
      data-testid="fd-phase-markers-overlay"
      data-marker-count={fdPhaseMarkerScreens.length}
    >
      {#each fdPhaseMarkerScreens as marker, slot (marker.id)}
        <FdPhaseMarkerLabel
          tickScreenX={marker.tickScreen.x}
          tickScreenY={marker.tickScreen.y}
          onScreen={marker.tickScreen.onScreen}
          showTick={marker.showTick}
          label={marker.label}
          revealed={marker.revealed}
          {slot}
          labelDy={fdPhaseLabelDy[slot]}
        />
      {/each}
    </div>
  {/if}

  <!-- Milestone overlay — labeled flight.events render as small accent blue
       chips at the spacecraft's projected position at the event MET.
       Always rendered (not lens-gated): milestones are the
       per-mission historical narrative beats (Cassini's Venus #1,
       Voyager's Jupiter, etc.) and shouldn't depend on the Science
       Lens toggle. Hidden in 2D for now. -->
  {#if view === '3d' && milestoneScreens.length > 0 && !inCinematicHeldBeat}
    <div
      class="milestone-overlay"
      data-testid="milestone-overlay"
      data-milestone-count={milestoneScreens.length}
    >
      <!--
        Polish-wave-2 (2026-06): the floating chip + leader-to-canvas
        rendering for each milestone was retired. The diagonal leader
        crossing the canvas + the tethered chip read as overlay clutter
        on the cinematic shot.

        Iteration 2 (same session): a small label sits flush below each
        diamond — no leader line, no chip box, no "ACTIVE" descriptor.
        Just the event name in compact text, so the reading is "this
        dot on the path = that word." The active milestone's label
        brightens and bolds; past/future labels stay dim. The HUD
        ACTIVE EVENT row carries the full description.
      -->
      {#each milestoneScreens as m, idx (idx + '@' + m.met_days + '@' + m.label)}
        {#if m.screen.onScreen && !m.markerHidden}
          <span
            class="milestone-diamond"
            class:active={m.state === 'active'}
            class:past={m.state === 'past'}
            class:future={m.state === 'future'}
            style="left: {m.screen.x}px; top: {m.screen.y}px;"
            data-testid="milestone-chip"
            data-met-days={m.met_days}
            data-milestone-state={m.state}
            data-milestone-label={m.label}
            aria-hidden="true"
          ></span>
          <span
            class="milestone-marker-label"
            class:active={m.state === 'active'}
            class:past={m.state === 'past'}
            class:future={m.state === 'future'}
            class:align-start={m.align === 'start'}
            class:align-end={m.align === 'end'}
            style="left: {m.screen.x}px; top: {m.screen.y + (milestoneLabelDy[idx] ?? 12)}px;"
            aria-hidden="true">{m.label}</span
          >
        {/if}
      {/each}
    </div>
  {/if}

  <!-- Hidden render-state hook (Layer 2 of /fly validation strategy,
       ADR-030 follow-up). Mirrors the live spacecraft + arc + HUD state
       into DOM attributes so Playwright can introspect render
       correctness without scraping pixels. Off-screen, aria-hidden,
       no app-visible UI change. -->
  <div
    data-testid="fly-render-state"
    data-shaders-warming={actWarming || cruiseWarming}
    data-sc-x={scState.pos.x.toFixed(6)}
    data-sc-z={scState.pos.z.toFixed(6)}
    data-sc-progress={scState.progress.toFixed(4)}
    data-sc-phase={scState.phase}
    data-out-len={outPts.length}
    data-ret-len={retPts.length}
    data-out-vertex-hash={outVertexHash}
    data-helio-kms={heliocentricKms.toFixed(4)}
    data-transfer-a-au={transferA.toFixed(6)}
    data-dist-earth-au={distFromEarthAu.toFixed(6)}
    data-dist-mars-au={distFromMarsAu.toFixed(6)}
    data-signal-delay-min={signalDelayMin.toFixed(4)}
    data-met={met.toFixed(2)}
    data-sim-day={simDay.toFixed(2)}
    data-view={view}
    style="position:absolute;left:-9999px;top:-9999px;width:0;height:0;overflow:hidden;"
    aria-hidden="true"
  ></div>

  {#if loadFailed}
    <div class="load-banner" role="alert">{m.fly_load_failed()}</div>
  {/if}

  <!-- Black layer the #82 epilogue fades in from. -->
  {#if epilogueBlackOpacity > 0}
    <div
      class="epilogue-black"
      style="opacity: {epilogueBlackOpacity};"
      data-testid="fly-epilogue-black"
      aria-hidden="true"
    ></div>
  {/if}

  {#if (frameBeat || earthriseFrame) && !epilogueActive}
    <div class="beat-title" data-testid="fly-beat-title">
      <span class="beat-name">{mission.name}</span>
      <span class="beat-met">T+{Math.floor(met)}d{beatDate ? ` · ${beatDate}` : ''}</span>
    </div>
  {:else if coastBeat}
    <div class="beat-title" data-testid="fly-beat-title">
      <span class="beat-name">{mission.name}</span>
      <span class="beat-met">T+{coastBeatMet(coastInsertMetS, coastMetDays, !!earthCoast?.l2)}</span
      >
    </div>
  {/if}
  {#if flybyBeatEvent?.note && !epilogueActive}
    <BeatCaption label={flybyBeatEvent.label ?? null} note={flybyBeatEvent.note} />
  {/if}

  <!-- #82 epilogue caption — "MISSION FLIGHT PATH · CASSINI-HUYGENS" -->
  {#if epilogueActive && epilogueCaptionOpacity > 0}
    <div
      class="epilogue-caption"
      style="opacity: {epilogueCaptionOpacity};"
      data-testid="fly-epilogue-caption"
      aria-live="polite"
    >
      <div class="epilogue-label">{m.fly_mission_flight_path()}</div>
      <div class="epilogue-name">{mission.name}</div>
    </div>
  {/if}

  <!-- #86 cinematic opening overlay — title card (with mission hero
       image) + story + fleet asset cards (hero / name / tagline / bio).
       Wide top-down system view is the backdrop (set in
       updateHelioAutoZoomTargets 'opening' branch). Skip button is
       always present while openingShown so users can fast-forward. -->
  {#if openingShown}
    {@const depYear = mission.dep_label?.match(/\d{4}/)?.[0] ?? ''}
    {@const arrYear = mission.arr_label?.match(/\d{4}/)?.[0] ?? ''}
    {@const story = mission.description ?? ''}
    {@const agencyFull = mission.agency_full ?? ''}
    {@const transitDays = mission.transit_days
      ? m.mp_transit_days({ count: mission.transit_days.toString() })
      : null}
    {@const missionLink = mission.id ? localHref(`/missions?id=${mission.id}`) : null}

    <!-- Single merged opening stack — title + context + fleet all
         inside one translucent container, screen-centered. The whole
         column reads as one "mission briefing" card with sections
         separated by hairlines, instead of three floating dark blocks.
         The wrapper is always rendered while openingActive; individual
         sections fade in via their opacity vars. -->
    <!-- Full-screen dim between the HUD (z 30–35) and the card (z 200): without it the
         briefing text sat directly on the live scene and the HUD panels, and the two mixed. -->
    <div class="opening-scrim" aria-hidden="true"></div>
    <div class="opening-stack" data-testid="fly-opening-stack">
      {#if openingTitleOpacity > 0}
        <div
          class="opening-title"
          style="opacity: {openingTitleOpacity};"
          data-testid="fly-opening-title"
          aria-live="polite"
        >
          {#if openingMissionHeroUrl}
            <img
              class="opening-mission-hero"
              src={openingMissionHeroUrl}
              alt=""
              aria-hidden="true"
            />
          {/if}
          <!-- Text cluster (agency + name + years) sits NEXT TO the hero
               image rather than below it (2026-06-15 user direction:
               "mission image at top NEXT TO mission name etc and not
               over"). Layout flips to column on narrow viewports via
               the media query below so the title still reads on
               mobile. -->
          <div class="opening-title-text">
            <!-- The agency badge, as on every panel: no organisation logos ship (2026-12-07). -->
            {#if mission.agency || agencyFull}
              <div class="opening-agency-row">
                <AgencyBadge agency={mission.agency ?? agencyFull} />
              </div>
            {/if}
            {#if missionLink}
              <a
                class="opening-name opening-name-link"
                href={missionLink}
                data-sveltekit-preload-data="off">{mission.name}</a
              >
            {:else}
              <div class="opening-name">{mission.name}</div>
            {/if}
            {#if depYear || arrYear}
              <div class="opening-years">
                {depYear}{arrYear && arrYear !== depYear ? ` — ${arrYear}` : ''}
              </div>
            {/if}
          </div>
        </div>
      {/if}

      {#if (openingContextOpacity > 0 || openingFleetOpacity > 0) && (story || mission.vehicle || mission.payload || mission.delta_v_label || openingFleetAssets.length > 0)}
        <div class="opening-body" data-testid="fly-opening-body">
          {#if openingContextOpacity > 0 && (story || mission.vehicle || mission.payload || mission.delta_v_label)}
            <div
              class="opening-context"
              style="opacity: {openingContextOpacity};"
              data-testid="fly-opening-context"
            >
              {#if story}
                <div class="opening-story">{story}</div>
              {/if}
              <div class="opening-stats">
                {#if mission.vehicle}
                  <span class="opening-stat">
                    <span class="opening-stat-label">{m.fly_opening_vehicle()}</span>
                    <span class="opening-stat-val">{mission.vehicle}</span>
                  </span>
                {/if}
                {#if mission.payload}
                  <span class="opening-stat">
                    <span class="opening-stat-label">{m.fly_opening_payload()}</span>
                    <span class="opening-stat-val">{mission.payload}</span>
                  </span>
                {/if}
                {#if mission.delta_v_label}
                  <span class="opening-stat">
                    <span class="opening-stat-label">∆V</span>
                    <span class="opening-stat-val">{mission.delta_v_label}</span>
                  </span>
                {/if}
                {#if transitDays}
                  <span class="opening-stat">
                    <span class="opening-stat-label">{m.fly_opening_transit()}</span>
                    <span class="opening-stat-val">{transitDays}</span>
                  </span>
                {/if}
              </div>
            </div>
          {/if}

          {#if openingFleetOpacity > 0 && openingFleetAssets.length > 0}
            <div
              class="opening-fleet"
              style="opacity: {openingFleetOpacity};"
              data-testid="fly-opening-fleet"
            >
              <div class="opening-fleet-label">{m.fly_opening_fleet_assets()}</div>
              <div class="opening-fleet-row">
                {#each openingFleetAssets as asset (`${asset.role}:${asset.id}`)}
                  <a
                    class="opening-fleet-card"
                    class:hero={asset.role === 'spacecraft' || asset.role === 'launcher'}
                    href={localHref(`/fleet?id=${asset.id}`)}
                    data-sveltekit-preload-data="off"
                  >
                    {#if asset.heroPath}
                      <img
                        class="opening-fleet-hero"
                        src={asset.heroPath}
                        alt=""
                        aria-hidden="true"
                      />
                    {/if}
                    <div class="opening-fleet-meta">
                      <div class="opening-fleet-role">
                        {FLEET_ROLE_LABEL[asset.role]?.() ?? asset.role.replace('-', ' ')}
                      </div>
                      <div class="opening-fleet-name">{asset.name}</div>
                      {#if (asset.role === 'spacecraft' || asset.role === 'launcher') && asset.description}
                        <div class="opening-fleet-bio">{asset.description}</div>
                      {:else if asset.tagline}
                        <div class="opening-fleet-tagline">{asset.tagline}</div>
                      {/if}
                    </div>
                  </a>
                {/each}
                <!-- Synthetic launcher fallback removed per Marko's
                     feedback — if no fleet entry exists for the
                     vehicle, the launcher is omitted entirely rather
                     than shown as a text-only card. The proper fix
                     is to add the missing launcher fleet entries
                     (Titan IVB for Cassini, etc.) to the fleet index. -->
              </div>
            </div>
          {/if}
        </div>
      {/if}
      <!-- Skip button — last item in the stack, below the fleet
           section. Always visible while openingActive so users can
           fast-forward at any opening fade state. -->
      <div class="opening-actions">
        {#if launchAvailable && requestedFlightLoaded}
          <button
            type="button"
            class="opening-launch"
            data-testid="fly-opening-launch"
            onclick={pressPlay(startLaunch)}
          >
            <span aria-hidden="true">▲</span>
            <span>{m.fly_start_with_launch()}</span>
          </button>
        {/if}
        {#if descentProfile}
          <button
            type="button"
            class="opening-descent"
            data-testid="fly-opening-descent"
            onclick={pressPlay(startDescent)}
          >
            <span aria-hidden="true">▼</span>
            <span>{m.fly_skip_to_landing()}</span>
          </button>
        {:else if returnLegProfile}
          <!-- A mission with no landing of its own (Artemis I) flies its return leg from here. -->
          <button
            type="button"
            class="opening-descent"
            data-testid="fly-opening-return-leg"
            onclick={pressPlay(startReturnLegFromOpening)}
          >
            <span aria-hidden="true">▼</span>
            <span>{m.fly_return_leg_home()}</span>
          </button>
        {/if}
        <button
          type="button"
          class="opening-skip"
          data-testid="fly-opening-skip"
          data-audio-stage="fly-opening-skip"
          onclick={pressPlay(skipOpening)}
          aria-label={m.fly_proceed_aria()}
        >
          <span>{m.fly_proceed_to_simulation()}</span>
          <span class="opening-skip-arrow" aria-hidden="true">▸</span>
        </button>
      </div>
    </div>
  {/if}
  <!-- W3.6 scrubber-jump cut overlay. Short 200 ms fade-to-black on
       big timeline jumps so the audience reads it as a deliberate cut,
       not a long lerp across the system. -->
  {#if cutBlackOpacity > 0}
    <div
      class="cut-black"
      style="opacity: {cutBlackOpacity};"
      data-testid="fly-cut-black"
      aria-hidden="true"
    ></div>
  {/if}

  <!-- Left-side HUD stack: identity → navigation → systems. Replaces
       the previous scattered top-left/top-right/bottom-right layout
       that conflicted with the CAPCOM toggle. User-dismissible via the
       HUD toggle in the top-right row. -->
  <div
    class="hud-stack"
    data-audio-stage="fly-hud"
    class:hidden={!showHud}
    class:cinematic-hidden={inCinematicHeldBeat}
    class:m-open={mobilePanel === 'mission'}
    class:flight-pending={!requestedFlightLoaded}
  >
    <aside
      class="hud hud-identity"
      role="status"
      aria-live="polite"
      aria-label={m.fly_panel_identity()}
      data-testid="mission-name"
    >
      <span class="hud-title">{mission.name}</span>
      <span class="hud-phase phase-{phase}" data-testid="hud-phase-pill">
        {phaseLabel}
        {#if phaseScienceRef}
          <ScienceChip
            tab={phaseScienceRef.tab}
            section={phaseScienceRef.slug}
            label={phaseLabel}
          />
        {/if}
      </span>
      {#if mission.name === 'ORRERY DEMO'}
        <p class="hud-demo-hint">{m.fly_demo_hint()}</p>
        <a href={localHref(`/plan`)} class="hud-demo-cta">{m.fly_demo_cta()}</a>
        <a href={localHref(`/missions`)} class="hud-demo-cta hud-demo-cta-secondary"
          >{m.fly_demo_replay_cta()}</a
        >
      {/if}
      <div class="hud-row">
        <span class="hud-key">{m.fly_hud_trajectory()}</span>
        <span class="hud-val"
          >{trajectoryTypeLabel}{#if loopFamilyLabel}<span
              class="hud-val-sub"
              data-testid="fly-loop-family">{loopFamilyLabel}</span
            >{/if}</span
        >
      </div>
      <div class="hud-row">
        <span class="hud-key">{m.fly_hud_vehicle()}</span>
        <span class="hud-val">{mission.vehicle}</span>
      </div>
      <div class="hud-row">
        <span class="hud-key">{m.fly_hud_dep()}</span>
        <span class="hud-val">{mission.dep_label}</span>
      </div>
      <div class="hud-row">
        <span class="hud-key">{m.fly_hud_arr()}</span>
        <span class="hud-val">{mission.arr_label}</span>
      </div>
      <div class="hud-row">
        <span class="hud-key"
          >{m.fly_hud_met()}<ScienceChip
            tab="mission-phases"
            section="met"
            label={m.chip_label_met()}
          /></span
        >
        <span class="hud-val">{m.fly_hud_met_value({ day: Math.round(met).toString() })}</span>
      </div>
      {#if showPlanOuterTrajectoryCaveat}
        <p class="hud-trajectory-caveat" role="note">{m.plan_gravity_assist_caveat()}</p>
      {/if}
    </aside>

    <!-- Navigation HUD (left stack, below identity) -->
    <aside class="hud hud-navigation" aria-label={m.fly_panel_navigation()}>
      <!-- In orbit the Sun-centred speed and the distance to the planet (its altitude) give way to
           the tour's rows. -->
      {#if !tourState}
        <div class="hud-row">
          <span class="hud-key"
            >{m.fly_hud_velocity()}<ScienceChip
              tab="orbits"
              section="vis-viva"
              label={m.chip_label_vis_viva()}
            /></span
          >
          <span class="hud-val">{m.fly_hud_kms({ value: heliocentricKms.toFixed(2) })}</span>
        </div>
      {/if}
      <div class="hud-row">
        <span class="hud-key"
          >{m.fly_hud_dist_earth()}<ScienceChip
            tab="scales-time"
            section="light-minute"
            label={m.chip_label_light_minute()}
          /></span
        >
        <span class="hud-val">
          {m.fly_hud_mkm({
            value: distFromEarthMkm < 1 ? distFromEarthMkm.toFixed(2) : distFromEarthMkm.toFixed(0),
          })}<span class="hud-val-sub"
            >&nbsp;·&nbsp;{m.fly_hud_lmin({
              value: signalDelayMin < 1 ? signalDelayMin.toFixed(2) : signalDelayMin.toFixed(1),
            })}</span
          >
        </span>
      </div>
      {#if tourState && mission.arrival}
        <!-- In orbit (RFC-044 step 6g): the craft's orbit round the planet, from JPL Horizons. -->
        <div class="hud-row" data-testid="tour-orbit">
          <span class="hud-key">{m.fly_tour_orbit()}</span>
          <span class="hud-val"
            >{m.fly_tour_orbit_value({
              n: String(tourState.orbit),
              total: String(tourState.orbits),
            })}</span
          >
        </div>
        <div class="hud-row">
          <span class="hud-key">{m.fly_arrival_row_period()}</span>
          <span class="hud-val">{m.fly_tour_days({ value: tourState.periodDays.toFixed(1) })}</span>
        </div>
        <div class="hud-row">
          <span class="hud-key">{m.fly_tour_altitude()}</span>
          <span class="hud-val">{fmtKm(tourState.altKm)}</span>
        </div>
        <div class="hud-row">
          <span class="hud-key">{m.fly_tour_speed()}</span>
          <span class="hud-val"
            >{m.fly_hud_kms({ value: tourState.speedKms.toFixed(2) })}<span class="hud-val-sub"
              >&nbsp;·&nbsp;{m.fly_tour_speed_rel({
                body: destinationLabel(mission.arrival.body),
              })}</span
            ></span
          >
        </div>
        {#if tourState.toPeriapsisDays != null}
          <div class="hud-row">
            <span class="hud-key">{m.fly_tour_next_periapsis()}</span>
            <span class="hud-val"
              >{m.fly_tour_days({ value: tourState.toPeriapsisDays.toFixed(1) })}</span
            >
          </div>
        {/if}
      {/if}
      {#if distFromTargetMkm !== null && !tourState}
        <div class="hud-row">
          <span class="hud-key">{m.hud_from_target()}</span>
          <span class="hud-val"
            >{m.fly_hud_mkm({
              value:
                distFromTargetMkm < 1 ? distFromTargetMkm.toFixed(2) : distFromTargetMkm.toFixed(0),
            })}</span
          >
        </div>
      {/if}
    </aside>

    {#if hasFlightParams && mission.flight}
      <!-- FLIGHT PARAMS HUD (v0.1.7 / ADR-027). Surfaces real per-mission
           launch C3, arrival V∞, and total ∆v sourced from the mission's
           public flight record. Sparse-data caveat banner shows above
           when flight_data_quality ≠ "measured". -->
      <aside class="hud hud-flight-params" aria-label={m.fly_panel_flight_params()}>
        {#if flightCaveat}
          <div class="flight-caveat-banner" role="note">
            {flightCaveat}
            {#if flightCaveatWhy}
              <WhyPopover title={m.why_caveat_title()} body={flightCaveatWhy} corner />
            {/if}
          </div>
        {/if}
        <div class="hud-section-title">{m.fly_panel_flight_params()}</div>
        <div class="hud-row">
          <span class="hud-key"
            >{m.fly_hud_c3()}<ScienceChip
              tab="propulsion"
              section="c3"
              label={m.chip_label_c3()}
            /></span
          >
          <span class="hud-val accent-c3">
            {mission.flight.launch?.c3_km2_s2 != null
              ? m.fly_hud_unit_c3({ value: fmtNumOrDash(mission.flight.launch.c3_km2_s2, 2) })
              : '—'}
          </span>
        </div>
        <div class="hud-row">
          <span class="hud-key"
            >{m.fly_hud_v_infinity()}<ScienceChip
              tab="propulsion"
              section="v-infinity"
              label={m.chip_label_v_infinity()}
            /></span
          >
          <span class="hud-val accent-vinf">
            {mission.flight.arrival?.v_infinity_km_s != null
              ? m.fly_hud_kms({
                  value: fmtNumOrDash(mission.flight.arrival.v_infinity_km_s, 2),
                })
              : '—'}
          </span>
        </div>
        <div class="hud-row">
          <span class="hud-key"
            >{m.fly_hud_total_dv()}<ScienceChip
              tab="propulsion"
              section="dv-budget"
              label={m.chip_label_dv_budget()}
            /></span
          >
          <span class="hud-val accent-dv">
            {mission.flight.totals?.total_dv_km_s != null
              ? m.fly_hud_kms({ value: fmtNumOrDash(mission.flight.totals.total_dv_km_s, 2) })
              : '—'}
          </span>
        </div>
        <!-- ACTIVE EVENT row (polish-wave-2, 2026-06). The current
             milestone within the active window — pre-2026-06 this
             rendered as a floating chip on the canvas; that was
             replaced by an HUD line so the cinematic shot reads
             without overlay clutter, with the on-canvas diamond
             pulsing to graphically correlate the label with its
             anchor on the path. Renders only when an active
             milestone exists. -->
        {#if activeMilestone}
          <div class="hud-row hud-row-active-event" data-testid="fly-active-event">
            <span class="hud-key">{m.fly_hud_active_event()}</span>
            <span class="hud-val accent-active">
              <span class="active-event-label">{activeMilestone.label}</span>
              {#if activeMilestone.description}
                <span class="active-event-description">{activeMilestone.description}</span>
              {/if}
            </span>
          </div>
        {/if}
        <!-- NEXT EVENT row (v0.1.13). Reads from the merged events
             list (ADR-107: every event, the note kind included). -->
        <div class="hud-row" data-testid="fly-next-event">
          <span class="hud-key">{m.fly_hud_next_event()}</span>
          <span class="hud-val accent-vinf">
            {#if nextFlightEvent}
              <bdi>{formatTMinus(nextFlightEvent.met - wallMet, wallStyle)}</bdi>
              · {nextFlightEvent.label}
            {:else}
              —
            {/if}
          </span>
        </div>
      </aside>
    {/if}

    <!-- Systems HUD (bottom-right); in orbit with no Δv record it has nothing left to show. -->
    {#if !tourState || (mission.dv_used != null && dvRemaining != null)}
      <aside class="hud hud-systems" aria-label={m.fly_panel_systems()}>
        {#if mission.dv_used != null && dvRemaining != null}
          <div class="hud-row">
            <span class="hud-key">{m.fly_hud_dv_used()}</span>
            <span class="hud-val">{m.fly_hud_kms({ value: mission.dv_used.toFixed(2) })}</span>
          </div>
          <div class="hud-row">
            <span class="hud-key">{m.fly_hud_dv_remaining()}</span>
            <span class="hud-val accent">{m.fly_hud_kms({ value: dvRemaining.toFixed(2) })}</span>
          </div>
          <div class="dv-bar" aria-hidden="true">
            <div
              class="dv-fill"
              style:width="{Math.min(
                100,
                (mission.dv_used / Math.max(0.01, mission.dv_total)) * 100,
              )}%"
            ></div>
          </div>
        {/if}
        <!-- The arrival's ETA is past once the craft is in orbit (the tour). -->
        {#if !tourState}
          <div class="hud-row">
            <span class="hud-key">{m.fly_hud_eta()}</span>
            <span class="hud-val"
              >{m.fly_hud_eta_value({ day: Math.round(hudEtaDays).toString() })}</span
            >
          </div>
        {/if}
      </aside>
    {/if}

    <!-- Live spacecraft state card — Phase J.4 fly-hover. Lens +
         'hover' layer gated. Sits as the bottom-most left-rail panel
         under hud-systems so it shares the column with identity /
         navigation / flight-params / systems. -->
    <SpacecraftInfoCard {heliocentricKms} {distFromEarthAu} {distFromTargetAu} metDays={met} />
    <!-- Desktop: the JPL credit is the column's last line, at its foot when there is room, so a tall
         column never runs under it (0.9.17; the fixed line below covered its last card). -->
    {#if showJplSource}
      <a
        class="fly-source-col"
        href={localHref('/credits#src-data-catalogues')}
        aria-label={m.fly_jpl_source()}
        title={m.fly_jpl_source()}
        ><span class="col-long">{m.fly_jpl_source()}</span><span class="col-short"
          >{m.jpl_source_short()}</span
        ></a
      >
    {/if}
  </div>

  <!-- Where the positions and paths come from (JPL), above the scrubber; never in a film frame.
       Phones and coarse pointers: the short line, fixed above the tabs. -->
  {#if showJplSource}
    <a
      class="fly-source"
      class:sheet-open={mobilePanel !== null}
      href={localHref('/credits#src-data-catalogues')}
      aria-label={m.fly_jpl_source()}
      ><span class="src-long">{m.fly_jpl_source()}</span><span class="src-short"
        >{m.jpl_source_short()}</span
      ></a
    >
  {/if}

  <!-- Timeline scrubber (bottom-left) -->
  <div
    class="scrubber"
    bind:this={scrubberEl}
    class:cinematic-hidden={inCinematicHeldBeat}
    class:way-home-hidden={wayHome || deploying || coastDocking || wingedActive}
    class:launch-active={showLaunch || showCoast || showDescent || showArrival}
    aria-label={m.fly_scrub_label()}
  >
    <!-- Paused, the chip takes the accent: a stopped film says where to press. -->
    <Chip
      kind="action"
      class="ui-chip--sub"
      active={!filmPlaying}
      data-audio-stage="fly-play"
      onclick={masterTogglePlay}
      aria-label={filmPlaying ? m.fly_pause() : m.fly_play()}
    >
      {#snippet icon()}<PlayPauseIcon playing={filmPlaying} />{/snippet}
    </Chip>
    <div class="scrub-track-wrap" data-audio-stage="fly-timeline" bind:clientWidth={trackWidthPx}>
      <!-- Custom-styled track underneath the (transparent) native input.
           The native input still owns drag + click interactions for
           accessibility; the styled track + progress fill render the
           visual. YouTube-style: chapter dots sit ON the track at each
           milestone's MET, the fill grows behind them as the mission
           plays, and the label appears in a clean tooltip card on hover
           (no zigzag, no escaping the row). Once a launch act is loaded the
           value is the unified pad→arrival master fraction (RFC-034 §4). -->
      <div class="scrub-visual" aria-hidden="true">
        <div class="scrub-fill" style="width: {scrubValue * 100}%"></div>
      </div>
      {#if bandedBar && masterTimeline.arrivalScrubberFraction > 0}
        <!-- The planet-centred arrival acts' slices of the bar (RFC-044 step 6, decisions 8, 16). -->
        {#each arrivalBandStarts as start, k (k)}
          <div
            class="arrival-band"
            class:on={showArrival && actIndex === k}
            class:many={arrivalBandStarts.length > 1}
            data-testid="arrival-band"
            style="left: {start * 100}%; width: {masterTimeline.arrivalScrubberFraction * 100}%"
          >
            <span>{m.fly_fd_marker_arrival()}</span>
          </div>
        {/each}
      {/if}
      <input
        type="range"
        min="0"
        max="1"
        step="0.001"
        value={scrubValue}
        oninput={bandedBar ? onMasterScrub : onScrub}
        onpointerdown={onScrubStart}
        onpointerup={onScrubEnd}
        onpointercancel={onScrubEnd}
        class="scrub"
        aria-label={m.fly_scrub_label()}
        aria-valuetext={m.fly_hud_met_value({ day: Math.round(met).toString() })}
      />
      <!-- One marker row for the whole journey (UXD-042): the launch's flight-plan beats, the
           mission's milestones (gold dots), the flight-director stages (gold diamonds) and the
           descent beats. A click seeks there; ticks closer than 10 px collapse into the first.
           The test id is the one the milestone specs already use. -->
      {#if journeyRow.length > 0 || eventRow.length > 0}
        <div class="milestone-track" data-testid="milestone-track">
          {#each eventRow as pip (pip.key)}
            <button
              type="button"
              class="milestone-tick-button event-pip"
              class:past={pip.past}
              class:next={pip.next}
              class:note={pip.note}
              class:edge-start={pip.pct < 12}
              class:edge-end={pip.pct > 88}
              style="left: {pip.pct}%;"
              aria-label={pip.events
                .map((e) => m.fly_milestone_aria({ label: `${e.n} · ${e.label}`, days: e.met }))
                .join('; ')}
              onclick={() => seekPip(pip)}
              data-met-days={pip.events[0].met}
              data-marker-kind="milestone"
              data-event-n={pip.label}
            >
              <span class="pip-num" aria-hidden="true">{pip.label}</span>
              <span class="milestone-tooltip">
                {#each pip.events as e (e.n)}
                  <span class="milestone-tooltip-label">{e.n} · {e.label}</span>
                  {#if e.note}<span class="milestone-tooltip-desc">{e.note}</span>{/if}
                {/each}
              </span>
            </button>
          {/each}
          {#each journeyRow as mk (mk.id)}
            {@const past = mk.pct / 100 < scrubValue}
            {@const more = mk.more ?? 0}
            {#if mk.kind === 'milestone' && mk.seek.phase === 'cruise'}
              <button
                type="button"
                class="milestone-tick-button"
                class:past
                class:edge-start={mk.pct < 12}
                class:edge-end={mk.pct > 88}
                style="left: {mk.pct}%;"
                aria-label={m.fly_milestone_aria({ label: mk.label, days: mk.seek.metDays })}
                onclick={() => seekMarker(mk)}
                data-met-days={mk.seek.metDays}
                data-marker-kind="milestone"
              >
                <span class="milestone-tooltip">
                  <span class="milestone-tooltip-label">{mk.label}</span>
                  <span class="milestone-tooltip-met">MET {mk.seek.metDays}d</span>
                  {#if mk.description}
                    <span class="milestone-tooltip-desc">{mk.description}</span>
                  {/if}
                  {#if more > 0}<span class="milestone-tooltip-met">+{more}</span>{/if}
                </span>
              </button>
            {:else if mk.kind === 'stage'}
              <button
                type="button"
                class="fd-stage-tick-button"
                class:past
                class:edge-start={mk.pct < 12}
                class:edge-end={mk.pct > 88}
                style="left: {mk.pct}%;"
                aria-label={m.fly_stage_tick_aria({ label: mk.label })}
                onclick={() => seekMarker(mk)}
                data-fd-stage={mk.id}
                data-marker-kind="stage"
              >
                <span class="fd-stage-tooltip">
                  <span class="fd-stage-tooltip-label">{mk.label}</span>
                  {#if more > 0}<span class="fd-stage-tooltip-label">+{more}</span>{/if}
                </span>
              </button>
            {:else}
              {@const clock =
                mk.seek.phase === 'descent'
                  ? formatDescentClock(mk.seek.t)
                  : mk.seek.phase === 'ascent'
                    ? formatAscentClock(fromAscentBar(mk.seek.t))
                    : ''}
              <button
                type="button"
                class="journey-tick-button"
                class:past
                class:edge-start={mk.pct < 12}
                class:edge-end={mk.pct > 88}
                style="left: {mk.pct}%;"
                aria-label={m.fly_beat_aria({
                  label: more > 0 ? `${mk.label} (+${more})` : mk.label,
                  time: clock,
                })}
                onclick={() => seekMarker(mk)}
                data-marker-kind={mk.kind}
              >
                <span class="journey-tooltip">
                  <span class="journey-tooltip-label">{mk.label}</span>
                  <span class="journey-tooltip-time">{clock}</span>
                  {#if more > 0}<span class="journey-tooltip-time">+{more}</span>{/if}
                </span>
              </button>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
    <div class="speed-group">
      <!-- Mobile: single active-speed slot; tap to reveal all speeds stacked
           above so the scrubber track reclaims the horizontal space. -->
      <div class="speed-slot">
        <Chip
          kind="action"
          class="ui-chip--sub"
          active={isPlaying}
          aria-expanded={speedPopoverOpen}
          aria-haspopup="true"
          aria-label="{activeSpeed}× — {m.fly_speed_label()}"
          onclick={() => (speedPopoverOpen = !speedPopoverOpen)}>{activeSpeed}×</Chip
        >
        {#if speedPopoverOpen}
          <ChipGroup role="radiogroup" class="speed-popover" label={m.fly_speed_label()}>
            {#each speedPills as sp (sp)}
              <Chip
                kind="choice"
                active={activeSpeed === sp}
                onclick={(e: MouseEvent) => {
                  masterSetSpeed(sp);
                  const slot = (e.currentTarget as HTMLElement).closest('.speed-slot');
                  if (closesPopover(e, () => slot?.querySelector<HTMLElement>(':scope > .ui-chip')))
                    speedPopoverOpen = false;
                }}>{sp}×</Chip
              >
            {/each}
          </ChipGroup>
        {/if}
      </div>
      <!-- Desktop: all speed chips visible inline. -->
      <ChipGroup role="radiogroup" class="speed-desktop-group" label={m.fly_speed_label()}>
        {#each speedPills as sp (sp)}
          <Chip kind="choice" active={activeSpeed === sp} onclick={() => masterSetSpeed(sp)}>
            {sp}×
          </Chip>
        {/each}
      </ChipGroup>
    </div>
    <!-- Desktop: HUD, CAP, 2D (and the lens row) live in the play bar, which out-stacks the launch
         and coast films; at the top right they sat under both (round 6, operator 2026-12-16).
         Touch screens use the tabs and hide this, as before. -->
    <div class="fly-toggle-rows-desktop bar-toggles">
      {@render flyToggles()}
    </div>
  </div>

  <div class="note-caption-region" role="status" data-testid="fly-note-caption">
    {#if noteCaption && !inCinematicHeldBeat && !beatOnScreen}
      <div class="note-caption">
        <span class="note-caption-head">{noteCaption.n} · {noteCaption.label}</span>
        {#if noteCaption.note}<span class="note-caption-body">{noteCaption.note}</span>{/if}
      </div>
    {/if}
  </div>

  <!-- Toggle controls shared between desktop inline and mobile drawer.
       Single snippet avoids double-rendering (S6 mobile de-clutter). -->
  {#snippet flyToggles()}
    <!-- Left cluster — lens-gated, gold theme. Only appears when the
         Science Lens is on; the three toggles control panels that
         themselves only render under the lens, so the cluster's
         visibility tracks the lens state. Keeps casual-mode chrome
         minimal. -->
    {#if lensOnState}
      <div
        class="fly-toggle-row fly-toggle-row-left lens"
        role="group"
        aria-label={m.fly_science_lens_toggles_aria()}
      >
        <Chip
          kind="toggle"
          tone="var(--color-gold)"
          active={showFlightDirector}
          title={m.fly_toggle_flight_director_title()}
          onclick={() => (showFlightDirector = !showFlightDirector)}
        >
          FD
        </Chip>
        <Chip
          kind="toggle"
          tone="var(--color-gold)"
          active={showLayersPanel}
          title={m.fly_toggle_science_layers_title()}
          onclick={() => (showLayersPanel = !showLayersPanel)}
        >
          LYR
        </Chip>
        {#if conicsLayerOnState}
          <Chip
            kind="toggle"
            tone="var(--color-gold)"
            active={showConicPanel}
            title={m.fly_toggle_conic_title()}
            onclick={() => (showConicPanel = !showConicPanel)}
          >
            CON
          </Chip>
        {/if}
      </div>
    {/if}

    <!-- Right cluster — always visible, blue theme. HUD, CAPCOM, 2D/3D.
         2D sits furthest right so the canonical view switch stays at the
         conventional top-right corner. -->
    <div
      class="fly-toggle-row fly-toggle-row-right"
      role="group"
      aria-label={m.fly_view_toggles_aria()}
    >
      <Chip
        kind="toggle"
        active={showHud}
        title={m.fly_toggle_hud_title()}
        onclick={() => (showHud = !showHud)}
      >
        HUD
      </Chip>
      <Chip
        kind="toggle"
        active={showCapcom && capAvailable}
        disabled={!capAvailable}
        title={m.fly_toggle_capcom_title()}
        onclick={() => (showCapcom = !showCapcom)}
      >
        CAP
      </Chip>
      <Chip kind="toggle" active={view === '2d'} data-testid="fly-view-toggle" onclick={toggleView}>
        {view === '3d' ? m.fly_label_view_2d() : m.fly_label_view_3d()}
      </Chip>
    </div>
  {/snippet}

  <!-- Mobile (≤767 px): the toggle drawer is replaced by the bottom tab
       accordion below (hidden on phones via CSS). -->
  <div class="fly-mobile-view-drawer" style="--mcd-bottom:88px">
    <MobileControlsDrawer label={m.fly_view_drawer()} children={flyToggles} />
  </div>

  <!-- Mobile (≤767 px): bottom tab accordion — one HUD panel open at a time
       so the 3D scene stays the hero. MISSION / EVENTS / PHASE fold in the
       free-floating panels; PHASE is lens-gated. -->
  <!-- Over the coast and descent acts (full-frame scenes with their own HUD) a phone keeps HUD and
       CAPCOM, raised above the scene on the right: MISSION and PHASE would cover the act's readouts
       (UXD-059; the descent since 0.9.17, operator, where CAP stays disabled: it has no wall). -->
  <div
    class="fly-mtabs"
    class:over-coast={tabsOverAct}
    class:over-descent={showDescent}
    role="group"
    aria-label={m.fly_view_toggles_aria()}
  >
    {#if !tabsOverAct}
      <button
        type="button"
        class="fly-mtab"
        class:active={mobilePanel === 'mission'}
        aria-pressed={mobilePanel === 'mission'}
        onclick={() => setMobilePanel('mission')}
      >
        {m.fleet_mission_cta_label()}
      </button>
    {:else}
      <!-- The act's HUD toggle sits beside CAPCOM, in the desktop's order (HUD, CAP). -->
      <button
        type="button"
        class="fly-mtab"
        class:active={!hudHidden}
        aria-pressed={!hudHidden}
        aria-label={hudHidden ? m.coast_show_hud() : m.coast_hide_hud()}
        onclick={toggleHud}
      >
        HUD
      </button>
    {/if}
    <button
      type="button"
      class="fly-mtab"
      class:active={mobilePanel === 'events' && capAvailable}
      aria-pressed={mobilePanel === 'events' && capAvailable}
      disabled={!capAvailable}
      title={m.fly_toggle_capcom_title()}
      onclick={() => setMobilePanel('events')}
    >
      CAP
    </button>
    {#if lensOnState && !tabsOverAct}
      <button
        type="button"
        class="fly-mtab"
        class:active={mobilePanel === 'phase'}
        aria-pressed={mobilePanel === 'phase'}
        onclick={() => setMobilePanel('phase')}
      >
        {m.hud_phase()}
      </button>
    {/if}
  </div>

  <!-- CAPCOM wall (plan 0.9.14 §7): shown with a mission over the cruise and the coast, unless
       the CAP toggle dismissed it. A lazy chunk. -->
  {#if mission && showCapcom && wallShown}
    <aside
      class="capcom-panel"
      class:over-coast={showCoast}
      class:m-open={mobilePanel === 'events'}
      aria-label={m.fly_capcom_panel_label()}
    >
      {#await import('$lib/components/CapcomWall.svelte') then { default: CapcomWall }}
        <CapcomWall
          missionId={mission.id ?? ''}
          events={missionEvents}
          getMet={() => wallMet}
          filmDays={wallFilmDays}
          reachDays={wallReachDays}
          {launchUtcMs}
          trajectoryLabel={loopFamilyLabel
            ? `${trajectoryTypeLabel} · ${loopFamilyLabel}`
            : trajectoryTypeLabel}
          labGoal={wallLabGoal}
          labTitle={wallLabGoal ? (LAB_MAP_TITLE[wallLabGoal]?.() ?? null) : null}
          getMapInput={wallMapInput}
        />
      {/await}
    </aside>
  {/if}
</div>

<!-- Top control bar — Flight Director narration + Layers panel sit
     side-by-side in a flex row instead of stacked. Each component's
     own position:fixed is overridden by the wrapper. Both pointer-
     event regions still toggle independently. -->
{#if showLayersPanel}
  <!-- Unified Science Lens panel — top-center, carrying the per-route
       lens story (Keplerian transfer ellipse) plus the layer toggles
       so /fly aligns with /explore / /earth / /moon / /mars / /plan,
       which all pass title + body + tab + section. LYR toggle hides it. -->
  <ScienceLayersPanel
    title={m.fly_mission_arc_title()}
    body={m.fly_mission_arc_body()}
    tab="transfers"
    section="transfer-ellipse"
    available={availableLayers}
    historicalFoundations={[
      { tab: 'history', section: 'keplers-laws-1609', label: m.fly_foundation_kepler() },
      { tab: 'history', section: 'newton-principia-1687', label: m.fly_foundation_newton() },
      { tab: 'transfers', section: 'lambert-problem', label: m.fly_foundation_lambert() },
    ]}
  />
{/if}

{#if showFlightDirector}
  <!-- Bottom strips row — centers FlightDirectorBanner + ConicSectionPanel
       above the timeline scrubber, side-by-side at equal height so the
       two science overlays read as a unified pair (was bottom-left + bottom-right
       with no alignment + the conic panel disappearing behind CAPCOM). -->
  <div
    class="fly-bottom-strips"
    class:cinematic-hidden={inCinematicHeldBeat}
    class:m-open={mobilePanel === 'phase'}
  >
    <div class="fly-fd-anchor">
      <FlightDirectorBanner
        scPhase={scState.phase}
        progress={scState.progress}
        isRoundTrip={retPts.length > 0}
        hasArrival={!mission.sunTarget}
      />
    </div>
    {#if showConicPanel}
      <div class="fly-conic-anchor">
        <ConicSectionPanel
          shape={conicState.shape}
          a={conicState.a}
          e={conicState.e}
          epsilon={conicState.epsilon}
        />
      </div>
    {/if}
  </div>
{:else if showConicPanel}
  <!-- Conic-section panel alone (FD hidden / not lens-gated). Re-uses the
       same centered strip container so the panel stays in the same
       horizontal band whether or not FD is present. -->
  <div class="fly-bottom-strips" class:m-open={mobilePanel === 'phase'}>
    <div class="fly-conic-anchor">
      <ConicSectionPanel
        shape={conicState.shape}
        a={conicState.a}
        e={conicState.e}
        epsilon={conicState.epsilon}
      />
    </div>
  </div>
{/if}

<PhasePanel
  open={phasePanelOpen}
  onClose={() => (phasePanelOpen = false)}
  {phaseLabel}
  scienceRef={phaseScienceRef}
/>

<style>
  /* Orbit-insertion beat (RFC-034 §12) — top-center amber capture-burn callout
     at an orbiter's arrival, mirroring the launch injection-burn callout. */
  /* Segment-transition seam pulse — a brief dark dip that softens the instant
     launch/coast/descent overlay swap into a clean beat. */
  .seam-fade {
    position: fixed;
    inset: 0;
    z-index: 250;
    pointer-events: none;
    background: #03040a;
    transition: opacity 0.42s ease-out;
  }
  .seam-fade.snap {
    transition: none;
  }
  /* Follow-up 5 — cislunar hero-events panel in the debug PAGE tab. */
  .cislunar-hero-debug {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.85rem;
  }
  .cislunar-hero-header {
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    opacity: 0.7;
  }
  .cislunar-hero-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .cislunar-hero-comp {
    opacity: 0.7;
  }
  /* Tier-1 Earth-orbit re-entry debug (RFC-034 §13). */
  .tier1-debug {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    font-size: 0.82rem;
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  .t1-header {
    font-weight: 600;
    letter-spacing: 0.05em;
    opacity: 0.75;
  }
  .t1-row strong {
    display: inline-block;
    min-width: 5.5rem;
    opacity: 0.6;
    font-weight: 500;
  }
  .fly {
    position: absolute;
    inset: var(--nav-height) 0 0 0;
    overflow: hidden;
  }
  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  .layer.hidden {
    display: none;
  }
  :global(.fly canvas) {
    display: block;
  }
  /* GH #107 — phase marker overlay sits over both 3D and 2D layers.
     Pointer-events: none on the container so the underlying canvas
     still receives camera input; individual markers re-enable
     pointer-events for their chip via the PhaseMarkerLabel CSS. */
  .phase-markers-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 11;
  }
  /* FD-phase marker overlay — same shape as phase-markers-overlay above;
     sits a notch higher in z so it draws on top of the cislunar/inter-
     planetary event labels if a mission happens to have both. */
  .fd-phase-markers-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 13;
  }
  /* Milestone overlay — labeled flight.events. Accent blue
     distinguishes per-mission historical beats from the gold FD
     stage cadence. Sits ABOVE FD markers (z 14) so a Cassini Venus
     #1 chip is readable even if a CRUISE diamond projects close. */
  .milestone-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 14;
  }
  /* Milestone diamonds (polish-wave-2). Past = dim accent blue pinprick;
     future = mid accent blue pinprick; active = larger glowing accent blue pulse
     so the eye can pick out the "we're here now" anchor on the path.
     The label / description live in the HUD ACTIVE row now (see
     `.hud-row-active-event` below). */
  .milestone-diamond {
    position: absolute;
    width: 6px;
    height: 6px;
    background: var(--color-ok);
    transform: translate(-50%, -50%) rotate(45deg);
    box-shadow: 0 0 3px color-mix(in srgb, var(--color-ok) 65%, transparent);
    z-index: 12;
    pointer-events: none;
    user-select: none;
  }
  .milestone-diamond.past {
    background: color-mix(in srgb, var(--color-ok) 55%, transparent);
    box-shadow: 0 0 2px color-mix(in srgb, var(--color-ok) 35%, transparent);
  }
  .milestone-diamond.future {
    background: color-mix(in srgb, var(--color-ok) 75%, transparent);
  }
  .milestone-diamond.active {
    width: 11px;
    height: 11px;
    background: var(--color-accent);
    box-shadow:
      0 0 10px color-mix(in srgb, var(--color-state) 95%, transparent),
      0 0 4px rgba(255, 255, 255, 0.7);
    animation: milestone-pulse 1.6s ease-in-out infinite;
  }
  @keyframes milestone-pulse {
    0%,
    100% {
      transform: translate(-50%, -50%) rotate(45deg) scale(1);
      box-shadow:
        0 0 10px color-mix(in srgb, var(--color-state) 95%, transparent),
        0 0 4px rgba(255, 255, 255, 0.7);
    }
    50% {
      transform: translate(-50%, -50%) rotate(45deg) scale(1.35);
      box-shadow:
        0 0 18px var(--color-state),
        0 0 8px rgba(255, 255, 255, 0.85);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .milestone-diamond.active {
      animation: none;
    }
  }
  /* Milestone diamond label — small text flush below the diamond,
     no leader / no chip box. Anchors the label to the diamond's
     screen position so the reading is "dot = word." */
  .milestone-marker-label {
    position: absolute;
    transform: translate(-50%, 0);
    max-width: calc(100vw - 32px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.4px;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--color-ok) 85%, transparent);
    text-shadow:
      0 0 4px rgba(8, 10, 22, 0.95),
      0 0 8px rgba(8, 12, 24, 0.42);
    pointer-events: none;
    user-select: none;
    z-index: 12;
  }
  /* Near a screen edge the label runs inward from its diamond (flyby review call 7). */
  .milestone-marker-label.align-start {
    transform: translate(-8px, 0);
  }
  .milestone-marker-label.align-end {
    transform: translate(calc(-100% + 8px), 0);
  }
  .milestone-marker-label.past {
    color: color-mix(in srgb, var(--color-ok) 60%, transparent);
  }
  .milestone-marker-label.future {
    color: color-mix(in srgb, var(--color-ok) 70%, transparent);
  }
  .milestone-marker-label.active {
    color: var(--color-state);
    font-weight: 700;
    text-shadow:
      0 0 6px color-mix(in srgb, var(--color-state) 55%, transparent),
      0 0 4px rgba(8, 10, 22, 1),
      0 0 10px rgba(8, 10, 22, 0.9);
  }
  /* HUD ACTIVE EVENT row — paired with the pulsing on-canvas diamond.
     Wraps label + italic description vertically so a one-line key on
     the left tracks a multi-line value on the right. */
  .hud-row-active-event .accent-active {
    display: inline-flex;
    flex-direction: column;
    gap: 4px;
    color: color-mix(in srgb, var(--color-state) 98%, transparent);
  }
  .active-event-label {
    font-weight: 600;
    letter-spacing: 1.4px;
    text-transform: uppercase;
  }
  /* The full text is in the Mission Events panel; here it is a three-line note at the HUD's own
     size, so a long description never runs out of the panel. */
  .active-event-description {
    color: rgba(255, 255, 255, 0.82);
    font-size: var(--size-label);
    line-height: 1.45;
    letter-spacing: 0.2px;
    text-transform: none;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }

  /* Bottom strips row — centered band above the timeline scrubber
     that holds FlightDirectorBanner + ConicSectionPanel side-by-side
     at equal height. Replaces the prior split layout (FD bottom-left,
     conic bottom-right) which left them visually unaligned and let
     the conic panel slip behind the CAPCOM column on narrow viewports.
     align-items: stretch makes both children share the taller height. */
  .fly-bottom-strips {
    /* #342 Phase 30 — mobile-first. Phone defaults: edge-to-edge
       strip, vertical stack. Restored to centered desktop layout at
       @min-width: 901. */
    position: fixed;
    bottom: 80px;
    left: 16px;
    right: 16px;
    z-index: 32;
    display: flex;
    flex-wrap: nowrap;
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
    pointer-events: none;
    max-width: calc(100vw - 32px);
  }
  .fly-fd-anchor {
    display: flex;
    flex: 1 1 auto;
    max-width: 100%;
  }
  .fly-fd-anchor :global(.banner) {
    position: static;
    top: auto;
    left: auto;
    transform: none;
    pointer-events: auto;
    max-width: 540px;
    width: 100%;
  }
  .fly-fd-anchor :global(.banner:hover),
  .fly-fd-anchor :global(.banner:focus-visible) {
    transform: translateY(-2px);
  }
  .fly-conic-anchor {
    display: flex;
    flex: 1 1 auto;
    max-width: 100%;
  }
  .fly-conic-anchor :global(.panel) {
    /* !important guards against the component's own @media mobile
       block re-setting position/bottom/right when wrapped. */
    position: static !important;
    bottom: auto !important;
    right: auto !important;
    left: auto !important;
    pointer-events: auto;
    width: 100% !important;
  }
  .fly-conic-anchor :global(.panel:hover),
  .fly-conic-anchor :global(.panel:focus-visible) {
    transform: translateY(-2px);
  }
  /* ─── ≥ 901 px — restore centered horizontal strip layout ──────── */
  @media (min-width: 901px) {
    .fly-bottom-strips {
      left: 50%;
      right: auto;
      transform: translateX(-50%);
      flex-direction: row;
      /* Keep the strips inside the channel between the hud-stack (left
         16+220 = 236) and the CAPCOM column (right 16+320 = 336). */
      max-width: calc(100vw - 600px);
    }
    .fly-fd-anchor {
      flex: 0 1 auto;
      max-width: 540px;
    }
    .fly-conic-anchor {
      flex: 0 0 240px;
      max-width: none;
    }
  }

  .load-banner {
    position: fixed;
    top: calc(var(--nav-height) + 12px);
    left: 50%;
    transform: translateX(-50%);
    z-index: 40;
    padding: 8px 16px;
    background: rgba(193, 68, 14, 0.2);
    border: 1px solid rgba(193, 68, 14, 0.5);
    color: #ffc850;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2px;
    border-radius: 4px;
  }

  /* Covers everything (z above all the HUD chrome) so the epilogue's
     fade-in from black reads as a cut, not a dim. */
  .epilogue-black {
    position: fixed;
    inset: 0;
    z-index: 300;
    background: #000;
    pointer-events: none;
    transition: opacity 200ms linear;
  }

  /* #82 epilogue caption — top-anchored. */
  /* A beat is a clean frame (flight-beats.ts): the panels and the site nav clear, the bar stays;
     the mission and its time sit in a thin line at the top, as on the coast. */
  .fly.beat-frame {
    top: 0;
  }
  .fly.beat-frame .hud-stack,
  .fly.beat-frame .capcom-panel,
  .fly.beat-frame .fly-toggle-row,
  .fly.beat-frame .fly-bottom-strips,
  .fly.beat-frame .fly-source {
    display: none;
  }
  .fly-source {
    position: fixed;
    left: 16px;
    /* Phones: above the MISSION / CAP tabs. */
    bottom: calc(env(safe-area-inset-bottom, 0px) + 146px);
    z-index: 39;
    max-width: calc(100vw - 32px);
    font-size: var(--size-label);
    line-height: 1.35;
    color: var(--color-text-label);
    text-decoration: none;
  }
  .fly-source .src-long {
    display: none;
  }
  @media (min-width: 901px) {
    .fly-source .src-long {
      display: inline;
    }
    .fly-source .src-short {
      display: none;
    }
    /* Desktop: above the scrubber, in the left HUD column's width (the strips sit centred). */
    .fly-source {
      bottom: calc(env(safe-area-inset-bottom, 0px) + 72px);
      max-width: 220px;
    }
  }
  /* Touch: a 44 px tap strip around the 15 px line, no layout move (the MISSION / EVENTS strip is
     a clear 38 px below it). */
  /* A phone's open sheet covers where the line sits: it steps aside (0.9.17). */
  :global(html[data-touch]) .fly-source.sheet-open {
    display: none;
  }
  :global(html[data-touch]) .fly-source::before {
    content: '';
    position: absolute;
    inset: -15px -8px;
  }
  .fly-source:hover,
  .fly-source:focus-visible,
  .fly-source-col:hover,
  .fly-source-col:focus-visible {
    color: var(--color-state);
    text-decoration: underline;
  }
  .fly-source-col {
    display: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .fly-source {
      display: none;
    }
    .fly-source-col {
      display: block;
      margin-top: auto;
      padding: 0 2px;
      max-width: 260px;
      pointer-events: auto;
      font-size: var(--size-label);
      line-height: 1.35;
      color: var(--color-text-label);
      text-decoration: none;
    }
    /* Under 1000 px of height the column has no room for the four-line sentence (Cassini's cruise
       column runs 735 px at 1280 x 900): one line, the sentence kept as the link's label and
       tooltip. */
    .fly-source-col .col-long {
      display: none;
    }
    @media (min-height: 1000px) {
      .fly-source-col .col-long {
        display: inline;
      }
      .fly-source-col .col-short {
        display: none;
      }
    }
  }
  :global(html:has(.fly.beat-frame) nav:not(.fly nav)),
  :global(html:has(.fly.beat-frame) .site-footer) {
    visibility: hidden;
  }
  .beat-title {
    position: fixed;
    top: calc(env(safe-area-inset-top, 0px) + 1.1rem);
    left: 1.2rem;
    right: 1.2rem;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.8rem;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 2px;
    color: #cfe4ff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
    pointer-events: none;
    z-index: 200;
    animation: beat-in 1.2s ease both;
  }
  .beat-name {
    font-weight: 600;
    text-transform: uppercase;
  }
  .beat-met {
    font-variant-numeric: tabular-nums;
    color: rgba(207, 228, 255, 0.75);
  }
  /* A film's subtitle: the lower third, as on the coast, kept when the HUD is hidden. */
  @keyframes beat-in {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .beat-title {
      animation: none;
    }
  }
  .epilogue-caption {
    position: fixed;
    top: 12%;
    left: 50%;
    transform: translateX(-50%);
    z-index: 200;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    pointer-events: none;
    text-align: center;
    transition: opacity 400ms linear;
  }
  .epilogue-label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 5px;
    color: color-mix(in srgb, var(--color-state) 85%, transparent);
    text-transform: uppercase;
  }
  .epilogue-name {
    font-family: var(--font-display);
    font-size: 24px;
    letter-spacing: 7px;
    color: rgba(255, 255, 255, 0.95);
    text-transform: uppercase;
    text-shadow:
      0 0 12px rgba(0, 0, 0, 0.9),
      0 0 4px rgba(0, 0, 0, 1);
  }

  /* #86 opening overlay — one screen-centered translucent column
     containing title section + body section. Sections separated by
     hairlines; single shared backdrop reads as a single "mission
     briefing" card instead of stacked dark blocks. */
  .opening-scrim {
    position: fixed;
    inset: 0;
    z-index: 38; /* above the HUD panels (30–35), under the site nav (39–40) */
    pointer-events: none;
    background: radial-gradient(
      ellipse at center,
      rgba(3, 5, 12, 0.84) 0%,
      rgba(3, 5, 12, 0.74) 55%,
      rgba(3, 5, 12, 0.62) 100%
    );
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
    animation: opening-scrim-in 0.4s ease-out both;
  }
  @keyframes opening-scrim-in {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .opening-scrim {
      animation: none;
    }
  }
  .opening-stack {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    /* Above /fly's HUD (41-60), under the site's menus (drawer, More, settings: 88-95), so a menu
       opened over the briefing takes the taps. At 200 the phone drawer opened under it. */
    z-index: 70;
    /* Bumped from 820 → 1040 px so the typical launcher + spacecraft
       hero-card pair (each up to 460 px) fits without horizontal
       scroll (2026-06-22 user direction: "can we expand that intro
       surface not to have that scroll"). 94vw cap still keeps it on
       narrow laptops. */
    width: min(1040px, 94vw);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: 20px 28px;
    background: rgba(8, 12, 24, 0.55);
    border-radius: 14px;
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);
    pointer-events: auto;
    overflow-y: auto;
  }
  /* A tall briefing stops under the top bar and above the play bar, with the larger of the two
     margins on both sides, so it stays centred and scrolls inside. On a landscape phone it ran over
     the play bar, and a tap on the play chip landed on the briefing's text. */
  .opening-stack {
    max-height: min(
      92vh,
      calc(100dvh - 2 * max(var(--nav-height) + 8px, var(--fly-bar-clear, 0px) + 8px))
    );
  }
  /* On a phone the card takes its full height from the first frame, with the actions at its
     bottom. It used to grow as the title and story filled in (314 → 607 px over about 1.5 s,
     re-centring as it went), carrying the buttons down 77 px: a tap aimed at the proceed
     button landed on SKIP TO LANDING (fly-launch.spec.ts:105, docker-e2e mobile). */
  @media (max-width: 600px) {
    .opening-stack {
      height: min(
        92vh,
        calc(100dvh - 2 * max(var(--nav-height) + 8px, var(--fly-bar-clear, 0px) + 8px))
      );
    }
    /* A portrait phone's MISSION / CAP tabs sit 68-108 px up (0.9.17): the card stops above them. */
    :global(html[data-touch]:not([data-orientation='landscape'])) .opening-stack {
      height: min(
        92vh,
        calc(
          100dvh - 2 *
            max(
              var(--nav-height) + 8px,
              var(--fly-bar-clear, 0px) + 8px,
              116px + env(safe-area-inset-bottom, 0px)
            )
        )
      );
    }
  }
  /* Title — hero image LEFT, text cluster RIGHT (2026-06-15 user
     direction). Stacks back to column on viewports too narrow to
     comfortably fit both side-by-side.
     #342 Phase 30 — mobile-first: stacked + centered by default;
     row layout returns at @min-width: 641. */
  .opening-title {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 18px;
    text-align: center;
    transition: opacity 200ms linear;
    max-width: 100%;
    pointer-events: auto;
  }
  .opening-title-text {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  /* ─── ≥ 641 px — restore hero-image-left, text-right row layout ── */
  @media (min-width: 641px) {
    .opening-title {
      flex-direction: row;
      align-items: center;
      text-align: left;
    }
    .opening-title-text {
      align-items: flex-start;
    }
  }
  .opening-agency-row {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: flex-start;
  }
  .opening-name {
    font-family: var(--font-display);
    font-size: 28px;
    letter-spacing: 6px;
    color: rgba(255, 255, 255, 0.98);
    text-transform: uppercase;
    text-shadow:
      0 0 16px rgba(0, 0, 0, 0.95),
      0 0 4px rgba(0, 0, 0, 1);
  }
  .opening-name-link {
    text-decoration: none;
    transition: color 150ms ease;
  }
  .opening-name-link:hover,
  .opening-name-link:focus-visible {
    color: color-mix(in srgb, var(--color-state) 95%, transparent);
    outline: none;
  }
  .opening-years {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 14px;
    letter-spacing: 3px;
    color: rgba(255, 200, 80, 0.85);
  }
  /* Merged opening body — context + fleet wrapped in a single
     translucent surface. Positioned in the lower half of the viewport
     (top: 45%) and bottom-padded to the floor so it grows downward
     without overlapping the title. The inner .opening-context and
     .opening-fleet sections render WITHOUT their own backdrops — the
     body wrapper provides the single shared tint. */
  .opening-body {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    text-align: center;
    pointer-events: auto;
    border-top: 1px solid color-mix(in srgb, var(--color-state) 18%, transparent);
    padding-top: 14px;
  }
  .opening-context {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    pointer-events: none;
    text-align: center;
    transition: opacity 200ms linear;
  }
  .opening-story {
    font-size: var(--size-lead);
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.88);
    letter-spacing: 0.3px;
    text-shadow:
      0 0 10px rgba(0, 0, 0, 0.95),
      0 0 4px rgba(0, 0, 0, 1);
  }
  .opening-stats {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 24px;
    margin-top: 6px;
  }
  .opening-stat {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .opening-stat-label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2.5px;
    color: color-mix(in srgb, var(--color-state) 70%, transparent);
    text-transform: uppercase;
  }
  .opening-stat-val {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 1px;
    color: rgba(255, 255, 255, 0.92);
    text-transform: uppercase;
  }
  /* Nested fleet section — no own backdrop; rides inside .opening-body */
  .opening-fleet {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    pointer-events: auto;
    transition: opacity 200ms linear;
    border-top: 1px solid color-mix(in srgb, var(--color-state) 18%, transparent);
    padding-top: 14px;
  }
  .opening-fleet-label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 3.5px;
    color: rgba(255, 200, 80, 0.78);
    text-transform: uppercase;
  }
  /* Fleet assets — preferred single row at 2026-06-15 direction
     ("fleet assets in one row and not separate rows"), but now ALLOWED
     to wrap when the asset count would force horizontal scroll
     (2026-06-22 user direction "expand that intro surface not to have
     that scroll" — paired with the opening-stack max-width bump from
     820 → 1040 px). On wide viewports the typical 2-card case still
     reads as one row; many-asset missions wrap to a second row instead
     of revealing a horizontal scrollbar. */
  /* Three cards a row where there is room (operator 2026-11-23: two a row read oversized), one
     a row on a phone. */
  .opening-fleet-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    justify-content: center;
    gap: 10px;
    width: 100%;
    padding-bottom: 4px;
  }
  /* Center the row when there's exactly one asset — multi-asset rows
     stay left-anchored so horizontal scroll feels natural starting
     from the first card (2026-06-15 user follow-up: "when there is
     only 1 fleet asset, center it"). */
  .opening-fleet-row:has(> .opening-fleet-card:only-child) {
    grid-template-columns: minmax(240px, 360px);
  }
  .opening-fleet-card {
    flex-shrink: 0;
  }
  .opening-fleet-chip {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 8px 16px;
    background: rgba(8, 12, 24, 0.42);
    border: 1px solid color-mix(in srgb, var(--color-state) 35%, transparent);
    border-radius: 4px;
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
  }
  .opening-fleet-role {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2px;
    color: color-mix(in srgb, var(--color-state) 80%, transparent);
    text-transform: uppercase;
  }
  .opening-fleet-id {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1.5px;
    color: rgba(255, 255, 255, 0.92);
    text-transform: uppercase;
  }

  /* Mission hero image — sits LEFT of the title text cluster. Slightly
     squarer than the old 220×130 banner so the title block reads as
     "image + label" rather than "image with caption below". Drops to
     a wider banner on mobile via the @media query above. */
  .opening-mission-hero {
    flex-shrink: 0;
    width: 180px;
    max-width: 60vw;
    height: 120px;
    object-fit: cover;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--color-state) 35%, transparent);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.65);
  }

  /* #86 v2 — skip button. Sits as the LAST item in .opening-stack,
     below the fleet card section, so the user's eye reaches it after
     reading the brief. Inline positioning inside the centered stack
     (no longer fixed top-right). */
  .opening-skip {
    margin-top: 4px;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 10px 22px;
    background: rgba(8, 10, 22, 0.55);
    border: 1px solid color-mix(in srgb, var(--color-state) 50%, transparent);
    border-radius: 4px;
    color: rgba(255, 255, 255, 0.92);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2.5px;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background 150ms ease,
      border-color 150ms ease,
      color 150ms ease;
  }
  .opening-skip:hover,
  .opening-skip:focus-visible {
    background: color-mix(in srgb, var(--color-state) 15%, transparent);
    border-color: color-mix(in srgb, var(--color-state) 90%, transparent);
    color: #fff;
    outline: none;
  }
  .opening-skip-arrow {
    font-size: 14px;
    color: color-mix(in srgb, var(--color-state) 85%, transparent);
  }
  .opening-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: center;
    margin-top: 4px;
  }
  /* On a phone the opening actions are one column of equal-width, 44 px buttons, not two or three
     different widths wrapping. The column sticks to the bottom of the (scrolling) briefing card, so
     the launch and skip buttons are reachable without scrolling past the whole mission story; the
     DOM and tab order are unchanged (the actions stay last). The negative margins pull the bar over
     the card's own padding so it sits flush with the card's bottom edge. */
  @media (max-width: 600px) {
    .opening-actions {
      position: sticky;
      bottom: -20px;
      z-index: 1;
      align-self: stretch;
      flex-direction: column;
      align-items: center;
      /* auto on top: the column sits at the bottom of the full-height card (above) from the first
         frame, before the story fills in. */
      margin: auto -28px -20px;
      padding: 14px 28px 20px;
      background: rgb(7, 10, 19);
      box-shadow: 0 -14px 14px rgba(7, 10, 19, 0.85);
      border-radius: 0 0 14px 14px;
    }
    .opening-launch,
    .opening-descent,
    .opening-skip {
      inline-size: min(100%, 320px);
      justify-content: center;
      min-block-size: 44px;
      box-sizing: border-box;
      margin-top: 0;
    }
  }
  /* Earth re-entry recovery card (RFC-034 §13) — the Tier-1 splashdown terminus. */
  /* 2026 clean recovery terminus — a subtle scrim (the flight has ended) + a
     top accent hairline, no bordered panel. Matches the coast/descent language. */
  .recovery-card {
    position: fixed;
    inset: 0;
    z-index: 260;
    display: grid;
    place-items: center;
    background: radial-gradient(circle at 50% 42%, rgba(8, 18, 30, 0.35), rgba(0, 0, 0, 0.55));
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  .recovery-inner {
    text-align: center;
    color: #eaf3ff;
    display: grid;
    gap: 0.55rem;
    padding: 1.4rem 2.6rem 2rem;
    border-top: 1px solid color-mix(in srgb, var(--color-state) 40%, transparent);
    max-width: 30rem;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.7);
  }
  .recovery-inner.fail {
    border-top-color: rgba(255, 120, 96, 0.55);
  }
  .recovery-eyebrow {
    color: var(--color-state);
    letter-spacing: 0.24em;
    font-size: 0.7rem;
  }
  .recovery-inner.fail .recovery-eyebrow {
    color: #ff8a6a;
  }
  .recovery-caption {
    color: #a9c0d8;
    font-size: 0.82rem;
    line-height: 1.5;
    margin-top: 0.4rem;
  }
  .recovery-name {
    font-size: 1.6rem;
    letter-spacing: 0.03em;
  }
  .recovery-line {
    color: #8ba2ba;
    font-size: 0.9rem;
  }
  .scrubber.way-home-hidden {
    display: none;
  }
  .landed-btn {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 2px;
    color: #f0d8bf;
    background: rgba(10, 20, 34, 0.88);
    border: 1px solid rgba(216, 168, 130, 0.5);
    border-radius: 5px;
    padding: 11px 16px;
    cursor: pointer;
  }
  .landed-btn.primary {
    color: #fff;
    background: rgba(40, 80, 130, 0.9);
    border-color: rgba(140, 200, 255, 0.8);
  }
  .landed-btn:hover {
    background: rgba(216, 168, 130, 0.3);
  }
  .recovery-close {
    margin-top: 0.8rem;
    justify-self: center;
    background: transparent;
    color: var(--color-state);
    border: 1px solid color-mix(in srgb, var(--color-state) 45%, transparent);
    border-radius: 4px;
    padding: 0.45rem 1.3rem;
    font-family: inherit;
    font-size: 0.72rem;
    letter-spacing: 0.14em;
    cursor: pointer;
  }
  .recovery-close:hover {
    border-color: color-mix(in srgb, var(--color-state) 80%, transparent);
  }
  /* START WITH LAUNCH — the launch-act entry point (amber accent). */
  .opening-launch {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 10px 22px;
    background: rgba(22, 14, 6, 0.55);
    border: 1px solid rgba(255, 190, 74, 0.55);
    border-radius: 4px;
    color: rgba(255, 236, 200, 0.95);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2.5px;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background 150ms ease,
      border-color 150ms ease,
      color 150ms ease;
  }
  .opening-launch:hover,
  .opening-launch:focus-visible {
    background: rgba(255, 190, 74, 0.18);
    border-color: rgba(255, 190, 74, 0.95);
    color: #fff;
    outline: none;
  }
  /* Descent CTA (landing missions) — the EDL counterpart of START WITH LAUNCH,
     tinted the descent copper/salmon so it reads as the opposite bookend. */
  .opening-descent {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 10px 22px;
    background: rgba(20, 12, 8, 0.55);
    border: 1px solid rgba(216, 168, 130, 0.55);
    border-radius: 4px;
    color: rgba(240, 216, 191, 0.95);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2.5px;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background 150ms ease,
      border-color 150ms ease,
      color 150ms ease;
  }
  .opening-descent:hover,
  .opening-descent:focus-visible {
    background: rgba(216, 168, 130, 0.18);
    border-color: rgba(216, 168, 130, 0.95);
    color: #fff;
    outline: none;
  }

  /* #86 v2 — fleet cards. Clickable (anchor) so they deep-link into
     /fleet?id=… for details. Translucent — the body wrapper carries the
     primary tint; cards just get a hairline border + minimal lift on
     hover. */
  .opening-fleet-card {
    display: flex;
    flex-direction: row;
    align-items: stretch;
    gap: 10px;
    padding: 8px 10px;
    background: rgba(14, 18, 32, 0.55);
    border: 1px solid color-mix(in srgb, var(--color-state) 25%, transparent);
    border-radius: 6px;
    min-width: 0;
    text-decoration: none;
    color: inherit;
    transition:
      border-color 150ms ease,
      background 150ms ease,
      transform 150ms ease;
  }
  .opening-fleet-card:hover,
  .opening-fleet-card:focus-visible {
    border-color: color-mix(in srgb, var(--color-state) 65%, transparent);
    background: rgba(20, 26, 50, 0.65);
    outline: none;
    transform: translateY(-1px);
  }
  .opening-fleet-card.hero {
    border-color: rgba(255, 200, 80, 0.5);
  }
  .opening-fleet-card.hero:hover,
  .opening-fleet-card.hero:focus-visible {
    border-color: rgba(255, 200, 80, 0.9);
  }
  .opening-fleet-hero {
    flex-shrink: 0;
    width: 56px;
    height: 56px;
    object-fit: cover;
    border-radius: 4px;
    border: 1px solid rgba(255, 255, 255, 0.1);
  }
  .opening-fleet-card.hero .opening-fleet-hero {
    width: 64px;
    height: 64px;
  }
  .opening-fleet-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    text-align: left;
    min-width: 0;
    flex: 1;
  }
  .opening-fleet-card .opening-fleet-role {
    font-size: 11px;
    letter-spacing: 2px;
    color: color-mix(in srgb, var(--color-state) 75%, transparent);
  }
  .opening-fleet-card.hero .opening-fleet-role {
    color: rgba(255, 200, 80, 0.85);
  }
  .opening-fleet-name {
    font-family: var(--font-display);
    font-size: 13px;
    letter-spacing: 2px;
    color: rgba(255, 255, 255, 0.96);
    text-transform: uppercase;
  }
  .opening-fleet-card.hero .opening-fleet-name {
    font-size: 14px;
    letter-spacing: 2px;
  }
  /* The vehicle / payload line's size above the cards (.opening-stat-val, 12 px). */
  .opening-fleet-tagline {
    font-size: 12px;
    line-height: 1.4;
    color: rgba(255, 255, 255, 0.78);
  }
  .opening-fleet-bio {
    font-size: 12px;
    line-height: 1.45;
    color: rgba(255, 255, 255, 0.82);
    /* Multi-line clamp for long bios — keep card compact */
    display: -webkit-box;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  /* W3.6 scrubber-jump cut overlay. Same z as the epilogue-black but
     no transition — the JS drives the opacity each frame directly,
     and we want the fade timing to be exactly the JS-controlled
     (2 * CINEMATIC_TIMINGS.CUT_FADE_RAMP_MS), not lerped by CSS. */
  .cut-black {
    position: fixed;
    inset: 0;
    z-index: 250;
    background: #000;
    pointer-events: none;
  }

  /* W3.5 — cinematic chrome suppression. Fades the HUD stack,
     scrubber, FD banner row, CAPCOM panel to invisible during the
     peak hold and afterglow beats. 600 ms ease-out so the
     fade is gentle (matches the held composition pacing) — the
     chrome dissolving INTO the shot, not snapping out. Restored at
     beat-end with the same 600 ms ease-in. Pointer-events also
     disabled so the user can't accidentally click hidden chrome. */
  .cinematic-hidden {
    opacity: 0 !important;
    pointer-events: none !important;
    transition:
      opacity 600ms ease-out,
      transform 600ms ease-out !important;
  }
  /* When NOT hidden, the same elements get a matching ease-in fade
     so the transitions on/off are symmetric. The hud-stack,
     scrubber, and bottom-strips each declare their own existing
     transition; only override the timing for the cinematic toggle.
     Applied via :not selector so non-cinematic state restores cleanly. */
  .hud-stack:not(.cinematic-hidden),
  .scrubber:not(.cinematic-hidden),
  .capcom-panel:not(.cinematic-hidden),
  .fly-bottom-strips:not(.cinematic-hidden) {
    transition:
      opacity 600ms ease-in,
      transform 600ms ease-in;
  }

  .hud-stack {
    /* #342 Phase 30 — mobile base: bottom:auto so the stack only
       claims the height of its children rather than stretching to
       the scrubber. Restored to bottom:80 (full-height column) at
       @min-width: 768. */
    position: fixed;
    top: calc(var(--nav-height) + 12px);
    left: 16px;
    bottom: auto;
    z-index: 30;
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none;
    /* Stack stretches the full viewport height between nav and scrubber;
       individual .hud children re-enable pointer events. */
  }
  /* #342 Phase 30 — mobile base: hide the secondary HUD panels by
     default so the canvas breathes. Phase 25's .hud-collapse toggle
     lets users re-surface them on demand via the .hud-hidden class.
     These panels are restored at @min-width: 768 (desktop). */
  .hud-navigation,
  .hud-systems,
  .hud-flight-params {
    display: none;
  }
  /* Phase 25 (#342) cluster-hide. When the user collapses the HUD on a
     touch device, hide every chrome cluster so the actual 3D / 2D scene
     is unobstructed. Scrubber + settings gear + hud-collapse stay
     visible. This rule is mobile-only in effect because the .hud-hidden
     class is only set under matchMedia('(hover: none)') — there's no
     desktop affordance to toggle it. */
  .fly.hud-hidden .hud-stack,
  .fly.hud-hidden .capcom-panel,
  .fly.hud-hidden .fly-toggle-row,
  .fly.hud-hidden .fly-bottom-strips {
    display: none;
  }
  .hud {
    pointer-events: auto;
    padding: 10px 14px;
    background: rgba(8, 10, 22, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    backdrop-filter: blur(6px);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1px;
    color: rgba(255, 255, 255, 0.85);
    min-width: 180px;
    width: 220px;
    /* Label/value grid (UXD-042): one label column per panel, shared by every row; a row's
       value starts in the label's row and wraps only inside the value column. Everything
       that is not a row (title, phase pill, notes, bars) spans both columns. */
    display: grid;
    grid-template-columns: fit-content(50%) minmax(0, 1fr);
    column-gap: 10px;
    row-gap: 4px;
    align-content: start;
    align-items: baseline;
  }
  .hud > :not(.hud-row) {
    grid-column: 1 / -1;
  }
  /* Systems HUD now stacks flush right after flight-params instead of
     being pushed to the bottom — the previous `margin-top: auto` left
     a tall empty gap in the middle of the left rail. */
  .hud-systems {
    margin-top: 0;
  }
  .hud-demo-hint {
    margin: 4px 0 6px;
    font-size: var(--size-meta);
    color: rgba(255, 200, 80, 0.85);
    line-height: 1.4;
  }
  .hud-demo-cta {
    /* Stretch to fill the HUD column so both CTAs share an identical
       width — was align-self:flex-start which sized each button to its
       content and made "Plan a real mission →" wider than "Replay…"
       (and pushed the arrow on the longer label onto a second line on
       narrow viewports). text-align:center + white-space:nowrap keep
       the arrow tight against the label inside the equal-width box. */
    align-self: stretch;
    padding: 6px 10px;
    margin-bottom: 4px;
    background: color-mix(in srgb, var(--color-accent) 18%, transparent);
    border: 1px solid color-mix(in srgb, var(--color-accent) 55%, transparent);
    color: #fff;
    text-decoration: none;
    text-align: center;
    white-space: nowrap;
    border-radius: 3px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 2px;
    font-weight: 700;
    transition: all 0.15s;
  }
  .hud-demo-cta:hover,
  .hud-demo-cta:focus-visible {
    background: var(--color-accent-edge);
    border-color: var(--color-accent);
    outline: none;
  }
  .hud-demo-cta-secondary {
    background: var(--color-accent-soft);
    border-color: color-mix(in srgb, var(--color-accent) 50%, transparent);
  }
  .hud-demo-cta-secondary:hover,
  .hud-demo-cta-secondary:focus-visible {
    background: color-mix(in srgb, var(--color-accent) 28%, transparent);
    border-color: var(--color-accent);
  }

  .hud-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 18px;
    letter-spacing: 3px;
    color: #fff;
    margin-bottom: 2px;
  }
  .hud-phase {
    justify-self: start;
    padding: 2px 8px;
    border-radius: 3px;
    border: 1px solid;
    font-weight: 700;
    font-size: 11px;
    letter-spacing: 2px;
    margin-bottom: 4px;
  }
  /* Button variant — reset native button chrome so .phase-* color
     classes paint the same look as the <span> variant. */
  .hud-phase-button {
    background: transparent;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-transform: inherit;
  }
  .hud-phase-button:hover,
  .hud-phase-button:focus-visible {
    filter: brightness(1.25);
    outline: none;
  }
  .phase-pre-launch {
    color: var(--color-text-label);
    border-color: rgba(255, 255, 255, 0.2);
  }
  .phase-outbound {
    color: var(--color-accent);
    border-color: color-mix(in srgb, var(--color-accent) 50%, transparent);
  }
  .phase-return {
    color: #9966ff;
    border-color: rgba(153, 102, 255, 0.5);
  }
  .phase-arrived {
    color: var(--color-state);
    border-color: color-mix(in srgb, var(--color-accent) 50%, transparent);
  }

  /* A long val (e.g. "Sputnik 8K71PS (R-7 Semyorka derivative)") must not overflow the
     .hud's 220 px width: .hud is position:fixed, so the overflow extends past the viewport and
     triggers a horizontal scrollbar on the page (2026-06-19 user report: "when we have launcher
     and vehicle a bit too narrow so at bottom horizontal bar appears, we don't want that").
     The row is transparent to layout: its key and val are cells of the .hud grid, so the val
     wraps inside its own column (very long single tokens break at any character) and the
     label is never left alone on a line (FY4). */
  .hud-row {
    display: contents;
  }
  .hud-key {
    color: var(--color-text-label);
    font-size: 11px;
    letter-spacing: 2px;
    font-weight: 700;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .hud-val {
    color: rgba(255, 255, 255, 0.9);
    font-weight: 700;
    min-width: 0;
    text-align: left;
    overflow-wrap: anywhere;
  }
  /* A loop transfer's family under its trajectory type (RFC-045, round 1). */
  .hud-val-sub {
    display: block;
    color: var(--color-state);
    font-weight: 400;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .hud-val.dim {
    color: var(--color-text-label);
    font-weight: 400;
  }
  .hud-val.accent {
    color: var(--color-state);
  }
  /* Dim continuation inside a value cell (e.g. light-minute alongside Mkm). */
  .hud-val-sub {
    color: var(--color-text-label);
    font-weight: 400;
    white-space: nowrap;
  }

  .dv-bar {
    height: 4px;
    background: rgba(255, 255, 255, 0.06);
    border-radius: 2px;
    overflow: hidden;
    margin: 4px 0 6px;
  }
  .dv-fill {
    height: 100%;
    background: linear-gradient(
      to right,
      var(--color-accent),
      color-mix(in srgb, var(--color-accent) 53%, transparent)
    );
  }

  .scrubber {
    position: fixed;
    bottom: 14px;
    left: 16px;
    right: 16px;
    /* Above the global .site-footer (z-index 35): the footer strip is
       fixed at the bottom with pointer-events:auto links, and on narrow
       mobile viewports its wide form (Gallery|Credits|…|ABOUT) overlaps
       this transport bar and intercepts taps on the play / speed
       controls. The interactive scrubber must out-stack the decorative
       footer. */
    z-index: 40;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    background: rgba(8, 10, 22, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    backdrop-filter: blur(6px);
  }
  /* During the launch act the LaunchScene overlay sits at z-index 200; the
     unified master scrubber must out-stack it so pad→arrival is one control. */
  .scrubber.launch-active {
    z-index: 210;
  }
  /* Touch: /explore's time bar (TimeDock, operator 2026-11-23) — one thin bar across the screen,
     play and speed sit flat in it at 30 px (44 px tap areas), the track fills the room between. */
  :global(html[data-touch]) .scrubber {
    bottom: max(8px, env(safe-area-inset-bottom, 0px));
    left: max(8px, env(safe-area-inset-left, 0px));
    right: max(8px, env(safe-area-inset-right, 0px));
    gap: 2px;
    padding: 3px 4px;
    background: rgba(5, 5, 20, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 6px;
  }
  /* Play and speed alike (operator 2026-11-23): a filled box, no border, in every state — the
     speed chip's playing outline made the two ends of the bar read differently. */
  :global(html[data-touch]) .scrubber > :global(.ui-chip),
  :global(html[data-touch]) .scrubber .speed-slot > :global(.ui-chip) {
    min-inline-size: 38px;
    padding-inline: 8px;
    background: rgba(255, 255, 255, 0.08);
    border-color: transparent;
    border-radius: 4px;
    box-shadow: none;
  }
  :global(html[data-touch]) .scrubber .scrub-track-wrap {
    height: 30px;
    margin-inline: 6px;
  }
  /* The 30 px track keeps its look; the input (the drag and tap target) and the stage / milestone /
     journey ticks are 44 px tall, centred on the track. The ticks keep their width: they sit as close
     as 10 px apart, so a 44 px square each would swallow the track between them. */
  :global(html[data-touch]) .scrubber .scrub {
    inset: -7px 0 auto;
    height: 44px;
  }
  :global(html[data-touch]) .scrubber .milestone-tick-button,
  :global(html[data-touch]) .scrubber .fd-stage-tick-button,
  :global(html[data-touch]) .scrubber .journey-tick-button {
    top: -22px;
    height: 44px;
  }

  /* The HUD-collapse toggle itself — mobile-only floating button at
     top-left, just above the HUD area. Sits at z-index 36 so it's
     above the panels (35) but below modal overlays (100).
     #342 Phase 30 — mobile-first: visible by default (mobile is the
     base), hidden at @min-width: 768 (desktop never sees the
     button). */
  .fly :global(.hud-collapse) {
    position: fixed;
    top: calc(var(--nav-height) + 12px);
    left: 16px;
    z-index: 36;
  }

  /* ─── ≥ 768 px — restore the desktop HUD layout ────────────────── */
  @media (hover: hover) and (pointer: fine) {
    .hud-navigation,
    .hud-systems,
    .hud-flight-params {
      display: grid;
    }
    .hud-stack {
      bottom: 80px;
      /* A column taller than its box scrolls inside it: on a 1280 x 800 window Cassini's ran
         102 px under the play bar (0.9.17). The cards keep their pointer events, so the wheel over
         them scrolls it; the column's only popover (Flight Params' Why?) opens in the corner. */
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
    }
    .fly :global(.hud-collapse) {
      display: none;
    }
    /* Wider rail on desktop so long button labels (PROBE TRAJECTORY,
       FLIGHT PARAMS, plus the longer i18n strings — German hits this
       hardest) sit on one line instead of wrapping and making the
       panel look ragged. Mobile keeps the 220px base because the
       three secondary panels are hidden there anyway (display:none
       above), and the always-visible identity HUD has short labels. */
    .hud {
      min-width: 240px;
      width: 260px;
    }
  }

  /* Settings button — top-right gear, mirrored layout from
     .hud-collapse. Always visible on desktop + mobile so users on any
     device can pick a quality tier. */
  /* Settings button + panel CSS moved to
   * $lib/components/QualitySettingsModal.svelte. The perf-toast below
   * stays here — /fly-specific, driven by attachFrameMonitor's
   * onStruggle callback. */

  /* Runtime perf toast — bottom-right floating card. Same visual
     vocabulary as the settings panel so it reads as native chrome. */
  .perf-toast {
    position: fixed;
    /* Clear of the play bar (14 px + its ~58 px height) so it never covers the transport. */
    bottom: 88px;
    right: 16px;
    z-index: 38;
    max-width: 280px;
    background: rgba(10, 14, 28, 0.96);
    border: 1px solid rgba(255, 200, 80, 0.55);
    border-radius: 6px;
    padding: 10px 12px;
    color: rgba(220, 230, 245, 0.95);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(8px);
  }
  .perf-toast-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 11px;
    letter-spacing: 3px;
    color: #ffc850;
    margin-bottom: 6px;
  }
  .perf-toast-body {
    line-height: 1.4;
    margin-bottom: 10px;
  }
  .perf-toast-actions {
    display: flex;
    gap: 8px;
  }
  .perf-toast-apply,
  .perf-toast-dismiss {
    flex: 1;
    background: transparent;
    border: 1px solid color-mix(in srgb, var(--color-accent) 50%, transparent);
    color: rgba(220, 230, 245, 0.95);
    padding: 5px 8px;
    border-radius: 3px;
    cursor: pointer;
    font-family: inherit;
    font-size: 11px;
  }
  .perf-toast-apply {
    background: color-mix(in srgb, var(--color-accent) 20%, transparent);
    color: var(--color-state);
  }
  .perf-toast-apply:hover {
    background: var(--color-accent-edge);
  }
  .perf-toast-dismiss:hover {
    border-color: rgba(220, 230, 245, 0.7);
  }

  /* FLIGHT PARAMS HUD (v0.1.7 / ADR-027 / UXS-003 §Extension) */
  .hud-flight-params {
    margin-top: 6px;
  }
  .hud-section-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 11px;
    letter-spacing: 3px;
    color: rgba(220, 230, 255, 0.95);
    margin-bottom: 6px;
  }
  .flight-caveat-banner {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 1.5px;
    color: #ffc850;
    background: rgba(255, 200, 80, 0.18);
    border: 1px solid #ffc850;
    border-radius: 3px;
    padding: 5px 7px;
    margin-bottom: 7px;
    line-height: 1.4;
  }
  .hud-trajectory-caveat {
    margin: 8px 0 0;
    font-size: var(--size-meta);
    line-height: 1.35;
    color: rgba(255, 220, 180, 0.95);
    border-top: 1px solid rgba(255, 200, 80, 0.25);
    padding-top: 8px;
  }
  .accent-c3 {
    color: var(--color-state);
  }
  .accent-vinf {
    color: var(--color-state);
  }
  .accent-dv {
    color: #ffc850;
  }
  @media (hover: hover) and (pointer: fine) {
    /* Scrubber spans full width below the stack on desktop, since the
       right side no longer carries a fixed-position systems HUD. */
    .scrubber {
      right: 16px;
    }
  }
  .scrub-track-wrap {
    flex: 1;
    position: relative;
    display: flex;
    align-items: center;
    height: 36px;
  }
  /* Native input owns drag/click interactions but renders transparent
     so the styled .scrub-visual underneath shows through. Keeps full
     a11y + touch handling without fighting browser-default range styling. */
  .scrub {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    background: transparent;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
    z-index: 3;
  }
  .scrub::-webkit-slider-runnable-track {
    background: transparent;
    height: 6px;
  }
  .scrub::-moz-range-track {
    background: transparent;
    height: 6px;
  }
  .scrub::-webkit-slider-thumb {
    appearance: none;
    -webkit-appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fff;
    border: 2px solid var(--color-ok);
    box-shadow: 0 0 8px color-mix(in srgb, var(--color-ok) 85%, transparent);
    cursor: pointer;
    margin-top: -3px;
  }
  .scrub::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fff;
    border: 2px solid var(--color-ok);
    box-shadow: 0 0 8px color-mix(in srgb, var(--color-ok) 85%, transparent);
    cursor: pointer;
  }
  .scrub:focus-visible {
    outline: none;
  }
  /* Styled track + fill, layered behind the input. Pointer events
     disabled so the native input still receives clicks/drags. */
  .scrub-visual {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 6px;
    margin-top: -3px;
    background: rgba(255, 255, 255, 0.12);
    border-radius: 3px;
    pointer-events: none;
    z-index: 1;
    overflow: hidden;
  }
  .arrival-band {
    position: absolute;
    top: 50%;
    height: 6px;
    margin-top: -3px;
    z-index: 1;
    pointer-events: none;
    border-left: 1px solid rgba(255, 190, 74, 0.6);
    background: rgba(255, 190, 74, 0.14);
  }
  .arrival-band.on {
    background: rgba(255, 190, 74, 0.3);
  }
  /* Right-aligned: the band's start carries the wall's pips and their numbers. */
  .arrival-band span {
    position: absolute;
    right: 4px;
    bottom: 9px;
    font-size: var(--size-label);
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #ffcf8a;
    white-space: nowrap;
  }
  /* A phone's bar is too short for two labels (Dawn's Vesta and Ceres): the playing act's only. */
  @media (max-width: 640px) {
    .arrival-band.many span {
      display: none;
    }
    .arrival-band.many.on span {
      display: inline;
    }
  }
  .scrub-fill {
    height: 100%;
    background: linear-gradient(to right, var(--color-ok), var(--color-accent));
    border-radius: 3px;
    transition: width 90ms linear;
  }
  /* Milestone tick track sits OVER the styled track so dots align
     with the chapter MET positions. Each marker is a small filled
     circle on the bar; hover lifts a tooltip card above with the
     full label + MET. */
  .milestone-track {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 0;
    pointer-events: none;
    /* Above .scrub (z-3) so the tick buttons receive hover / click
       events. The track itself has `pointer-events: none`, so clicks
       on empty bar pass through to the native range input below —
       only the .milestone-tick-button children with `pointer-events:
       auto` catch events. Pre-2026-06 this was z-2 (below .scrub),
       which is why tooltips never appeared on hover. */
    z-index: 4;
  }
  /* FD stage track — sits ABOVE the milestone track so the gold
     stage marks read in front of the accent blue milestone marks when
     they happen to project at the same x. Same pointer-events
     model: track none, children auto. */
  .fd-stage-track {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 0;
    pointer-events: none;
    z-index: 5;
  }
  .fd-stage-tick-button {
    position: absolute;
    top: -5px;
    width: 10px;
    height: 10px;
    margin-left: -5px;
    padding: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  /* Beats and stages are faint ticks (round 6 option A): the numbered event pips carry the bar. */
  .fd-stage-tick-button::before {
    content: '';
    width: 1px;
    height: 6px;
    background: rgba(255, 200, 80, 0.45);
    transition:
      transform 120ms,
      background 120ms;
  }
  .fd-stage-tick-button.past::before {
    background: rgba(255, 200, 80, 0.25);
  }
  .fd-stage-tick-button:hover::before,
  .fd-stage-tick-button:focus-visible::before {
    transform: scaleY(1.8);
    background: #ffd766;
  }
  .fd-stage-tick-button:focus-visible {
    outline: none;
  }
  .fd-stage-tooltip {
    position: absolute;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    padding: 5px 9px;
    background: rgba(15, 18, 30, 0.96);
    border: 1px solid rgba(255, 200, 80, 0.55);
    border-radius: 3px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition: opacity 120ms;
    z-index: 5;
    backdrop-filter: blur(4px);
  }
  .fd-stage-tick-button:hover .fd-stage-tooltip,
  .fd-stage-tick-button:focus-visible .fd-stage-tooltip {
    opacity: 1;
  }
  .fd-stage-tooltip-label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #ffc850;
    text-transform: uppercase;
  }
  .milestone-tick-button {
    position: absolute;
    top: -7px;
    width: 14px;
    height: 14px;
    margin-left: -7px;
    padding: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .milestone-tick-button::before {
    content: '';
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #ffc850;
    box-shadow: 0 0 5px rgba(255, 200, 80, 0.85);
    transition:
      transform 120ms,
      box-shadow 120ms,
      background 120ms;
  }
  .milestone-tick-button.past::before {
    background: rgba(255, 200, 80, 0.55);
    box-shadow: 0 0 3px rgba(255, 200, 80, 0.4);
  }
  .milestone-tick-button:hover::before,
  .milestone-tick-button:focus-visible::before {
    transform: scale(1.45);
    background: #ffd766;
    box-shadow:
      0 0 10px rgba(255, 215, 102, 0.95),
      0 0 2px rgba(255, 255, 255, 0.7);
  }
  .milestone-tick-button:focus-visible {
    outline: none;
  }
  .milestone-tooltip {
    position: absolute;
    bottom: 22px;
    left: 50%;
    transform: translateX(-50%);
    padding: 8px 12px;
    background: rgba(15, 18, 30, 0.96);
    border: 1px solid rgba(255, 200, 80, 0.5);
    border-radius: 4px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
    /* Widened from white-space:nowrap to fixed max-width so the new
       description line can wrap naturally (#358 micro-enhancement). */
    width: max-content;
    max-width: 280px;
    pointer-events: none;
    opacity: 0;
    transition: opacity 120ms;
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
    backdrop-filter: blur(4px);
    text-align: left;
  }
  /* Hover only where there is a pointer that hovers: a phone keeps :hover after a tap, and the
     tooltip then sat over the act's status card and off the screen's edge (0.9.17); a tap on a
     pip shows the note caption instead. Keyboard focus shows it everywhere. */
  @media (hover: hover) and (pointer: fine) {
    .milestone-tick-button:hover .milestone-tooltip {
      opacity: 1;
    }
  }
  .milestone-tick-button:focus-visible .milestone-tooltip {
    opacity: 1;
  }
  .milestone-tooltip-label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #fff;
    text-transform: uppercase;
  }
  .milestone-tooltip-met {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: rgba(255, 200, 80, 0.85);
    letter-spacing: 0.05em;
  }
  /* The numbered event pips (round 6 option A): the CAPCOM wall's numbers above each pip,
     NEXT ringed, a note hollow, flown pips dimmed. */
  /* Over the faint beat and stage ticks that share the track, so a tick at the launch (a stage
     at MET 0) never takes the tap meant for the pip. */
  .event-pip {
    z-index: 1;
  }
  .event-pip.next::before {
    width: 11px;
    height: 11px;
    box-shadow:
      0 0 0 2px rgba(8, 10, 22, 0.9),
      0 0 0 3.5px #ffc850;
  }
  .event-pip.note::before {
    background: rgba(8, 10, 22, 0.9);
    box-shadow: inset 0 0 0 1.5px #ffc850;
  }
  .event-pip.note.past::before {
    box-shadow: inset 0 0 0 1.5px rgba(255, 200, 80, 0.55);
  }
  .pip-num {
    position: absolute;
    bottom: calc(100% - 1px);
    left: 50%;
    transform: translateX(-50%);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: #ffc850;
    pointer-events: none;
  }
  .event-pip.past .pip-num {
    color: rgba(255, 200, 80, 0.6);
  }
  .milestone-tooltip-desc {
    font-size: var(--size-meta);
    line-height: 1.4;
    color: rgba(255, 255, 255, 0.78);
    margin-top: 2px;
    white-space: normal;
  }
  /* Ascent and descent beats (UXD-042): 2 px ticks, muted blue, a label on hover and focus.
     The hit area is 10 px, the declutter gap, so neighbours never overlap. */
  .journey-tick-button {
    position: absolute;
    top: -9px;
    width: 10px;
    height: 18px;
    margin-left: -5px;
    padding: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .journey-tick-button::before {
    content: '';
    width: 1px;
    height: 6px;
    background: rgba(136, 159, 231, 0.55);
    transition:
      transform 120ms,
      background 120ms;
  }
  .journey-tick-button.past::before {
    background: rgba(136, 159, 231, 0.3);
  }
  .journey-tick-button:hover::before,
  .journey-tick-button:focus-visible::before {
    background: #c3d0ff;
    transform: scaleY(1.2);
  }
  .journey-tick-button:focus-visible {
    outline: none;
  }
  .journey-tooltip {
    position: absolute;
    bottom: 22px;
    left: 50%;
    transform: translateX(-50%);
    padding: 5px 9px;
    background: rgba(15, 18, 30, 0.96);
    border: 1px solid rgba(136, 159, 231, 0.55);
    border-radius: 3px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition: opacity 120ms;
    z-index: 5;
    display: flex;
    gap: 8px;
    align-items: baseline;
    backdrop-filter: blur(4px);
  }
  .journey-tick-button:hover .journey-tooltip,
  .journey-tick-button:focus-visible .journey-tooltip {
    opacity: 1;
  }
  .journey-tooltip-label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #fff;
    text-transform: uppercase;
  }
  .journey-tooltip-time {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: #889fe7;
    letter-spacing: 0.05em;
  }
  /* The first and last ticks sit at the bar's ends: keep their label inside the viewport. */
  .edge-start .milestone-tooltip,
  .edge-start .fd-stage-tooltip,
  .edge-start .journey-tooltip {
    left: 0;
    transform: none;
  }
  .edge-end .milestone-tooltip,
  .edge-end .fd-stage-tooltip,
  .edge-end .journey-tooltip {
    left: auto;
    right: 0;
    transform: none;
  }
  .speed-group {
    display: flex;
    gap: 4px;
  }
  /* Mobile: single active-speed slot + tap-to-reveal stacked popover (matches
     /explore) so the scrubber track reclaims the horizontal space. */
  .speed-slot {
    display: none;
    position: relative;
  }
  .speed-slot :global(.speed-popover) {
    position: absolute;
    bottom: calc(100% + 4px);
    right: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: rgba(8, 10, 22, 0.95);
    border: 1px solid var(--color-accent-edge);
    border-radius: 5px;
    padding: 3px;
    min-width: 48px;
    z-index: 50;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  }
  @media (hover: none), (pointer: coarse) {
    .speed-slot {
      display: block;
    }
    .speed-group :global(.speed-desktop-group) {
      display: none;
    }
  }

  /* Top-right toggle clusters. Both rows live in the top-right corner
     so every toggle reads as one group; the gold lens-gated cluster
     (FD/LYR/CON) sits to the LEFT of the blue always-visible cluster
     (HUD/CAP/2D), separated by a small gap. On narrow viewports they
     wrap onto a second line rather than overflowing. */
  /* A note's caption (round 6): under the act's phase label, above the full-frame films. */
  .note-caption-region {
    position: fixed;
    top: 132px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 260;
    width: max-content;
    max-width: min(520px, calc(100vw - 32px));
    pointer-events: none;
  }
  .note-caption {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 14px;
    border: 1px solid rgba(255, 200, 80, 0.55);
    border-radius: 6px;
    background: rgba(7, 11, 20, 0.86);
    backdrop-filter: blur(4px);
  }
  .note-caption-head {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #ffc850;
  }
  .note-caption-body {
    font-size: 13px;
    line-height: 1.45;
    color: #dbe3ef;
  }
  /* In the play bar (desktop): the rows sit inline, after the speeds. */
  .bar-toggles {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }
  .bar-toggles .fly-toggle-row {
    position: static;
    flex-wrap: nowrap;
  }
  .fly-toggle-row {
    position: fixed;
    top: calc(var(--nav-height) + 12px);
    z-index: 35;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: flex-end;
  }
  /* #342 Phase 30 — mobile-first toggle-row anchors. On narrow
     viewports both clusters share the right edge and stack vertically
     below the settings gear. Restored to the side-by-side desktop
     layout (gold-left of blue-right of gear) at @min-width: 601.
     Desktop math: blue cluster ≈ 3×44 + 2×6 = 144 px, settings gear
     is 36 px + 16 px right gutter + 12 px gap = 64 px → blue starts
     at right:64. Gold sits at right:64 + 144 + 10 = 218 px. */
  .fly-toggle-row-right {
    right: 16px;
    top: calc(var(--nav-height) + 12px + 50px);
  }
  .fly-toggle-row-left {
    right: 16px;
    top: calc(var(--nav-height) + 12px + 100px);
  }
  /* ─── ≥ 601 px — restore horizontal toggle-row layout ──────────── */
  @media (min-width: 601px) {
    .fly-toggle-row-right {
      right: 64px;
      top: calc(var(--nav-height) + 12px);
      max-width: calc(50vw - 60px);
    }
    .fly-toggle-row-left {
      right: 218px;
      top: calc(var(--nav-height) + 12px);
      max-width: calc(50vw - 12px);
    }
  }
  /* New mobile-only chrome (tab accordion + top-left view toggle) — hidden
     on desktop; revealed at ≤767 below. */
  .fly-top-mobile,
  .fly-mtabs,
  .fly-mini-hud {
    display: none;
  }

  /* ─── touch or ≤ 640 px (viewport.isNarrow) — HUD folds into the bottom tab accordion ──
     The width clause matters for a narrow window with a mouse: the desktop
     layout pins a 260 px HUD rail left and a 320 px CAPCOM column right, which
     cannot both fit under ~640 px and so used to cover each other. */
  @media (hover: none), (pointer: coarse), (max-width: 640px) {
    /* A beat's caption (the cruise's BeatCaption, the coast's) clears the tabs, 68-112 px up in
       portrait: at 96 px their last line ran under HUD / CAP (Gemini 8, 0.9.17). Set on the root:
       the coast scene renders outside .fly. */
    :global(html:not([data-orientation='landscape'])) {
      --fly-caption-bottom: calc(120px + env(safe-area-inset-bottom, 0px));
    }
    .fly-toggle-rows-desktop {
      display: none;
    }
    /* The single "Show HUD" pile-reveal + the toggle drawer are replaced by
       the bottom tab accordion (MISSION / EVENTS / PHASE). */
    .fly :global(.hud-collapse),
    .fly-mobile-view-drawer {
      display: none;
    }
    /* Top-left: 2D/3D view toggle (rest of the toggles fold into the tabs). */
    /* The end title under the top row (nav + 8 px, the mini HUD about 55 px tall): at 12 % it lay
       over the mini HUD (Pioneer 10, 0.9.17). */
    .epilogue-caption {
      top: max(12%, calc(var(--nav-height) + 80px));
    }
    .fly-top-mobile {
      display: flex;
      position: fixed;
      top: calc(var(--nav-height) + 8px);
      left: 8px;
      gap: 6px;
      z-index: 45;
    }
    .fly-mini-hud {
      display: flex;
      flex-direction: column;
      gap: 4px;
      position: fixed;
      top: calc(var(--nav-height) + 8px);
      left: 74px;
      right: 8px;
      z-index: 45;
      padding: 7px 10px;
      border: 1px solid color-mix(in srgb, var(--color-state) 25%, transparent);
      border-radius: 8px;
      background: rgba(8, 10, 22, 0.78);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      color: #eaf3ff;
      font-family: var(--font-mono, 'Space Mono', monospace);
      text-align: left;
      cursor: pointer;
    }
    .fly-mini-hud .mh-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
    }
    .fly-mini-hud .mh-name {
      font-family: var(--font-display, 'Bebas Neue', sans-serif);
      font-size: 16px;
      letter-spacing: 1.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .fly-mini-hud .mh-phase {
      font-size: var(--size-label);
      letter-spacing: 1.5px;
      color: var(--color-state);
      white-space: nowrap;
    }
    .fly-mini-hud .mh-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      color: rgba(234, 243, 255, 0.85);
    }
    /* Bottom tab bar — mirrors the MobileDrawerGroup look used on the other
       routes. Sits just above the scrubber. */
    .fly-mtabs {
      display: flex;
      position: fixed;
      /* Clear of the play bar's pip numbers (53-64 px up), 0.9.17. */
      bottom: calc(68px + env(safe-area-inset-bottom, 0px));
      left: 8px;
      right: 8px;
      gap: 5px;
      z-index: 41;
    }
    .fly-mtab {
      flex: 1 1 0;
      min-width: 0;
      min-height: 40px;
      background: rgba(8, 10, 22, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: rgba(255, 255, 255, 0.6);
      font-family: var(--font-mono, 'Space Mono', monospace);
      font-size: var(--size-label);
      letter-spacing: 1.5px;
      border-radius: 6px;
      cursor: pointer;
      backdrop-filter: blur(6px);
    }
    .fly-mtab.active {
      background: color-mix(in srgb, var(--color-accent) 18%, transparent);
      border-color: var(--color-accent-strong);
      color: #dde4ff;
    }
    /* As a disabled chip (chip.css): CAP in an act with no wall. */
    .fly-mtab:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    /* Landscape inline row — parity with explore's bottomInline drawer: the
       view-switch pills drop to the scrubber's line and right-align to
       content-width; the scrubber yields room on the right so both share ONE
       bottom row instead of stacking. Same chosen side everywhere (strip left,
       buttons right). */
    :global(html[data-touch][data-orientation='landscape']) .fly-mtabs {
      bottom: 14px;
      left: auto;
      right: 16px;
      gap: 5px;
    }
    :global(html[data-touch][data-orientation='landscape']) .fly-mtab {
      flex: 0 0 auto;
      min-width: 0;
      min-height: 34px;
      padding: 6px 14px;
    }
    :global(html[data-touch][data-orientation='landscape']) .scrubber {
      right: 280px;
    }
    /* HUD panels hidden by default (scene = hero); the active tab reveals ONE
       as a bottom sheet above the tab bar + scrubber. */
    .hud-stack:not(.m-open),
    .capcom-panel:not(.m-open),
    .fly-bottom-strips:not(.m-open) {
      display: none;
    }
    .hud-stack.m-open,
    .capcom-panel.m-open,
    .fly-bottom-strips.m-open {
      position: fixed;
      top: auto;
      bottom: calc(116px + env(safe-area-inset-bottom, 0px));
      left: 8px;
      right: 8px;
      width: auto;
      max-width: none;
      max-height: 44vh;
      overflow-y: auto;
      z-index: 39;
    }
    .hud-stack.m-open {
      gap: 8px;
      pointer-events: auto;
    }
    /* MISSION tab: surface the panels hidden on mobile by default + let each
       fill the sheet width instead of the fixed 220px rail width. */
    .hud-stack.m-open .hud {
      width: auto;
      min-width: 0;
    }
    .hud-stack.m-open .hud-navigation,
    .hud-stack.m-open .hud-systems,
    .hud-stack.m-open .hud-flight-params {
      display: grid;
    }
    /* PHASE tab: the FD + conic strips are centered rows on desktop; let them
       stack full-width in the sheet. */
    .fly-bottom-strips.m-open {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }
    /* The performance toast rides above the tab bar (and over an open sheet), not
       over the tabs or the play bar. */
    .perf-toast {
      bottom: calc(116px + env(safe-area-inset-bottom, 0px));
      right: 8px;
      max-width: calc(100vw - 16px);
      z-index: 42;
    }
    :global(html[data-touch][data-orientation='landscape']) .perf-toast {
      bottom: 90px;
      right: 16px;
    }
  }
  /* User-dismissed panels use display:none so they release their
     bottom/edge real-estate to the canvas. */
  .hud-stack.hidden {
    display: none;
  }
  /* Until the URL's flight is applied the HUD would show the default ORRERY-1 flight's
     values (plan A10); keep its place, show nothing. */
  .hud-stack.flight-pending {
    visibility: hidden;
  }

  .capcom-panel {
    /* #342 Phase 30 — mobile base (bottom sheet edge-to-edge above
       the scrubber). Desktop layout (right-pinned 320 px column)
       layers in at @min-width: 768. */
    position: fixed;
    bottom: 70px;
    left: 16px;
    right: 16px;
    max-height: 50vh;
    z-index: 32;
    background: rgba(8, 10, 22, 0.96);
    border: 1px solid var(--color-accent-edge);
    border-radius: 4px;
    backdrop-filter: blur(8px);
    padding: 14px 16px;
    /* A phone's sheet scrolls as one (the wall's LED sticks to its top); a desktop column
       holds still and the wall scrolls its plan. */
    overflow-y: auto;
    font-family: var(--font-mono, 'Space Mono', monospace);
    color: rgba(255, 255, 255, 0.85);
  }
  /* Over the coast act (a full-frame film at z-index 200): on a desktop, under the coast HUD's
     readouts; a touch screen has no tabs in that act, so the wall waits for the cruise. */
  .capcom-panel.over-coast {
    z-index: 201;
  }
  :global(html[data-touch]) .capcom-panel.over-coast {
    z-index: 203;
  }
  :global(html[data-touch]) .fly-mtabs.over-coast {
    z-index: 202;
  }
  /* HUD and CAPCOM sit together on the right, as on a desktop (operator 2026-12-16). */
  :global(html[data-touch]:not([data-orientation='landscape'])) .fly-mtabs.over-coast {
    left: auto;
  }
  /* Over the descent the status strip fills the bottom: the tabs sit at the top right, under the
     act's clock (0.9.17). */
  :global(html[data-touch]:not([data-orientation='landscape'])) .fly-mtabs.over-descent {
    top: calc(96px + env(safe-area-inset-top, 0px));
    bottom: auto;
  }
  /* Two tabs at their own width, not squeezed by the flex rule for four (0.9.17). */
  :global(html[data-touch]:not([data-orientation='landscape'])) .fly-mtabs.over-coast .fly-mtab {
    flex: 0 0 auto;
    padding: 6px 14px;
  }
  /* ─── ≥ 768 px — capcom-panel becomes right-pinned 320 px column ─
     Mobile-first inversion: phone bottom-sheet is the base; desktop
     restores the historical "tall right column" layout. */
  @media (hover: hover) and (pointer: fine) {
    .capcom-panel {
      top: calc(var(--nav-height) + 64px);
      bottom: 86px;
      left: auto;
      right: 16px;
      width: 320px;
      max-height: none;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      border-bottom-left-radius: 4px;
      border-bottom-right-radius: 4px;
    }
    .capcom-panel.over-coast {
      top: 168px;
    }
  }
</style>

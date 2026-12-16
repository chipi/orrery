<!--
  DescentScene — the /fly Entry, Descent & Landing act (RFC-034 §9), the inverse
  of LaunchScene. A self-contained, props-driven player: it integrates the
  descent physics for a DescentProfile and renders the descent scene (Three.js)
  with the EDL HUD — E+ clock, phase strip (ENTRY → CHUTE → POWERED → TOUCHDOWN),
  altitude / velocity / deceleration readouts, and parachute + retro indicators.
  At touchdown it flashes and fires `onComplete` so /fly can hand off to the
  destination body's SurfaceScene, closing the flight circle.

  Isolated from /fly's helio/cislunar rendering — it owns its own renderer +
  container, mounts, plays, and disposes, exactly like LaunchScene.
-->
<script lang="ts">
  import { onMount, onDestroy, untrack, type Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import * as m from '$lib/paraglide/messages';
  import Chip from '$lib/components/Chip.svelte';
  import { hudLabel } from '$lib/orbital/hud-labels';
  import { advanceLandedHold, LANDED_HOLD_S } from '$lib/fly/landed-hold';
  import type { Signature } from '$lib/fly/mission-direction';
  import { base } from '$app/paths';
  import {
    createDescentScene,
    DESCENT_VEHICLE_LENGTH_KM,
    type DescentScene,
  } from '$lib/three/descent-scene';
  import { createAscentRenderer, type AscentRenderer } from '$lib/three/ascent-renderer';
  import { preloadDescentModels } from '$lib/three/descent-landers';
  import { hasGroundDetail, prepareGroundTexture } from '$lib/three/descent-ground';
  import { page } from '$app/state';
  import { resolveQualitySync } from '$lib/quality/quality-tier';
  import { createAnimateLoop, type AnimateLoop } from '$lib/three/animate-loop';
  import {
    integrateDescent,
    sampleDescentAt,
    type DescentBody,
    type DescentProfile,
    type DescentState,
    type DescentSummary,
  } from '$lib/physics/descent/descent-physics';
  import {
    buildDescentBeats,
    descentStatus,
    descentGuidanceReadout,
    formatDescentAltitude,
  } from '$lib/orbital/descent-hud';
  import { formatDescentClock } from '$lib/orbital/ascent-clock';
  import {
    ENTRY_TIMELINE_FRAC,
    terminalStartTime,
    warpDescentTime as warpTime,
    unwarpDescentTime as unwarpTime,
  } from '$lib/orbital/descent-timewarp';
  import { BODY_LABEL } from '$lib/physics/descent/descent-physics-constants';
  import { onLayerChange } from '$lib/science-layers';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import FlightPlan from '$lib/components/FlightPlan.svelte';
  import ShotCaption from '$lib/components/ShotCaption.svelte';
  import { DESCENT_CAPTIONS } from '$lib/fly/shot-captions';
  import ComputerTrace from '$lib/components/ComputerTrace.svelte';
  import DescentTelemetry from '$lib/components/DescentTelemetry.svelte';
  import FlightComputerPanel from '$lib/components/FlightComputerPanel.svelte';
  import FlightComputerTag from '$lib/components/FlightComputerTag.svelte';
  import { descentComputerFor } from '$lib/fly/flight-computers';
  import type { DescentShotKind } from '$lib/orbital/descent-director';
  import { DESCENT_FORCE_LAYER_ENTRIES } from '$lib/orbital/descent-force-layers';

  interface DescentDossier {
    name: string;
    agency: string;
    body: DescentBody;
    siteId: string;
    siteName: string;
    edlSystem: string;
    entryVelocityKms?: number;
  }

  interface Props {
    profile: DescentProfile;
    mission: DescentDossier;
    /** Fired at touchdown (or SKIP) → /fly hands off to the SurfaceScene. */
    onComplete?: () => void;
    hudHidden?: boolean;
    onToggleHud?: () => void;
    /** Descent time (s) from the entry interface. Bindable — the /fly master
     *  clock drives this when `externalClock` is set; else self-advanced. */
    t?: number;
    playing?: boolean;
    /** Descent real-time multiplier (×). Bindable — driven by the speed pills. */
    speed?: number;
    /** When true, DescentScene does NOT self-advance `t` — the master clock owns it. */
    externalClock?: boolean;
    /** Pre-integrated summary (M6 · ADR-088 Phase 0f). /fly already runs `integrateDescent` for its
     *  clock/scrubber; passing it in avoids re-running the (guided ~100 ms) integration a second
     *  time here. Omitted → DescentScene integrates its own, staying standalone-usable. */
    precomputedSummary?: DescentSummary;
    /** When given, touchdown rests on the landed frame and these actions are offered over it
     *  (a Moon landing's "Continue: the way home" next to the surface hand-off); `onComplete`
     *  is then the page's business, not fired here. */
    landedActions?: Snippet;
    /** Real seconds the camera stays on the landed craft before the hand-off (W8 G1); 0 for a
     *  mission that ended in a loss. */
    landedHoldS?: number;
    /** The mission's ADR-101 signature moment (the shadow shot plays in the landed hold). */
    signature?: Signature | null;
    /** The landing's beat (flight-beats.ts), told over the landed hold. */
    landedCaption?: { label?: string; note?: string } | null;
    /** The rover's roll-off (Chang'e 3's Yutu): captions the egress and the hold after it. */
    egressCaption?: { label?: string; note?: string } | null;
    /** True while the act links its shaders out of sight (RFC-042), false once it shows: /fly holds
     *  its master clock meanwhile. */
    onWarming?: (on: boolean) => void;
  }
  let {
    profile,
    mission,
    onComplete,
    hudHidden = false,
    onToggleHud,
    t = $bindable(0),
    playing = $bindable(true),
    speed = $bindable(3),
    externalClock = false,
    precomputedSummary,
    landedActions,
    landedHoldS = LANDED_HOLD_S,
    signature = null,
    landedCaption = null,
    egressCaption = null,
    onWarming,
  }: Props = $props();

  const summary: DescentSummary = $derived(precomputedSummary ?? integrateDescent(profile));
  const duration = $derived(summary.totalDurationS);
  const beats = $derived(buildDescentBeats(summary));

  // Rocky rubble-pile small bodies (no bespoke map yet) borrow Phobos — a real
  // asteroid-like rocky surface — as an honest stand-in rather than a blank sphere.
  const ROCKY_BODIES = new Set(['itokawa', 'ryugu', 'bennu', 'eros', 'comet_67p']);
  // Earth's map is the day map (there is no 2k_earth.jpg): every Earth re-entry 404'd.
  const bodyTexName = $derived(
    mission.body === 'venus'
      ? 'venus_atmosphere'
      : mission.body === 'earth'
        ? 'earth_daymap'
        : ROCKY_BODIES.has(mission.body)
          ? 'phobos'
          : mission.body,
  );

  const BODY_NAME: Record<DescentBody, () => string> = {
    moon: m.lab_body_moon,
    mars: m.lab_body_mars,
    venus: m.lab_body_venus,
    titan: m.lab_body_titan,
    earth: m.lab_body_earth,
    jupiter: m.lab_body_jupiter,
    mercury: m.lab_body_mercury,
    comet_67p: m.plan_destination_67p,
    itokawa: m.lab_body_itokawa,
    ryugu: m.lab_body_ryugu,
    bennu: m.lab_body_bennu,
    eros: m.lab_body_eros,
  };
  const dossierRows: [string, string][] = $derived([
    [m.hud_body(), BODY_NAME[mission.body]?.() ?? BODY_LABEL[mission.body] ?? mission.body],
    [m.card_fact_site(), mission.siteName],
    [m.hud_edl_system(), mission.edlSystem],
    ...(mission.entryVelocityKms != null && mission.entryVelocityKms >= 0.05
      ? ([
          [
            m.mp_flight_label_entry_velocity(),
            m.mp_flight_unit_kms({ value: mission.entryVelocityKms.toFixed(2) }),
          ],
        ] as [string, string][])
      : []),
    // Guided entry (ADR-088): the target downrange the entry computer steers to, and (if the
    // target is inside the reachable footprint) a check that it made it. Only for a guided capsule.
    ...(summary.guidance != null
      ? ([
          [
            m.hud_guided_to(),
            `${m.mp_flight_unit_km({ value: Math.round(summary.landingDownrangeKm) })}${summary.guidance.targetReachable ? ' ✓' : ` ${m.hud_guided_max()}`}`,
          ],
        ] as [string, string][])
      : []),
    [m.hud_descent(), m.unit_s_value({ value: Math.round(duration) })],
  ]);

  let container: HTMLDivElement;
  let done = $state(false);
  let ar: AscentRenderer | undefined;
  let sceneObj: DescentScene | undefined;
  let loop: AnimateLoop | undefined;

  let liveState = $state<DescentState>(untrack(() => summary.states[0]));
  let liveShot = $state<DescentShotKind>('wide');
  let flashing = $state(false);
  let flashProgress = $state(0);
  const FLASH_S = 1.2;

  const status = $derived(descentStatus(liveState, summary));
  const alt = $derived(formatDescentAltitude(liveState.altKm));
  // Range-control entry (#29 · ADR-088): the bank the entry computer solved to steer this capsule
  // to its target downrange; on a lunar return the HUD reads the CMC's live roll instead (ADR-104).
  // Null for an unguided (ballistic / full-lift-up) descent.
  const guidance = $derived(descentGuidanceReadout(summary));
  const progressPct = $derived(Math.max(0, Math.min(1, duration > 0 ? t / duration : 0)) * 100);
  const chuteOut = $derived(
    liveState.phaseKind === 'parachute' || liveState.phaseKind === 'aeroshell_descent',
  );
  const retroOn = $derived(
    liveState.phaseKind === 'powered_retro' || liveState.phaseKind === 'skycrane',
  );
  // The RETRO lamp only for a descent that fires engines: Huygens, Galileo's probe, the
  // Veneras and Beagle 2 had none, and a lamp that never lights reads as a failed burn.
  const hasRetro = $derived(
    profile.phases.some((ph) => ph.kind === 'powered_retro' || ph.kind === 'skycrane'),
  );
  // Likewise the CHUTE lamp only for a descent with a parachute: an airless Moon landing
  // (Chandrayaan-2 and -3, plan L64) has no air to open one in.
  const hasChute = $derived(
    profile.phases.some((ph) => ph.kind === 'parachute' || ph.kind === 'aeroshell_descent'),
  );
  // Earth capsule re-entry indicators (RFC-034 §13): the plasma comms-blackout
  // during the hypersonic entry, and the drogue → main canopy sequence.
  const isEarthReentry = $derived(profile.body === 'earth');
  const inBlackout = $derived(
    isEarthReentry && liveState.phaseKind === 'ballistic_entry' && liveState.velocityMs > 2000,
  );
  const drogueOut = $derived(isEarthReentry && chuteOut && liveState.altKm >= 3.2);
  const mainOut = $derived(isEarthReentry && chuteOut && liveState.altKm < 3.2);
  // ── Terminal-EDL re-pacing ────────────────────────────────────────────
  // The 1-DOF entry model runs unphysically long, so a linear timeline leaves
  // the terminal EDL — parachute, heat-shield jettison, backshell / skycrane,
  // touchdown (the "seven minutes of terror" money shots) — an unreachable
  // sliver at the very end. We warp the SAMPLE time so the entry owns the first
  // ~45% of the scrubber and the terminal owns the rest; the clock + timeline
  // markers derive from the same warp so everything stays in sync.
  // Entry/terminal warp lives in a shared pure module so the /fly play-clock can
  // find where a sep event lands in raw scrubber time (descent-timewarp.ts).
  const terminalStartT = $derived.by(() =>
    terminalStartTime(summary.states, duration, summary.events),
  );
  const warpDescentTime = (rawT: number): number =>
    warpTime(rawT, duration, terminalStartT, ENTRY_TIMELINE_FRAC);
  const unwarpDescentTime = (trajT: number): number =>
    unwarpTime(trajT, duration, terminalStartT, ENTRY_TIMELINE_FRAC);

  // The E+ clock is real seconds since the entry interface. (Earth re-entries used to be
  // scaled to a fixed 840 s because the model's path ran ~100 min; the profiles now fly their
  // sourced timelines — 8 min for Freedom 7, 31 min for Apollo 8's skip — so no scaling.)
  const clockT = $derived(warpDescentTime(t));
  // The landed captions: touchdown's from contact until the first beat done hours later (the
  // ramps), the rover's from its egress on; either is a clean frame (flight-beats.ts).
  const shownCaption = $derived.by(() => {
    const at = (type: string) => summary.events.find((e) => e.type === type)?.t;
    const egressT = at('rover_egress');
    if (egressCaption?.note && egressT != null && (holding || clockT >= egressT))
      return egressCaption;
    if (!landedCaption?.note) return null;
    if (holding) return egressT == null ? landedCaption : null;
    const tdT = at('touchdown');
    const laterT = summary.events.find((e) => e.realT != null)?.t;
    return tdT != null && clockT >= tdT && laterT != null && clockT < laterT ? landedCaption : null;
  });
  // A phone under /fly's shared clock has no HUD toggle here (.external hides it), and the full
  // HUD is laid out for a desktop: entered with the page's panels open (the MISSION tab), it
  // stacked the title on the clock and the dossier on the RETRO chip. It keeps the compact set.
  const phone = new MediaQuery('(hover: none), (pointer: coarse), (max-width: 640px)', false);
  const cleanFrame = $derived(
    hudHidden || shownCaption != null || (externalClock && phone.current),
  );
  // A landed beat drawn seconds after touchdown but done hours later (Yutu down the ramp 7 h on)
  // jumps the E+ readout to its real time once it is passed.
  const metT = $derived.by(() => {
    let jump = 0;
    for (const e of summary.events)
      if (e.realT != null && clockT >= e.t) jump = Math.max(jump, e.realT - e.t);
    return clockT + jump;
  });

  // Begin the touchdown flash. The real handoff (onComplete) fires when it ends.
  let landed = $state(false);
  let holding = $state(false);
  // Invisible until the first frame is drawn: the scene starts only once the models are loaded, and
  // the opaque panel and HUD before that opened /fly's descent on a dark frame (Apollo 17, storyboard
  // 4). Until then the frame behind it (the cruise) stays on screen.
  let painted = $state(false);
  const complete = () => {
    if (done || flashing || landed) return;
    if (landedActions) {
      landed = true;
      playing = false;
      return;
    }
    flashing = true;
    playing = false;
  };

  // The descent's craft models load on demand (descent-landers.ts); the scene is built once they
  // are in, or with the Tier 0 silhouettes if the load fails. The ground texture too: the page
  // starts it in a worker at mission load, and building the scene before it lands computed the
  // rest on the main thread, the cruise frozen underneath (566 ms, Apollo 11, phone profile).
  let unmounted = false;
  /** The warm-up's outcome (data-warm), for the debug tab and the e2e guard. */
  let warmNote = $state('pending');
  onMount(() => {
    let stop: (() => void) | undefined;
    onWarming?.(true);
    const body = mission.body;
    void Promise.all([
      preloadDescentModels().catch(() => undefined),
      hasGroundDetail(body) ? prepareGroundTexture(body) : undefined,
    ])
      .catch(() => undefined)
      .then(() => {
        if (!unmounted) stop = start();
      });
    return () => {
      unmounted = true;
      stop?.();
    };
  });

  function start(): () => void {
    const w = container.clientWidth;
    const h = container.clientHeight;

    const quality = resolveQualitySync(page.url);
    sceneObj = createDescentScene({
      aspect: w / h,
      body: mission.body,
      bodyTextureUrl: `${base}/textures/2k_${bodyTexName}.jpg`,
      landingSite: profile.landingSite,
      vehicleLengthKm: DESCENT_VEHICLE_LENGTH_KM,
      siteId: mission.siteId,
      events: summary.events,
      durationS: summary.states[summary.states.length - 1]?.t,
      peakHeatFlux: summary.peakHeat.flux,
      shadowMapSize: quality.shadowMapSize,
      touchdownUtc: profile.touchdownUtc,
      signature,
      earthTextureUrl: `${base}/textures/2k_earth_daymap.jpg`,
    });
    // Hero IBL and the sun shadow only on capable GPUs (high+); software-GL / weak renderers skip
    // the per-frame cost. quality-tier.ts iblEnabled, shadowMapSize.
    ar = createAscentRenderer(container, sceneObj, {
      quality,
      iblEnabled: quality.iblEnabled,
      shadows: quality.shadowMapSize > 0,
      bloom: quality.bloomEnabled
        ? {
            strength: quality.bloomStrength,
            radius: quality.bloomRadius,
            threshold: quality.bloomThreshold,
          }
        : null,
    });

    // Science-Lens force vectors — the lens layers drive the scene's arrows.
    const forceLayerStops = DESCENT_FORCE_LAYER_ENTRIES.map(([layer, force]) =>
      onLayerChange(layer, (on) => sceneObj?.setForceVisible(force, on)),
    );

    let holdT = 0;
    const applyState = () => {
      const tt = warpDescentTime(t);
      const last = sampleDescentAt(summary.states, tt);
      // During the landed hold the craft rests on its last state while scene time runs on, so the
      // director's landed shots move.
      const s = holdT > 0 ? { ...last, t: last.t + holdT } : last;
      // The state 2 s earlier: the lander's attitude comes from the trajectory, not the frame
      // before (a scrub kept the old tilt).
      sceneObj!.setState(s, tt > 2 ? sampleDescentAt(summary.states, tt - 2) : undefined);
      liveState = s;
      liveShot = sceneObj!.shotKind;
    };
    applyState();
    // ?debug=1 (dev): seek into the landed hold, which the page's __descentSetT cannot reach (it
    // clamps at touchdown and pauses, so a still of the hold froze its first frame: W8-S23h).
    if (import.meta.env.DEV && page.url.searchParams.get('debug') === '1')
      (window as unknown as Record<string, unknown>).__descentSetHold = (v: number) => {
        t = duration;
        holdT = Math.max(0, Math.min(landedHoldS, v));
        applyState();
      };

    loop = createAnimateLoop({
      onFrame: ({ dt, wallDt }) => {
        if (playing && !externalClock) t = Math.min(duration, t + dt * speed);
        const hold = advanceLandedHold(holdT, {
          t,
          duration,
          dt: wallDt,
          playing,
          holdS: landedHoldS,
        });
        holdT = hold.holdT;
        holding = holdT > 0;
        if (playing && hold.over) complete();
        applyState();
        if (flashing) {
          flashProgress = Math.min(1, flashProgress + dt / FLASH_S);
          if (flashProgress >= 1 && !done) {
            done = true;
            onComplete?.();
          }
        }
        ar!.render();
        painted = true;
      },
    });
    // The first frame is drawn only once every program it can need is linked (RFC-042).
    void ar
      .warm()
      .then(
        (r) =>
          (warmNote = `${r.mode} ${r.programsAfter - r.programsBefore} ${Math.round(r.ms)}ms${r.timedOut ? ' capped' : ''}`),
        () => (warmNote = 'failed'),
      )
      .finally(() => {
        if (unmounted) return;
        onWarming?.(false);
        loop?.start();
      });

    const onResize = () => ar?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      forceLayerStops.forEach((stop) => stop?.());
    };
  }

  onDestroy(() => {
    unmounted = true;
    onWarming?.(false);
    loop?.cleanup();
    sceneObj?.dispose();
    ar?.dispose();
  });
  // Below this window height the right column holds the dossier, the flight plan and the flight
  // computer's panel and trace only with the plan cut to three rows (1280×800 overflowed with seven).
  const SHORT_VIEW_PX = 900;
  let viewH = $state(1080);
</script>

<svelte:window bind:innerHeight={viewH} />

<div
  class="descent"
  class:hud-hidden={cleanFrame}
  class:beat-clean={shownCaption != null}
  class:external={externalClock}
  class:unpainted={!painted}
  data-warm={warmNote}
  data-testid="descent-scene"
>
  <div class="stage" bind:this={container}></div>
  <!-- HUD legibility scrim, as on the launch: the dim mono labels washed out against the bright
       Mars sky and the sunlit ground (operator 2026-11-23). Here always on — a descent ends on a
       bright surface on every body. -->
  <div class="hud-scrim" aria-hidden="true"></div>

  {#if flashing}
    <div class="flash" style="opacity:{Math.min(1, flashProgress / 0.7)}"></div>
  {/if}

  {#if !flashing}
    <Chip
      kind="toggle"
      class="hud-collapse"
      active={hudHidden}
      onclick={() => onToggleHud?.()}
      aria-label={hudHidden ? m.hud_show_panels_aria() : m.hud_hide_panels_aria()}
      title={hudHidden ? m.coast_show_hud() : m.coast_hide_hud()}
    >
      {hudHidden ? '◐' : '◑'}
    </Chip>
  {/if}

  <div class="header">
    <div class="mission" data-testid="descent-mission">{mission.name}</div>
    <div class="sub"><span class="live-dot"></span>EDL · {mission.agency}</div>
  </div>

  <div class="clock">
    <span class="met">{formatDescentClock(metT)}</span>
    <div class="status-row">
      <span
        class="status"
        class:hot={retroOn}
        class:land={liveState.altM <= 0}
        data-testid="descent-status">{hudLabel(status)}</span
      >
    </div>
  </div>
  {#if !shownCaption}
    <div class="caption"><ShotCaption caption={DESCENT_CAPTIONS[liveShot]} /></div>
  {/if}
  {#if shownCaption?.note}
    <p class="beat-caption" data-testid="descent-beat-caption">
      {#if shownCaption.label}<b>{shownCaption.label}</b>{/if}
      {shownCaption.note}
    </p>
  {/if}

  <!-- EDL indicators — parachute + retro lamps (planetary), or the Earth capsule
       blackout → drogue → main sequence (RFC-034 §13). -->
  <div class="lamps">
    {#if isEarthReentry}
      <span class="lamp blackout" class:on={inBlackout}
        >{m.hud_blackout()}<ScienceChip
          tab="mission-phases"
          section="comms-blackout"
          label={m.chip_label_blackout()}
        /></span
      >
      <!-- A capsule hangs under drogue then main canopies; Starship (Flight 5) has no chute,
           it flips and lands on its engines. -->
      {#if hasChute}
        <span class="lamp" class:on={drogueOut}>{m.hud_drogue()}</span>
        <span class="lamp" class:on={mainOut}>{m.hud_main()}</span>
      {/if}
      {#if hasRetro}
        <span class="lamp" class:on={retroOn}>{m.hud_retro()}</span>
      {/if}
    {:else}
      {#if hasChute}
        <span class="lamp" class:on={chuteOut}>{m.hud_chute()}</span>
      {/if}
      {#if hasRetro}
        <span class="lamp" class:on={retroOn}
          >{m.hud_retro()}<ScienceChip
            tab="mission-phases"
            section="propulsive-landing"
            label={m.chip_label_propulsive_landing()}
          /></span
        >
      {/if}
    {/if}
  </div>

  <!-- /fly's landing reads like its launch: the telemetry console on the left (desktop). The
       standalone player keeps its own readouts at the bottom instead. -->
  {#if externalClock}
    <div class="telemetry">
      <DescentTelemetry {profile} {summary} state={liveState} {hasRetro} />
    </div>
  {/if}

  <div class="fc-phone-trace">
    <ComputerTrace states={summary.states} t={liveState.t} names={profile.entryComputerNames} />
  </div>

  <div class="dossier">
    <div class="dossier-title">
      <span
        >{m.fly_descent_dossier_title()}{#if mission.edlSystem === 'Sky-crane'}<ScienceChip
            tab="mission-phases"
            section="skycrane"
            label={m.chip_label_skycrane()}
          />{:else}<ScienceChip
            tab="mission-phases"
            section="edl"
            label={m.chip_label_edl()}
          />{/if}</span
      >
      {#if profile.source_tier === 'generic'}<span class="rep"
          >{m.fly_launch_dossier_representative()}</span
        >{/if}
    </div>
    <dl>
      {#each dossierRows as [k, v] (k)}
        <dt>{k}</dt>
        <dd>{v}</dd>
      {/each}
    </dl>
    <div class="plan">
      <FlightPlan {beats} t={clockT} clock={formatDescentClock} short={viewH < SHORT_VIEW_PX} />
    </div>
    <!-- The flight computer: a HUD panel under the flight plan on desktop, its trace under its line (ADR-104);
         a phone shows the name in the bottom strip and the trace as a small strip at the side. -->
    <div class="fc-hud">
      <FlightComputerPanel computer={descentComputerFor(liveState, profile)}>
        <ComputerTrace
          states={summary.states}
          t={liveState.t}
          names={profile.entryComputerNames}
          inline
        />
      </FlightComputerPanel>
    </div>
  </div>

  <div class="timeline">
    <div class="track"><div class="fill" style="width:{progressPct}%"></div></div>
    {#each beats as b, i (b.label + b.t)}
      <div
        class="beat"
        class:done={warpDescentTime(t) >= b.t}
        class:alt={i % 2 === 1}
        style="left:{duration > 0 ? (unwarpDescentTime(b.t) / duration) * 100 : 0}%"
      >
        <span class="tick"></span><span class="lbl">{hudLabel(b.label)}</span>
      </div>
    {/each}
    <div class="head" style="left:{progressPct}%"></div>
  </div>

  <div class="readouts">
    <div class="ro">
      <span class="rl"
        >{m.earth_panel_alt()}<ScienceChip
          tab="mission-phases"
          section="ballistic-coefficient"
          label={m.chip_label_ballistic_coefficient()}
        /></span
      ><span class="rv">{alt.value}</span><span class="ru"
        >{alt.unit === 'KM' ? m.hud_unit_km() : m.hud_unit_m()}</span
      >
    </div>
    <div class="ro">
      <span class="rl"
        >{m.hud_velocity()}<ScienceChip
          tab="mission-phases"
          section="terminal-velocity"
          label={m.chip_label_terminal_velocity()}
        /></span
      ><span class="rv">{liveState.velocityMs.toFixed(0)}</span><span class="ru"
        >{m.hud_unit_ms()}</span
      >
    </div>
    <div class="ro">
      <span class="rl"
        >{m.hud_decel()}<ScienceChip
          tab="mission-phases"
          section="entry-heating"
          label={m.chip_label_entry_heating()}
        /></span
      ><span class="rv">{liveState.decelG.toFixed(1)}</span><span class="ru">G</span>
    </div>
    {#if guidance}
      <!-- Guided range-control entry: the ground track flown + the bank the entry computer
           solved to steer to the target landing point (#29 · ADR-088). -->
      <div class="ro" data-testid="descent-downrange">
        <span class="rl">{m.hud_downrange()}</span><span class="rv"
          >{liveState.downrangeKm.toFixed(0)}</span
        ><span class="ru">{m.hud_unit_km()}</span>
      </div>
      <div class="ro" data-testid="descent-guidance" class:guidance-miss={!guidance.reachable}>
        <span class="rl">{m.hud_guided_bank()}</span><span class="rv"
          >{liveState.entryRollDeg !== undefined
            ? Math.round(Math.abs(liveState.entryRollDeg))
            : guidance.bankDeg}</span
        ><span class="ru">°</span>
      </div>
    {/if}
  </div>

  {#if landed && landedActions}
    <div class="landed-actions" data-testid="descent-landed-actions">
      {@render landedActions()}
    </div>
  {/if}

  {#if !flashing}
    <button class="continue" onclick={complete}>{m.fly_skip_to_surface()} →</button>
  {/if}

  <!-- Compact always-on mobile strip — phase + altitude + velocity, shown on
       touch viewports where the full HUD is decluttered so mobile still gets
       the key EDL telemetry. -->
  <div class="descent-mstrip" data-testid="descent-mstrip">
    <span class="ms-phase">{hudLabel(status)}</span>
    <span class="ms-val"
      >{alt.value}<i>{alt.unit === 'KM' ? m.hud_unit_km() : m.hud_unit_m()}</i></span
    >
    <span class="ms-val">{liveState.velocityMs.toFixed(0)}<i>{m.hud_unit_ms()}</i></span>
    {#if cleanFrame}<span class="ms-fc"
        ><FlightComputerTag computer={descentComputerFor(liveState, profile)} /></span
      >{/if}
  </div>
</div>

<style>
  .descent {
    position: fixed;
    inset: 0;
    background: #03050c;
    color: #eaf2ff;
    font-family: var(--font-mono, 'Space Mono', monospace);
    z-index: 200;
  }
  .descent.unpainted {
    opacity: 0;
  }
  /* Driven by the shared /fly master scrubber (externalClock): hide the local
     transport strip + skip + big readouts to avoid a parallel timeline. */
  .descent.external .timeline,
  .descent.external .readouts,
  .descent.external .continue,
  .descent.external :global(.hud-collapse) {
    display: none;
  }
  .stage {
    position: absolute;
    inset: 0;
  }
  .header,
  .clock,
  .lamps,
  .caption,
  .dossier,
  .timeline,
  .readouts {
    transition: opacity 0.3s ease;
  }
  /* Same bands as LaunchScene's scrim: behind the telemetry (left), the dossier (right) and the
     title + clock (top), clear in the middle where the craft is; eased out over 640 px, since a
     steeper shoulder read as a pale column of light on a bright sky. */
  .hud-scrim {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    background:
      linear-gradient(
        90deg,
        rgba(3, 6, 14, 0.82) 0px,
        rgba(3, 6, 14, 0.7) 200px,
        rgba(3, 6, 14, 0.44) 330px,
        rgba(3, 6, 14, 0.18) 450px,
        rgba(3, 6, 14, 0.05) 560px,
        transparent 640px
      ),
      linear-gradient(
        270deg,
        rgba(3, 6, 14, 0.82) 0px,
        rgba(3, 6, 14, 0.7) 200px,
        rgba(3, 6, 14, 0.44) 330px,
        rgba(3, 6, 14, 0.18) 450px,
        rgba(3, 6, 14, 0.05) 560px,
        transparent 640px
      ),
      linear-gradient(180deg, rgba(3, 6, 14, 0.66) 0px, transparent 170px),
      radial-gradient(ellipse 130% 90% at 50% 42%, transparent 46%, rgba(3, 6, 14, 0.62) 100%);
    transition: opacity 0.4s linear;
  }
  .descent.hud-hidden .hud-scrim {
    opacity: 0;
  }
  .descent.hud-hidden .header,
  .descent.hud-hidden .clock,
  .descent.hud-hidden .lamps,
  .descent.hud-hidden .dossier,
  .descent.hud-hidden .timeline,
  .descent.hud-hidden .readouts {
    opacity: 0;
    pointer-events: none;
  }
  /* The flight-computer panel goes with the HUD; on a phone it gives way to the strip's tag and
     the small side trace. */
  .descent.beat-clean .fc-phone-trace,
  .descent.hud-hidden .fc-hud {
    opacity: 0;
    pointer-events: none;
  }
  .fc-hud {
    transition: opacity 0.3s ease;
  }
  .telemetry {
    position: absolute;
    top: 116px;
    left: 22px;
    max-height: calc(100% - 210px);
    overflow: hidden;
    transition: opacity 0.3s ease;
  }
  .descent.hud-hidden .telemetry {
    opacity: 0;
    pointer-events: none;
  }
  .fc-phone-trace {
    display: none;
  }
  @media (hover: none), (pointer: coarse), (max-width: 640px) {
    .telemetry {
      display: none;
    }
  }
  @media (hover: none), (pointer: coarse) {
    .fc-hud {
      display: none;
    }
    .fc-phone-trace {
      display: block;
      position: absolute;
      top: 104px;
      left: 12px;
    }
  }
  /* A film's subtitle: the lower third, as on the coast, kept when the HUD is hidden. */
  .beat-caption {
    position: absolute;
    left: 50%;
    bottom: 96px;
    transform: translateX(-50%);
    width: min(560px, calc(100vw - 32px));
    margin: 0;
    padding: 6px 12px;
    border-radius: 6px;
    background: rgba(3, 8, 18, 0.55);
    font-size: 13px;
    line-height: 1.45;
    text-align: center;
    color: rgba(234, 250, 255, 0.88);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
    pointer-events: none;
    z-index: 5;
  }
  .beat-caption b {
    display: block;
    font-size: 10px;
    letter-spacing: 0.12em;
  }
  .flash {
    position: absolute;
    inset: 0;
    z-index: 30;
    pointer-events: none;
    background: radial-gradient(
      circle at 50% 60%,
      rgba(255, 240, 210, 0.96) 0%,
      rgba(220, 180, 130, 0.55) 30%,
      rgba(80, 50, 30, 0.2) 62%,
      transparent 100%
    );
  }
  .header {
    position: absolute;
    top: 20px;
    left: 22px;
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
  }
  .mission {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 28px;
    letter-spacing: 3px;
    color: #fff;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
  }
  .sub {
    font-size: 11px;
    letter-spacing: 2px;
    color: var(--color-state);
    margin-top: 3px;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--color-state);
    box-shadow: 0 0 8px color-mix(in srgb, var(--color-state) 90%, transparent);
    animation: live-pulse 1.6s ease-in-out infinite;
  }
  @keyframes live-pulse {
    50% {
      opacity: 0.3;
    }
  }
  .clock {
    position: absolute;
    top: 16px;
    left: 50%;
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .met {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 32px;
    letter-spacing: 4px;
    color: #eafaff;
  }
  /* the flight-computer tag rides beside the phase word: the lamps sit at a fixed height below */
  .status-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 4px 14px;
  }
  /* 2026 clean phase chip — no panel, just the accent word. */
  .status {
    font-size: 11px;
    letter-spacing: 3px;
    color: var(--color-state);
  }
  .status.hot {
    color: #ffcf6a;
  }
  .status.land {
    color: #6ff0a0;
  }
  /* Under the lamps, which sit at a fixed height under the clock. */
  .caption {
    position: absolute;
    top: 130px;
    left: 50%;
    transform: translateX(-50%);
    width: min(560px, calc(100vw - 32px));
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  /* The caption says which frames are a real camera's, so it stays when the HUD is hidden (the
     phone default), alone at the top. */
  .descent.hud-hidden .caption {
    top: 16px;
  }
  .lamps {
    position: absolute;
    top: 92px;
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 10px;
  }
  /* centred: a lamp with an ⓘ is taller, and the row stretches the others to its height */
  .lamp {
    display: inline-flex;
    align-items: center;
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: #55606e;
    border: 1px solid rgba(120, 130, 145, 0.3);
    border-radius: 3px;
    padding: 2px 8px;
  }
  .lamp.on {
    color: var(--color-state);
    border-color: color-mix(in srgb, var(--color-state) 70%, transparent);
    box-shadow: 0 0 12px color-mix(in srgb, var(--color-state) 30%, transparent);
  }
  /* Plasma comms-blackout — hotter, pulsing amber-red. */
  .lamp.blackout.on {
    color: #ff8a5a;
    border-color: rgba(255, 110, 60, 0.8);
    box-shadow: 0 0 14px rgba(255, 90, 40, 0.5);
    animation: blackout-pulse 0.9s ease-in-out infinite;
  }
  @keyframes blackout-pulse {
    50% {
      opacity: 0.55;
    }
  }
  /* 2026 clean dossier — no panel, no rail: the text alone, haloed. */
  .dossier {
    position: absolute;
    top: 90px;
    right: 22px;
    width: 250px;
    padding: 2px 14px 2px 0;
    text-align: right;
    /* A soft dark halo on the letters, no panel: the HUD reads over bright terrain, cloud or sea
       as over space (operator 2026-12-10: readable always, no boxes). */
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
  }
  /* Desktop: the flight-computer panel follows the flight plan directly (operator 2026-12-10: no
     gap under the plan); the column stops above the timeline and never runs under it. */
  @media (hover: hover) and (pointer: fine) and (min-width: 641px) {
    .dossier {
      max-height: calc(100% - 210px);
      display: flex;
      flex-direction: column;
    }
  }
  .dossier-title {
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: var(--color-state);
    margin: 0 0 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .rep {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: var(--color-state);
    border: 1px solid color-mix(in srgb, var(--color-state) 40%, transparent);
    border-radius: 3px;
    padding: 1px 4px;
  }
  .dossier .plan {
    margin: 16px -14px 0 0;
    text-align: left;
  }
  .dossier dl {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 10px;
    margin: 0;
  }
  .dossier dt {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: #a6bad0;
  }
  .dossier dd {
    margin: 0;
    font-size: 11px;
    text-align: right;
    color: #eaf2ff;
  }
  .timeline {
    position: absolute;
    left: 24px;
    right: 24px;
    bottom: 78px;
    height: 30px;
  }
  .track {
    position: absolute;
    top: 22px;
    left: 0;
    right: 0;
    height: 2px;
    background: rgba(255, 255, 255, 0.15);
  }
  .fill {
    height: 100%;
    background: linear-gradient(90deg, #d99a44, #ffe0b0);
  }
  .beat {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    text-align: center;
  }
  .beat .tick {
    position: absolute;
    top: 18px;
    left: 50%;
    transform: translateX(-50%);
    width: 2px;
    height: 10px;
    background: rgba(255, 255, 255, 0.35);
  }
  .beat .lbl {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: rgba(240, 220, 200, 0.6);
    white-space: nowrap;
    display: inline-block;
  }
  .beat.alt .lbl {
    transform: translateY(20px);
  }
  .beat.alt .tick {
    height: 20px;
  }
  .beat.done .lbl {
    color: #ffcf8a;
  }
  .beat.done .tick {
    background: #d99a44;
  }
  .head {
    position: absolute;
    top: 16px;
    width: 3px;
    height: 14px;
    background: #fff;
    transform: translateX(-50%);
  }
  .readouts {
    position: absolute;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 46px;
  }
  .ro {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .rl {
    font-size: 11px;
    letter-spacing: 2px;
    color: #7d99b5;
  }
  .rv {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 40px;
    line-height: 1;
    color: #fff;
  }
  .ru {
    font-size: 12px;
    letter-spacing: 1px;
    color: #7d99b5;
  }
  /* Guided-entry cells tint blue; a target the computer can't reach flags amber. */
  .ro[data-testid='descent-guidance'] .rl,
  .ro[data-testid='descent-downrange'] .rl {
    color: var(--color-state);
  }
  .ro.guidance-miss .rl,
  .ro.guidance-miss .rv {
    color: #e8a24a;
  }
  .descent :global(.hud-collapse) {
    position: absolute;
    left: 22px;
    bottom: 26px;
    z-index: 6;
  }
  .landed-actions {
    position: absolute;
    left: 50%;
    bottom: 76px;
    transform: translateX(-50%);
    z-index: 25;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    width: min(92vw, 560px);
  }
  .continue {
    position: absolute;
    right: 22px;
    bottom: 26px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 2px;
    color: #f0d8bf;
    background: rgba(10, 20, 34, 0.85);
    border: 1px solid rgba(216, 168, 130, 0.5);
    border-radius: 5px;
    padding: 8px 14px;
    cursor: pointer;
  }
  .continue:hover {
    background: rgba(216, 168, 130, 0.25);
    color: #fff;
  }
  /* Phones start with the HUD collapsed, as on the launch: keep its minimal set — mission, clock +
     phase — top left and top right on the launch's own dark backing (LaunchScene). */
  @media (hover: none), (pointer: coarse), (max-width: 640px) {
    .descent.hud-hidden .header,
    .descent.hud-hidden .clock {
      opacity: 1;
      padding: 5px 10px;
      border-radius: 8px;
      background: rgba(3, 8, 18, 0.62);
    }
    .descent.hud-hidden .header {
      top: 12px;
      left: 12px;
      max-width: calc(100% - 172px);
    }
    .descent.hud-hidden .mission {
      font-size: 20px;
      letter-spacing: 2px;
    }
    .descent.hud-hidden .sub {
      display: none;
    }
    .descent.hud-hidden .clock {
      top: 12px;
      left: auto;
      right: 12px;
      transform: none;
      align-items: flex-end;
      max-width: 148px;
    }
    .descent.hud-hidden .met {
      font-size: 22px;
      letter-spacing: 2px;
    }
    .descent.hud-hidden .caption {
      top: 64px;
    }
  }
  /* Mobile-only compact telemetry strip — shown on touch viewports (where the
     full HUD is decluttered), always visible during descent so mobile keeps the
     key EDL readouts. Not gated by hud-hidden. */
  .descent-mstrip {
    display: none;
  }
  @media (hover: none), (pointer: coarse) {
    /* Above the readout strip (84 px up, two rows with the flight computer's): at 96 px the
       touchdown caption covered it. */
    .beat-caption {
      bottom: 148px;
    }
    .descent-mstrip {
      position: fixed;
      bottom: 84px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px 14px;
      width: max-content;
      max-width: calc(100vw - 16px);
      padding: 5px 10px;
      border-radius: 8px;
      background: rgba(3, 8, 18, 0.62);
      z-index: 10;
      pointer-events: none;
      text-shadow: 0 1px 6px rgba(0, 0, 0, 0.7);
    }
  }
  /* the flight-computer tag takes its own line above the readouts, so it never squeezes them */
  .descent-mstrip .ms-fc {
    order: -1;
    flex-basis: 100%;
    display: flex;
    justify-content: center;
  }
  .descent-mstrip .ms-phase {
    font-size: 11px;
    letter-spacing: 1.5px;
    color: #ffcf8a;
  }
  .descent-mstrip .ms-val {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 18px;
    color: #fff;
  }
  .descent-mstrip .ms-val i {
    font-size: var(--size-label);
    font-style: normal;
    color: #a6bad0;
    margin-left: 2px;
  }
</style>

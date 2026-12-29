<!--
  CoastScene — the /fly orbit-coast act (RFC-034 §13 · Tier-1 Earth-orbit).

  The middle beat between LaunchScene (ascent) and DescentScene (re-entry): the
  capsule coasts in low Earth orbit, looping the planet before the deorbit burn.
  Renders `fly-leo-coast-scene` (Earth + orbit ring + capsule) and plays the
  hybrid coast rule — a few representative loops while the HUD counters carry the
  real MET + revolution count. Self-contained: owns its renderer + container,
  mounts, plays a compressed coast, and fires `onComplete` to hand off to the
  re-entry act.
-->
<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { base } from '$app/paths';
  import * as m from '$lib/paraglide/messages';
  import { createAnimateLoop, type AnimateLoop } from '$lib/three/animate-loop';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import Chip from '$lib/components/Chip.svelte';
  import {
    createLeoCoastScene,
    type LeoCoastScene,
    type CoastCamDebug,
  } from '$lib/three/fly-leo-coast-scene';
  import { onLayerChange } from '$lib/science-layers';
  import { createAscentRenderer, type AscentRenderer } from '$lib/three/ascent-renderer';
  import { buildOrbitCraft } from '$lib/three/orbit-craft';
  import { fitCraft, flyCraftInOrbit, reflectCraft } from '$lib/three/fly-craft';
  import { heroEnvironment } from '$lib/three/hero-materials';
  import { coastAltitudeKm, type EarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';
  import { lastBurnIndex } from '$lib/orbital/l2-transfer';
  import {
    beatCoastFractions,
    beatEventFor,
    closeCraftDays,
    flightBeats,
  } from '$lib/fly/flight-beats';
  import type { L2TransferScene, L2CamDebug } from '$lib/three/fly-l2-transfer-scene';
  import PlayPauseIcon from '$lib/components/icons/PlayPauseIcon.svelte';

  interface Props {
    coast: EarthOrbitCoast;
    missionName: string;
    agency: string;
    onComplete?: () => void;
    hudHidden?: boolean;
    onToggleHud?: () => void;
    /** Coast fraction [0,1]. Bindable — when `externalClock` is set, /fly's master
     *  scrubber drives this (unified pad→orbit→re-entry timeline); otherwise the
     *  scene self-advances it and writes it back. */
    t?: number;
    externalClock?: boolean;
    /** The mission's events (localised), for the signature beats' captions. */
    events?: ReadonlyArray<{ met: number; label?: string; note?: string }>;
    /** Seconds from liftoff to orbit insertion: the coast starts there, the HUD's MET at liftoff. */
    insertMetS?: number;
    /** True while the act links its shaders out of sight (RFC-042), false once it shows: /fly holds
     *  its master clock meanwhile. */
    onWarming?: (on: boolean) => void;
  }
  let {
    coast,
    missionName,
    agency,
    onComplete,
    hudHidden = false,
    onToggleHud,
    t = $bindable(0),
    externalClock = false,
    events = [],
    insertMetS = 0,
    onWarming,
  }: Props = $props();

  /** The first frame is drawn only once every program it can need is linked (RFC-042); until
   *  then the canvas stays transparent over the act's black. */
  let painted = $state(false);
  /** The warm-up's outcome (data-warm), for the debug tab and the e2e guard. */
  let warmNote = $state('pending');
  let unmounted = false;

  /** Wall-clock seconds to play the whole compressed coast. */
  const PLAY_S = 22;

  let container: HTMLDivElement;
  let sceneObj: LeoCoastScene | L2TransferScene | null = null;
  let ar: AscentRenderer | null = null;
  let animLoop: AnimateLoop | null = null;
  let done = false;
  let layerStops: Array<(() => void) | undefined> = [];

  // The coast is a scrubbable player: `coastFraction` (0..1) is the single source
  // of truth — auto-advanced while `playing`, set by dragging the scrubber, or
  // (externalClock) driven by /fly's master scrubber via `t`. Everything (capsule
  // position, REV counter, MET/date clock) derives from it, so scrubbing "moves
  // the day" — Marko's ask.
  let coastFraction = $state(0);
  let playing = $state(true);

  // Camera-debug overlay (?debug=1): the coast analogue of the ascent camera
  // debug, so this flight type's shot rig is visible + inspectable like the
  // others. Mirrors the scene's live camera + active shot each frame.
  const debugOn =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';
  let camDbg = $state<CoastCamDebug | L2CamDebug | null>(null);
  const fmt3 = (v: [number, number, number]): string => v.map((n) => n.toFixed(0)).join(', ');
  // When /fly's master clock drives us, mirror `t` into the render fraction.
  $effect(() => {
    if (externalClock) coastFraction = Math.min(1, Math.max(0, t));
  });

  const altKm = $derived(coastAltitudeKm(coast));
  // Real elapsed seconds + revolution the counters read (the honest scale).
  let metS = $derived(coastFraction * coast.coastDurationS);
  let rev = $derived(
    Math.min(coast.revolutions, Math.floor(coastFraction * coast.revolutions) + 1),
  );
  let deorbitInS = $derived((1 - coastFraction) * coast.coastDurationS);
  // The signature beat playing now (flight-beats.ts): its caption is the mission's own event.
  const beats = flightBeats(coast.missionId).map((b) => ({
    b,
    f: beatCoastFractions(b, coast.coastDurationS),
  }));
  let beatEvent = $derived.by(() => {
    const live = beats.find(({ f }) => coastFraction >= f.fromF && coastFraction <= f.toF);
    return live ? beatEventFor(live.b, events) : null;
  });
  // The L2 cruise (Roman): days flown, days to the insertion, the last correction burn made.
  let metDays = $derived(metS / 86400);
  let insertionInDays = $derived(Math.max(0, coast.coastDurationS / 86400 - metDays));
  let burnIdx = $derived(coast.l2 ? lastBurnIndex(coast.l2.burnsDays, metDays) : -1);
  let isL1 = $derived(coast.l2?.point === 'L1');
  // Burns up to the departure raised the apogee (LISA Pathfinder); the rest are course corrections,
  // each kind counted on its own.
  let raises = $derived(
    coast.l2?.departDays != null
      ? coast.l2.burnsDays.filter((d) => d <= coast.l2!.departDays!).length
      : 0,
  );
  let burnIsRaise = $derived(burnIdx >= 0 && burnIdx < raises);
  let burnNo = $derived(burnIsRaise ? burnIdx + 1 : burnIdx + 1 - raises);

  function onScrub(e: Event) {
    playing = false;
    coastFraction = Number((e.currentTarget as HTMLInputElement).value) / 1000;
  }

  function fmtClock(s: number): string {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  /** Days and hours, for a cruise of weeks: "12 d 04 h". */
  function fmtDays(d: number): string {
    const h = Math.floor((d % 1) * 24);
    return `${m.plan_sandbox_days({ value: Math.floor(d) })} ${m.moon_hours({ value: String(h).padStart(2, '0') })}`;
  }

  function finish() {
    if (done) return;
    done = true;
    onComplete?.();
  }

  onMount(() => {
    let cancelled = false;
    // A craft filmed close (Webb unfolding) reflects a studio environment on its metal, so the
    // gold reads as gold; the rest of the scene keeps its plain sunlight.
    let closeCraft: ReturnType<typeof fitCraft> | null = null;
    const start = (obj: LeoCoastScene | L2TransferScene) => {
      sceneObj = obj;
      ar = createAscentRenderer(container, obj);
      if (closeCraft) reflectCraft(closeCraft, heroEnvironment(ar.renderer));
      if (debugOn && typeof window !== 'undefined') {
        window.__flyCoastCamDebug = () => sceneObj?.getCameraDebug() ?? null;
      }
      void ar
        .warm()
        .then(
          (r) =>
            (warmNote = `${r.mode} ${r.programsAfter - r.programsBefore} ${Math.round(r.ms)}ms${r.timedOut ? ' capped' : ''}`),
          () => (warmNote = 'failed'),
        )
        .finally(() => {
          if (unmounted) return;
          painted = true;
          onWarming?.(false);
          runLoop();
        });
    };
    onWarming?.(true);
    if (coast.l2) {
      // The L2 transfer view loads only for the flight that needs it (/fly's route budget).
      const l2 = coast.l2;
      void import('$lib/three/fly-l2-transfer-scene').then(({ createL2TransferScene }) => {
        if (cancelled) return;
        start(
          createL2TransferScene({
            container,
            aspect: container.clientWidth / container.clientHeight,
            distanceKm: l2.distanceKm,
            totalDays: coast.coastDurationS / 86400,
            launchUtcMs: Date.parse(l2.launchUtc),
            labels: {
              earth: m.l2_label_earth(),
              moonOrbit: m.l2_label_moon_orbit(),
              sun: l2.point === 'L1' ? m.l2_label_sun_l1() : m.l2_label_sun(),
              l2: l2.point === 'L1' ? m.l2_label_l1() : m.l2_label_l2(),
              halo: l2.orbit === 'lissajous' ? m.l2_label_lissajous() : m.l2_label_halo(),
            },
            orbitKind: l2.orbit,
            orbitKm: l2.orbitKm,
            burnsDays: l2.burnsDays,
            point: l2.point,
            departDays: l2.departDays,
            closeDays: closeCraftDays(coast.missionId) ?? undefined,
            buildCraft: () => {
              const craft = flyCraftInOrbit(coast.missionId);
              const fitted = craft ? fitCraft(craft, 1) : null;
              if (closeCraftDays(coast.missionId)) closeCraft = fitted;
              return fitted;
            },
            earthTextureUrl: `${base}/textures/2k_earth_daymap.jpg`,
            moonTextureUrl: `${base}/textures/2k_moon.jpg`,
          }),
        );
      });
    } else {
      start(
        createLeoCoastScene({
          container,
          aspect: container.clientWidth / container.clientHeight,
          altitudeKm: altKm,
          apogeeKm: coast.apogeeKm,
          perigeeKm: coast.perigeeKm,
          inclinationDeg: coast.inclinationDeg,
          totalRevs: coast.revolutions,
          suborbital: coast.suborbital,
          arcDeg: coast.arcDeg,
          buildCapsule: () => buildOrbitCraft(coast),
          earthTextureUrl: `${base}/textures/2k_earth_daymap.jpg`,
          beats: beats.map(({ b, f }) => ({ ...f, view: b.view, sight: b.sight })),
        }),
      );
    }

    const onResize = () => ar?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  });

  function runLoop() {
    // Science-Lens force vectors — the orbit trio. Free-fall coast has no thrust
    // or drag, so only gravity (weight, inward), velocity (tangent), and the
    // centripetal acceleration gravity supplies are meaningful here.
    layerStops = [
      onLayerChange('gravity', (on) => sceneObj?.setForceVisible('weight', on)),
      onLayerChange('velocity', (on) => sceneObj?.setForceVisible('velocity', on)),
      onLayerChange('centripetal', (on) => sceneObj?.setCentripetalVisible(on)),
    ];

    animLoop = createAnimateLoop({
      onFrame: ({ dt }) => {
        // externalClock: /fly's master scrubber owns the fraction (via `t`); we only
        // render. Standalone: advance the playhead while playing / scrubbing.
        if (!externalClock && playing) coastFraction = Math.min(1, coastFraction + dt / PLAY_S);
        sceneObj!.setState({ coastFraction, metS: coastFraction * coast.coastDurationS, rev });
        ar!.render();
        if (debugOn) camDbg = sceneObj!.getCameraDebug();
        if (!externalClock && playing && coastFraction >= 1) {
          finish();
          animLoop?.stop();
          return;
        }
      },
      reducedMotion: () => false,
    });
    animLoop.start();
  }

  onDestroy(() => {
    unmounted = true;
    onWarming?.(false);
    animLoop?.cleanup();
    layerStops.forEach((stop) => stop?.());
    ar?.dispose();
    sceneObj?.dispose();
  });
</script>

<div
  class="coast"
  class:hud-hidden={hudHidden}
  class:external={externalClock}
  data-testid="coast-scene"
  data-warm={warmNote}
>
  <div class="canvas" class:unpainted={!painted} bind:this={container}></div>
  {#if beatEvent?.note}
    <p class="beat-caption" data-testid="coast-beat-caption">
      {#if beatEvent.label}<b>{beatEvent.label}</b>{/if}
      {beatEvent.note}
    </p>
  {/if}

  {#if debugOn && camDbg}
    <div class="cam-debug">
      <div class="cd-title">COAST CAMERA · {camDbg.suborbital ? 'SUBORBITAL' : 'ORBITAL'}</div>
      <div class="cd-row">
        <span>SHOT</span><b>{camDbg.shot}</b><span>{camDbg.shotIndex + 1}/{camDbg.shotCount}</span>
      </div>
      <div class="cd-strip">
        {#each Array(camDbg.shotCount) as _, i (i)}
          <span class="cd-seg" class:active={i === camDbg.shotIndex}></span>
        {/each}
      </div>
      <div class="cd-row"><span>FRAC</span><b>{(camDbg.fraction * 100).toFixed(1)}%</b></div>
      <div class="cd-row"><span>CAM</span><b>{fmt3(camDbg.camPos)}</b></div>
      <div class="cd-row"><span>LOOK</span><b>{fmt3(camDbg.lookAt)}</b></div>
      <div class="cd-row"><span>DIST</span><b>{camDbg.camDistKm.toFixed(0)} km</b></div>
    </div>
  {/if}

  {#if !hudHidden}
    <div class="hud">
      <div class="title">
        <span class="phase"
          ><span class="live-dot"></span>{coast.l2
            ? isL1
              ? m.hud_l1_cruise()
              : m.hud_l2_cruise()
            : coast.suborbital
              ? m.hud_suborbital()
              : m.hud_on_orbit()}</span
        >
        <span class="name">{missionName}</span>
        {#if agency}<span class="agency">{agency}</span>{/if}
      </div>

      <div class="readouts">
        <div class="ro">
          <span class="k"
            >MET<ScienceChip tab="mission-phases" section="met" label={m.chip_label_met()} /></span
          ><span class="v">T+{coast.l2 ? fmtDays(metDays) : fmtClock(metS + insertMetS)}</span>
        </div>
        {#if coast.l2}
          <div class="ro">
            <span class="k"
              >{isL1 ? m.hud_l1_distance() : m.hud_l2_distance()}<ScienceChip
                tab="orbits"
                section="lagrange-points"
                label={m.science_layer_lagrange_points_label()}
              /></span
            ><span class="v"
              >{m.mp_flight_unit_km({ value: coast.l2.distanceKm.toLocaleString() })}</span
            >
          </div>
          <div class="ro">
            <span class="k">{isL1 ? m.hud_l1_arrival_in() : m.hud_l2_arrival_in()}</span><span
              class="v"
              >{m.plan_sandbox_days({ value: Math.ceil(insertionInDays) })}{coast.l2
                .insertionPlanned
                ? ` · ${m.hud_l2_planned()}`
                : ''}</span
            >
          </div>
          {#if burnIdx >= 0}
            <div class="ro">
              <span class="k"
                >{#if burnIsRaise}{m.hud_apogee_raise()}<ScienceChip
                    tab="orbits"
                    section="apsides"
                    label={m.chip_label_apsides()}
                  />{:else}{m.hud_l2_mcc()}<ScienceChip
                    tab="mission-phases"
                    section="tcm"
                    label={m.chip_label_tcm()}
                  />{/if}</span
              ><span class="v"
                >{burnNo} · {coast.l2.burnsApprox
                  ? `~T+${m.plan_sandbox_days({ value: Math.round(coast.l2.burnsDays[burnIdx]!) })}`
                  : `T+${fmtDays(coast.l2.burnsDays[burnIdx]!)}`}</span
              >
            </div>
          {/if}
          <div class="ro note">
            {coast.l2.orbit === 'lissajous'
              ? isL1
                ? m.hud_l1_schematic_lissajous()
                : m.hud_l2_schematic_lissajous()
              : m.hud_l2_schematic()}
          </div>
        {:else if !coast.suborbital}
          <div class="ro rev">
            <span class="k"
              >{m.hud_rev()}<ScienceChip
                tab="orbits"
                section="orbit-regimes"
                label={m.chip_label_orbit_regimes()}
              /></span
            ><span class="v">{rev} / {coast.revolutions}</span>
          </div>
          <div class="ro">
            <span class="k"
              >{m.card_stat_orbit()}<ScienceChip
                tab="orbits"
                section="apsides"
                label={m.chip_label_apsides()}
              /></span
            ><span class="v"
              >{m.mp_flight_unit_km({ value: `${coast.perigeeKm}×${coast.apogeeKm}` })} · {coast.inclinationDeg}°</span
            >
          </div>
          <!-- A satellite left in orbit (SPHEREx) never deorbits: no countdown; one that broke up
               (Hitomi) counts down to the breakup. -->
          {#if coast.breakup}
            <div class="ro">
              <span class="k">{m.hud_breakup_in()}</span><span class="v"
                >{fmtDays(deorbitInS / 86400)}</span
              >
            </div>
          {:else if !coast.satellite}
            <div class="ro">
              <span class="k"
                >{m.hud_deorbit_in()}<ScienceChip
                  tab="mission-phases"
                  section="deorbit-corridor"
                  label={m.chip_label_deorbit()}
                /></span
              ><span class="v">{fmtClock(deorbitInS)}</span>
            </div>
          {/if}
        {:else}
          <div class="ro">
            <span class="k"
              >{m.hud_apogee()}<ScienceChip
                tab="orbits"
                section="apsides"
                label={m.chip_label_apsides()}
              /></span
            ><span class="v">{m.mp_flight_unit_km({ value: coast.apogeeKm })}</span>
          </div>
          <div class="ro">
            <span class="k"
              >{m.hud_splashdown_in()}<ScienceChip
                tab="mission-phases"
                section="deorbit-corridor"
                label={m.chip_label_deorbit()}
              /></span
            ><span class="v">{fmtClock(deorbitInS)}</span>
          </div>
        {/if}
      </div>

      {#if !externalClock}
        <div class="scrub">
          <div class="scrub-fill" style="width:{coastFraction * 100}%"></div>
          <input
            class="scrub-input"
            type="range"
            min="0"
            max="1000"
            value={Math.round(coastFraction * 1000)}
            oninput={onScrub}
            aria-label={m.coast_scrub_aria()}
          />
        </div>
      {/if}
    </div>

    {#if !externalClock}
      <div class="controls">
        <Chip
          kind="action"
          active={!playing}
          onclick={() => (playing = !playing)}
          aria-label={playing ? m.fly_pause() : m.fly_play()}
        >
          {#snippet icon()}<PlayPauseIcon {playing} />{/snippet}
        </Chip>
        {#if onToggleHud}
          <Chip kind="action" onclick={onToggleHud} aria-label={m.coast_hide_hud()}>HUD</Chip>
        {/if}
        <Chip kind="action" onclick={finish}>{m.coast_skip()}</Chip>
      </div>
    {/if}
  {:else if onToggleHud}
    <div class="show-hud-slot">
      <Chip kind="action" onclick={onToggleHud} aria-label={m.coast_show_hud()}>HUD</Chip>
    </div>
  {/if}
</div>

<style>
  .coast {
    position: fixed;
    inset: 0;
    z-index: 200;
    background: #000;
  }
  .canvas {
    width: 100%;
    height: 100%;
  }
  .canvas.unpainted {
    opacity: 0;
  }
  /* Coast camera-debug overlay (?debug=1). */
  .cam-debug {
    position: absolute;
    top: 4.5rem;
    left: 1.2rem;
    z-index: 300;
    pointer-events: none;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 0.05em;
    color: var(--color-state);
    background: rgba(6, 12, 22, 0.72);
    border: 1px solid color-mix(in srgb, var(--color-state) 30%, transparent);
    border-radius: 4px;
    padding: 0.5rem 0.65rem;
    display: grid;
    gap: 0.22rem;
    min-width: 190px;
  }
  .cd-title {
    color: var(--color-state);
    font-weight: 600;
    letter-spacing: 0.14em;
    margin-bottom: 0.15rem;
  }
  .cd-row {
    display: flex;
    gap: 0.5rem;
    justify-content: space-between;
  }
  .cd-row span {
    color: #6b7d94;
  }
  .cd-row b {
    color: #eaf3ff;
    font-weight: 500;
  }
  .cd-strip {
    display: flex;
    gap: 3px;
    margin: 0.15rem 0;
  }
  .cd-seg {
    flex: 1;
    height: 4px;
    background: color-mix(in srgb, var(--color-state) 20%, transparent);
    border-radius: 2px;
  }
  .cd-seg.active {
    background: var(--color-state);
  }
  .hud {
    position: absolute;
    inset: 0;
    pointer-events: none;
    font-family: var(--font-mono, 'Space Mono', monospace);
    color: #cfe4ff;
  }
  /* The readouts let the drag through to the camera; their (i) chips still take a click. */
  .hud :global(a.chip) {
    pointer-events: auto;
  }
  .title {
    position: absolute;
    top: 1.1rem;
    left: 1.2rem;
    display: flex;
    align-items: baseline;
    gap: 0.8rem;
  }
  .phase {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--color-state);
    letter-spacing: 0.22em;
    font-weight: 600;
    font-size: 0.72rem;
  }
  /* Live pulse — the "on air" tell of a broadcast HUD. */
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
  .name {
    font-size: 1.05rem;
    letter-spacing: 0.04em;
    color: #eaf3ff;
  }
  .agency {
    color: #7f93ad;
    font-size: 0.72rem;
    letter-spacing: 0.08em;
  }
  /* Readout stack — no panel, no rail. */
  .readouts {
    position: absolute;
    top: 1.1rem;
    right: 1.2rem;
    display: grid;
    gap: 0.4rem;
    text-align: right;
  }
  .ro.note {
    max-width: 16rem;
    font-size: 0.62rem;
    opacity: 0.7;
    text-align: right;
  }
  .ro {
    display: flex;
    gap: 0.8rem;
    justify-content: flex-end;
    align-items: baseline;
  }
  .ro .k {
    color: #6b7d94;
    font-size: var(--size-label);
    letter-spacing: 0.16em;
  }
  .ro .v {
    font-size: 0.98rem;
    color: #eaf3ff;
    font-variant-numeric: tabular-nums;
  }
  .ro.rev .v {
    color: var(--color-state);
    font-weight: 600;
  }
  .scrub {
    position: absolute;
    left: 1.2rem;
    right: 1.2rem;
    bottom: 3.2rem;
    height: 3px;
    background: color-mix(in srgb, var(--color-state) 18%, transparent);
    border-radius: 2px;
  }
  .scrub-fill {
    height: 100%;
    background: var(--color-accent);
    border-radius: 2px;
  }
  .scrub-input {
    position: absolute;
    inset: -9px 0;
    width: 100%;
    height: 21px;
    margin: 0;
    pointer-events: auto;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
    background: transparent;
  }
  .scrub-input::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #cfe4ff;
    border: 2px solid var(--color-accent);
    cursor: pointer;
  }
  .scrub-input::-moz-range-thumb {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #cfe4ff;
    border: 2px solid var(--color-accent);
    cursor: pointer;
  }
  .controls {
    position: absolute;
    bottom: 1rem;
    right: 1.2rem;
    display: flex;
    gap: 0.6rem;
  }
  .show-hud-slot {
    position: absolute;
    bottom: 1rem;
    right: 1.2rem;
  }
  /* Under /fly's play bar (14-72 px up on a desktop, 9-46 on a phone) the chip was covered and
     could not be pressed: it sits above the bar. */
  .coast.external .show-hud-slot {
    bottom: 84px;
  }
  /* On touch /fly's tab bar carries the HUD toggle beside CAPCOM. */
  @media (hover: none), (pointer: coarse) {
    .coast.external .show-hud-slot {
      display: none;
    }
  }
  /* Portrait phones: the title + top-right readouts collide at ~393px. Drop the
     mission name/agency (the phase chip carries the context) + shrink the
     readouts so the two top corners never meet. Landscape (>640px) is unaffected. */
  @media (max-width: 640px) {
    .title {
      top: 0.7rem;
      left: 0.8rem;
    }
    .name,
    .agency {
      display: none;
    }
    .readouts {
      top: 0.7rem;
      right: 0.8rem;
      gap: 0.22rem;
    }
    .ro .k {
      font-size: var(--size-label);
      letter-spacing: 0.08em;
    }
    .ro .v {
      font-size: 0.78rem;
    }
    .controls {
      bottom: 0.7rem;
      right: 0.8rem;
    }
  }
  /* A film's subtitle: the lower third, clear of the scrubber, and kept when the HUD is hidden. */
  .beat-caption {
    position: absolute;
    left: 50%;
    /* Above the phone tabs where /fly sets it (fly/+page.svelte, --fly-caption-bottom). */
    bottom: var(--fly-caption-bottom, 96px);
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
    animation: beat-in 1.2s ease both;
  }
  .beat-caption b {
    display: block;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 2px;
    color: #d8f59a;
  }
  @keyframes beat-in {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .beat-caption {
      animation: none;
    }
  }
</style>

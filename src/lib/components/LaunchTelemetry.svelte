<!--
  LaunchTelemetry — the "TELEMETRY" console (the left HUD panel of the /fly launch, LaunchScene).

  One GO line, then three groups, each with one ⓘ into /science (operator 2026-12-10: "less
  confusing"): PROPULSION (the stage tanks, the engines as nozzle tiles, T/W and chamber heat),
  TRAJECTORY (altitude, velocity) and LOADS (dynamic pressure, aero heating). Strip charts carry
  their live value in white beside the label.

  Pure presentational: give it the integrated summary + the live state at time t.
-->
<script lang="ts">
  import type {
    AscentSummary,
    AscentState,
    LaunchProfile,
  } from '$lib/physics/ascent/ascent-physics';
  import { boosterAscentPropKg } from '$lib/physics/ascent/ascent-physics';
  import { IGNITION_T_S, ORBIT_TARGET_KMS } from '$lib/orbital/ascent-hud';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import TelemetryStrip, { stripSeries, type StripPt } from '$lib/components/TelemetryStrip.svelte';
  import * as m from '$lib/paraglide/messages';

  interface Props {
    /** The launch vehicle — stages / boosters / payload / name all read from here. */
    profile: LaunchProfile;
    /** The integrated ascent for `profile`. */
    summary: AscentSummary;
    /** Live mission time (s); negative during the countdown. */
    t: number;
    /** Live sampled state at t (pad-clamped by the caller during the countdown). */
    state: AscentState;
  }
  let { profile, summary, t, state }: Props = $props();

  const stages = $derived(profile.stages);
  const boosters = $derived(profile.boosters);

  // Strap-on booster reservoir: the combined propellant drains through the
  // parallel-boost phase, then reads SEP once the boosters jettison.
  const boosterTotalProp = $derived(
    boosters ? boosters.count * Math.max(1, boosterAscentPropKg(boosters)) : 0,
  );
  const boosterFuelPct = $derived.by(() => {
    if (!boosters) return 0;
    if (t < 0) return 100;
    if (state.boosterPropRemainingKg > 0) {
      return Math.round((state.boosterPropRemainingKg / boosterTotalProp) * 100);
    }
    return 0;
  });
  const boostersJettisoned = $derived(!!boosters && t >= 0 && state.boosterPropRemainingKg <= 0);

  const duration = $derived(summary.totalDurationS);

  const stageProps = $derived(stages.map((s) => Math.max(1, s.wetKg - s.dryKg)));
  const maxQpeak = $derived(summary.maxQ.qPa / 1000);

  // The last stage that burned and its propellant when the burn ended: what the tanks read after.
  const lastBurn = $derived(summary.states.findLast((s) => s.stageIndex >= 0));
  const stageFuelPct = (i: number): number => {
    if (t < 0) return 100; // tanks loaded through the countdown
    const at = state.stageIndex >= 0 ? state : lastBurn;
    if (!at) return 100;
    if (i < at.stageIndex) return 0;
    if (i > at.stageIndex) return 100;
    return Math.round((Math.max(0, at.propRemainingKg) / stageProps[i]) * 100);
  };
  // Dark before an air-lit core lights and on a coast to apoapsis.
  const activeEngines = $derived(
    state.stageIndex >= 0 && state.coreLit !== false ? (stages[state.stageIndex].engines ?? 1) : 0,
  );
  // The stage's nozzles, lit or dark: a coast or an unlit core shows its engines dark, not gone.
  const stageEngines = $derived(stages[Math.max(0, state.stageIndex)]?.engines ?? 1);
  const twrPct = $derived(Math.min(1, state.twr / 2.5) * 100);

  // ── Live strip charts (TelemetryStrip): the whole flight as a ghost, the part flown bright. ──
  const series = (acc: (s: AscentState) => number, maxV: number): StripPt[] =>
    stripSeries(summary.states, duration, acc, maxV);
  const altMax = $derived(Math.max(...summary.states.map((s) => s.altKm)) * 1.05);
  const heatPeak = $derived(Math.max(...summary.states.map((s) => s.aeroHeatFlux)) || 1);
  const altPts = $derived(series((s) => s.altKm, altMax));
  const velPts = $derived(series((s) => s.speedKms, ORBIT_TARGET_KMS * 1.05));
  const qPts = $derived(series((s) => s.qPa / 1000, maxQpeak * 1.12));
  const heatPts = $derived(series((s) => s.aeroHeatFlux, heatPeak * 1.05));

  const nowIdx = $derived.by(() => {
    const tt = Math.max(0, t);
    let idx = 0;
    for (let i = 0; i < summary.states.length; i++) {
      if (summary.states[i].t <= tt) idx = i;
      else break;
    }
    return idx;
  });

  const heatPct = $derived(t < 0 ? 0 : Math.round((state.aeroHeatFlux / heatPeak) * 100));
  const chamberK = $derived(t < 0 ? 0 : state.chamberTempK);
</script>

<div class="console">
  <div class="console-title">{m.hud_telemetry()}</div>
  <!-- One GO line in flight; the five lights only while one of them is not green (the countdown). -->
  {#if t < IGNITION_T_S}
    <section class="status-lights">
      {#each ['GUIDANCE', 'GIMBAL', 'SENSORS', 'PRESS', 'RANGE'] as lg (lg)}
        <span class="light" class:armed={lg === 'PRESS' || lg === 'RANGE'}><i></i>{lg}</span>
      {/each}
    </section>
  {:else}
    <section class="status-lights">
      <span class="light"><i></i>{m.hud_systems_go()}</span>
    </section>
  {/if}

  <!-- PROPULSION — the tanks, the engines that drain them, and what they give: T/W and heat. -->
  <section class="group">
    <header class="ghead">
      {m.hud_group_propulsion()}<ScienceChip
        tab="propulsion"
        section="tsiolkovsky"
        label={m.chip_label_tsiolkovsky()}
      />
    </header>
    {#if boosters}
      <div class="reservoir">
        <span class="rlabel blabel" title="{boosters.count}×{boosters.name}"
          >{boosters.count}×{boosters.name}</span
        >
        <div class="rbar"><div class="rfill srb" style="width:{boosterFuelPct}%"></div></div>
        <span class="rpct" class:sep={boostersJettisoned}
          >{boostersJettisoned ? m.hud_sep() : `${boosterFuelPct}%`}</span
        >
      </div>
    {/if}
    {#each stages as st, i (i + ':' + st.name)}
      <div class="reservoir">
        <span class="rlabel" title={st.name}>{st.name}</span>
        <div class="rbar"><div class="rfill" style="width:{stageFuelPct(i)}%"></div></div>
        <span class="rpct">{stageFuelPct(i)}%</span>
      </div>
    {/each}
    <div class="engines-row">
      <span class="sub"
        >{m.hud_engines_online({ count: activeEngines })}{state.boostersActive && boosters
          ? ` + ${boosters.count} ${boosters.solid ? 'SRB' : 'LRB'}`
          : ''}</span
      >
      <div class="engines" class:many={stageEngines > 12}>
        {#each Array(stageEngines) as _, i (i)}
          <i class="eng" class:lit={i < activeEngines}></i>
        {/each}
      </div>
    </div>
    <div class="dual">
      <div>
        <span class="sub">T/W</span>
        <div class="gauge">
          <div class="gfill" class:go={state.twr >= 1} style="width:{twrPct}%"></div>
          <div class="gmark" style="left:40%"></div>
          <span class="gval">{state.twr.toFixed(2)}</span>
        </div>
      </div>
      <div>
        <span class="sub">{m.hud_chamber()}</span>
        <div class="gauge">
          <div class="gfill temp" style="width:{chamberK > 0 ? 100 : 0}%"></div>
          <span class="gval">{chamberK > 0 ? `${chamberK} K` : m.hud_cold()}</span>
        </div>
      </div>
    </div>
  </section>

  <section class="group">
    <header class="ghead">
      {m.fly_hud_trajectory()}<ScienceChip
        tab="mission-phases"
        section="launch"
        label={m.chip_label_launch()}
      />
    </header>
    <TelemetryStrip
      label={m.earth_panel_alt()}
      pts={altPts}
      idx={nowIdx}
      color="var(--color-accent)"
      value={m.mp_flight_unit_km({ value: state.altKm.toFixed(0) })}
    />
    <TelemetryStrip
      label={m.hud_velocity()}
      pts={velPts}
      idx={nowIdx}
      color="var(--color-accent-hover)"
      value={m.mp_flight_unit_kms({ value: state.speedKms.toFixed(2) })}
    />
  </section>

  <section class="group">
    <header class="ghead">
      {m.hud_group_loads()}<ScienceChip
        tab="mission-phases"
        section="max-q"
        label={m.chip_label_max_q()}
      />
    </header>
    <TelemetryStrip
      label={m.hud_dynamic_pressure()}
      pts={qPts}
      idx={nowIdx}
      color="#9a8bff"
      value={`${(state.qPa / 1000).toFixed(1)} kPa`}
    />
    <TelemetryStrip
      label={m.hud_aero_heating()}
      pts={heatPts}
      idx={nowIdx}
      color="#ff8a4a"
      value={`${heatPct}%`}
    />
  </section>
</div>

<style>
  /* 2026 clean telemetry — no panel and no rail (operator 2026-12-10); the letters carry a soft
     dark halo so they read over daylight terrain as over space, as the dossiers do. */
  .console {
    display: flex;
    flex-direction: column;
    gap: 11px;
    width: 250px;
    padding: 2px 0 2px 14px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    color: #eaf3ff;
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
  }
  .console-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 15px;
    letter-spacing: 2px;
    color: var(--color-state);
    padding-bottom: 8px;
    border-bottom: 1px solid color-mix(in srgb, var(--color-state) 20%, transparent);
  }
  .group {
    gap: 7px;
  }
  .ghead {
    font-size: 12px;
    letter-spacing: 2px;
    color: #cfe0f2;
  }
  .sub {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: #a6bad0;
  }
  .engines-row {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .dual {
    flex-direction: row;
    gap: 12px;
  }
  .dual {
    display: flex;
  }
  .dual > div {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .gfill.temp {
    background: linear-gradient(90deg, #ff5a2a, #ffd36a);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    color: var(--color-accent-hover);
  }
  /* The stage's name on its own line above its bar (HUD review 2026-12-10: "Core stag…", "ICPS
     (RL1…" in a 76 px column), so every bar starts at the same x and reads the same width. */
  .reservoir {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 2px 8px;
  }
  .rlabel {
    grid-column: 1 / -1;
    font-size: var(--size-label);
    color: #a6bad0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .blabel {
    font-size: var(--size-label);
    color: #ffbe7a;
  }
  .rfill.srb {
    background: linear-gradient(90deg, #ff5a2a, #ffb14a);
  }
  .rpct.sep {
    color: #ff8a4a;
    font-weight: 700;
  }
  .rbar {
    flex: 1;
    height: 9px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 2px;
    overflow: hidden;
  }
  .rfill {
    height: 100%;
    background: linear-gradient(90deg, #ff8a3c, #ffd36a);
    transition: width 0.12s linear;
  }
  .rpct {
    font-size: var(--size-label);
    color: #eaf2ff;
    width: 34px;
    text-align: right;
  }
  .gauge {
    position: relative;
    height: 12px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 2px;
    overflow: hidden;
  }
  .gfill {
    height: 100%;
    background: #ff7a5a;
    transition: width 0.12s linear;
  }
  .gfill.go {
    background: linear-gradient(90deg, #54e08a, #9ff5c2);
  }
  .gmark {
    position: absolute;
    top: -1px;
    width: 2px;
    height: 14px;
    background: #fff;
    opacity: 0.7;
  }
  .gval {
    position: absolute;
    right: 5px;
    top: 50%;
    transform: translateY(-50%);
    font-size: var(--size-label);
    color: #eaf2ff;
    text-shadow: 0 0 4px rgba(0, 0, 0, 0.9);
  }
  .engines {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  /* Engines are nozzles, not status lights (operator 2026-12-10): square tiles, flame-coloured
     as the chamber gauge when lit, a dark outline when not; the GO line keeps a round green LED. */
  .eng {
    width: 11px;
    height: 11px;
    border-radius: 2px;
    border: 1px solid rgba(255, 140, 80, 0.55);
    background: transparent;
  }
  .engines.many {
    gap: 3px;
  }
  .engines.many .eng {
    width: 7px;
    height: 7px;
    border-radius: 1px;
  }
  .eng.lit {
    border-color: #ffb27a;
    background: radial-gradient(circle at 50% 50%, #fff1d6, #ff8a3d 55%, #e0461b);
    box-shadow: 0 0 6px rgba(255, 106, 43, 0.75);
  }
  .status-lights {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 4px 12px;
  }
  .status-lights .light {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: #a9c6dc;
  }
  .status-lights .light i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #54e08a;
    box-shadow: 0 0 5px rgba(84, 224, 138, 0.7);
  }
  .status-lights .light.armed i {
    background: #ffbe4a;
    box-shadow: 0 0 5px rgba(255, 190, 74, 0.7);
  }
</style>

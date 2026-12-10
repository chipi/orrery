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

  const stageFuelPct = (i: number): number => {
    if (t < 0) return 100; // tanks loaded through the countdown
    if (state.stageIndex < 0) return 0;
    if (i < state.stageIndex) return 0;
    if (i > state.stageIndex) return 100;
    return Math.round((state.propRemainingKg / stageProps[i]) * 100);
  };
  // Dark before an air-lit core lights and on a coast to apoapsis.
  const activeEngines = $derived(
    state.stageIndex >= 0 && state.coreLit !== false ? (stages[state.stageIndex].engines ?? 1) : 0,
  );
  // The stage's nozzles, lit or dark: a coast or an unlit core shows its engines dark, not gone.
  const stageEngines = $derived(stages[Math.max(0, state.stageIndex)]?.engines ?? 1);
  const twrPct = $derived(Math.min(1, state.twr / 2.5) * 100);

  // ── Live strip charts — full flight profile drawn as a ghost, traversed
  //    portion drawn bright with a moving cursor. ──
  const CHART_W = 214;
  const CHART_H = 30;
  type Pt = [number, number];
  const seriesFor = (acc: (s: AscentState) => number, maxV: number): Pt[] =>
    summary.states.map((s) => [
      (s.t / duration) * CHART_W,
      CHART_H - Math.min(1, Math.max(0, acc(s)) / maxV) * CHART_H,
    ]);
  const altMax = $derived(Math.max(...summary.states.map((s) => s.altKm)) * 1.05);
  const heatPeak = $derived(Math.max(...summary.states.map((s) => s.aeroHeatFlux)) || 1);
  const altPts = $derived(seriesFor((s) => s.altKm, altMax));
  const velPts = $derived(seriesFor((s) => s.speedKms, ORBIT_TARGET_KMS * 1.05));
  const qPts = $derived(seriesFor((s) => s.qPa / 1000, maxQpeak * 1.12));
  const heatPts = $derived(seriesFor((s) => s.aeroHeatFlux, heatPeak * 1.05));
  const poly = (pts: Pt[]): string =>
    pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  const nowIdx = $derived.by(() => {
    const tt = Math.max(0, t);
    let idx = 0;
    for (let i = 0; i < summary.states.length; i++) {
      if (summary.states[i].t <= tt) idx = i;
      else break;
    }
    return idx;
  });
  const trace = (pts: Pt[], n: number): string => poly(pts.slice(0, n + 1));
  const area = (pts: Pt[], n: number): string => {
    const seg = pts.slice(0, n + 1);
    if (seg.length === 0) return '';
    return `M ${seg[0][0].toFixed(1)},${CHART_H} L ${trace(pts, n)} L ${seg[seg.length - 1][0].toFixed(1)},${CHART_H} Z`;
  };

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
        <span class="rlabel blabel">{boosters.count}×{boosters.name}</span>
        <div class="rbar"><div class="rfill srb" style="width:{boosterFuelPct}%"></div></div>
        <span class="rpct" class:sep={boostersJettisoned}
          >{boostersJettisoned ? m.hud_sep() : `${boosterFuelPct}%`}</span
        >
      </div>
    {/if}
    {#each stages as st, i (i + ':' + st.name)}
      <div class="reservoir">
        <span class="rlabel">{st.name}</span>
        <div class="rbar"><div class="rfill" style="width:{stageFuelPct(i)}%"></div></div>
        <span class="rpct">{stageFuelPct(i)}%</span>
      </div>
    {/each}
    <div class="engines-row">
      <div class="engines">
        {#each Array(stageEngines) as _, i (i)}
          <i class="eng" class:lit={i < activeEngines}></i>
        {/each}
      </div>
      <span class="sub"
        >{m.hud_engines_online({ count: activeEngines })}{#if state.boostersActive && boosters}
          + {boosters.count} {boosters.solid ? 'SRB' : 'LRB'}{/if}</span
      >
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

  {#snippet chartRow(label: string, pts: Pt[], color: string, val: string)}
    <div class="chart-row">
      <div class="crow-head"><span class="sub">{label}</span><b class="cval">{val}</b></div>
      <svg class="chart" viewBox="0 0 {CHART_W} {CHART_H}" preserveAspectRatio="none">
        <line class="grid" x1="0" y1={CHART_H * 0.5} x2={CHART_W} y2={CHART_H * 0.5} />
        <polyline class="ghost" points={poly(pts)} />
        <path class="carea" d={area(pts, nowIdx)} style="fill:{color}" />
        <polyline class="cline" points={trace(pts, nowIdx)} style="stroke:{color}" />
        <circle class="cdot" cx={pts[nowIdx][0]} cy={pts[nowIdx][1]} r="1.8" style="fill:{color}" />
      </svg>
    </div>
  {/snippet}

  <section class="group">
    <header class="ghead">
      {m.fly_hud_trajectory()}<ScienceChip
        tab="mission-phases"
        section="launch"
        label={m.chip_label_launch()}
      />
    </header>
    {@render chartRow(
      m.earth_panel_alt(),
      altPts,
      'var(--color-accent)',
      m.mp_flight_unit_km({ value: state.altKm.toFixed(0) }),
    )}
    {@render chartRow(
      m.hud_velocity(),
      velPts,
      'var(--color-accent-hover)',
      m.mp_flight_unit_kms({ value: state.speedKms.toFixed(2) }),
    )}
  </section>

  <section class="group">
    <header class="ghead">
      {m.hud_group_loads()}<ScienceChip
        tab="mission-phases"
        section="max-q"
        label={m.chip_label_max_q()}
      />
    </header>
    {@render chartRow(
      m.hud_dynamic_pressure(),
      qPts,
      '#9a8bff',
      `${(state.qPa / 1000).toFixed(1)} kPa`,
    )}
    {@render chartRow(m.hud_aero_heating(), heatPts, '#ff8a4a', `${heatPct}%`)}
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
      0 0 3px rgba(0, 0, 0, 0.9),
      0 0 10px rgba(0, 0, 0, 0.6);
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
  .chart-row {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .crow-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .cval {
    font-weight: 400;
    font-size: 12px;
    color: #fff;
    font-variant-numeric: tabular-nums;
  }
  .engines-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .chart {
    width: 100%;
    height: 30px;
    display: block;
    background: rgba(255, 255, 255, 0.03);
    border-left: 1px solid rgba(255, 255, 255, 0.12);
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  }
  .chart .grid {
    stroke: rgba(255, 255, 255, 0.08);
    stroke-width: 0.5;
    stroke-dasharray: 2 2;
  }
  .chart .ghost {
    fill: none;
    stroke: rgba(180, 210, 240, 0.22);
    stroke-width: 0.8;
  }
  .chart .carea {
    opacity: 0.16;
    stroke: none;
  }
  .chart .cline {
    fill: none;
    stroke-width: 1.4;
    filter: drop-shadow(0 0 2px currentColor);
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
  .reservoir {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  /* Fixed-width label column so every reservoir bar starts at the same x and
     the bars read equal-width; nowrap + ellipsis so "Centaur" / "5×AJ-60A"
     never clip. */
  .rlabel {
    flex: 0 0 58px;
    width: 58px;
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

<!--
  DescentTelemetry — the "TELEMETRY" console of the /fly landing (DescentScene), the left column on
  desktop, laid out as the launch's LaunchTelemetry so the two acts read alike (operator
  2026-12-10): PROPULSION when the craft lands on engines (the retro propellant, the engine lit or
  dark, its thrust), TRAJECTORY (altitude, velocity) and LOADS (deceleration, dynamic pressure,
  aero heating), one ⓘ each.

  Pure presentational: give it the integrated summary + the live state.
-->
<script lang="ts">
  import type {
    DescentProfile,
    DescentState,
    DescentSummary,
  } from '$lib/physics/descent/descent-physics';
  import { formatDescentAltitude } from '$lib/orbital/descent-hud';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import TelemetryStrip, { stripSeries, type StripPt } from '$lib/components/TelemetryStrip.svelte';
  import * as m from '$lib/paraglide/messages';

  interface Props {
    profile: DescentProfile;
    summary: DescentSummary;
    state: DescentState;
    /** The craft lands on engines (a retro or sky-crane phase). */
    hasRetro: boolean;
  }
  let { profile, summary, state, hasRetro }: Props = $props();

  const duration = $derived(summary.totalDurationS);
  const propTotal = $derived(profile.retroPropellantKg);
  const propPct = $derived(
    propTotal && propTotal > 0
      ? Math.round((Math.max(0, Math.min(propTotal, state.propRemainingKg)) / propTotal) * 100)
      : null,
  );
  const firing = $derived(state.thrustN > 0);

  const series = (acc: (s: DescentState) => number, maxV: number): StripPt[] =>
    stripSeries(summary.states, duration, acc, maxV);
  const peak = (acc: (s: DescentState) => number): number =>
    Math.max(1e-9, ...summary.states.map(acc));
  const altPts = $derived(series((s) => s.altKm, peak((s) => s.altKm) * 1.05));
  const velPts = $derived(series((s) => s.velocityMs, peak((s) => s.velocityMs) * 1.05));
  const decelPts = $derived(series((s) => s.decelG, peak((s) => s.decelG) * 1.1));
  const qPeak = $derived(peak((s) => s.dynamicPressurePa));
  const heatPeak = $derived(peak((s) => s.aeroHeatFlux));
  // An airless landing has no air load: the strips would be flat lines, so they are left out.
  const hasAir = $derived(qPeak > 1);
  const qPts = $derived(series((s) => s.dynamicPressurePa / 1000, (qPeak / 1000) * 1.12));
  const heatPts = $derived(series((s) => s.aeroHeatFlux, heatPeak * 1.05));

  const nowIdx = $derived.by(() => {
    let idx = 0;
    for (let i = 0; i < summary.states.length; i++) {
      if (summary.states[i].t <= state.t) idx = i;
      else break;
    }
    return idx;
  });

  const alt = $derived(formatDescentAltitude(state.altKm));
</script>

<div class="console" data-testid="descent-telemetry">
  <div class="console-title">{m.hud_telemetry()}</div>

  {#if hasRetro}
    <section class="group">
      <header class="ghead">
        {m.hud_group_propulsion()}<ScienceChip
          tab="mission-phases"
          section="propulsive-landing"
          label={m.chip_label_propulsive_landing()}
        />
      </header>
      {#if propPct !== null}
        <div class="reservoir">
          <span class="rlabel">{m.hud_propellant()}</span>
          <div class="rbar"><div class="rfill" style="width:{propPct}%"></div></div>
          <span class="rpct">{propPct}%</span>
        </div>
      {/if}
      <div class="engine">
        <i class="eng" class:lit={firing}></i>
        <span class="sub">{m.hud_retro()}</span>
        <b class="val">{firing ? `${(state.thrustN / 1000).toFixed(1)} kN` : '—'}</b>
      </div>
    </section>
  {/if}

  <section class="group">
    <header class="ghead">
      {m.fly_hud_trajectory()}<ScienceChip
        tab="mission-phases"
        section="terminal-velocity"
        label={m.chip_label_terminal_velocity()}
      />
    </header>
    <TelemetryStrip
      label={m.earth_panel_alt()}
      pts={altPts}
      idx={nowIdx}
      color="var(--color-accent)"
      value={`${alt.value} ${alt.unit === 'KM' ? m.hud_unit_km() : m.hud_unit_m()}`}
    />
    <TelemetryStrip
      label={m.hud_velocity()}
      pts={velPts}
      idx={nowIdx}
      color="var(--color-accent-hover)"
      value={`${state.velocityMs.toFixed(0)} ${m.hud_unit_ms()}`}
    />
  </section>

  <section class="group">
    <header class="ghead">
      {m.hud_group_loads()}<ScienceChip
        tab="mission-phases"
        section="entry-heating"
        label={m.chip_label_entry_heating()}
      />
    </header>
    <TelemetryStrip
      label={m.hud_decel()}
      pts={decelPts}
      idx={nowIdx}
      color="#ffd36a"
      value={`${state.decelG.toFixed(1)} G`}
    />
    {#if hasAir}
      <TelemetryStrip
        label={m.hud_dynamic_pressure()}
        pts={qPts}
        idx={nowIdx}
        color="#9a8bff"
        value={`${(state.dynamicPressurePa / 1000).toFixed(1)} kPa`}
      />
      <TelemetryStrip
        label={m.hud_aero_heating()}
        pts={heatPts}
        idx={nowIdx}
        color="#ff8a4a"
        value={`${Math.round((state.aeroHeatFlux / heatPeak) * 100)}%`}
      />
    {/if}
  </section>
</div>

<style>
  /* The launch console's look (LaunchTelemetry): no panel, no rail, a soft dark halo. */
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
  section {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .ghead {
    display: flex;
    align-items: baseline;
    font-size: 12px;
    letter-spacing: 2px;
    color: #cfe0f2;
  }
  .sub {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: #a6bad0;
  }
  .reservoir,
  .engine {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .rlabel {
    flex: 0 0 76px;
    width: 76px;
    font-size: var(--size-label);
    color: #a6bad0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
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
  .val {
    margin-left: auto;
    font-weight: 400;
    font-size: 12px;
    color: #fff;
    font-variant-numeric: tabular-nums;
  }
  .eng {
    width: 11px;
    height: 11px;
    border-radius: 2px;
    border: 1px solid rgba(255, 140, 80, 0.55);
  }
  .eng.lit {
    border-color: #ffb27a;
    background: radial-gradient(circle at 50% 50%, #fff1d6, #ff8a3d 55%, #e0461b);
    box-shadow: 0 0 6px rgba(255, 106, 43, 0.75);
  }
</style>

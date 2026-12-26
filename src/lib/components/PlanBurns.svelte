<!--
  PlanBurns — /plan's readout of what a mission burns (RFC-044 round 2, decision 1): one row per
  burn with what it does and who makes it (the rocket's upper stage or the spacecraft), the total,
  and the launch energy and arrival speed. The burns are the kernel's `missionDv`, so the total is
  the cell's value.
-->
<script lang="ts">
  import * as m from '$lib/paraglide/messages';
  import WhyPopover from '$lib/components/WhyPopover.svelte';
  import type { Burn, MissionDv } from '$lib/physics/transfer/mission-dv';
  import { planCaptureOrbitSummary } from '$lib/physics/transfer/mission-dv';
  import { isArrivalPlanet } from '$lib/physics/transfer/planet-constants';
  import { formatNumber } from '$lib/format';
  import type { LocaleCode } from '$lib/locale';

  interface Props {
    mission: MissionDv;
    /** Destination id (for the capture orbit) and its display name. */
    destId: string;
    destName: string;
    locale: LocaleCode;
    /** Orbit and Landing cost the same here (a rendezvous): say why. */
    sameBurns?: boolean;
  }
  let { mission, destId, destName, locale, sameBurns = false }: Props = $props();

  const kms = (v: number) => formatNumber(v, locale, 2);
  const int = (v: number) => formatNumber(Math.round(v), locale, 0);

  function row(b: Burn): { name: string; where: string; rocket: boolean } {
    switch (b.kind) {
      case 'departure':
        return {
          name: m.plan_burn_departure(),
          where: m.plan_burn_departure_where(),
          rocket: true,
        };
      case 'capture': {
        if (!isArrivalPlanet(destId))
          return { name: m.plan_burn_capture({ body: destName }), where: '', rocket: false };
        const o = planCaptureOrbitSummary(destId);
        return {
          name: m.plan_burn_capture({ body: destName }),
          where: m.plan_burn_capture_where({
            peri: int(o.periapsisAltKm),
            apo: int(Number(o.apoapsisKm.toPrecision(3))),
            days: formatNumber(o.periodDays, locale, o.periodDays < 100 ? 1 : 0),
          }),
          rocket: false,
        };
      }
      case 'rendezvous':
        return {
          name: m.plan_burn_rendezvous({ body: destName }),
          where: m.plan_burn_rendezvous_where(),
          rocket: false,
        };
      case 'moon-insertion':
        return {
          name: m.plan_burn_moon_insertion({ body: destName }),
          where: m.plan_burn_moon_insertion_where({
            deg: formatNumber(mission.outOfPlaneDeg ?? 0, locale, 1),
          }),
          rocket: false,
        };
      case 'lunar-insertion':
        return {
          name: m.plan_burn_lunar_insertion(),
          where: m.plan_burn_lunar_insertion_where(),
          rocket: false,
        };
      case 'descent':
        return {
          name: m.plan_burn_descent({ body: destName }),
          where: m.plan_burn_descent_where(),
          rocket: false,
        };
      case 'entry-landing':
        return {
          name: m.plan_burn_entry_landing(),
          where: b.dv > 0 ? m.plan_burn_entry_landing_where() : m.plan_burn_entry_landing_none(),
          rocket: false,
        };
    }
  }
</script>

<section class="burns" aria-label={m.plan_burns_title()} data-testid="plan-burns">
  <div class="burns-head">
    <span class="burns-title">{m.plan_burns_title()}</span>
    <WhyPopover
      title={m.why_dv_required_title()}
      body={m.why_dv_required_body()}
      tab="propulsion"
      section="dv-budget"
    />
  </div>
  {#each mission.burns as b, i (i)}
    {@const r = row(b)}
    <div class="burn" data-burn={b.kind}>
      <span class="burn-name">{r.name}</span>
      <span class="burn-dv">{kms(b.dv)}</span>
      <span class="burn-where">
        {#if r.where}{`${r.where} · `}{/if}<span class={r.rocket ? 'by-rocket' : 'by-craft'}
          >{r.rocket ? m.plan_burn_by_rocket() : m.plan_burn_by_craft()}</span
        >
      </span>
    </div>
  {/each}
  <div class="burns-total">
    <span class="burns-total-label">{m.plan_burns_total()}</span>
    <span class="burns-total-value" data-testid="plan-burns-total">{kms(mission.total)}</span>
    <span class="burns-unit">km/s</span>
  </div>
  {#if mission.c3 != null && mission.vInfArr != null}
    <p class="burns-leg" dir="ltr" data-testid="plan-readout-c3">
      {m.plan_burns_leg({ c3: kms(mission.c3), vinf: kms(mission.vInfArr) })}
    </p>
  {:else if mission.c3 != null}
    <p class="burns-leg" dir="ltr" data-testid="plan-readout-c3">
      {m.plan_burns_leg_c3({ c3: kms(mission.c3) })}
    </p>
  {/if}
  {#if sameBurns}
    <p class="burns-note" data-testid="plan-same-burns">{m.plan_burns_same()}</p>
  {/if}
</section>

<style>
  .burns {
    --plan-rocket: #c9d3ff;
    --plan-craft: #7fd8e6;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  .burns-head {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .burns-title,
  .burns-total-label {
    flex-grow: 1;
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--color-text-label);
  }
  .burn {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 10px;
    align-items: baseline;
  }
  .burn-name,
  .burn-dv {
    font-size: 12px;
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
  }
  .burn-where {
    grid-column: 1 / 3;
    font-family: var(--font-reading);
    font-size: 11px;
    line-height: 1.4;
    color: var(--color-text-dim);
  }
  .by-rocket {
    color: var(--plan-rocket);
  }
  .by-craft {
    color: var(--plan-craft);
  }
  .burns-total {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding-top: 7px;
    border-top: 1px dashed rgba(255, 255, 255, 0.16);
  }
  .burns-total-value {
    font-size: 16px;
    font-weight: 700;
    color: var(--color-state);
    font-variant-numeric: tabular-nums;
  }
  .burns-unit {
    font-size: 11px;
    color: var(--color-text-dim);
  }
  .burns-leg,
  .burns-note {
    margin: 0;
    font-family: var(--font-reading);
    font-size: 11px;
    line-height: 1.45;
    color: var(--color-text-dim);
  }
</style>

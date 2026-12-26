<!--
  PlanRocketCheck — which rockets can send this payload to this launch energy (RFC-044 round 2,
  decisions 2 and 4). Every rocket with published escape performance (`escape-curves.ts`) is a
  row: what it lifts to the cell's C3, × the payload, ✓ / ✗ / – (unknown is never a no). Curves
  that end below the C3 fold into one row; past every curve, a refusal. The payload starts at a
  real mission's launch mass and is the reader's to change; with no default it starts empty.
-->
<script lang="ts">
  import * as m from '$lib/paraglide/messages';
  import { rocketName } from '$lib/plan/rocket-name';
  import { formatNumber } from '$lib/format';
  import type { LocaleCode } from '$lib/locale';
  import {
    ESCAPE_CURVES,
    canLift,
    curveEnd,
    liftAt,
    type EscapeCurve,
    type EscapeLift,
    type LiftVerdict,
  } from '$lib/physics/ascent/escape-curves';

  interface Props {
    c3: number;
    locale: LocaleCode;
    /** kg; null = no default and nothing typed yet. */
    mass: number | null;
    /** Where the default mass comes from, said beside the field (empty when there is none). */
    massNote: string;
    /** The chosen row's key; the parent keeps it in the URL and hands it to /fly. */
    chosen: string | null;
    /** Rockets not in the check (no published escape performance), named in a line. */
    others: { id: string; name: string }[];
    /** A rocket the URL asked for that is not in the check: highlighted in that line. */
    askedOther?: string | null;
    onmass: (kg: number | null) => void;
    onchoose: (key: string) => void;
  }
  let {
    c3,
    locale,
    mass,
    massNote,
    chosen,
    others,
    askedOther = null,
    onmass,
    onchoose,
  }: Props = $props();

  interface RowView {
    curve: EscapeCurve;
    lift: EscapeLift | null;
    verdict: LiftVerdict;
  }
  const rows = $derived<RowView[]>(
    ESCAPE_CURVES.map((curve) => {
      const lift = liftAt(curve, c3);
      return { curve, lift, verdict: mass ? canLift(curve, c3, mass) : 'unknown' };
    }),
  );
  /** Curves (not single cases) that stop below this C3: one folded row. */
  const ended = $derived(rows.filter((r) => r.curve.kind === 'curve' && r.lift === null));
  const listed = $derived(
    [...rows.filter((r) => !ended.includes(r))].sort(
      (a, b) => rank(a) - rank(b) || margin(b) - margin(a),
    ),
  );
  const counts = $derived({
    can: rows.filter((r) => r.verdict === 'can').length,
    cannot: rows.filter((r) => r.verdict === 'cannot').length,
    unknown: rows.filter((r) => r.verdict === 'unknown').length,
  });
  const beyondAll = $derived(rows.every((r) => r.lift === null));
  let showEnded = $state(false);

  function rank(r: RowView): number {
    return r.verdict === 'can' ? 0 : r.verdict === 'unknown' ? 1 : 2;
  }
  function margin(r: RowView): number {
    // Smallest margin first among the ones that can: the rocket that fits, not the biggest.
    return r.lift && mass ? -(r.lift.kg / mass) : 0;
  }
  const kg = (r: RowView) => {
    if (!r.lift) return '–';
    // Read off a plot: three significant figures, as the plot allows.
    const v = r.curve.read === 'plot' ? Number(r.lift.kg.toPrecision(3)) : Math.round(r.lift.kg);
    const s = formatNumber(v, locale, 0);
    return r.lift.bound === 'atLeast' ? `≥ ${s}` : s;
  };
  const times = (r: RowView) =>
    r.lift && mass && r.lift.bound === 'exact'
      ? `×${formatNumber(r.lift.kg / mass, locale, r.lift.kg / mass < 10 ? 1 : 0)}`
      : '';
  function second(r: RowView): string {
    if (r.curve.kind === 'points' && !r.lift)
      return m.plan_rocket_published_to({ c3: formatNumber(curveEnd(r.curve), locale, 2) });
    if (r.curve.kind === 'points') return m.plan_rocket_cases();
    return '';
  }
  const verdictText = (v: LiftVerdict) =>
    v === 'can'
      ? m.plan_rocket_can()
      : v === 'cannot'
        ? m.plan_rocket_cannot()
        : m.plan_rocket_unknown();

  function onMassInput(e: Event) {
    const raw = (e.currentTarget as HTMLInputElement).value.replace(/[^\d.]/g, '');
    const v = Number(raw);
    onmass(raw && Number.isFinite(v) && v > 0 ? v : null);
  }
</script>

<section class="check" aria-label={m.plan_rocket_title()} data-testid="plan-rocket-check">
  <div class="check-head">
    <span class="check-title">{m.plan_rocket_title_to({ c3: formatNumber(c3, locale, 2) })}</span>
    {#if mass && !beyondAll}
      <span class="check-counts" data-testid="plan-rocket-counts"
        >{m.plan_rocket_counts({
          can: counts.can,
          cannot: counts.cannot,
          unknown: counts.unknown,
        })}</span
      >
    {/if}
  </div>
  <label class="mass">
    <span class="mass-field" class:empty={!mass}>
      <input
        type="text"
        inputmode="numeric"
        aria-label={m.plan_rocket_mass_aria()}
        placeholder={m.plan_rocket_mass_placeholder()}
        value={mass ? String(Math.round(mass)) : ''}
        onchange={onMassInput}
        data-testid="plan-rocket-mass"
      />
      <span class="mass-unit">kg</span>
    </span>
    <span class="mass-note">{massNote}</span>
  </label>

  {#if beyondAll}
    <div class="refuse" role="note" data-testid="plan-rocket-beyond">
      <span class="refuse-title">{m.plan_rocket_beyond_title()}</span>
      <span class="refuse-body"
        >{m.plan_rocket_beyond_body({
          c3: formatNumber(c3, locale, 2),
          fh: formatNumber(
            curveEnd(ESCAPE_CURVES.find((c) => c.key === 'falcon-heavy')!),
            locale,
            0,
          ),
          sls: formatNumber(
            curveEnd(ESCAPE_CURVES.find((c) => c.key === 'sls-block-1')!),
            locale,
            0,
          ),
        })}</span
      >
    </div>
  {:else if mass}
    <div class="rows" role="radiogroup" aria-label={m.plan_rocket_title()}>
      {#each listed as r (r.curve.key)}
        {@const can = r.verdict === 'can'}
        {#if can}
          <label
            class="row"
            class:chosen={chosen === r.curve.key}
            class:dim={!can}
            data-rocket={r.curve.key}
          >
            {#if can}
              <input
                type="radio"
                name="plan-rocket"
                checked={chosen === r.curve.key}
                onchange={() => onchoose(r.curve.key)}
              />
            {:else}
              <span class="radio-gap" aria-hidden="true"></span>
            {/if}
            <span class="row-name">{rocketName(r.curve)}</span>
            <span class="row-kg"
              >{kg(r)}{#if times(r)}<span class="row-x">{` · ${times(r)}`}</span>{/if}</span
            >
            <span class="row-mark {r.verdict}" aria-hidden="true"
              >{r.verdict === 'can' ? '✓' : r.verdict === 'cannot' ? '✗' : '–'}</span
            >
            <span class="sr-only">{verdictText(r.verdict)}</span>
            {#if second(r)}<span class="row-second">{second(r)}</span>{/if}
          </label>
        {:else}
          <div
            class="row"
            class:chosen={chosen === r.curve.key}
            class:dim={!can}
            data-rocket={r.curve.key}
          >
            {#if can}
              <input
                type="radio"
                name="plan-rocket"
                checked={chosen === r.curve.key}
                onchange={() => onchoose(r.curve.key)}
              />
            {:else}
              <span class="radio-gap" aria-hidden="true"></span>
            {/if}
            <span class="row-name">{rocketName(r.curve)}</span>
            <span class="row-kg"
              >{kg(r)}{#if times(r)}<span class="row-x">{` · ${times(r)}`}</span>{/if}</span
            >
            <span class="row-mark {r.verdict}" aria-hidden="true"
              >{r.verdict === 'can' ? '✓' : r.verdict === 'cannot' ? '✗' : '–'}</span
            >
            <span class="sr-only">{verdictText(r.verdict)}</span>
            {#if second(r)}<span class="row-second">{second(r)}</span>{/if}
          </div>
        {/if}
      {/each}
      {#if ended.length}
        <button
          type="button"
          class="row more"
          aria-expanded={showEnded}
          onclick={() => (showEnded = !showEnded)}
          data-testid="plan-rocket-ended"
        >
          <span class="more-text"
            >{m.plan_rocket_ended({ count: ended.length, c3: formatNumber(c3, locale, 2) })}</span
          >
          <span class="more-caret" aria-hidden="true">{showEnded ? '▾' : '›'}</span>
        </button>
        {#if showEnded}
          {#each ended as r (r.curve.key)}
            <div class="row dim ended">
              <span class="radio-gap" aria-hidden="true"></span>
              <span class="row-name">{rocketName(r.curve)}</span>
              <span class="row-kg"
                >{m.plan_rocket_ends_at({ c3: formatNumber(curveEnd(r.curve), locale, 0) })}</span
              >
              <span class="row-mark unknown" aria-hidden="true">–</span>
            </div>
          {/each}
        {/if}
      {/if}
    </div>
  {/if}

  <details class="check-foot">
    <summary
      >{m.plan_rocket_foot()}{#if askedOther}<span class="asked-sep" aria-hidden="true">·</span
        ><span class="asked"
          >{m.plan_rocket_not_in_check({
            name: others.find((o) => o.id === askedOther)?.name ?? askedOther,
          })}</span
        >{/if}</summary
    >
    <p class="foot-text">{m.plan_rocket_basis()}</p>
    <ul class="foot-sources">
      {#each ESCAPE_CURVES as c (c.key)}<li><b>{rocketName(c)}</b>: {c.source}</li>{/each}
    </ul>
    <p class="foot-text">
      {m.plan_rocket_others({ names: others.map((o) => o.name).join(', ') })}
    </p>
  </details>
</section>

<style>
  .check {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding-top: 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  .check-head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--color-text-label);
  }
  .check-title {
    flex-grow: 1;
  }
  .check-counts {
    letter-spacing: 0.04em;
    text-transform: none;
  }
  .mass {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .mass-field {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
    min-block-size: 30px;
    box-sizing: border-box;
    padding: 0 8px;
    border: 1px solid var(--color-state);
    background: rgba(136, 159, 231, 0.12);
  }
  .mass-field.empty {
    border-style: dashed;
    background: transparent;
  }
  .mass-field input {
    inline-size: 6ch;
    border: 0;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    padding: 6px 0;
  }
  .mass-field input:focus-visible {
    outline: none;
  }
  .mass-field:focus-within {
    outline: 2px solid var(--color-focus);
    outline-offset: 1px;
  }
  .mass-unit {
    font-size: 10px;
    color: var(--color-text-dim);
  }
  .mass-note,
  .row-second,
  .more-text,
  .foot-text,
  .foot-sources,
  .refuse-body {
    font-family: var(--font-reading);
    font-size: 11px;
    line-height: 1.4;
    color: var(--color-text-dim);
  }
  .rows {
    display: flex;
    flex-direction: column;
  }
  .row {
    display: grid;
    grid-template-columns: 12px 1fr auto 14px;
    gap: 1px 8px;
    align-items: center;
    min-block-size: 32px;
    box-sizing: border-box;
    padding: 4px 6px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: var(--color-text);
    cursor: pointer;
  }
  .row.dim {
    color: var(--color-text-dim);
    cursor: default;
  }
  .row.chosen {
    background: rgba(136, 159, 231, 0.16);
    box-shadow: inset 2px 0 0 var(--color-state);
  }
  .row input {
    margin: 0;
    inline-size: 12px;
    block-size: 12px;
    accent-color: var(--color-state);
  }
  .row-kg {
    text-align: end;
  }
  .row-x {
    color: var(--color-text-dim);
  }
  .row-mark {
    text-align: center;
  }
  .row-mark.can {
    color: var(--color-ok);
  }
  .row-second {
    grid-column: 2 / 5;
  }
  .row.more {
    display: flex;
    align-items: center;
    inline-size: 100%;
    border: 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    background: transparent;
    text-align: start;
  }
  .more-text {
    flex-grow: 1;
  }
  .more-caret {
    color: var(--color-state);
  }
  .refuse {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid var(--color-gold);
    background: rgba(255, 200, 80, 0.06);
  }
  .refuse-title {
    font-size: 11px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-gold);
  }
  .refuse-body {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.88);
  }
  .check-foot summary {
    cursor: pointer;
    font-family: var(--font-reading);
    font-size: 11px;
    color: var(--color-state);
  }
  .asked-sep {
    margin-inline: 0.4em;
  }
  .asked {
    color: var(--color-gold);
  }
  .foot-sources {
    margin: 4px 0;
    padding-inline-start: 16px;
  }
  .sr-only {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
</style>

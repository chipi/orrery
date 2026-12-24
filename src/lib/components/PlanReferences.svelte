<!--
  /plan's References tab (RFC-043 §6.1): each published transfer for the destination beside
  Orrery's own 3D solution at the same dates. One table per source; picking a transfer marks it on
  the chart, and its actions select those exact dates or fly them. Rows from `$lib/plan/references`.
-->
<script lang="ts">
  import * as m from '$lib/paraglide/messages';
  import type { LocaleCode } from '$lib/locale';
  import { REF_SOURCES } from '$lib/physics/reference-cases';
  import { referenceRowLabel } from '$lib/plan/reference-label';
  import { familyLabel } from '$lib/plan/loop-label';
  import { formatNumber } from '$lib/format';
  import {
    formatDelta,
    formatRefValue,
    type ComparedQuantity,
    type PlanReference,
    type PlanReferenceGroup,
    type ReferenceGroupId,
  } from '$lib/plan/references';

  interface Props {
    groups: PlanReferenceGroup[];
    /** The destination's display name. */
    dest: string;
    locale: LocaleCode;
    pickedKey: string | null;
    onPick: (row: PlanReference) => void;
    onUse: (row: PlanReference) => void;
    onFly: (row: PlanReference) => void;
    /** Shown when no source covers the destination. */
    onShowMars: () => void;
    /** What the chart is, when no source covers it (the Moon and the moon trips differ). */
    emptyBody?: string;
  }

  let { groups, dest, locale, pickedKey, onPick, onUse, onFly, onShowMars, emptyBody }: Props =
    $props();

  // Names and citations stay as the sources print them (never translated).
  const CITE: Record<ReferenceGroupId, { text: string; href: string }[]> = {
    handbook: [
      {
        text: 'Burke, Falck & McGuire, NASA/TM-2010-216764 (2010)',
        href: REF_SOURCES.R36.url,
      },
    ],
    tool: [
      {
        text: 'NASA/JPL Solar System Dynamics, Mission Design API',
        href: REF_SOURCES.R43.url,
      },
    ],
    flown: [{ text: 'ULA, Atlas V mission overview booklets', href: REF_SOURCES.R37.url }],
    lunar: [
      { text: 'NASA MSC, The Apollo 11 Adventure (70-FM-20)', href: REF_SOURCES.R3.url },
      { text: 'NASA SP-4029, Apollo by the Numbers', href: REF_SOURCES.R52.url },
    ],
    loop: [
      { text: 'NASA PDS, Magellan mission catalog', href: REF_SOURCES.R44.url },
      {
        text: 'Imbriale (ed.), Spaceborne Antennas for Planetary Exploration, JPL DESCANSO 8, §5.1',
        href: REF_SOURCES.R45.url,
      },
    ],
  };

  const GROUP_TITLE: Record<ReferenceGroupId, () => string> = {
    handbook: m.plan_refs_group_handbook,
    tool: m.plan_refs_group_tool,
    flown: m.plan_refs_group_flown,
    loop: m.plan_refs_group_loop,
    lunar: m.plan_refs_group_lunar,
  };
  const GROUP_NOTE: Record<ReferenceGroupId, () => string> = {
    handbook: m.plan_refs_group_handbook_note,
    tool: m.plan_refs_group_tool_note,
    flown: m.plan_refs_group_flown_note,
    loop: m.plan_refs_group_loop_note,
    lunar: m.plan_refs_group_lunar_note,
  };
  const QUANTITY: Record<ComparedQuantity, () => string> = {
    c3: m.plan_refs_q_c3,
    'vinf-dep': m.plan_refs_q_vinf_dep,
    'vinf-arr': m.plan_refs_q_vinf_arr,
    tli: m.plan_refs_q_tli,
    loi: m.plan_refs_q_loi,
  };

  const date = (iso: string) =>
    new Date(iso.length > 10 ? iso : `${iso}T00:00:00Z`).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

  const total = $derived(groups.reduce((n, g) => n + g.rows.length, 0));
</script>

{#if total === 0}
  <div class="refs-empty" data-testid="plan-refs-empty">
    <p class="refs-empty-title">{m.plan_refs_empty_title({ dest })}</p>
    <p class="refs-note">{emptyBody ?? m.plan_refs_empty_body()}</p>
    <button type="button" class="refs-action secondary" onclick={onShowMars}>
      {m.plan_refs_empty_cta()}
    </button>
  </div>
{:else}
  <p class="refs-gloss">{m.plan_refs_gloss({ dest })}</p>
  {#each groups as g (g.id)}
    <section class="refs-group" data-testid="plan-refs-{g.id}">
      <h3 class="refs-title">{GROUP_TITLE[g.id]()}</h3>
      <p class="refs-cite">
        {#each CITE[g.id] as c, i (c.href)}{#if i > 0};
          {/if}<a href={c.href} target="_blank" rel="noopener noreferrer external">{c.text}</a
          >{/each}
      </p>
      <p class="refs-note">{GROUP_NOTE[g.id]()}</p>
      {#if g.id === 'lunar'}
        <p class="refs-note" data-testid="plan-refs-lunar-listed">{m.plan_refs_lunar_listed()}</p>
      {/if}
      <table class="refs-table">
        <colgroup>
          <col class="col-q" />
          <col />
          <col />
          <col class="col-diff" />
        </colgroup>
        <thead>
          <tr>
            <td></td>
            <th scope="col">{m.plan_refs_col_published()}</th>
            <th scope="col">{m.plan_refs_col_orrery()}</th>
            <th scope="col">{m.plan_refs_col_difference()}</th>
          </tr>
        </thead>
        {#each g.rows as r (r.key)}
          {@const picked = r.key === pickedKey}
          <tbody class:picked class:excluded={!!r.ref.excluded} aria-current={picked || undefined}>
            <tr>
              <th scope="rowgroup" colspan="4" class="refs-row-head">
                {#if r.onChart && !r.ref.excluded}
                  <button
                    type="button"
                    class="refs-pick"
                    aria-pressed={picked}
                    data-testid="plan-ref-row"
                    onclick={() => onPick(r)}
                  >
                    <span class="refs-row-label">{referenceRowLabel(r)}</span>
                    <span class="refs-row-dates" dir="ltr"
                      >{date(r.ref.dep)} → {date(r.ref.arr)}</span
                    >
                  </button>
                {:else}
                  <span class="refs-row-static">
                    <span class="refs-row-label">{referenceRowLabel(r)}</span>
                    <span class="refs-row-dates">
                      {r.ref.kind === 'flown' && !r.ref.loops
                        ? m.plan_refs_launched({ date: date(r.ref.dep) })
                        : `${date(r.ref.dep)} → ${date(r.ref.arr)}`}
                    </span>
                  </span>
                {/if}
              </th>
            </tr>
            {#if r.ref.excluded}
              <tr>
                <th scope="row" class="refs-q">{m.plan_refs_not_compared()}</th>
                <td colspan="3" class="refs-excluded">{m.plan_refs_excluded()}</td>
              </tr>
            {:else}
              {#each r.compared as c (c.quantity)}
                <tr>
                  <th scope="row" class="refs-q">{QUANTITY[c.quantity]()}</th>
                  <td class="num" dir="ltr">{formatRefValue(c.theirs, locale)}</td>
                  <td class="num" dir="ltr">{formatRefValue(c.ours, locale)}</td>
                  <td class="num" dir="ltr">{formatDelta(c.deltaPct, locale)}</td>
                </tr>
              {/each}
              {#if r.ref.publishedLoops && r.ref.loops}
                <tr data-testid="plan-ref-loops">
                  <th scope="row" class="refs-q">{m.plan_refs_q_loops()}</th>
                  <td class="num" dir="ltr">{formatNumber(r.ref.publishedLoops, locale, 1)}</td>
                  <td class="num refs-family">
                    {familyLabel({ loops: r.ref.loops, branch: r.ref.branch ?? 'lower' })}
                  </td>
                  <td class="num">
                    {#if Math.floor(r.ref.publishedLoops) === r.ref.loops}
                      <span title={m.plan_refs_loops_agree()} aria-label={m.plan_refs_loops_agree()}
                        >✓</span
                      >
                    {/if}
                  </td>
                </tr>
              {/if}
              {#each r.oursOnly as q (q.quantity)}
                <tr>
                  <th scope="row" class="refs-q">{QUANTITY[q.quantity]()}</th>
                  <td class="num" aria-label={m.plan_refs_not_published()}>—</td>
                  <td class="num" dir="ltr">{formatRefValue(q.ours, locale)}</td>
                  <td class="num"></td>
                </tr>
              {/each}
            {/if}
            {#if picked}
              <tr>
                <td colspan="4">
                  <div class="refs-actions">
                    <button
                      type="button"
                      class="refs-action"
                      data-testid="plan-ref-use"
                      onclick={() => onUse(r)}>{m.plan_refs_use_dates()}</button
                    >
                    <button
                      type="button"
                      class="refs-action secondary"
                      data-testid="plan-ref-fly"
                      onclick={() => onFly(r)}>{m.plan_refs_fly()}</button
                    >
                  </div>
                </td>
              </tr>
            {/if}
          </tbody>
        {/each}
      </table>
      {#if g.offChart > 0}
        <p class="refs-note">{m.plan_refs_off_chart({ count: g.offChart })}</p>
      {/if}
    </section>
  {/each}
  <p class="refs-method">{m.plan_refs_method()}</p>
{/if}

<style>
  .refs-gloss,
  .refs-method {
    margin: 0 0 14px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--color-text-dim, rgba(255, 255, 255, 0.72));
  }
  .refs-method {
    margin: 4px 0 0;
  }
  .refs-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-bottom: 14px;
    margin-bottom: 14px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  }
  .refs-title {
    margin: 0;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text);
  }
  .refs-cite,
  .refs-note {
    margin: 0;
    font-size: 12px;
    line-height: 1.45;
    color: var(--color-text-dim, rgba(255, 255, 255, 0.72));
  }
  .refs-cite a {
    color: var(--color-state);
  }
  .refs-table {
    width: 100%;
    margin-top: 8px;
    table-layout: fixed;
    border-collapse: collapse;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .col-q {
    width: 30%;
  }
  .col-diff {
    width: 27%;
  }
  .refs-table thead th {
    padding: 0 0 4px;
    font-size: 11px;
    font-weight: 400;
    text-align: end;
    color: var(--color-text-label);
  }
  .refs-table tbody {
    border-top: 1px solid rgba(255, 255, 255, 0.07);
  }
  .refs-table tbody.picked {
    background: rgba(80, 112, 255, 0.12);
    outline: 1px solid rgba(80, 112, 255, 0.55);
    outline-offset: -1px;
  }
  .refs-row-head {
    padding: 0;
    text-align: start;
    font-weight: 400;
  }
  .refs-pick,
  /* A loop family is words, not a number: it wraps inside its column. */
  .num.refs-family {
    white-space: normal;
  }
  .refs-row-static {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 100%;
    min-height: 44px;
    padding: 6px 8px;
    box-sizing: border-box;
    justify-content: center;
    text-align: start;
    font: inherit;
    color: var(--color-text);
    background: none;
    border: 0;
  }
  .refs-pick {
    cursor: pointer;
  }
  .refs-pick:hover {
    background: rgba(255, 255, 255, 0.05);
  }
  .refs-pick:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }
  .refs-row-label {
    font-weight: 700;
  }
  .refs-row-dates {
    font-size: 11px;
    color: var(--color-text-dim, rgba(255, 255, 255, 0.72));
  }
  .refs-q {
    padding: 3px 8px;
    font-weight: 400;
    text-align: start;
    color: var(--color-text-dim, rgba(255, 255, 255, 0.72));
  }
  .num {
    padding: 3px 0 3px 6px;
    text-align: end;
    white-space: nowrap;
  }
  .refs-excluded {
    padding: 3px 8px 8px;
    font-family: var(--font-sans, Inter, sans-serif);
    line-height: 1.45;
    color: var(--color-text-dim, rgba(255, 255, 255, 0.72));
  }
  .refs-actions {
    display: flex;
    gap: 8px;
    padding: 6px 8px 10px;
  }
  .refs-action {
    flex: 1 1 0;
    min-height: 44px;
    padding: 6px 10px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    letter-spacing: 0.04em;
    color: #fff;
    background: var(--color-accent, #5070ff);
    border: 1px solid var(--color-accent, #5070ff);
    border-radius: 4px;
    cursor: pointer;
  }
  .refs-action.secondary {
    background: transparent;
    border-color: rgba(255, 255, 255, 0.3);
  }
  .refs-action:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
  .refs-empty {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .refs-empty-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }
</style>
